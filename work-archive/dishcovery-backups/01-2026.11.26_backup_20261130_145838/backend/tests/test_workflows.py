import json
import os
import uuid
from io import BytesIO
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine, event, select
from sqlalchemy.schema import CreateSchema, DropSchema
from sqlalchemy.orm import Session

from app.config import settings
from app.db import Base,get_session
from app.entities import FoodPhoto,Region,RegionFood,UserStats,User
from app.main import app
from app.models import Food
from app.auth import digest

@pytest.fixture(params=['sqlite','postgres'])
def environment(tmp_path,monkeypatch,request):
    schema=None
    if request.param=='postgres':
        if os.environ.get('TEST_POSTGRES')!='1': pytest.skip('Set TEST_POSTGRES=1 for isolated PostgreSQL schema tests')
        from dotenv import dotenv_values
        pg_url=dotenv_values('.env.pg')['DATABASE_URL']
        engine=create_engine(pg_url)
        schema='kfood_test_'+uuid.uuid4().hex
        with engine.begin() as connection: connection.execute(CreateSchema(schema))
        engine=engine.execution_options(schema_translate_map={None:schema})
    else:
        engine=create_engine(f'sqlite:///{tmp_path}/test.db',connect_args={'check_same_thread':False})
        @event.listens_for(engine,'connect')
        def foreign_keys(connection,_): connection.execute('PRAGMA foreign_keys=ON')
    Base.metadata.create_all(engine)
    monkeypatch.setattr(settings,'storage_dir',str(tmp_path/'storage'))
    monkeypatch.setattr(settings,'outbox_dir',str(tmp_path/'outbox'))
    monkeypatch.setattr(settings,'mail_mode','outbox')
    monkeypatch.setattr(settings,'rate_limit_enabled',False)
    monkeypatch.setattr(settings,'demo_data',False)
    with Session(engine) as db:
        db.add(Food(food_id=1,name_ko='비빔밥',name_en='Bibimbap',description_ko='밥',description_en='mixed rice',category='rice',spice_level=1,eating_guide_ko='',eating_guide_en='',ingredient_summary_ko=[],ingredient_summary_en=[],verified=True,is_demo=False))
        db.add(Region(region_id=1,name_ko='서울',name_en='Seoul',map_x=1,map_y=1)); db.flush()
        db.add(RegionFood(region_food_id=1,region_id=1,food_id=1,name_ko='비빔밥')); db.commit()
    def override():
        with Session(engine) as db: yield db
    app.dependency_overrides[get_session]=override
    with TestClient(app,raise_server_exceptions=True) as client: yield client,engine,tmp_path
    app.dependency_overrides.clear()
    if schema:
        assert schema.startswith('kfood_test_') and len(schema)==43
        with engine.begin() as connection: connection.execute(DropSchema(schema,cascade=True))
    engine.dispose()

def account(client,email='a@example.com'):
    response=client.post('/api/auth/register',json={'email':email,'password':'a-safe-test-password','nickname':email[0]})
    assert response.status_code==201,response.text
    result=client.post('/api/auth/login',json={'email':email,'password':'a-safe-test-password'})
    assert result.status_code==200,result.text
    tokens=result.json()
    return {'Authorization':'Bearer '+tokens['access_token']},tokens

def image():
    out=BytesIO();Image.new('RGB',(32,32),'orange').save(out,'JPEG');return out.getvalue()

def ticket(tmp_path,purpose,email):
    for p in (tmp_path/'outbox').glob('*.json'):
        value=json.loads(p.read_text(encoding='utf-8'))
        if value['purpose']==purpose and value['to']==email:return value['body'].splitlines()[-1]
    raise AssertionError('ticket missing')

def test_auth_refresh_reset_and_one_use(environment):
    client,engine,tmp=environment;headers,tokens=account(client)
    assert client.get('/api/auth/me',headers=headers).status_code==200
    with Session(engine) as db:
        from app.entities import Credential,LoginSession
        assert db.get(Credential,1).password_hash.startswith('$argon2')
        assert db.scalar(select(LoginSession)).access_hash==digest(tokens['access_token'])
    verify=ticket(tmp,'verify','a@example.com')
    assert client.post('/api/auth/verify',json={'token':verify}).status_code==200
    assert client.post('/api/auth/verify',json={'token':verify}).status_code==400
    rotated=client.post('/api/auth/refresh',json={'token':tokens['refresh_token']})
    assert rotated.status_code==200
    assert client.post('/api/auth/refresh',json={'token':tokens['refresh_token']}).status_code==401
    assert client.get('/api/auth/me',headers=headers).status_code==401
    headers={'Authorization':'Bearer '+rotated.json()['access_token']}
    client.post('/api/auth/forgot-password',json={'email':'a@example.com'})
    reset=ticket(tmp,'reset','a@example.com')
    assert client.post('/api/auth/reset-password',json={'token':reset,'password':'new-safe-password'}).status_code==200
    assert client.get('/api/auth/me',headers=headers).status_code==401
    assert client.post('/api/auth/reset-password',json={'token':reset,'password':'another-password'}).status_code==400
    assert client.get('/outbox').status_code==404

def test_travel_photo_ownership_cover_and_delete(environment):
    client,_,tmp=environment;a,_=account(client);b,_=account(client,'b@example.com')
    check=client.put('/api/travel-checks/1',headers=a,json={'visited_on':'2026-01-01','place':'Seoul','memo':'Great!'}).json()
    uploaded=client.post(f"/api/travel-checks/{check['check_id']}/photos",headers=a,files={'image_file':('x.jpg',image())})
    assert uploaded.status_code==201,uploaded.text
    photo=uploaded.json()['photos'][0]
    assert client.get(photo['url'],headers=b).status_code==403
    assert client.get(photo['url'],headers=a).status_code==200
    assert client.put(f"/api/travel-photos/{photo['photo_id']}/cover",headers=b).status_code==403
    assert client.get('/api/travel-map',headers=a).json()[0]['progress']==100
    assert client.get('/api/travel-map',headers=b).json()[0]['progress']==0
    assert client.delete('/api/travel-checks/1',headers=a).status_code==204
    assert not list((tmp/'storage/private').glob('*'))

def test_personal_flags_and_private_reviews(environment):
    client,_,_=environment;a,_=account(client);b,_=account(client,'b@example.com')
    assert client.put('/api/users/me/foods/1',headers=a,json={'favorite':True,'eaten':True,'wanted':True}).status_code==200
    assert len(client.get('/api/users/me/foods',headers=a).json())==1
    assert client.get('/api/users/me/foods',headers=b).json()==[]
    review=client.put('/api/foods/1/review',headers=a,json={'rating':4,'memo':'private','public':False}).json()
    assert client.get('/api/foods/1/reviews').json()==[]
    assert client.delete(f"/api/reviews/{review['review_id']}",headers=b).status_code==403
    client.put('/api/foods/1/review',headers=a,json={'rating':5,'memo':'public','public':True})
    assert client.get('/api/foods/1/reviews').json()[0]['memo']=='public'

def test_challenge_transaction_duplicate_and_rollback(environment,monkeypatch):
    client,engine,tmp=environment;headers,_=account(client)
    public=tmp/'storage/public';public.mkdir(parents=True)
    (public/'reference.jpg').write_bytes(image())
    with Session(engine) as db:
        db.add(FoodPhoto(food_id=1,display_approved=True,storage_key='reference.jpg',source_url='https://example.com/ref',author='Test',license='CC0',license_url='https://creativecommons.org/publicdomain/zero/1.0/',sha256='a'*64));db.commit()
    monkeypatch.setattr('app.experience.challenge_score',lambda raw,ref:({'food':90,'shape':90,'color':90,'composition':90,'plating':90},90))
    mission=client.get('/api/challenges/today').json()
    result=client.post('/api/challenge-records',headers=headers,data={'mission_id':mission['mission_id']},files={'image_file':('x.jpg',image())})
    assert result.status_code==201,result.text
    assert result.json()['stats']['total_exp']==95
    duplicate=client.post('/api/challenge-records',headers=headers,data={'mission_id':mission['mission_id']},files={'image_file':('x.jpg',image())})
    assert duplicate.status_code==409
    assert client.get('/api/users/me/stats',headers=headers).json()['total_exp']==95
    assert client.get('/api/rankings').json()['entries'][0]['score']==90
    record_id=result.json()['record_id']
    assert client.delete(f'/api/challenge-records/{record_id}',headers=headers).status_code==204
    assert client.get('/api/users/me/stats',headers=headers).json()['total_exp']==0
    assert client.get('/api/rankings').json()['entries']==[]
    assert client.post('/api/challenge-records',headers=headers,data={'mission_id':mission['mission_id']},files={'image_file':('x.jpg',image())}).status_code==409
    assert client.get('/api/users/me/challenges',headers=headers).json()==[]
    assert not list((tmp/'storage/private').glob('*'))

def test_search_questions_ownership_and_undo(environment,monkeypatch):
    client,_,_=environment
    monkeypatch.setattr('app.search.rank_foods',lambda *a,**k:[{'food_id':1,'name_ko':'비빔밥','name_en':'Bibimbap','category':'rice','spicy':False,'score':80,'image_score':None,'text_score':80}])
    created=client.post('/api/searches',data={'description':'rice'}).json()
    path=f"/api/searches/{created['search_id']}"; headers={'X-Search-Token':created['search_token']}
    assert client.get(path).status_code==403
    assert client.post(path+'/answers',headers=headers,json={'question_id':'spicy','option_id':'yes'}).status_code==422
    answer=client.post(path+'/answers',headers=headers,json={'question_id':'category','option_id':'rice'})
    assert answer.json()['question']['question_id']=='spicy'
    assert client.delete(path+'/answers/latest',headers=headers).json()['answers']=={}
    assert client.post(path+'/confirm',headers=headers,json={'food_id':999}).status_code==422
    assert client.post(path+'/confirm',headers=headers,json={'food_id':1}).status_code==200
    assert client.delete(path+'/answers/latest',headers=headers).status_code==409

@pytest.mark.parametrize(('score','expected'), [(84.99,0),(85,3),(94.99,3),(95,1),(99,1)])
def test_photo_search_candidate_count(environment,monkeypatch,score,expected):
    client,engine,_=environment
    with Session(engine) as db:
        for food_id in (2,3):
            db.add(Food(food_id=food_id,name_ko=f'음식 {food_id}',name_en=f'Dish {food_id}',
                        description_ko='',description_en='',category='rice',eating_guide_ko='',
                        eating_guide_en='',ingredient_summary_ko=[],ingredient_summary_en=[],
                        verified=True,is_demo=False))
        db.commit()
    candidates=[{'food_id':food_id,'category':'rice','score':score-food_id+1,
                 'image_score':score-food_id+1} for food_id in (1,2,3)]
    monkeypatch.setattr('app.search.rank_foods',lambda *a,**k:candidates)
    response=client.post('/api/searches',files={'image_file':('food.jpg',image(),'image/jpeg')})
    if expected==0:
        assert response.status_code==422
        assert response.json()['error_code']=='LOW_PHOTO_SIMILARITY'
        return
    assert response.status_code==201
    result=response.json()
    assert [candidate['food_id'] for candidate in result['candidates']]==list(range(1,expected+1))
    assert (result['question'] is None)==(expected==1)


def test_request_limit_precedes_parsing(environment):
    client,_,_=environment
    response=client.post('/api/searches',content=b'x'*(12*1024*1024+1),headers={'Content-Type':'application/octet-stream'})
    assert response.status_code==413
    assert response.json()['error_code']=='REQUEST_TOO_LARGE'

def test_curated_photos_difficulty_scores_and_rankings(environment,monkeypatch):
    client,engine,tmp=environment;headers,_=account(client)
    public=tmp/'storage/public';public.mkdir(parents=True)
    with Session(engine) as db:
        for i,level in enumerate(['beginner','intermediate','advanced','beginner']):
            key=f'{i}.jpg';(public/key).write_bytes(image())
            db.add(FoodPhoto(food_id=1,storage_key=key,source_url=f'https://example.com/{i}',author='Test',license='CC0',license_url='https://creativecommons.org/publicdomain/zero/1.0/',sha256=str(i)*64,display_approved=i<3,challenge_level=level))
        db.commit()
    assert len(client.get('/api/foods/1').json()['photos'])==1
    assert client.get('/api/challenges/today?difficulty=unknown').status_code==422
    monkeypatch.setattr('app.experience.challenge_score',lambda raw,ref:({'food':100,'shape':0,'color':100,'composition':0,'plating':0},55))
    ids=[]
    for level,expected in [('beginner',100),('intermediate',75),('advanced',55)]:
        mission=client.get(f'/api/challenges/today?difficulty={level}').json()
        assert mission['difficulty']==level
        assert sum(mission['weights'].values())==100
        ids.append(mission['mission_id'])
        result=client.post('/api/challenge-records',headers=headers,data={'mission_id':mission['mission_id']},files={'image_file':('x.jpg',image())})
        assert result.status_code==201,result.text
        assert result.json()['total_score']==expected
        assert client.get(f'/api/rankings?difficulty={level}').json()['entries'][0]['score']==expected
    assert len(set(ids))==3
    assert client.get('/api/users/me/stats',headers=headers).json()['streak']==1

def test_concurrent_refresh_is_one_use(environment):
    from concurrent.futures import ThreadPoolExecutor
    client,_,_=environment
    _,tokens=account(client)
    def refresh(): return client.post('/api/auth/refresh',json={'token':tokens['refresh_token']}).status_code
    with ThreadPoolExecutor(max_workers=2) as pool: results=list(pool.map(lambda _:refresh(),range(2)))
    assert sorted(results)==[200,401]

def test_bilingual_substitutions_and_region_photos(environment):
    from app.entities import Ingredient,FoodIngredient,IngredientSubstitution,RegionFood
    client,engine,_=environment
    with Session(engine) as db:
        rice=Ingredient(name_ko='밥',name_en='Cooked rice');brown=Ingredient(name_ko='현미밥',name_en='Cooked brown rice')
        db.add_all([rice,brown]);db.flush()
        db.add(FoodIngredient(food_id=1,ingredient_id=rice.ingredient_id))
        db.add(IngredientSubstitution(ingredient_id=rice.ingredient_id,substitute_id=brown.ingredient_id,note='식감이 다릅니다.',note_en='Texture differs.'))
        db.add(FoodPhoto(food_id=1,storage_key='approved.jpg',source_url='https://example.com/approved',author='Test',license='CC0',license_url='https://creativecommons.org/publicdomain/zero/1.0/',sha256='f'*64,display_approved=True))
        db.get(RegionFood,1).name_en='Bibimbap';db.commit()
    substitution=client.get('/api/foods/1').json()['substitutions'][0]
    assert substitution['ingredient_en']=='Cooked rice'
    assert substitution['substitute_en']=='Cooked brown rice'
    assert substitution['note_en']=='Texture differs.'
    food=client.get('/api/regions').json()[0]['foods'][0]
    assert food['name_en']=='Bibimbap'
    assert food['photo']['url'].endswith('approved.jpg')

def test_heldout_photos_are_not_public_or_mission_references(environment):
    client,engine,tmp=environment
    folder=tmp/'storage/public';folder.mkdir(parents=True);(folder/'test.jpg').write_bytes(image())
    with Session(engine) as db:
        db.add(FoodPhoto(food_id=1,storage_key='test.jpg',source_url='https://example.com/test',author='Test',license='CC0',license_url='https://creativecommons.org/publicdomain/zero/1.0/',sha256='e'*64,display_approved=True,split_type='test'));db.commit()
    assert client.get('/api/foods/1').json()['photos']==[]
    assert client.get('/api/regions').json()[0]['foods'][0]['photo'] is None
    assert client.get('/api/challenges/today').status_code==503
    assert client.get('/media/food/test.jpg').status_code==404
    with Session(engine) as db:
        photo=db.scalar(select(FoodPhoto));photo.split_type='reference';db.commit()
    assert client.get('/media/food/test.jpg').status_code==200
    with Session(engine) as db:db.scalar(select(FoodPhoto)).display_approved=False;db.commit()
    assert client.get('/media/food/test.jpg').status_code==404

def test_hidden_search_food_cannot_be_confirmed(environment,monkeypatch):
    client,engine,_=environment
    monkeypatch.setattr('app.search.rank_foods',lambda *a,**k:[{'food_id':1,'name_ko':'비빔밥','name_en':'Bibimbap','category':'rice','spicy':False,'score':80}])
    result=client.post('/api/searches',data={'description':'rice'}).json()
    headers={'X-Search-Token':result['search_token']};path=f"/api/searches/{result['search_id']}"
    with Session(engine) as db:db.get(Food,1).verified=False;db.commit()
    state=client.get(path,headers=headers).json()
    assert state['candidates']==[] and state['question'] is None
    assert client.post(path+'/confirm',headers=headers,json={'food_id':1}).status_code==409

def test_stale_streak_and_missing_mission_photo(environment):
    client,engine,_=environment;headers,tokens=account(client)
    with Session(engine) as db:
        row=db.get(UserStats,tokens['user']['user_id']);row.streak=5;row.last_date='2000-01-01'
        db.add(FoodPhoto(food_id=1,storage_key='missing.jpg',source_url='https://example.com/missing',author='Test',license='CC0',license_url='https://creativecommons.org/publicdomain/zero/1.0/',sha256='d'*64,display_approved=True));db.commit()
    assert client.get('/api/users/me/stats',headers=headers).json()['streak']==0
    response=client.get('/api/challenges/today')
    assert response.status_code==503 and response.json()['error_code']=='MISSION_UNAVAILABLE'

"""사진의 직접 접근과 조리·성분 정보의 표시 수준을 검증합니다."""
from sqlalchemy.orm import Session
from app.config import settings
from app.entities import FoodPhoto,Combination
from app import convenience_preview
from app.content_policy import ingredient_information
from test_workflows import environment,image

def test_food_rights_apply_to_api_and_direct_url(environment,monkeypatch):
    client,engine,tmp=environment
    folder=tmp/'storage/public';folder.mkdir(parents=True);(folder/'unknown.jpg').write_bytes(image())
    with Session(engine) as db:
        db.add(FoodPhoto(food_id=1,display_approved=True,storage_key='unknown.jpg',source_url='https://example.com/photo',author='Photographer',license='CC0',license_url='https://creativecommons.org/publicdomain/zero/1.0/',sha256='1'*64));db.commit()
    assert client.get('/api/foods/1').json()['photos']==[]
    assert client.get('/media/food/unknown.jpg').status_code==404
    monkeypatch.setattr(settings,'demo_data',True)
    assert client.get('/media/food/unknown.jpg').status_code==404
    monkeypatch.setattr(settings,'allow_unreviewed_media',True)
    assert client.get('/media/food/unknown.jpg').status_code==200
    monkeypatch.setattr(settings,'demo_data',False)
    assert client.get('/media/food/unknown.jpg').status_code==404
    with Session(engine) as db:
        row=db.query(FoodPhoto).one();row.source_review={'publication_rights':'confirmed'};db.commit()
    assert client.get('/media/food/unknown.jpg').status_code==200

def test_convenience_direct_file_needs_rights(environment,monkeypatch):
    client,engine,tmp=environment
    root=tmp/'convenience';(root/'media').mkdir(parents=True);(root/'media/combo.jpg').write_bytes(image())
    monkeypatch.setattr(convenience_preview,'ROOT',root)
    monkeypatch.setattr(convenience_preview,'load_catalog',lambda:None)
    with Session(engine) as db:
        db.add(Combination(combination_id=1,name='Idea',description='',steps=[],caution='',catalog_data={'photos':[{'file':'combo.jpg','reuse_status':'unconfirmed'}]}));db.commit()
    assert client.get('/media/convenience/combo.jpg').status_code==404
    with Session(engine) as db:
        row=db.get(Combination,1);row.catalog_data={'photos':[{'file':'combo.jpg','publication_rights':'confirmed','reuse_status':'approved','source_url':'https://example.com/photo','author':'Photographer','license':'CC0','license_url':'https://creativecommons.org/publicdomain/zero/1.0/'}]};db.commit()
    assert client.get('/media/convenience/combo.jpg').status_code==200

def test_combo_and_products_explain_reference_scope(environment):
    client,engine,_=environment
    with Session(engine) as db:
        db.add(Combination(combination_id=1,name='Idea',description='',steps=['Mix'],steps_en=['Mix'],caution=''));db.commit()
    row=client.get('/api/combinations').json()[0]
    assert row['cooking_tested'] is False and row['content_type']=='preparation_idea'
    assert '제품 표시' in row['caution'] and 'package' in row['caution_en']
    value=ingredient_information('','',{'ingredients_status':'missing'})
    assert value['allergen_assessment']=='not_determined'
    assert '포장' in value['ingredients'] and 'package' in value['ingredients_en']

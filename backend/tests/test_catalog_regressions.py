"""도감 목록과 원본 편의점 조합 ID의 동작을 검증합니다."""
import json

from sqlalchemy import event,select
from sqlalchemy.orm import Session
from app.apply_food_category_review import apply_review
from app.config import settings
from app.models import Food
from app.entities import Combination,SavedCombination
from app import convenience_preview
from test_workflows import environment,account

def test_food_page_query_count_is_bounded(environment):
    client,engine,_=environment
    with Session(engine) as db:
        for ident in range(2,101):
            db.add(Food(food_id=ident,name_ko=f'음식{ident}',name_en=f'Food {ident}',description_ko='설명',description_en='Description',category='rice',spice_level=1,eating_guide_ko='',eating_guide_en='',ingredient_summary_ko=[],ingredient_summary_en=[],verified=True,is_demo=False))
        db.commit()
    queries=[]
    def record(conn,cursor,statement,*args):
        if statement.lstrip().upper().startswith('SELECT'):queries.append(statement)
    event.listen(engine,'before_cursor_execute',record)
    try:response=client.get('/api/foods?size=100')
    finally:event.remove(engine,'before_cursor_execute',record)
    assert response.status_code==200,response.text
    assert len(response.json()['items'])==100
    assert len(queries)<=7,len(queries)
    assert len(response.json()['items'][0]['related_foods'])==3


def test_reviewed_food_category_is_used_by_detail_and_filter(environment):
    client, engine, tmp = environment
    changes = [{'food_id': 2, 'name_ko': '갈비찜', 'before': 'other', 'category': 'grill'}]
    backup = tmp / 'food-category-before.json'
    with Session(engine) as db, db.begin():
        db.add(Food(food_id=2, name_ko='갈비찜', name_en='Braised ribs',
                    description_ko='고기를 양념에 익힌 음식입니다.', description_en='Braised meat.',
                    category='other', spice_level=1, eating_guide_ko='', eating_guide_en='',
                    ingredient_summary_ko=[], ingredient_summary_en=[], verified=True, is_demo=False))
    with Session(engine) as db, db.begin():
        assert apply_review(db, changes)['ready'] == 1
        assert db.get(Food, 2).category == 'other'
        assert apply_review(db, changes, backup=backup)['ready'] == 1
    with Session(engine) as db, db.begin():
        assert apply_review(db, changes, backup=backup)['already_applied'] == 1
    assert json.loads(backup.read_text(encoding='utf8')) == changes
    assert client.get('/api/foods/2').json()['category'] == 'grill'
    assert [row['food_id'] for row in client.get('/api/foods?category=grill').json()['items']] == [2]
    assert client.get('/api/foods?category=other').json()['items'] == []
    assert client.get('/api/foods?category=meat').status_code == 422


def test_database_combo_save_list_delete_use_same_public_id(environment,monkeypatch):
    client,engine,_=environment
    with Session(engine) as db:
        db.add(Combination(combination_id=1,name='Legacy',description='',steps=[],caution=''))
        db.add(Combination(combination_id=22,source_combination_id=1,catalog_data={},name='Source',description='',steps=[],caution=''));db.commit()
    monkeypatch.setattr(settings,'demo_data',True)
    monkeypatch.setattr(convenience_preview,'database_ready',lambda db:True)
    monkeypatch.setattr(convenience_preview,'load_catalog',lambda:({},[{'combination_id':1}]))
    headers,_=account(client)
    path='/api/users/me/combinations/1'
    assert client.put(path).status_code==401
    for _ in range(2):assert client.put(path,headers=headers).status_code==204
    with Session(engine) as db:assert list(db.scalars(select(SavedCombination.combination_id)))==[22]
    rows=client.get('/api/users/me/combinations',headers=headers).json()
    assert rows[0]['combination_id']==1 and rows[0]['name']=='Source'
    assert client.delete(path,headers=headers).status_code==204
    assert client.get('/api/users/me/combinations',headers=headers).json()==[]
    assert client.put('/api/users/me/combinations/999',headers=headers).status_code==404

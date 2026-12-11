"""목록 일괄 조회와 원본 조합 ID의 저장·조회·삭제를 검증합니다."""
from sqlalchemy import event,select
from sqlalchemy.orm import Session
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

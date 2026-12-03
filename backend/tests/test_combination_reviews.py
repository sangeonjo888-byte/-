"""조합별 소유권·공개 범위·ID 연결과 평가 검증을 확인합니다."""
from sqlalchemy.orm import Session
from app.entities import Combination,CombinationReview
from app.config import settings
from app import convenience_preview
from test_workflows import environment,account

def test_combo_review_ownership_and_visibility(environment):
 client,engine,_=environment
 with Session(engine) as db:
  db.add(Combination(combination_id=1,name='Test combo',description='',steps=[],caution=''));db.commit()
 root='/api/combinations/1'
 assert client.get(root+'/reviews').json()==[]
 assert client.put(root+'/reviews/mine',json={'rating':4,'memo':'Nice'}).status_code==401
 a,_=account(client);b,_=account(client,'b@example.com')
 for payload in [{'rating':0,'memo':'No'},{'rating':6,'memo':'No'},{'rating':4,'memo':'   '}]:
  assert client.put(root+'/reviews/mine',headers=a,json=payload).status_code==422
 row=client.put(root+'/reviews/mine',headers=a,json={'rating':4,'memo':' Nice ','public':True}).json()
 assert row['memo']=='Nice'
 assert client.get(root+'/reviews').json()[0]['nickname']=='a'
 assert client.get(root+'/reviews/mine',headers=b).json() is None
 assert client.delete(root+'/reviews/mine',headers=b).status_code==204
 assert len(client.get(root+'/reviews').json())==1
 updated=client.put(root+'/reviews/mine',headers=a,json={'rating':5,'memo':'Private','public':False}).json()
 assert updated['review_id']==row['review_id']
 assert client.get(root+'/reviews').json()==[]
 assert client.get(root+'/reviews/mine',headers=a).json()['memo']=='Private'
 assert client.delete(root+'/reviews/mine',headers=a).status_code==204
 assert client.get(root+'/reviews/mine',headers=a).json() is None
 assert client.get('/api/combinations/9999/reviews').status_code==404

def test_preview_review_ids_cannot_point_at_legacy_combos(environment,monkeypatch):
 client,engine,_=environment
 with Session(engine) as db:
  db.add(Combination(combination_id=1,name='Legacy',description='',steps=[],caution=''))
  db.add(Combination(combination_id=22,source_combination_id=1,name='Actual source recipe',description='',steps=[],caution=''));db.commit()
 monkeypatch.setattr(settings,'demo_data',True)
 monkeypatch.setattr(convenience_preview,'load_catalog',lambda:({},[{'combination_id':1}]))
 a,_=account(client)
 assert client.put('/api/combinations/1/reviews/mine',headers=a,json={'rating':5,'memo':'Correct combo'}).status_code==200
 with Session(engine) as db:assert db.query(CombinationReview).one().combination_id==22

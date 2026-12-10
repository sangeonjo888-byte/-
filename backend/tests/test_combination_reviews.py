"""조합별 소유권·공개 범위·ID 연결과 평가 검증을 확인합니다."""
from sqlalchemy.orm import Session
from app.entities import Combination,CombinationReview
from app.config import settings
from app import convenience_preview
from test_workflows import environment,account,image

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
 first=client.get(root+'/reviews?page=1&size=1').json()
 assert first['items'][0]['review_id']==row['review_id']
 assert first['total']==1
 assert client.get(root+'/reviews?page=2&size=1').json()=={'items':[],'total':1,'page':2,'size':1}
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


def test_combination_review_photo_survives_trash_restore(environment):
    client, engine, _ = environment
    with Session(engine) as db:
        db.add(Combination(combination_id=1, name='Test combo', description='', steps=[], caution=''))
        db.commit()
    headers, _ = account(client)
    root = '/api/combinations/1/reviews'
    saved = client.put(root+'/mine/photo', headers=headers, data={'rating': 4, 'memo': 'With photo'},
                       files={'image_file': ('meal.jpg', image(), 'image/jpeg')})
    assert saved.status_code == 200
    review = saved.json()
    photo = client.get(review['photo_url'])
    assert photo.status_code == 200 and photo.headers['content-type'] == 'image/jpeg'
    assert client.get(root).json()[0]['photo_url'] == review['photo_url']
    invalid = client.put(root+'/mine/photo', headers=headers, data={'rating': 3, 'memo': 'Invalid'},
                         files={'image_file': ('bad.jpg', b'invalid', 'image/jpeg')})
    assert invalid.status_code == 422
    assert client.get(root+'/mine', headers=headers).json() == review

    trash = '/api/users/me/review-trash'
    moved = client.post(trash, headers=headers, json={'kind': 'combinations', 'ids': [review['review_id']]})
    assert moved.status_code == 200
    assert client.get(review['photo_url']).status_code == 404
    assert client.post(trash+'/restore', headers=headers, json={'ids': moved.json()['ids']}).status_code == 204
    restored = client.get(root+'/mine', headers=headers).json()
    assert client.get(restored['photo_url']).content == photo.content

    removed = client.put(root+'/mine', headers=headers, json={'rating': 4, 'memo': 'Without photo',
                                                             'photo_action': 'remove'})
    assert removed.status_code == 200 and removed.json()['photo_url'] is None
    assert client.get(restored['photo_url']).status_code == 404

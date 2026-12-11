"""리뷰 휴지통과 편의점 후기 사진을 격리 데이터베이스에서 확인합니다."""
from sqlalchemy.orm import Session

from app.entities import Combination, CombinationReview, Review
from test_workflows import account, environment, image


def test_food_review_can_move_to_trash_and_restore(environment):
    client, engine, _ = environment
    headers, _ = account(client)
    response = client.put('/api/foods/1/review', headers=headers,
                          json={'rating': 5, 'memo': '좋았어요', 'public': True})
    assert response.status_code == 200, response.text
    review_id = response.json()['review_id']

    moved = client.post('/api/users/me/review-trash', headers=headers,
                        json={'kind': 'food', 'ids': [review_id]})
    assert moved.status_code == 200, moved.text
    assert client.get('/api/users/me/reviews', headers=headers).json() == []
    assert len(client.get('/api/users/me/review-trash', headers=headers).json()) == 1

    restored = client.post('/api/users/me/review-trash/restore', headers=headers,
                           json={'ids': moved.json()['ids']})
    assert restored.status_code == 204
    assert client.get('/api/foods/1/review', headers=headers).json()['memo'] == '좋았어요'
    with Session(engine) as db:
        assert db.query(Review).one().review_id == review_id


def test_combination_review_photo_survives_trash_restore(environment):
    client, engine, _ = environment
    headers, _ = account(client)
    with Session(engine) as db:
        db.add(Combination(combination_id=1, name='테스트 조합', description='', steps=[], caution=''))
        db.commit()

    saved = client.put('/api/combinations/1/reviews/mine/photo', headers=headers,
                       data={'rating': '5', 'memo': '맛있어요', 'public': 'true'},
                       files={'image_file': ('review.jpg', image(), 'image/jpeg')})
    assert saved.status_code == 200, saved.text
    review_id = saved.json()['review_id']
    photo_url = saved.json()['photo_url']
    assert photo_url and client.get(photo_url).status_code == 200

    moved = client.post('/api/users/me/review-trash', headers=headers,
                        json={'kind': 'combinations', 'ids': [review_id]})
    assert moved.status_code == 200, moved.text
    restored = client.post('/api/users/me/review-trash/restore', headers=headers,
                           json={'ids': moved.json()['ids']})
    assert restored.status_code == 204
    review = client.get('/api/combinations/1/reviews/mine', headers=headers).json()
    assert review['memo'] == '맛있어요'
    assert client.get(review['photo_url']).status_code == 200

    removed = client.put('/api/combinations/1/reviews/mine', headers=headers,
                         json={'rating': 5, 'memo': '맛있어요', 'public': True, 'photo_action': 'remove'})
    assert removed.status_code == 200, removed.text
    assert removed.json()['photo_url'] is None
    with Session(engine) as db:
        assert db.query(CombinationReview).one().photo_key is None

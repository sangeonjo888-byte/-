"""후기 신고의 로그인, 공개 범위, 중복 방지와 저장 동작을 확인합니다."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.entities import ReviewReport
from test_workflows import account, environment


def test_review_report_visibility_and_uniqueness(environment):
    client, engine, _ = environment
    author, _ = account(client, 'author@example.test')
    reporter, member = account(client, 'reporter@example.test')
    review = client.put('/api/foods/1/review', headers=author,
                        json={'rating': 4, 'memo': '테스트 후기', 'public': True})
    assert review.status_code == 200, review.text
    review_id = review.json()['review_id']
    url = f'/api/reviews/{review_id}/reports'

    assert client.post(url, json={'reason':'spam'}).status_code == 401
    assert client.post(url, headers=author, json={'reason':'spam'}).status_code == 403
    assert client.post(url, headers=reporter, json={'reason':'invalid'}).status_code == 422
    assert client.post(url, headers=reporter, json={'reason':'spam','details':'x'*301}).status_code == 422

    created = client.post(url, headers=reporter, json={'reason':'privacy','details':' 설명 '})
    assert created.status_code == 201, created.text
    assert created.json()['status'] == 'pending'
    repeated = client.post(url, headers=reporter, json={'reason':'spam'})
    assert repeated.status_code == 409
    assert repeated.json()['error_code'] == 'REVIEW_ALREADY_REPORTED'
    with Session(engine) as db:
        row = db.scalar(select(ReviewReport))
        assert (row.user_id, row.review_id, row.reason, row.details) == (
            member['user']['user_id'], review_id, 'privacy', '설명'
        )

    client.put('/api/foods/1/review', headers=author,
               json={'rating': 4,'memo': '비공개 후기','public': False})
    assert client.post(url, headers=reporter, json={'reason':'spam'}).status_code == 404
    assert client.delete(f'/api/reviews/{review_id}', headers=author).status_code == 204
    with Session(engine) as db:
        assert db.scalar(select(ReviewReport)) is None

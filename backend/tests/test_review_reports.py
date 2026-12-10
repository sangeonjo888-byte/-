"""후기 신고의 로그인, 공개 범위, 중복 방지와 저장 동작을 확인합니다."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.entities import ReviewReport
from app.models import Food
from app.review_evidence import report_evidence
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
        details, evidence = report_evidence(row.details)
        assert (row.user_id, row.review_id, row.reason, details) == (
            member['user']['user_id'], review_id, 'privacy', '설명'
        )
        assert evidence['memo'] == '테스트 후기'

    client.put('/api/foods/1/review', headers=author,
               json={'rating': 4,'memo': '비공개 후기','public': False})
    assert client.post(url, headers=reporter, json={'reason':'spam'}).status_code == 404
    assert client.delete(f'/api/reviews/{review_id}', headers=author).status_code == 204
    assert client.get('/api/foods/1/review', headers=author).json() is None
    with Session(engine) as db:
        report = db.scalar(select(ReviewReport))
        assert report is not None and report_evidence(report.details)[1]['memo'] == '테스트 후기'


def test_review_report_reasons_work_across_foods_from_one_author(environment):
    client, engine, _ = environment
    author, _ = account(client, 'author@example.test')
    reporter, _ = account(client, 'reporter@example.test')
    reasons = ('profanity', 'sexual_harassment', 'family_insult', 'spam', 'malicious_off_topic')
    with Session(engine) as db:
        for food_id in range(2, len(reasons) + 1):
            db.add(Food(food_id=food_id, name_ko=f'시험 음식 {food_id}', name_en=f'Test dish {food_id}',
                        category='rice', description_ko='', description_en='', eating_guide_ko='',
                        eating_guide_en='', ingredient_summary_ko=[], ingredient_summary_en=[],
                        verified=True, is_demo=False))
        db.commit()

    expected = {}
    for food_id, reason in enumerate(reasons, 1):
        review = client.put(f'/api/foods/{food_id}/review', headers=author,
                            json={'rating': 2, 'memo': '신고 접수 확인용 후기', 'public': True})
        assert review.status_code == 200, review.text
        review_id = review.json()['review_id']
        url = f'/api/reviews/{review_id}/reports'
        assert client.post(url, headers=reporter, json={'reason': ''}).status_code == 422
        response = client.post(url, headers=reporter, json={'reason': reason})
        assert response.status_code == 201, response.text
        assert response.json()['status'] == 'pending'
        expected[review_id] = reason

    with Session(engine) as db:
        reports = db.execute(select(ReviewReport.review_id, ReviewReport.reason)).all()
        assert dict(reports) == expected

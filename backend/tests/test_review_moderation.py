"""신고 검토의 권한과 숨김 및 계정 제한의 실제 효과를 검증합니다."""
from sqlalchemy.orm import Session

from app.config import settings
from app.entities import Review, User
from app.models import Food
from test_workflows import account, environment, image


QUEUE = '/api/moderation/review-accounts'
PUBLIC_REVIEW = {'rating': 2, 'memo': '공개 후기 검증', 'public': True}


def test_review_moderation_groups_reports_and_controls_visibility(environment, monkeypatch):
    client, engine, _ = environment
    author, member = account(client, 'author@example.test')
    reporter, _ = account(client, 'reporter@example.test')
    another, _ = account(client, 'second-reporter@example.test')
    staff, operator = account(client, 'operator@example.test')
    user_id = member['user']['user_id']
    monkeypatch.setattr(settings, 'review_moderator_user_ids', [operator['user']['user_id']])
    with Session(engine) as db:
        db.add(Food(food_id=2, name_ko='김밥', name_en='Gimbap', category='rice',
                    description_ko='', description_en='', eating_guide_ko='', eating_guide_en='',
                    ingredient_summary_ko=[], ingredient_summary_en=[], verified=True, is_demo=False))
        db.commit()

    first = client.put('/api/foods/1/review', headers=author, json=PUBLIC_REVIEW).json()['review_id']
    second = client.put('/api/foods/2/review', headers=author, json=PUBLIC_REVIEW).json()['review_id']
    photo_url = f'/api/reviews/{first}/photo'
    assert client.post(photo_url, headers=author, files={'image_file': ('photo.jpg', image())}).status_code == 200
    assert client.get(photo_url).status_code == 200

    for identifier, token, reason in ((first, reporter, 'malicious_off_topic'), (first, another, 'spam'),
                                       (second, reporter, 'profanity')):
        report = client.post(f'/api/reviews/{identifier}/reports', headers=token, json={'reason': reason})
        assert report.status_code == 201

    detail = f'{QUEUE}/{user_id}/reviews'
    decision = f'/api/moderation/reviews/{first}/decision'
    assert client.get(QUEUE).status_code == 401
    assert client.get(QUEUE, headers=reporter).status_code == 403
    assert client.get(detail, headers=reporter).status_code == 403
    assert client.post(decision, headers=reporter, json={'decision': 'hide'}).status_code == 403
    assert client.get('/api/foods/1/reviews').json()[0]['review_id'] == first

    queue = client.get(QUEUE, headers=staff)
    assert queue.headers['cache-control'] == 'no-store'
    assert queue.json()['items'] == [{
        'user_id': user_id, 'nickname': member['user']['nickname'], 'report_count': 3,
        'pending_reviews': 2, 'hidden_reviews': 0, 'publication_restricted': False,
    }]
    items = client.get(detail, headers=staff).json()['items']
    assert {row['review_id'] for row in items} == {first, second}
    assert {r['reason'] for row in items if row['review_id'] == first for r in row['reports']} == {
        'malicious_off_topic', 'spam',
    }
    assert all('user_id' not in r for row in items for r in row['reports'])

    assert client.post(decision, headers=staff, json={'decision': 'hide'}).json()['status'] == 'hidden'
    assert client.post(decision, headers=staff, json={'decision': 'dismiss'}).status_code == 409
    assert client.get('/api/foods/1/reviews').json() == []
    assert client.get(photo_url).status_code == 401
    assert client.get(photo_url, headers=author).status_code == 200
    assert client.put('/api/foods/1/review', headers=author, json=PUBLIC_REVIEW).json()['error_code'] == 'REVIEW_HIDDEN'
    assert client.post(f'/api/moderation/reviews/{second}/decision', headers=staff,
                       json={'decision': 'dismiss'}).json()['status'] == 'dismissed'
    assert client.get('/api/foods/2/reviews').json()[0]['review_id'] == second
    assert client.post(decision, headers=staff, json={'decision': 'restore'}).json()['status'] == 'restored'
    assert client.get('/api/foods/1/reviews').json() == []
    choice_required = client.put('/api/foods/1/review', headers=author, json=PUBLIC_REVIEW)
    assert choice_required.status_code == 409
    assert choice_required.json()['error_code'] == 'REVIEW_PHOTO_CHOICE_REQUIRED'
    republish = {**PUBLIC_REVIEW, 'photo_action': 'publish'}
    assert client.put('/api/foods/1/review', headers=author, json=republish).status_code == 200


def test_public_review_restriction_survives_removing_reported_review(environment, monkeypatch):
    client, _, _ = environment
    author, member = account(client, 'author@example.test')
    reporter, _ = account(client, 'reporter@example.test')
    staff, operator = account(client, 'operator@example.test')
    user_id = member['user']['user_id']
    path = f'{QUEUE}/{user_id}/publication'
    monkeypatch.setattr(settings, 'review_moderator_user_ids', [operator['user']['user_id']])

    assert client.put(path, headers=reporter, json={'restricted': True}).status_code == 403
    assert client.put(path, headers=staff, json={'restricted': True}).status_code == 404
    created = client.put('/api/foods/1/review', headers=author, json=PUBLIC_REVIEW)
    review_id = created.json()['review_id']
    assert client.post(f'/api/reviews/{review_id}/reports', headers=reporter, json={'reason': 'spam'}).status_code == 201
    assert client.put(path, headers=staff, json={'restricted': True}).json()['publication_restricted'] is True
    assert client.delete(f'/api/reviews/{review_id}', headers=author).status_code == 204
    result = client.put('/api/foods/1/review', headers=author, json=PUBLIC_REVIEW)
    assert result.status_code == 403 and result.json()['error_code'] == 'REVIEW_PUBLICATION_RESTRICTED'
    queue = client.get(QUEUE, headers=staff).json()['items']
    assert queue[0]['user_id'] == user_id and queue[0]['report_count'] == 1 and queue[0]['publication_restricted']
    assert client.put('/api/foods/1/review', headers=author, json={**PUBLIC_REVIEW, 'public': False}).status_code == 200
    assert client.put(path, headers=staff, json={'restricted': False}).json()['publication_restricted'] is False
    assert client.put('/api/foods/1/review', headers=author, json=PUBLIC_REVIEW).status_code == 200


def test_report_evidence_and_hidden_state_survive_review_deletion_and_reporter_withdrawal(environment, monkeypatch):
    client, _, _ = environment
    author, member = account(client, 'author@example.test')
    reporter, _ = account(client, 'reporter@example.test')
    staff, operator = account(client, 'operator@example.test')
    monkeypatch.setattr(settings, 'review_moderator_user_ids', [operator['user']['user_id']])
    posted = client.put('/api/foods/1/review', headers=author, json=PUBLIC_REVIEW).json()
    review_id = posted['review_id']
    user_id = member['user']['user_id']
    detail = f'{QUEUE}/{user_id}/reviews'
    decision = f'/api/moderation/reviews/{review_id}/decision'
    files = {'image_file': ('photo.jpg', image())}
    assert client.post(f'/api/reviews/{review_id}/photo', headers=author, files=files).status_code == 200
    published_photo = client.get(f'/api/reviews/{review_id}/photo').content
    response = client.post(f'/api/reviews/{review_id}/reports', headers=reporter, json={'reason': 'spam'})
    report_id = response.json()['report_id']
    photo_url = f'/api/moderation/report-photos/{report_id}'
    assert client.get(photo_url, headers=reporter).status_code == 403
    assert client.put('/api/foods/1/review', headers=author,
                      json={**PUBLIC_REVIEW, 'memo': '새 비공개 메모', 'public': False}).status_code == 200
    row = client.get(detail, headers=staff).json()['items'][0]
    assert row['memo'] is None and row['rating'] is None
    assert row['reports'][0]['evidence']['memo'] == PUBLIC_REVIEW['memo']
    assert client.post(decision, headers=staff, json={'decision': 'hide'}).status_code == 200

    assert client.post('/api/auth/me/withdraw', headers=reporter, json={'email': 'reporter@example.test'}).status_code == 204
    assert client.put('/api/foods/1/review', headers=author, json=PUBLIC_REVIEW).status_code == 403
    assert client.delete(f'/api/reviews/{review_id}', headers=author).status_code == 204
    assert client.get('/api/users/me/reviews', headers=author).json() == []
    assert client.put('/api/foods/1/review', headers=author, json=PUBLIC_REVIEW).status_code == 403
    assert client.get(photo_url, headers=staff).content == published_photo
    assert client.get(detail, headers=staff).json()['items'][0]['deleted'] is True

    assert client.post(decision, headers=staff, json={'decision': 'restore'}).status_code == 200
    assert client.put('/api/foods/1/review', headers=author, json=PUBLIC_REVIEW).status_code == 200


def test_restricted_public_review_cannot_publish_replacement_photo(environment, monkeypatch):
    client, _, _ = environment
    author, member = account(client, 'author@example.test')
    reporter, _ = account(client, 'reporter@example.test')
    staff, operator = account(client, 'operator@example.test')
    monkeypatch.setattr(settings, 'review_moderator_user_ids', [operator['user']['user_id']])
    review_id = client.put('/api/foods/1/review', headers=author, json=PUBLIC_REVIEW).json()['review_id']
    assert client.post(f'/api/reviews/{review_id}/reports', headers=reporter, json={'reason': 'spam'}).status_code == 201
    url = f'{QUEUE}/{member["user"]["user_id"]}/publication'
    assert client.put(url, headers=staff, json={'restricted': True}).status_code == 200
    photo_url = f'/api/reviews/{review_id}/photo'
    files = {'image_file': ('photo.jpg', image())}
    response = client.post(photo_url, headers=author, files=files)
    assert response.status_code == 403 and response.json()['error_code'] == 'REVIEW_PUBLICATION_RESTRICTED'
    assert client.put('/api/foods/1/review', headers=author, json={**PUBLIC_REVIEW, 'public': False}).status_code == 200
    assert client.post(photo_url, headers=author, files=files).status_code == 200


def test_changed_review_can_be_reported_after_decision_and_pages_keep_report_status(environment, monkeypatch):
    client, engine, _ = environment
    author, _ = account(client, 'author@example.test')
    reporter, _ = account(client, 'reporter@example.test')
    staff, operator = account(client, 'operator@example.test')
    monkeypatch.setattr(settings, 'review_moderator_user_ids', [operator['user']['user_id']])
    with Session(engine) as db:
        for index in range(16):
            user = User(email=f'fixture-{index}@example.test', nickname=f'fixture-{index}')
            db.add(user)
            db.flush()
            db.add(Review(user_id=user.user_id, food_id=1, rating=3, memo='페이지 시험', public=True))
        db.commit()

    path = '/api/foods/1/review'
    created = client.put(path, headers=author, json={'memo': '글만 쓴 후기', 'public': True})
    assert created.status_code == 200 and created.json()['rating'] is None
    assert client.put(path, headers=author, json={'memo': '   ', 'public': True}).status_code == 422
    review_id = created.json()['review_id']
    report = f'/api/reviews/{review_id}/reports'
    first_page = '/api/foods/1/reviews?page=1&size=15'
    assert client.post(report, headers=reporter, json={'reason': 'spam'}).status_code == 201
    first = client.get(first_page, headers=reporter).json()
    second = client.get('/api/foods/1/reviews?page=2&size=15').json()
    assert first['total'] == second['total'] == 17
    assert len(first['items']) == 15 and len(second['items']) == 2
    assert not {r['review_id'] for r in first['items']} & {r['review_id'] for r in second['items']}
    assert next(r for r in first['items'] if r['review_id'] == review_id)['reported']
    assert isinstance(client.get('/api/foods/1/reviews').json(), list)
    decision = f'/api/moderation/reviews/{review_id}/decision'
    assert client.post(decision, headers=staff, json={'decision': 'dismiss'}).status_code == 200
    assert client.post(report, headers=reporter, json={'reason': 'spam'}).status_code == 409
    assert client.put(path, headers=author, json={'rating': 2, 'memo': '새 본문', 'public': True}).status_code == 200
    changed = client.get(first_page, headers=reporter).json()['items']
    assert not next(r for r in changed if r['review_id'] == review_id)['reported']
    assert client.post(report, headers=reporter, json={'reason': 'profanity'}).status_code == 201

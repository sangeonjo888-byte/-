"""사용자별 접근 권한과 닉네임 충돌, 댓글 연결을 실제 API로 검증합니다."""
from concurrent.futures import ThreadPoolExecutor

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.entities import CommunityComment
from test_workflows import environment, account


def test_community_and_food_comments(environment):
    client, engine, _ = environment
    assert client.get('/api/community/posts').status_code == 401
    assert client.get('/api/foods/1/comments').status_code == 401
    a, _ = account(client)
    b, _ = account(client, 'b@example.com')
    assert client.post('/api/community/posts', headers=a, json={'title': ' ', 'body': 'body'}).status_code == 422
    post = client.post('/api/community/posts', headers=a, json={'title': 'My food tip', 'body': 'Try adding egg.'})
    assert post.status_code == 201, post.text
    post_id = post.json()['post_id']
    path = f'/api/community/posts/{post_id}'
    assert client.put(path, headers=b, json={'title': 'Other', 'body': 'Changed'}).status_code == 403
    assert client.delete(path, headers=b).status_code == 403
    reply = client.post(path + '/comments', headers=b, json={'body': 'Thanks!'})
    assert reply.status_code == 201, reply.text
    comment_id = reply.json()['comment_id']
    assert client.get(path, headers=a).json()['comment_count'] == 1
    assert client.delete(f'/api/community/comments/{comment_id}', headers=a).status_code == 403
    assert client.put(f'/api/community/comments/{comment_id}', headers=b, json={'body': 'Thank you!'}).status_code == 200
    for i in range(3):
        assert client.post('/api/foods/1/comments', headers=a, json={'body': f'Food comment {i}'}).status_code == 201
    first = client.get('/api/foods/1/comments?size=2', headers=a).json()
    second = client.get('/api/foods/1/comments', headers=a, params={'size': 2, 'before': first['next_cursor']}).json()
    assert len(first['items']) == 2 and len(second['items']) == 1
    assert not set(x['comment_id'] for x in first['items']) & set(x['comment_id'] for x in second['items'])
    assert client.get(path + '/comments', headers=a).json()['items'][0]['body'] == 'Thank you!'
    assert client.post('/api/foods/99999/comments', headers=a, json={'body': 'Invalid food'}).status_code == 404
    assert client.put('/api/auth/me/nickname', headers=b, json={'nickname': 'New nickname'}).status_code == 200
    assert client.get(path + '/comments', headers=a).json()['items'][0]['nickname'] == 'New nickname'
    assert client.delete(path, headers=a).status_code == 204
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(CommunityComment).where(CommunityComment.post_id == post_id)) == 0
        assert db.scalar(select(func.count()).select_from(CommunityComment).where(CommunityComment.food_id == 1)) == 3


def test_first_login_and_duplicate_nicknames(environment):
    client, _, _ = environment
    a, _ = account(client)
    client.post('/api/auth/register', json={'email': 'new@example.com', 'password': 'a-safe-test-password', 'nickname': 'a'})
    session = client.post('/api/auth/login', json={'email': 'new@example.com', 'password': 'a-safe-test-password'}).json()
    assert session['user']['nickname_configured'] is False
    b = {'Authorization': 'Bearer ' + session['access_token']}
    assert client.post('/api/community/posts', headers=b, json={'title': 'blocked', 'body': 'blocked'}).status_code == 403
    assert client.post('/api/foods/1/comments', headers=b, json={'body': 'blocked'}).status_code == 403
    duplicate = client.put('/api/auth/me/nickname', headers=b, json={'nickname': ' Ａ '})
    assert duplicate.status_code == 409
    assert duplicate.json()['message'] == '닉네임 중복입니다'
    assert client.get('/api/auth/me', headers=b).json()['nickname_configured'] is False
    unique = client.put('/api/auth/me/nickname', headers=b, json={'nickname': 'New food lover'})
    assert unique.status_code == 200 and unique.json()['nickname_configured'] is True
    assert client.put('/api/auth/me/nickname', headers=b, json={'nickname': 'New food lover'}).status_code == 200
    assert client.put('/api/auth/me/nickname', headers=b, json={'nickname': '  '}).status_code == 422
    assert client.post('/api/foods/1/comments', headers=b, json={'body': 'Allowed'}).status_code == 201
    def claim(headers):
        return client.put('/api/auth/me/nickname', headers=headers, json={'nickname': 'Same name'}).status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(claim, [a, b]))
    assert sorted(results) == [200, 409]

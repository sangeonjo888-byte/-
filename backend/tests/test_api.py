from contextlib import contextmanager
from io import BytesIO
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.config import settings
from app import google_login
from app import search
from app.db import Base, get_session
from app.images import MAX_BYTES, sanitize_image
from app.main import app
from app.models import Food
from app.entities import FoodPhoto, FoodPhotoCutout


@pytest.fixture(autouse=True)
def default_crop_mix(monkeypatch):
    # 설치한 팀 모델의 배합 설정이 기본 크롭 분기의 테스트에 영향을 주지 않도록 합니다.
    monkeypatch.setattr(settings, 'food_auto_crop_mix', 0)


@pytest.fixture
def client(monkeypatch):
    engine = create_engine('sqlite://', connect_args={'check_same_thread': False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        for name, verified, demo in [('Bibimbap', True, False), ('Draft', False, False), ('Demo', False, True)]:
            session.add(Food(name_ko=name, name_en=name, description_ko='', description_en='', category='rice', spice_level=0, eating_guide_ko='', eating_guide_en='', ingredient_summary_ko=[], ingredient_summary_en=[], verified=verified, is_demo=demo))
        session.commit()
    def session_override():
        with Session(engine) as session:
            yield session
    app.dependency_overrides[get_session] = session_override
    monkeypatch.setattr(settings, 'demo_data', False)
    monkeypatch.setattr(settings, 'ai_enabled', False)
    monkeypatch.setattr(settings, 'rate_limit_enabled', False)
    monkeypatch.setattr(settings, 'catalog_source_media', False)
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    engine.dispose()


def photo(fmt='PNG'):
    output = BytesIO()
    image = Image.new('RGB', (16, 16), 'red')
    exif = Image.Exif()
    exif[270] = 'private metadata'
    image.save(output, format=fmt, exif=exif)
    return output.getvalue()


def test_food_search_crops_after_reading_exif_direction(client, monkeypatch):
    monkeypatch.setattr(search, 'validate_photo_input', lambda *args: None)
    output = BytesIO()
    picture = Image.new('RGB', (80, 40), 'red')
    picture.paste('blue', (40, 0, 80, 40))
    exif = Image.Exif()
    exif[274] = 6
    picture.save(output, format='JPEG', exif=exif)

    def inspect_crop(_foods, _photos, raw, _description):
        with Image.open(BytesIO(raw)) as cropped:
            assert cropped.size == (40, 40)
            assert cropped.getpixel((20, 20))[2] > 230
            assert not cropped.getexif()
        return []

    monkeypatch.setattr(search, 'rank_foods', inspect_crop)
    files = {'image_file': ('oriented.jpg', output.getvalue(), 'image/jpeg')}
    reply = client.post('/api/searches', files=files, data={'crop':'[0,0.5,1,1]'})
    assert reply.status_code == 201, reply.text
    assert reply.json()['photo_view'] == 'crop'
    for invalid in ('[0,0,1.1,1]', '[0,0,0.01,1]', '[false,0,1,1]', '[NaN,0,1,1]'):
        reply = client.post('/api/searches', files=files, data={'crop':invalid})
        assert reply.status_code == 422 and reply.json()['error_code'] == 'INVALID_CROP'


def test_catalog_privacy_filter_and_pagination(client):
    assert client.get('/api/foods').json()['total'] == 1
    assert client.get('/api/foods/2').status_code == 404
    assert client.get('/api/foods/3').status_code == 404
    assert client.get('/api/foods?q=bibim').json()['total'] == 1
    assert client.get('/api/foods?q=%').json()['total'] == 0
    assert client.get('/api/foods?page=2&size=1').json()['items'] == []
    settings.demo_data = True
    assert client.get('/api/foods').json()['total'] == 2


@pytest.mark.parametrize('index_ready', [False, True])
def test_photo_search_returns_without_building_missing_reference_index(client, tmp_path, monkeypatch, index_ready):
    public = tmp_path / 'public'
    public.mkdir()
    (public / 'bibimbap.jpg').write_bytes(photo('JPEG'))
    monkeypatch.setattr(settings, 'storage_dir', str(tmp_path))
    with contextmanager(app.dependency_overrides[get_session])() as session:
        session.add(FoodPhoto(food_id=1, storage_key='bibimbap.jpg', author='QA', license='CC0',
                              license_url='https://creativecommons.org/publicdomain/zero/1.0/',
                              source_url='https://example.org/bibimbap', sha256='c' * 64,
                              display_approved=True, split_type='reference',
                              source_review={'publication_rights': 'confirmed'}))
        session.commit()
    monkeypatch.setattr(search, 'ready_photo_index', lambda *_: object() if index_ready else None)
    monkeypatch.setattr(search, 'ready_label_index', lambda *_: object() if index_ready else None)
    builds = []

    def rank(_foods, photos, _image, _description):
        assert len(photos) == int(index_ready)
        assert not builds
        return [{'food_id': 1, 'score': 92, 'category': 'rice'}]

    monkeypatch.setattr(search, 'rank_foods', rank)
    monkeypatch.setattr(search, 'warm_photo_index', lambda entries, _labels, _encoder: builds.append(entries))
    result = client.post('/api/searches', files={'image_file': ('bibimbap.jpg', photo('JPEG'), 'image/jpeg')})
    assert result.status_code == 201, result.text
    assert result.json()['candidates'][0]['food_id'] == 1
    assert result.json().get('photo_index_warming', False) is not index_ready
    assert len(builds) == int(not index_ready)


def test_catalog_uses_next_approved_photo_if_file_is_missing(client, tmp_path, monkeypatch):
    monkeypatch.setattr(settings, 'storage_dir', str(tmp_path))
    approval = dict(food_id=1, author='test', license='CC0', source_review={'publication_rights':'confirmed'}, license_url='https://creativecommons.org/publicdomain/zero/1.0/', split_type='reference', display_approved=True)
    with contextmanager(app.dependency_overrides[get_session])() as session:
        session.add(FoodPhoto(**approval, storage_key='missing.jpg', source_url='https://example.org/first', sha256='1' * 64))
        session.add(FoodPhoto(**approval, storage_key='available.jpg', source_url='https://example.org/second', sha256='2' * 64))
        session.commit()
    assert client.get('/api/foods/1').json()['photos'] == []
    folder = tmp_path / 'public'
    folder.mkdir()
    (folder / 'available.jpg').write_bytes(photo('JPEG'))
    assert client.get('/api/foods/1').json()['photos'][0]['url'] == '/media/food/available.jpg'
    assert client.get('/media/food/available.jpg').status_code == 200


def test_catalog_source_mode_uses_database_url_and_checks_publication(client, tmp_path, monkeypatch):
    monkeypatch.setattr(settings, 'storage_dir', str(tmp_path))
    monkeypatch.setattr(settings, 'catalog_source_media', True)
    approval = dict(food_id=1, author='검증용', license='CC0',
                    source_review={'publication_rights': 'confirmed'},
                    license_url='https://creativecommons.org/publicdomain/zero/1.0/',
                    split_type='reference', display_approved=True)
    source = 'https://farm4.staticflickr.com/3816/test.jpg'
    with contextmanager(app.dependency_overrides[get_session])() as session:
        session.add(FoodPhoto(**{**approval, 'source_review': {}}, storage_key='unapproved.jpg',
                              source_url='https://farm4.staticflickr.com/3816/private.jpg', sha256='1' * 64))
        session.add(FoodPhoto(**approval, storage_key='unavailable.jpg',
                              source_url='https://example.org/source-page', sha256='2' * 64))
        session.add(FoodPhoto(**approval, storage_key='source.jpg', source_url=source, sha256='3' * 64))
        session.commit()

    public = tmp_path / 'public'
    public.mkdir()
    (public / 'unavailable.jpg').write_bytes(photo('JPEG'))
    detail = client.get('/api/foods/1').json()
    assert [row['url'] for row in detail['photos']] == ['/media/food/source.jpg']
    response = client.get('/media/food/source.jpg', follow_redirects=False)
    assert response.status_code == 307
    assert response.headers['Location'] == source
    assert response.headers['Referrer-Policy'] == 'no-referrer'
    assert client.get('/media/food/unavailable.jpg').status_code == 404
    assert client.get('/media/food/unapproved.jpg').status_code == 404


def test_catalog_serves_cutout_from_db_and_respects_original_photo_review(client, tmp_path, monkeypatch):
    monkeypatch.setattr(settings, 'storage_dir', str(tmp_path))
    monkeypatch.setattr(settings, 'catalog_source_media', True)
    output = BytesIO()
    Image.new('RGBA', (16, 16), (255, 0, 0, 128)).save(output, format='PNG')
    png = output.getvalue()
    with contextmanager(app.dependency_overrides[get_session])() as session:
        original = FoodPhoto(food_id=1, storage_key='cutout.jpg', author='QA', license='CC0',
                             license_url='https://creativecommons.org/publicdomain/zero/1.0/',
                             source_url='https://example.org/food-page', sha256='a' * 64,
                             source_review={'publication_rights': 'confirmed'}, display_approved=True,
                             split_type='reference')
        session.add(original)
        session.flush()
        image_id = original.image_id
        session.add(FoodPhotoCutout(image_id=image_id, source_sha256=original.sha256,
                                    sha256='b' * 64, width=16, height=16, png=png))
        session.commit()

    url = client.get('/api/foods/1').json()['photos'][0]['url']
    response = client.get(url)
    assert response.status_code == 200
    assert response.headers['content-type'] == 'image/png'
    assert response.content == png

    with contextmanager(app.dependency_overrides[get_session])() as session:
        session.get(FoodPhoto, image_id).display_approved = False
        session.commit()
    assert client.get('/api/foods/1').json()['photos'] == []
    assert client.get(url).status_code == 404

    with contextmanager(app.dependency_overrides[get_session])() as session:
        original = session.get(FoodPhoto, image_id)
        original.display_approved = True
        original.sha256 = 'd' * 64
        original.source_url = 'https://farm4.staticflickr.com/3816/replacement.jpg'
        session.commit()
    assert client.get('/api/foods/1').json()['photos'] == []
    assert client.get(url).status_code == 404


@pytest.fixture
def native_google_token(monkeypatch):
    import httpx
    from authlib.jose import JsonWebKey
    from app.entities import now
    key = JsonWebKey.generate_key('RSA', 2048, is_private=True)
    public = key.as_dict(is_private=False)
    original_client = httpx.Client

    def certificate_response(request):
        assert str(request.url) == 'https://www.googleapis.com/oauth2/v3/certs'
        return httpx.Response(200, json={'keys': [public]})

    monkeypatch.setattr(settings, 'google_client_id', 'native-web-client')
    monkeypatch.setattr(google_login.httpx, 'Client', lambda **kwargs: original_client(
        transport=httpx.MockTransport(certificate_response), **kwargs,
    ))

    def signed(**changes):
        timestamp = now()
        claims = {
            'iss': 'https://accounts.google.com', 'aud': 'native-web-client',
            'exp': timestamp + 300, 'iat': timestamp,
            'sub': 'native-user', 'email': 'native-user@gmail.com',
            'email_verified': True, 'name': '앱사용자',
        }
        claims.update(changes)
        return google_login.jwt.encode({'alg': 'RS256', 'kid': public['kid']}, claims, key).decode()
    return signed


def test_native_google_login_reuses_identity_and_issues_session(client, native_google_token):
    token = native_google_token()
    first = client.post('/api/auth/google/native', json={'id_token': token})
    assert first.status_code == 200
    result = first.json()
    auth = {'Authorization': 'Bearer ' + result['access_token']}
    assert client.get('/api/auth/me', headers=auth).json()['email'] == 'native-user@gmail.com'
    second = client.post('/api/auth/google/native', json={'id_token': token})
    assert second.status_code == 200
    assert second.json()['user']['user_id'] == result['user']['user_id']


@pytest.mark.parametrize('claims', [
    {'aud': 'wrong-client'},
    {'iss': 'https://untrusted.example'},
    {'exp': 1},
    {'email_verified': False},
    {'email': 'invalid-address'},
])
def test_native_google_rejects_invalid_claims(client, native_google_token, claims):
    response = client.post('/api/auth/google/native', json={'id_token': native_google_token(**claims)})
    assert response.status_code == 401
    assert response.json()['error_code'] == 'GOOGLE_TOKEN_INVALID'


def test_native_google_rejects_forged_signature(client, native_google_token):
    from authlib.jose import JsonWebKey
    token = native_google_token()
    header, payload, _ = token.split('.')
    other_key = JsonWebKey.generate_key('RSA', 2048, is_private=True)
    other = google_login.jwt.encode({'alg': 'RS256'}, {'sub': 'forged'}, other_key).decode()
    forged = header + '.' + payload + '.' + other.split('.')[2]
    response = client.post('/api/auth/google/native', json={'id_token': forged})
    assert response.status_code == 401


def test_google_login_issues_an_app_session_only_once(client, monkeypatch):
    monkeypatch.setattr(settings, 'google_client_id', 'test-client')
    monkeypatch.setattr(settings, 'google_client_secret', 'test-secret')
    monkeypatch.setattr(settings, 'google_redirect_uri', 'http://localhost:8000/auth/google/callback')
    monkeypatch.setattr(google_login, 'google_profile', lambda *_: {
        'sub': 'google-user-1', 'name': '테스트', 'email': 'kfood-demo@gmail.com', 'email_verified': True,
    })
    response = client.post('/api/auth/google/start')
    assert response.status_code == 200
    flow = response.json()
    start = client.get('/api/auth/google/authorize', params={'state': flow['state']}, follow_redirects=False)
    params = parse_qs(urlsplit(start.headers['location']).query)
    assert start.status_code == 307 and params['code_challenge_method'] == ['S256'] and params['nonce']

    poll_url = '/api/auth/google/status'
    proof = {'Authorization': 'Bearer ' + flow['proof']}
    callback = {'state': flow['state'], 'code': 'test-code'}
    assert client.get(poll_url, params={'state': flow['state']}).status_code == 400
    assert client.get('/api/auth/google/callback', params=callback).status_code == 400
    assert client.get('/auth/google/callback', params=callback).status_code == 200
    assert client.get(poll_url, params={'state': flow['state']}, headers=proof).json()['status'] == 'ready'
    once = client.post('/api/auth/google/complete', json={'state': flow['state'], 'proof': flow['proof']})
    assert once.status_code == 200
    result = once.json()
    assert result['user']['verified'] is True
    assert result['user']['nickname_configured'] is False
    auth = {'Authorization': 'Bearer ' + result['access_token']}
    assert client.get('/api/auth/me', headers=auth).json()['email'] == 'kfood-demo@gmail.com'
    before_setup = client.post('/api/challenge-records', headers=auth, data={'mission_id': 1},
                               files={'image_file': ('x.png', photo())})
    assert before_setup.status_code == 403 and before_setup.json()['error_code'] == 'NICKNAME_REQUIRED'
    assert client.put('/api/auth/me/nickname', json={'nickname': '별명'}).status_code == 401
    assert client.put('/api/auth/me/nickname', headers=auth, json={'nickname': '   '}).status_code == 422
    saved = client.put('/api/auth/me/nickname', headers=auth, json={'nickname': '  음식 탐험가  '})
    assert saved.json()['nickname'] == '음식 탐험가' and saved.json()['nickname_configured'] is True
    assert client.get('/api/auth/me', headers=auth).json()['nickname'] == '음식 탐험가'
    assert client.post('/api/auth/google/complete', json={'state': flow['state'], 'proof': flow['proof']}).status_code == 400


@pytest.mark.parametrize('url', ['/unknown', '/api/foods?page=0', '/api/foods/999'])
def test_error_contract(client, url):
    result = client.get(url)
    assert result.status_code in (404, 422)
    assert result.json()['request_id'] == result.headers['x-request-id']
    assert 'error_code' in result.json()


def test_search_validation_and_no_fake_result(client):
    assert client.post('/api/searches').status_code == 400
    assert client.post('/api/searches', data={'description': ' '}).status_code == 400
    assert client.post('/api/searches', data={'description': 'x' * 501}).status_code == 422
    unknown = client.post('/api/searches', data={'description': 'red rice cakes'})
    assert unknown.status_code == 422
    assert unknown.json()['error_code'] == 'FOOD_TEXT_NOT_RECOGNIZED'
    result = client.post('/api/searches', data={'description': 'Bibimbap'})
    assert result.status_code == 503
    assert result.json()['error_code'] == 'MODEL_UNAVAILABLE'
    assert client.post('/api/searches', files={'image_file': ('wrong.jpg', b'not an image', 'image/jpeg')}).status_code == 422
    assert client.post('/api/searches', files={'image_file': ('large.jpg', b'x' * (MAX_BYTES + 1))}).status_code == 413
    assert client.post('/api/searches', files={'image_file': ('photo.png', photo(), 'image/png')}).status_code == 503


def test_metadata_removed():
    raw = photo('JPEG')
    assert Image.open(BytesIO(raw)).getexif()
    cleaned = Image.open(BytesIO(sanitize_image(raw)))
    assert not cleaned.getexif()
    assert cleaned.size == (16, 16)


def test_readiness(client):
    assert client.get('/health/live').status_code == 200
    assert client.get('/health/ready').json()['ai_search'] == 'not_configured'



def test_suggested_crop_uses_oriented_photo_with_metadata_removed(client, monkeypatch, tmp_path):
    output = BytesIO()
    image = Image.new('RGB', (90, 45), 'red')
    exif = Image.Exif()
    exif[274], exif[270] = 6, 'private metadata'
    image.save(output, 'JPEG', exif=exif)
    model_path = tmp_path / 'u2netp.onnx'
    model_path.write_bytes(b'fixture')
    monkeypatch.setattr(settings, 'food_subject_model_path', '')
    monkeypatch.setattr(settings, 'ai_cache_dir', str(tmp_path))
    monkeypatch.setattr(search, 'load_subject_model', lambda path: path)

    def crop(oriented, model):
        from app.food_subject import FoodSubject
        assert oriented.size == (45, 90) and not oriented.getexif()
        assert model == str(model_path)
        return FoodSubject((.1, .2, .8, .9), Image.new('L', (4, 4)))

    monkeypatch.setattr(search, 'find_food_subject', crop)
    response = client.post('/api/searches/suggest-crop', files={'image_file': ('plate.jpg', output.getvalue(), 'image/jpeg')})
    assert response.status_code == 200 and response.json() == {'crop': [.1, .2, .8, .9]}
    monkeypatch.setattr(search, 'find_food_subject', lambda *_: None)
    response = client.post('/api/searches/suggest-crop', files={'image_file': ('plate.jpg', output.getvalue(), 'image/jpeg')})
    assert response.status_code == 200 and response.json() == {'crop': None}



@pytest.mark.parametrize('language', ['ko', 'en', 'ja', 'zh-CN', 'zh-TW', 'vi', 'th', 'id'])
def test_photo_search_accepts_each_app_language(client, monkeypatch, language):
    monkeypatch.setattr(search, 'rank_foods', lambda *args: [])
    response = client.post('/api/searches', data={'language': language},
                           files={'image_file': ('plate.png', photo(), 'image/png')})
    assert response.status_code == 201


@pytest.mark.parametrize(('mode', 'expected_sizes'), [
    ('auto', [(60, 60), (30, 30)]),
    ('manual', [(30, 30), (60, 60)]),
])
def test_search_recovers_from_crop_without_detectable_food(client, monkeypatch, mode, expected_sizes):
    monkeypatch.setattr(search, 'validate_photo_input', lambda *args: None)
    from app.images import InputError

    output = BytesIO()
    Image.new('RGB', (60, 60), 'red').save(output, 'JPEG')
    sizes = []

    def rank(foods, photos, raw, description):
        with Image.open(BytesIO(raw)) as picture:
            sizes.append(picture.size)
        if sizes[-1] != (60, 60):
            raise InputError(422, 'FOOD_NOT_DETECTED', '사진에서 음식을 찾지 못했습니다.')
        return []

    monkeypatch.setattr(search, 'rank_foods', rank)
    files = {'image_file': ('plate.jpg', output.getvalue(), 'image/jpeg')}
    response = client.post('/api/searches', files=files, data={'crop': '[0, 0, 0.5, 0.5]', 'crop_mode': mode})
    assert response.status_code == 201 and response.json()['photo_view'] == 'original'
    assert sizes == expected_sizes


@pytest.mark.parametrize('model_available', [True, False])
def test_auto_search_can_select_crop_during_the_upload(client, monkeypatch, model_available):
    from app.images import InputError

    sizes = []

    def detect(raw):
        with Image.open(BytesIO(raw)) as image:
            assert image.size == (16, 16)
        if not model_available:
            raise InputError(503, 'CROP_MODEL_UNAVAILABLE', '자동 영역 선택을 준비 중입니다.')
        return (0., 0., .5, .5)

    def rank(_foods, _photos, raw, _description):
        with Image.open(BytesIO(raw)) as image:
            sizes.append(image.size)
        return [{'food_id': idx, 'score': 92, 'category': 'rice'} for idx in (1, 2)]

    monkeypatch.setattr(search, 'detect_crop', detect)
    monkeypatch.setattr(search, 'rank_foods', rank)
    response = client.post('/api/searches', files={'image_file': ('plate.png', photo(), 'image/png')},
                           data={'crop_mode': 'auto'})
    assert response.status_code == 201, response.text
    assert sizes == ([(16, 16), (8, 8)] if model_available else [(16, 16)])
    assert response.json().get('photo_view') == ('crop' if model_available else None)


@pytest.mark.parametrize('reason', ['FOOD_NOT_DETECTED', 'EMPTY_TABLEWARE', 'PACKAGED_FOOD'])
def test_manual_crop_does_not_return_results_for_rejected_input(client, monkeypatch, reason):
    from app.images import InputError

    sizes = []
    monkeypatch.setattr(search, 'validate_photo_input', lambda *args: None)

    def reject(_foods, _photos, raw, _description):
        with Image.open(BytesIO(raw)) as image:
            sizes.append(image.size)
        raise InputError(422, reason, '사진에서 음식을 찾지 못했습니다.')

    monkeypatch.setattr(search, 'rank_foods', reject)
    response = client.post('/api/searches', files={'image_file': ('plate.png', photo(), 'image/png')},
                           data={'crop': '[0, 0, 0.5, 0.5]'})
    assert response.status_code == 422
    payload = response.json()
    assert payload['error_code'] == reason
    assert 'search_id' not in payload
    assert sizes == ([(8, 8), (16, 16)] if reason == 'FOOD_NOT_DETECTED' else [(8, 8)])


@pytest.mark.parametrize('format', ['PNG', 'WEBP'])
def test_food_search_composites_transparency_on_white(client, monkeypatch, format):
    picture = Image.new('RGBA', (64, 32), (0, 0, 255, 0))
    picture.paste((255, 0, 0, 255), (32, 0, 64, 32))
    output = BytesIO()
    picture.save(output, format)

    def inspect_photo(_foods, _photos, raw, _description):
        with Image.open(BytesIO(raw)) as image:
            assert min(image.getpixel((8, 16))) >= 245
            red, green, blue = image.getpixel((56, 16))
            assert red >= 240 and green <= 15 and blue <= 15
            assert not image.getexif()
        return []

    monkeypatch.setattr(search, 'rank_foods', inspect_photo)
    reply = client.post('/api/searches',
                        files={'image_file': (f'food.{format.lower()}', output.getvalue(), f'image/{format.lower()}')})
    assert reply.status_code == 201, reply.text




@pytest.mark.parametrize(
    ('original_ids', 'selected_ids', 'chosen', 'view'),
    [([1, 2, 3], [2, 1, 4], [2, 1, 4], 'crop'),
     ([1, 2, 3], [4, 5, 6], [1, 2, 3], 'original'),
     ([1, 2, 3], [1, 4, 2], [1, 2, 3], 'original'),
     (None, [1, 2, 3], [1, 2, 3], 'crop')],
)
def test_automatic_crop_compares_the_two_views(monkeypatch, original_ids, selected_ids, chosen, view):
    from app.images import InputError

    def rank(foods, photos, photo, description):
        ids = original_ids if photo == b'original' else selected_ids
        if ids is None:
            raise InputError(422, 'FOOD_NOT_DETECTED', '음식이 없는 사진입니다.')
        return [{'food_id': food_id, 'score': 90.0} for food_id in ids]

    monkeypatch.setattr(search, 'rank_foods', rank)
    candidates, used = search.rank_automatic_crop([], [], b'original', b'cropped', '')
    assert [c['food_id'] for c in candidates] == chosen
    assert used == view




def test_automatic_crop_cannot_overturn_a_clear_original_leader(monkeypatch):
    original = [{'food_id': 1, 'score': 99.99}, {'food_id': 2, 'score': 99.1}, {'food_id': 3, 'score': 94}]
    selected = [{'food_id': 2, 'score': 99.99}, {'food_id': 1, 'score': 98.5}, {'food_id': 4, 'score': 96}]
    monkeypatch.setattr(search, 'rank_foods', lambda _f, _p, photo, _d: original if photo == b'full' else selected)
    candidates, view = search.rank_automatic_crop([], [], b'full', b'crop', '')
    assert candidates == original and view == 'original'


def test_automatic_crop_can_promote_a_candidate_outside_the_original_top_three(monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, 'food_auto_crop_mix', .25)
    scores = {b'full': (87, 83, 82, 80), b'crop': (77, 68, 60, 96)}

    def score(_foods, _photos, raw):
        return [(value, {'food_id': position, 'score': value, 'image_score': value})
                for position, value in enumerate(scores[raw], 1)]

    monkeypatch.setattr(search, 'score_foods', score)
    candidates, view = search.rank_automatic_crop([], [], b'full', b'crop', '')
    assert [row['food_id'] for row in candidates] == [4, 1, 2]
    assert all(row['score'] == row['image_score'] for row in candidates)
    assert view == 'crop'


def test_automatic_crop_blend_keeps_original_when_crop_has_no_food(monkeypatch):
    from app.config import settings
    from app.images import InputError

    monkeypatch.setattr(settings, 'food_auto_crop_mix', .25)
    original = [(85, {'food_id': 1, 'score': 85})]

    def score(_foods, _photos, raw):
        if raw == b'crop':
            raise InputError(422, 'FOOD_NOT_DETECTED', '음식이 없는 사진입니다.')
        return original

    monkeypatch.setattr(search, 'score_foods', score)
    candidates, view = search.rank_automatic_crop([], [], b'full', b'crop', '')
    assert candidates == [original[0][1]]
    assert view == 'original'

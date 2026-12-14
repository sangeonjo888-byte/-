from contextlib import contextmanager
from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.config import settings
from app.db import Base, get_session
from app.images import MAX_BYTES, sanitize_image
from app.main import app
from app.models import Food
from app.entities import FoodPhoto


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


def test_catalog_privacy_filter_and_pagination(client):
    assert client.get('/api/foods').json()['total'] == 1
    assert client.get('/api/foods/2').status_code == 404
    assert client.get('/api/foods/3').status_code == 404
    assert client.get('/api/foods?q=bibim').json()['total'] == 1
    assert client.get('/api/foods?q=%').json()['total'] == 0
    assert client.get('/api/foods?page=2&size=1').json()['items'] == []
    settings.demo_data = True
    assert client.get('/api/foods').json()['total'] == 2


def test_catalog_uses_next_approved_photo_if_file_is_missing(client, tmp_path, monkeypatch):
    monkeypatch.setattr(settings, 'storage_dir', str(tmp_path))
    approval = dict(food_id=1, author='test', license='CC0', license_url='', split_type='reference', display_approved=True)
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
    result = client.post('/api/searches', data={'description': 'red rice cakes'})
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

import json
from io import BytesIO
from uuid import uuid4

import numpy as np
from PIL import Image
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import convenience_preview, experience
from app.config import settings
from app.entities import Combination, FoodPhoto, FoodPhotoCutout, Product, ProductPhotoCutout, TravelJournalPhoto
from test_workflows import account, environment, image


def test_journal_keeps_photos_and_records_private_through_edits_and_withdrawal(environment):
    client, engine, _ = environment
    alice, _ = account(client, 'alice@example.com')
    bob, _ = account(client, 'bob@example.com')
    ident = str(uuid4())
    path = f'/api/travel-journal/{ident}'
    fields = {
        'provinceName': '경기도', 'date': experience.today().isoformat(),
        'title': '첫 번째 방문', 'memo': '메모', 'ateSignature': 'yes', 'markerIndex': 1,
    }
    upload = ('visit.jpg', image(), 'image/jpeg')
    result = client.put(path, headers=alice, data={'metadata': json.dumps(fields)},
                        files=[('images', upload), ('images', upload)])
    assert result.status_code == 200, result.text
    saved = result.json()
    photos = saved['photos']
    assert len(photos) == 2 and saved['markerPhoto'] == photos[1]
    assert client.get('/api/travel-journal', headers=alice).json() == [saved]
    assert client.get('/api/travel-journal', headers=bob).json() == []
    assert client.get('/api/travel-journal').status_code == 401
    photo_path = f'/api/travel-journal/photos/{photos[1]}'
    assert client.get(photo_path, headers=alice).headers['content-type'] == 'image/jpeg'
    assert client.get(photo_path, headers=bob).status_code == 404

    edited = {'metadata': json.dumps({**fields, 'title': '수정 제목', 'markerIndex': 0,
                                      'retainedPhotos': [photos[1]]})}
    assert client.put(path, headers=bob, data=edited).status_code == 404
    changed = client.put(path, headers=alice, data=edited).json()
    assert changed['title'] == '수정 제목' and changed['photos'] == photos[1:]
    assert client.get('/api/travel-journal/photos/' + photos[0], headers=alice).status_code == 404
    copy = client.put('/api/travel-journal/' + str(uuid4()), headers=alice,
                      data={'metadata': json.dumps({**fields, 'markerIndex': None})})
    assert copy.status_code == 200 and len(client.get('/api/travel-journal', headers=alice).json()) == 2
    assert client.post('/api/travel-journal/remove', headers=bob, json={'ids': [ident]}).status_code == 204
    assert client.get(photo_path, headers=alice).status_code == 200
    assert client.post('/api/travel-journal/remove', headers=alice,
                       json={'ids': [copy.json()['id']]}).status_code == 204
    assert client.post('/api/auth/me/withdraw', headers=alice, json={'email':'alice@example.com'}).status_code == 204
    with Session(engine) as db:
        assert db.scalar(select(TravelJournalPhoto.photo_id)) is None


def test_package_search_uses_db_photos_and_skips_missing_refs(environment, monkeypatch):
    client, engine, tmp = environment
    monkeypatch.setattr(settings, 'demo_data', True)
    monkeypatch.setattr(settings, 'allow_unreviewed_media', True)
    monkeypatch.setattr(settings, 'package_vision_model', '')
    monkeypatch.setattr(convenience_preview, 'ROOT', tmp/'empty')
    monkeypatch.setattr(convenience_preview, 'image_vector', lambda raw: np.array([1, 0]))
    monkeypatch.setattr(convenience_preview, 'food_vectors',
                        lambda imgs, encoder, preprocess: [np.array([1, 0])] * len(imgs))
    buff = BytesIO()
    Image.new('RGBA', (20, 20), (0, 160, 0, 100)).save(buff, 'PNG')
    with Session(engine) as db:
        db.add(Combination(combination_id=80, source_combination_id=55, name='Combo', description='',
                           steps=['Mix'], caution='', catalog_data={'photos': []}))
        for ident, name in [(51, 'actual.png'), (52, 'missing.png')]:
            db.add(Product(product_id=ident, catalog_key=f'public:{ident}', name=name, name_en=name,
                           brand='CU', volume='', ingredients='', catalog_data={'photos': [name]}))
        db.flush()
        db.add(ProductPhotoCutout(product_id=51, filename='actual.png', source_sha256='1'*64,
                                    sha256='2'*64, width=20, height=20, png=buff.getvalue()))
        db.commit()
    try:
        result = client.post('/api/convenience/search', data={'brand': 'all'},
                             files={'image_file': ('fixture.png', buff.getvalue(), 'image/png')})
        assert result.status_code == 200, result.text
        found = result.json()['candidates']
        assert [row['product_id'] for row in found] == [51]
        assert client.get(found[0]['photos'][0]).headers['content-type'] == 'image/png'
        rows = client.get('/api/convenience/products', params={'brand':'all'}).json()
        assert rows[1]['photos'] == []
    finally:
        convenience_preview.cutout_vectors.cache_clear()


def test_challenge_uses_the_displayed_cutout_without_local_original(environment, monkeypatch):
    client, engine, _ = environment
    owner, _ = account(client, 'alice@example.com')
    monkeypatch.setattr(settings, 'demo_data', True)
    monkeypatch.setattr(settings, 'allow_unreviewed_media', True)
    output = BytesIO()
    Image.new('RGBA', (20, 20), (0, 160, 0, 100)).save(output, 'PNG')
    png = output.getvalue()
    with Session(engine) as db:
        photo = FoodPhoto(food_id=1, storage_key='missing.jpg', sha256='1'*64,
                          author='test', license='CC0', source_url='https://example.test/original',
                          license_url='https://example.test/license', split_type='reference',
                          display_approved=True, challenge_level='beginner')
        db.add(photo)
        db.flush()
        db.add(FoodPhotoCutout(image_id=photo.image_id, source_sha256=photo.sha256,
                                sha256='2'*64, width=20, height=20, png=png))
        db.commit()

    def same_input(raw, reference):
        assert raw == reference
        return dict(food=100, shape=100, color=100, composition=100, plating=100), 100

    monkeypatch.setattr(experience, 'challenge_score', same_input)
    mission = client.get('/api/challenges/today').json()
    served = client.get(mission['reference']['url'])
    assert served.content == png
    result = client.post('/api/challenge-records', headers=owner, data={'mission_id': mission['mission_id']},
                         files={'image_file': ('display.png', served.content, 'image/png')})
    assert result.status_code == 201, result.text
    assert result.json()['total_score'] == 100

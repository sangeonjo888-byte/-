"""사진의 직접 접근과 조리·성분 정보의 표시 수준을 검증합니다."""
from hashlib import sha256
from io import BytesIO

from PIL import Image
from sqlalchemy.orm import Session
from app.config import settings
from app.entities import Combination, CombinationItem, CombinationPhotoCutout, FoodPhoto, Product, ProductPhotoCutout
from app import convenience_preview
from app.content_policy import ingredient_information
from test_workflows import account, environment, image

def test_food_rights_apply_to_api_and_direct_url(environment,monkeypatch):
    client,engine,tmp=environment
    folder=tmp/'storage/public';folder.mkdir(parents=True);(folder/'unknown.jpg').write_bytes(image())
    with Session(engine) as db:
        db.add(FoodPhoto(food_id=1,display_approved=True,storage_key='unknown.jpg',source_url='https://example.com/photo',author='Photographer',license='CC0',license_url='https://creativecommons.org/publicdomain/zero/1.0/',sha256='1'*64));db.commit()
    assert client.get('/api/foods/1').json()['photos']==[]
    assert client.get('/media/food/unknown.jpg').status_code==404
    monkeypatch.setattr(settings,'demo_data',True)
    assert client.get('/media/food/unknown.jpg').status_code==404
    monkeypatch.setattr(settings,'allow_unreviewed_media',True)
    assert client.get('/media/food/unknown.jpg').status_code==200
    monkeypatch.setattr(settings,'demo_data',False)
    assert client.get('/media/food/unknown.jpg').status_code==404
    with Session(engine) as db:
        row=db.query(FoodPhoto).one();row.source_review={'publication_rights':'confirmed'};db.commit()
    assert client.get('/media/food/unknown.jpg').status_code==200

def test_convenience_direct_file_needs_rights(environment,monkeypatch):
    client,engine,tmp=environment
    root=tmp/'convenience';(root/'media').mkdir(parents=True);(root/'media/combo.jpg').write_bytes(image())
    monkeypatch.setattr(convenience_preview,'ROOT',root)
    monkeypatch.setattr(convenience_preview,'load_catalog',lambda:None)
    with Session(engine) as db:
        db.add(Combination(combination_id=1,name='Idea',description='',steps=[],caution='',catalog_data={'photos':[{'file':'combo.jpg','reuse_status':'unconfirmed'}]}));db.commit()
    assert client.get('/media/convenience/combo.jpg').status_code==404
    with Session(engine) as db:
        row=db.get(Combination,1);row.catalog_data={'photos':[{'file':'combo.jpg','publication_rights':'confirmed','reuse_status':'approved','source_url':'https://example.com/photo','author':'Photographer','license':'CC0','license_url':'https://creativecommons.org/publicdomain/zero/1.0/'}]};db.commit()
    assert client.get('/media/convenience/combo.jpg').status_code==200

def test_combo_and_products_explain_reference_scope(environment):
    client,engine,_=environment
    with Session(engine) as db:
        db.add(Combination(combination_id=1,name='Idea',description='',steps=['Mix'],steps_en=['Mix'],caution=''));db.commit()
    row=client.get('/api/combinations').json()[0]
    assert row['cooking_tested'] is False and row['content_type']=='preparation_idea'
    assert '제품 표시' in row['caution'] and 'package' in row['caution_en']
    value=ingredient_information('','',{'ingredients_status':'missing'})
    assert value['allergen_assessment']=='not_determined'
    assert '포장' in value['ingredients'] and 'package' in value['ingredients_en']


def test_public_store_keeps_database_catalog_ids_without_demo_rows(environment, monkeypatch):
    client, engine, _ = environment
    headers, _ = account(client)
    monkeypatch.setattr(convenience_preview, 'load_catalog', lambda: None)
    with Session(engine) as db:
        db.add_all([
            Product(product_id=1, catalog_key='public:11', brand='Approved', name='Public', name_en='Public',
                    volume='', ingredients='', is_demo=False),
            Product(product_id=2, catalog_key='public:12', brand='Preview', name='Demo', name_en='Demo',
                    volume='', ingredients='', is_demo=True),
            Combination(combination_id=9, source_combination_id=21, name='Public', description='',
                        steps=[], caution='', catalog_data={}),
            Combination(combination_id=10, source_combination_id=22, name='Demo', description='',
                        steps=[], caution='', catalog_data={}),
        ])
        db.flush()
        db.add_all([
            CombinationItem(combination_id=9, product_id=1, catalog_data={'entries': [{'position': 1}]}),
            CombinationItem(combination_id=10, product_id=2, catalog_data={'entries': [{'position': 1}]}),
        ])
        db.commit()
    monkeypatch.setattr(settings, 'demo_data', True)
    assert client.put('/api/users/me/combinations/22', headers=headers).status_code == 204

    monkeypatch.setattr(settings, 'demo_data', False)
    assert client.get('/api/convenience/brands').json() == ['Approved']
    assert [row['product_id'] for row in client.get('/api/convenience/products?brand=all').json()] == [11]
    combos = client.get('/api/combinations?product_id=11').json()
    assert [row['combination_id'] for row in combos] == [21]
    assert [row['product_id'] for row in combos[0]['items']] == [11]
    assert client.get('/api/combinations?product_id=12').json() == []
    assert client.get('/api/users/me/combinations', headers=headers).json() == []
    assert client.put('/api/users/me/combinations/22', headers=headers).status_code == 404
    assert client.put('/api/users/me/combinations/21', headers=headers).status_code == 204
    assert [row['combination_id'] for row in client.get('/api/users/me/combinations', headers=headers).json()] == [21]


def test_combo_uses_original_from_db_and_checks_current_source_and_rights(environment, monkeypatch):
    client, engine, tmp = environment
    monkeypatch.setattr(convenience_preview, 'ROOT', tmp / 'no-local-media')
    monkeypatch.setattr(settings, 'demo_data', True)
    monkeypatch.setattr(settings, 'allow_unreviewed_media', True)
    buffer = BytesIO()
    Image.new('RGBA', (10, 10), (255, 0, 0, 128)).save(buffer, 'PNG')
    png = buffer.getvalue()
    original = image()
    source = {'file': 'combo.jpg', 'source_url': 'https://example.com/recipe'}
    with Session(engine) as db:
        db.add(Combination(combination_id=8, source_combination_id=15, name='Idea',
                           description='', steps=[], caution='', catalog_data={'photos': [source]}))
        db.flush()
        db.add(CombinationPhotoCutout(combination_id=8, filename='combo.jpg', source_url=source['source_url'],
                                      source_sha256=sha256(original).hexdigest(), sha256='b' * 64,
                                      width=10, height=10, png=png))
        db.commit()
    row = client.get('/api/combinations').json()[0]
    assert row['combination_id'] == 15
    url = row['photos'][0]['url']
    assert url == '/media/convenience/combinations/15/combo.jpg'
    assert client.get(url).status_code == 404
    with Session(engine) as db:
        photo = db.get(CombinationPhotoCutout, (8, 'combo.jpg'))
        photo.original = original
        photo.original_media_type = 'image/jpeg'
        db.commit()
    response = client.get(url)
    assert response.status_code == 200
    assert response.headers['content-type'] == 'image/jpeg'
    assert response.content == original
    assert client.get('/media/convenience/combinations/8/combo.jpg').status_code == 404

    monkeypatch.setattr(settings, 'allow_unreviewed_media', False)
    assert client.get(url).status_code == 404
    assert client.get('/api/combinations').json()[0]['photos'] == []

    monkeypatch.setattr(settings, 'allow_unreviewed_media', True)
    with Session(engine) as db:
        db.get(Combination, 8).catalog_data = {'photos': [{**source, 'source_url': 'https://example.com/replaced'}]}
        db.commit()
    assert client.get(url).status_code == 404
    assert client.get('/api/combinations').json()[0]['photos'] == []


def test_recipe_product_uses_png_without_local_file(environment, monkeypatch):
    client, engine, tmp = environment
    monkeypatch.setattr(convenience_preview, 'ROOT', tmp / 'no-local-media')
    monkeypatch.setattr(settings, 'demo_data', True)
    monkeypatch.setattr(settings, 'allow_unreviewed_media', True)
    buffer = BytesIO()
    Image.new('RGBA', (10, 10), (255, 0, 0, 128)).save(buffer, 'PNG')
    png = buffer.getvalue()
    with Session(engine) as db:
        db.add(Combination(combination_id=8, source_combination_id=15, name='Idea',
                           description='', steps=['Mix'], caution='', catalog_data={'photos': []}))
        db.add(Product(product_id=4, catalog_key='public:9', name='Drink', name_en='Drink', brand='CU',
                       volume='', ingredients='', catalog_data={'source_id': 9, 'photos': ['product.jpg']}))
        db.flush()
        db.add(CombinationItem(combination_id=8, product_id=4, catalog_data={'entries': [{'position': 0}]}))
        db.add(ProductPhotoCutout(product_id=4, filename='product.jpg', source_sha256='a' * 64,
                                  sha256='b' * 64, width=10, height=10, png=png))
        db.commit()

    row = client.get('/api/combinations').json()[0]
    url = row['items'][0]['photos'][0]
    assert url == '/media/convenience/recipe-products/9/product.jpg'
    response = client.get(url)
    assert response.headers['content-type'] == 'image/png'
    assert response.content == png
    products = client.get('/api/convenience/products', params={'brand': 'all'})
    assert products.status_code == 200
    assert products.json()[0]['photos'] == [url]
    assert client.get('/media/convenience/product.jpg').content == png
    assert client.get('/media/convenience/recipe-products/4/product.jpg').status_code == 404

    monkeypatch.setattr(settings, 'allow_unreviewed_media', False)
    assert client.get(url).status_code == 404
    assert client.get('/api/combinations').json()[0]['items'][0]['photos'] == []

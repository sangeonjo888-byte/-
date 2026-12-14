"""테스트 화면에서 팀 DB의 상품과 레시피 스냅샷을 조회합니다."""
import json
from functools import lru_cache
from pathlib import Path

from sqlalchemy import select

from .entities import Combination, CombinationItem, Product

from .ai import file_vector, image_vector
from .config import settings
from .content_policy import publishable_asset,safe_media_name,ingredient_information,combination_information
from .package_vision import normalize, package_match, read_package

ROOT = Path(__file__).resolve().parent.parent / 'data' / 'convenience-preview'


@lru_cache(maxsize=1)
def load_catalog():
    path = ROOT / 'catalog.json'
    if not path.is_file():
        return None
    data = json.loads(path.read_text(encoding='utf-8'))
    return {row['product_id']: row for row in data['products']}, data['combinations']


def product_info(product):
    rights=product.get('photo_rights') or {}
    allowed=[name for name in product.get('photos',[]) if safe_media_name(name) and
             ((settings.demo_data and settings.allow_unreviewed_media) or publishable_asset(rights.get(name)))]
    return {**{k:v for k,v in product.items() if k!='photo_rights'},
            **ingredient_information(product.get('ingredients'),product.get('ingredients_en'),product),
            'photos': [f'/media/convenience/{name}' for name in allowed]}

def combination_info(info):
    result={**info,**combination_information(info)}
    result['photos']=[{**p,'url':'/media/convenience/'+p['file']} for p in info.get('photos',[])
                      if safe_media_name(p.get('file')) and ((settings.demo_data and settings.allow_unreviewed_media) or publishable_asset(p))]
    for key,notice in [('caution','content_notice'),('caution_en','content_notice_en')]:
        result[key]=' '.join(filter(None,[info.get(key,''),result[notice]]))
    return result

def permitted_media(db,filename):
    if not safe_media_name(filename):return False
    if settings.demo_data and settings.allow_unreviewed_media:return True
    for product in db.scalars(select(Product).where(Product.catalog_data.is_not(None))):
        data=product.catalog_data
        if filename in data.get('photos',[]) and publishable_asset((data.get('photo_rights') or {}).get(filename)):return True
    for combo in db.scalars(select(Combination).where(Combination.catalog_data.is_not(None))):
        if any(p.get('file')==filename and publishable_asset(p) for p in combo.catalog_data.get('photos',[])):return True
    catalog=load_catalog()
    if catalog:
        if any(filename in p.get('photos',[]) and publishable_asset((p.get('photo_rights') or {}).get(filename)) for p in catalog[0].values()):return True
        if any(p.get('file')==filename and publishable_asset(p) for c in catalog[1] for p in c.get('photos',[])):return True
    return False


def products_for_brand(brand):
    products, _ = load_catalog()
    return [p for p in products.values() if brand == 'all' or p['brand'] == brand]


def search(brand, raw, products=None):
    if products is None:
        products = products_for_brand(brand)
    references = [(p, p['photos']) for p in products if p['photos']]
    if not references:
        return []
    if settings.package_vision_model:
        label, barcode = read_package(raw, settings.package_vision_model)
        barcode = ''.join(char for char in barcode if char.isascii() and char.isdigit())
        exact = [p for p, _ in references if barcode and p.get('barcode') == barcode]
        if len(exact) == 1:
            return [product_info(exact[0])]
        normalized = normalize(label)
        exact = [p for p, _ in references if package_match(p, normalized)]
        if len(exact) == 1:
            return [product_info(exact[0])]
        references = [(p, files) for p, files in references if p in exact] if exact else references
    vector = image_vector(raw)
    ranked = [
        (max(float(file_vector(str(ROOT / 'media' / filename)) @ vector) for filename in filenames), product)
        for product, filenames in references
    ]
    ranked.sort(key=lambda pair: (-pair[0], pair[1]['product_id']))
    if ranked[0][0] < 0.77:
        return []
    return [
        {**product_info(product), 'score': round(max(0.0, min(1.0, score)) * 100, 1)}
        for score, product in ranked[:3]
        if score >= max(0.74, ranked[0][0] - 0.06)
    ]


def combinations_for(product_id=None):
    products, combinations = load_catalog()
    return [
        combination_info({
            **combo,
            'items': [{**product_info(products.get(item.get('product_id'), item)), **item} for item in combo['items']],
            'photos': [{**photo, 'url': f"/media/convenience/{photo['file']}"} for photo in combo['photos']],
        })
        for combo in combinations
        if product_id is None or any(item['product_id'] == product_id for item in combo['items'])
    ]


def database_product(product):
    extra = product.catalog_data or {}
    return {
        'product_id': extra.get('source_id'), 'brand': product.brand,
        'name': product.name, 'name_en': product.name_en, 'volume': product.volume,
        'volume_en': product.volume_en, 'ingredients': product.ingredients,
        'ingredients_en': product.ingredients_en, 'is_demo': product.is_demo,
        'photos': extra.get('photos', []), 'barcode': extra.get('barcode'),
        **{field: extra[field] for field in ('ingredients_source', 'ingredients_status', 'ingredients_translation_status','photo_rights') if field in extra},
    }


def database_products(db, brand):
    query = select(Product).where(Product.catalog_key.like('public:%'))
    if brand != 'all':
        query = query.where(Product.brand == brand)
    return sorted((database_product(row) for row in db.scalars(query)), key=lambda item: item['product_id'])


def database_ready(db):
    return db.scalar(select(Combination.combination_id).where(
        Combination.source_combination_id.is_not(None), Combination.catalog_data.is_not(None)
    ).limit(1)) is not None


def database_combinations(db, product_id=None):
    query = select(Combination).where(Combination.source_combination_id.is_not(None), Combination.catalog_data.is_not(None))
    if product_id is not None:
        query = query.where(Combination.combination_id.in_(select(CombinationItem.combination_id)
            .join(Product, Product.product_id == CombinationItem.product_id)
            .where(Product.catalog_key == f'public:{product_id}')))
    combos = list(db.scalars(query.order_by(Combination.source_combination_id)))
    if not combos:
        return []
    items = {row.combination_id: [] for row in combos}
    for link, product in db.execute(select(CombinationItem, Product)
            .join(Product, Product.product_id == CombinationItem.product_id)
            .where(CombinationItem.combination_id.in_(items))):
        entries = (link.catalog_data or {}).get('entries', [])
        product_info_data = product_info(database_product(product))
        for record in entries:
            entry = {**record, **product_info_data}
            for field in ('name', 'name_en', 'volume', 'volume_en'):
                entry[field] = record.get(field) or product_info_data[field]
            items[link.combination_id].append(entry)
    recipes = []
    for row in combos:
        data = row.catalog_data
        ordered = sorted(items[row.combination_id], key=lambda entry: entry['position'])
        for entry in ordered:
            entry.pop('position')
        recipes.append(combination_info({
            'combination_id': row.source_combination_id, 'name': row.name, 'name_en': row.name_en,
            'description': row.description, 'description_en': row.description_en,
            'steps': row.steps, 'steps_en': row.steps_en, 'caution': row.caution, 'caution_en': row.caution_en,
            'category': data.get('category'), 'original_name': data.get('original_name'), 'items': ordered,
            'photos': [{**photo, 'url': '/media/convenience/' + photo['file']} for photo in data.get('photos') or []],
        }))
    return recipes

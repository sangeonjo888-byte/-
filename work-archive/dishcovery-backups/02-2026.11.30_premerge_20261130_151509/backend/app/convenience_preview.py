"""테스트 화면에서 팀 DB의 상품과 레시피 스냅샷을 조회합니다."""
import json
from functools import lru_cache
from pathlib import Path

from .ai import file_vector, image_vector

ROOT = Path(__file__).resolve().parent.parent / 'data' / 'convenience-preview'


@lru_cache(maxsize=1)
def load_catalog():
    path = ROOT / 'catalog.json'
    if not path.is_file():
        return None
    data = json.loads(path.read_text(encoding='utf-8'))
    return {row['product_id']: row for row in data['products']}, data['combinations']


def product_info(product):
    return {**product, 'photos': [{'url': f"/media/convenience/{name}"} for name in product['photos']]}


def products_for_brand(brand):
    products, _ = load_catalog()
    return [p for p in products.values() if brand == 'all' or p['brand'] == brand]


def search(brand, raw):
    references = [(p, p['photos']) for p in products_for_brand(brand) if p['photos']]
    if not references:
        return []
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
        {
            **combo,
            'items': [{**product_info(products.get(item.get('product_id'), item)), **item} for item in combo['items']],
            'photos': [{**photo, 'url': f"/media/convenience/{photo['file']}"} for photo in combo['photos']],
        }
        for combo in combinations
        if product_id is None or any(item['product_id'] == product_id for item in combo['items'])
    ]

"""한영 편의점 스냅샷을 앱 DB에 상품·조합·재료 FK로 동기화합니다."""
import hashlib
import json
from pathlib import Path

from sqlalchemy import select, text

from .db import SessionLocal, engine
from .entities import Combination, CombinationItem, Product

CATALOG = Path(__file__).resolve().parent.parent / 'data' / 'convenience-preview' / 'catalog.json'


def key_for(item):
    if item.get('product_id') is not None:
        return f"public:{item['product_id']}"
    name = item['name'].strip()
    return 'generic:' + hashlib.sha256(name.encode()).hexdigest()


def import_catalog(db, catalog):
    if engine.dialect.name == 'postgresql':
        db.execute(text('SELECT pg_advisory_xact_lock(312008531)'))
    products = {p.catalog_key: p for p in db.scalars(select(Product).where(Product.catalog_key.is_not(None)))}
    combos = {c.source_combination_id: c for c in db.scalars(select(Combination).where(Combination.source_combination_id.is_not(None)))}
    links = {}
    for link in db.scalars(select(CombinationItem)):
        links.setdefault(link.combination_id, {})[link.product_id] = link
    data = {key_for(item): item for item in catalog['products']}
    for combo in catalog['combinations']:
        for item in combo['items']:
            data.setdefault(key_for(item), item)
    allocated = {}
    for key, item in data.items():
        row = products.get(key)
        if row is None:
            row = Product(catalog_key=key)
            db.add(row)
        for field in ('name', 'name_en', 'brand', 'volume', 'volume_en', 'ingredients', 'ingredients_en'):
            value = item.get(field) or ''
            if value or not getattr(row, field):
                setattr(row, field, value)
        row.catalog_data = {
            **(row.catalog_data or {}),
            'source_id': item.get('product_id'),
            'generic': item.get('product_id') is None,
            'photos': item.get('photos', []),
            'barcode': item.get('barcode'),
            **{field: item[field] for field in ('ingredients_source', 'ingredients_status', 'ingredients_translation_status') if item.get(field)},
        }
        row.image_key = next(iter(item.get('photos', [])), None)
        row.is_demo = False
        allocated[key] = row
    db.flush()
    for info in catalog['combinations']:
        ident = info['combination_id']
        combo = combos.get(ident)
        if combo is None:
            combo = Combination(source_combination_id=ident)
            db.add(combo)
        for field in ('name', 'name_en', 'description', 'description_en', 'steps', 'steps_en', 'caution', 'caution_en'):
            setattr(combo, field, info.get(field) or ([] if field.startswith('steps') else ''))
        combo.catalog_data = {**(combo.catalog_data or {}), **{
            field: info.get(field) for field in ('category', 'photos', 'original_name')
        }}
        if combo.combination_id is None:
            db.flush([combo])
        grouped = {}
        for index, item in enumerate(info['items']):
            product = allocated[key_for(item)]
            grouped.setdefault(product.product_id, []).append({
                'position': index, **{key: value for key, value in item.items() if key != 'product_id'}
            })
        existing = links.get(combo.combination_id, {})
        for pid, link in existing.items():
            if pid not in grouped and (link.catalog_data or {}).get('entries'):
                db.delete(link)
        for pid, records in grouped.items():
            row = existing.get(pid)
            if row is None:
                row = CombinationItem(combination_id=combo.combination_id, product_id=pid, quantity=1)
                db.add(row)
            row.catalog_data = {'entries': records}
    db.flush()
    return len(data), len(catalog['combinations']), sum(len(row['items']) for row in catalog['combinations'])


def main():
    catalog = json.loads(CATALOG.read_text(encoding='utf-8'))
    with SessionLocal.begin() as db:
        print(import_catalog(db, catalog))


if __name__ == '__main__':
    main()

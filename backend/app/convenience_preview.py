"""테스트 화면에서 팀 DB의 상품과 레시피 스냅샷을 조회합니다."""
import json
from functools import lru_cache
from hashlib import sha256
from io import BytesIO
from mimetypes import guess_type
from pathlib import Path

import numpy as np
from PIL import ImageOps
from sqlalchemy import select

from .entities import Combination, CombinationItem, CombinationPhotoCutout, Product, ProductPhotoCutout

from .ai import file_vector, food_vectors, image_vector
from .images import decode_upload
from .config import settings
from .content_policy import publishable_asset,safe_media_name,ingredient_information,combination_information
from .package_vision import normalize, package_match, read_package

ROOT = Path(__file__).resolve().parent.parent / 'data' / 'convenience-preview'
COMBINATION_MEDIA_TYPES = {'image/jpeg', 'image/png', 'image/webp'}


def public_products():
    return True if settings.demo_data else Product.is_demo.is_(False)


def public_combinations(*, include_demo=True):
    if settings.demo_data and include_demo:
        return True
    demo_combinations = select(CombinationItem.combination_id).join(Product).where(Product.is_demo.is_(True))
    return Combination.combination_id.not_in(demo_combinations)


@lru_cache(maxsize=1)
def load_catalog():
    path = ROOT / 'catalog.json'
    if not path.is_file():
        return None
    data = json.loads(path.read_text(encoding='utf-8'))
    return {row['product_id']: row for row in data['products']}, data['combinations']


def product_photo_allowed(product, filename):
    return safe_media_name(filename) and (
        (settings.demo_data and settings.allow_unreviewed_media)
        or publishable_asset((product.get('photo_rights') or {}).get(filename))
    )


def product_info(product, *, cutouts=(), require_available=False):
    allowed = [name for name in product.get('photos', []) if product_photo_allowed(product, name)
               and (not require_available or name in cutouts or local_media(name) is not None)]
    recipe_prefix = f'/media/convenience/recipe-products/{product.get("product_id")}'
    return {**{k:v for k,v in product.items() if k!='photo_rights'},
            **ingredient_information(product.get('ingredients'),product.get('ingredients_en'),product),
            'photos': [f'{recipe_prefix}/{name}' if name in cutouts else f'/media/convenience/{name}'
                       for name in allowed]}


def local_media(filename):
    if not safe_media_name(filename):
        return None
    root = (ROOT / 'media').resolve()
    path = (root / filename).resolve()
    return path if path.is_relative_to(root) and path.is_file() else None


def product_cutouts(db, sources, *, with_content=False):
    result = {}
    if not sources:
        return result
    fields = [Product.catalog_key, ProductPhotoCutout.filename]
    if with_content:
        fields.append(ProductPhotoCutout.png)
    for key, name, *content in db.execute(
        select(*fields).select_from(ProductPhotoCutout).join(Product)
        .where(Product.catalog_key.in_([f'public:{source}' for source in sources]))
    ):
        source = int(key.split(':', 1)[1])
        if name in sources[source]:
            result.setdefault(source, {})[name] = content[0] if content else None
    return result


def missing_product_photo(db, filename):
    """이전 앱의 파일 경로도 등록 상품의 고유한 DB 사진으로 연결합니다."""
    if not safe_media_name(filename):
        return None
    matches = [png for product, png in db.execute(
        select(Product, ProductPhotoCutout.png).join(ProductPhotoCutout)
        .where(ProductPhotoCutout.filename == filename, Product.catalog_key.like('public:%'), public_products())
    ) if filename in (product.catalog_data or {}).get('photos', [])
        and product_photo_allowed(product.catalog_data, filename)]
    return matches[0] if len(matches) == 1 else None


def recipe_product_cutout(db, source_id, filename):
    if not safe_media_name(filename):
        return None
    product = db.scalar(select(Product).where(Product.catalog_key == f'public:{source_id}', public_products()))
    if product is None:
        return None
    data = product.catalog_data or {}
    if filename not in (data.get('photos') or []) or not product_photo_allowed(data, filename):
        return None
    return db.scalar(select(ProductPhotoCutout.png).where(
        ProductPhotoCutout.product_id == product.product_id,
        ProductPhotoCutout.filename == filename,
    ))

def combination_photo_allowed(photo):
    return safe_media_name(photo.get('file')) and (
        (settings.demo_data and settings.allow_unreviewed_media) or publishable_asset(photo)
    )


def combination_info(info, *, photo_sources=None):
    result={**info,**combination_information(info)}
    photos = []
    photo_sources = photo_sources or {}
    for photo in info.get('photos', []):
        if not combination_photo_allowed(photo):
            continue
        filename = photo['file']
        prefix = '/media/convenience'
        if filename in photo_sources:
            if photo_sources[filename] != (photo.get('source_url') or ''):
                continue
            prefix = f'/media/convenience/combinations/{info["combination_id"]}'
        photos.append({**photo, 'url': f'{prefix}/{filename}'})
    result['photos'] = photos
    for key,notice in [('caution','content_notice'),('caution_en','content_notice_en')]:
        result[key]=' '.join(filter(None,[info.get(key,''),result[notice]]))
    return result


def combination_original(db, source_id, filename):
    if not safe_media_name(filename):
        return None
    combo = db.scalar(select(Combination).where(Combination.source_combination_id == source_id, public_combinations()))
    if combo is None:
        return None
    source = next((photo for photo in (combo.catalog_data or {}).get('photos') or []
                   if photo.get('file') == filename and combination_photo_allowed(photo)), None)
    if source is None:
        return None
    original = db.execute(select(
        CombinationPhotoCutout.original, CombinationPhotoCutout.original_media_type,
        CombinationPhotoCutout.source_sha256,
    ).where(
        CombinationPhotoCutout.combination_id == combo.combination_id,
        CombinationPhotoCutout.filename == filename,
        CombinationPhotoCutout.source_url == (source.get('source_url') or ''),
    )).one_or_none()
    if original is None:
        return None
    if original.original is not None:
        if (original.original_media_type not in COMBINATION_MEDIA_TYPES
                or sha256(original.original).hexdigest() != original.source_sha256):
            return None
        return original.original, original.original_media_type
    path = local_media(filename)
    media_type = guess_type(filename)[0]
    if path is None or media_type not in COMBINATION_MEDIA_TYPES:
        return None
    try:
        raw = path.read_bytes()
    except OSError:
        return None
    return (raw, media_type) if sha256(raw).hexdigest() == original.source_sha256 else None

def permitted_media(db,filename):
    if not safe_media_name(filename):return False
    if settings.demo_data and settings.allow_unreviewed_media:return True
    for product in db.scalars(select(Product).where(Product.catalog_data.is_not(None), public_products())):
        data=product.catalog_data
        if filename in data.get('photos',[]) and publishable_asset((data.get('photo_rights') or {}).get(filename)):return True
    for combo in db.scalars(select(Combination).where(Combination.catalog_data.is_not(None), public_combinations())):
        if any(p.get('file')==filename and publishable_asset(p) for p in combo.catalog_data.get('photos',[])):return True
    catalog=load_catalog() if settings.demo_data else None
    if catalog:
        if any(filename in p.get('photos',[]) and publishable_asset((p.get('photo_rights') or {}).get(filename)) for p in catalog[0].values()):return True
        if any(p.get('file')==filename and publishable_asset(p) for c in catalog[1] for p in c.get('photos',[])):return True
    return False


def products_for_brand(brand):
    products, _ = load_catalog()
    return [p for p in products.values() if brand == 'all' or p['brand'] == brand]


def package_pixels(raw):
    with decode_upload(raw, white_background=True) as image:
        image.thumbnail((360, 360))
        pixels = np.asarray(image, dtype=np.int16)
        corners = pixels[[0, 0, -1, -1], [0, -1, 0, -1]]
        background = np.median(corners, axis=0)
        # 배경색이 모서리에서 일치할 때만 여백을 줄입니다. 복잡한 촬영 환경은 전체를 비교합니다.
        if np.max(np.abs(corners - background)) < 26:
            foreground = np.max(np.abs(pixels - background), axis=2) > 32
            rows = np.flatnonzero(foreground.sum(axis=1) >= max(2, image.width * .025))
            columns = np.flatnonzero(foreground.sum(axis=0) >= max(2, image.height * .025))
            if len(rows) and len(columns):
                bounds = (int(columns[0]), int(rows[0]), int(columns[-1]) + 1, int(rows[-1]) + 1)
                area = (bounds[2] - bounds[0]) * (bounds[3] - bounds[1]) / (image.width * image.height)
                if .12 <= area < .98:
                    return ImageOps.pad(image.crop(bounds), (224, 224), color='white')
        return ImageOps.pad(image, (224, 224), color='white')


def package_signature(image):
    pixels = np.asarray(image.resize((32, 32)), dtype=np.float32)
    colors = pixels.reshape(-1, 3)
    # 흰 여백보다 포장 인쇄가 주로 차지하는 색과 저해상도 배치를 비교합니다.
    colored = colors[colors.min(axis=1) < 235]
    histograms = [np.histogram(colored[:, i], bins=8, range=(0, 256))[0] for i in range(3)]
    histogram = np.concatenate(histograms).astype(np.float32)
    histogram /= max(1, histogram.sum())
    layout = np.asarray(image.resize((8, 8)), dtype=np.float32).ravel() / 255
    return histogram, layout


@lru_cache(maxsize=256)
def cutout_signature(png):
    return package_signature(package_pixels(png))


def shortlist_cutouts(raw, references):
    if len(references) <= 24:
        return references
    color, layout = package_signature(package_pixels(raw))
    distances = []
    for key, png in references.items():
        ref_color, ref_layout = cutout_signature(png)
        color_diff = np.abs(color - ref_color).sum()
        layout_diff = np.abs(layout - ref_layout).mean()
        distances.append((float(color_diff + layout_diff), key))
    return {key: references[key] for _, key in sorted(distances)[:24]}


@lru_cache(maxsize=8)
def cutout_vectors(images):
    # 여러 기준 사진을 한 번에 인코딩해 원본 파일이 없는 첫 요청 시간을 줄입니다.
    vectors = []
    for start in range(0, len(images), 8):
        vectors.extend(food_vectors(images[start:start+8], 'clip', preprocess=False))
    return vectors


def cutout_input(png):
    output = BytesIO()
    package_pixels(png).save(output, format='PNG')
    return output.getvalue()


def search(brand, raw, products=None, *, db=None):
    if products is None:
        products = products_for_brand(brand)
    allowed = {p['product_id']: [name for name in p.get('photos', []) if product_photo_allowed(p, name)]
               for p in products}
    local = {name: path for names in allowed.values() for name in names
             if (path := local_media(name)) is not None}
    cutouts = product_cutouts(db, {key: [name for name in names if name not in local]
                                   for key, names in allowed.items() if any(name not in local for name in names)},
                              with_content=True) if db is not None else {}
    references = []
    for product in products:
        key = product['product_id']
        for_search = [name for name in allowed[key] if name in local or name in cutouts.get(key, {})]
        if for_search:
            references.append((product, for_search))
    if not references:
        return []

    def output(product):
        return product_info(product, cutouts=cutouts.get(product['product_id'], ()), require_available=True)

    if settings.package_vision_model:
        label, barcode = read_package(raw, settings.package_vision_model)
        barcode = ''.join(char for char in barcode if char.isascii() and char.isdigit())
        exact = [p for p, _ in references if barcode and p.get('barcode') == barcode]
        if len(exact) == 1:
            return [output(exact[0])]
        normalized = normalize(label)
        exact = [p for p, _ in references if package_match(p, normalized)]
        if len(exact) == 1:
            return [output(exact[0])]
        if exact:
            references = [(p, names) for p, names in references if p in exact]

    fallback = {(product['product_id'], name): cutouts[product['product_id']][name]
                for product, filenames in references for name in filenames if name not in local}
    selected = shortlist_cutouts(raw, fallback)
    normalized = tuple(cutout_input(png) for png in selected.values())
    fallbacks = dict(zip(selected, cutout_vectors(normalized)))
    vector = image_vector(raw) if local else image_vector(cutout_input(raw))
    fallback_vector = image_vector(cutout_input(raw)) if local and fallbacks else vector
    ranked = []
    for product, filenames in references:
        scores = []
        for filename in filenames:
            try:
                ref = file_vector(str(local[filename])) if filename in local else fallbacks.get(
                    (product['product_id'], filename))
                if ref is not None:
                    scores.append(float(ref @ (vector if filename in local else fallback_vector)))
            except (FileNotFoundError, OSError):
                # 검색 도중 파일을 옮기거나 바꾼 경우 다른 기준 사진을 계속 비교합니다.
                continue
        if scores:
            ranked.append((max(scores), product))
    ranked.sort(key=lambda pair: (-pair[0], pair[1]['product_id']))
    if not ranked or ranked[0][0] < 0.77:
        return []
    return [
        {**output(product), 'score': round(max(0.0, min(1.0, score)) * 100, 1)}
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
    key = (product.catalog_key or '').removeprefix('public:')
    source_id = int(key) if key.isascii() and key.isdecimal() else extra.get('source_id')
    return {
        'product_id': source_id, 'brand': product.brand,
        'name': product.name, 'name_en': product.name_en, 'volume': product.volume,
        'volume_en': product.volume_en, 'ingredients': product.ingredients,
        'ingredients_en': product.ingredients_en, 'is_demo': product.is_demo,
        'photos': extra.get('photos', []), 'barcode': extra.get('barcode'),
        **{field: extra[field] for field in ('ingredients_source', 'ingredients_status', 'ingredients_translation_status','photo_rights') if field in extra},
    }


def database_products(db, brand):
    query = select(Product).where(Product.catalog_key.like('public:%'), public_products())
    if brand != 'all':
        query = query.where(Product.brand == brand)
    products = (database_product(row) for row in db.scalars(query))
    return sorted((p for p in products if p['product_id'] is not None), key=lambda p: p['product_id'])


def database_product_catalog(db, brand):
    products = database_products(db, brand)
    cutouts = product_cutouts(db, {p['product_id']: p['photos'] for p in products if p['photos']})
    return [product_info(product, cutouts=cutouts.get(product['product_id'], ()), require_available=True)
            for product in products]


def database_ready(db):
    return db.scalar(select(Combination.combination_id).where(
        Combination.source_combination_id.is_not(None), Combination.catalog_data.is_not(None)
    ).limit(1)) is not None


def database_combinations(db, product_id=None, *, combination_id=None, include_demo=True):
    query = select(Combination).where(Combination.source_combination_id.is_not(None),
                                      Combination.catalog_data.is_not(None),
                                      public_combinations(include_demo=include_demo))
    if combination_id is not None:
        query = query.where(Combination.combination_id == combination_id)
    if product_id is not None:
        query = query.where(Combination.combination_id.in_(select(CombinationItem.combination_id)
            .join(Product, Product.product_id == CombinationItem.product_id)
            .where(Product.catalog_key == f'public:{product_id}')))
    combos = list(db.scalars(query.order_by(Combination.source_combination_id)))
    if not combos:
        return []
    items = {row.combination_id: [] for row in combos}
    photo_sources = {row.combination_id: {} for row in combos}
    for combo_id, filename, source_url in db.execute(select(
        CombinationPhotoCutout.combination_id, CombinationPhotoCutout.filename, CombinationPhotoCutout.source_url,
    ).where(CombinationPhotoCutout.combination_id.in_(items))):
        photo_sources[combo_id][filename] = source_url
    item_cutouts = {}
    product_ids = select(CombinationItem.product_id).where(CombinationItem.combination_id.in_(items))
    for product_id, filename in db.execute(select(ProductPhotoCutout.product_id, ProductPhotoCutout.filename)
            .where(ProductPhotoCutout.product_id.in_(product_ids))):
        item_cutouts.setdefault(product_id, set()).add(filename)
    for link, product in db.execute(select(CombinationItem, Product)
            .join(Product, Product.product_id == CombinationItem.product_id)
            .where(CombinationItem.combination_id.in_(items))):
        entries = (link.catalog_data or {}).get('entries', [])
        product_info_data = product_info(database_product(product), cutouts=item_cutouts.get(product.product_id, ()),
                                         require_available=True)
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
            'photos': data.get('photos') or [],
        }, photo_sources=photo_sources[row.combination_id]))
    return recipes

"""공용 DB의 음식·사진 원본을 앱에 연결합니다. public 원본은 변경하지 않습니다."""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import ipaddress
import json
from pathlib import Path
import socket
from urllib.parse import urlsplit

import httpx
from sqlalchemy import select, text
from .db import SessionLocal, engine
from .models import Food
from .entities import FoodPhoto
from .config import settings
from .images import sanitize_image, MAX_BYTES
from .food_names import known_food_name


def download(url, *, clean=True):
    # DB에 잘못된 주소가 들어가도 내부 서버·로컬 파일에는 접근하지 않습니다.
    with httpx.Client(timeout=12, follow_redirects=False, headers={'User-Agent': 'KFoodLens-Research/1.0'}) as client:
        for _ in range(5):
            parsed = urlsplit(url)
            if parsed.scheme not in ('http', 'https') or not parsed.hostname or parsed.username or parsed.password:
                raise ValueError('invalid_url')
            addresses = socket.getaddrinfo(parsed.hostname, parsed.port or (443 if parsed.scheme == 'https' else 80))
            if not addresses or any(not ipaddress.ip_address(a[4][0]).is_global for a in addresses):
                raise ValueError('private_address')
            with client.stream('GET', url) as response:
                if response.is_redirect:
                    url = str(response.url.join(response.headers['location']))
                    continue
                response.raise_for_status()
                data = bytearray()
                for part in response.iter_bytes():
                    data.extend(part)
                    if len(data) > MAX_BYTES:
                        raise ValueError('image_too_large')
                return sanitize_image(bytes(data)) if clean else bytes(data)
    raise ValueError('too_many_redirects')


def fetch_photo(food_id, candidates):
    failures = []
    for row in candidates[:4]:
        meta = row['metadata'] or {}
        # 평가 사진과 미검수 라벨을 공개용 사진으로 승격하지 않습니다.
        if row['split'] not in ('unassigned', 'reference') or not meta.get('review_method'):
            continue
        url = meta.get('image_url') or meta.get('source_url')
        if not url:
            continue
        try:
            raw = download(url)
            digest = hashlib.sha256(raw).hexdigest()
            key = 'source-'+str(row['id'])+'-'+digest[:16]+'.jpg'
            folder = Path(settings.storage_dir)/'public'
            folder.mkdir(parents=True, exist_ok=True)
            (folder/key).write_bytes(raw)
            return food_id, row, key, digest, failures
        except Exception as exc:
            failures.append({'source_image_id': row['id'], 'reason': type(exc).__name__})
    return food_id, None, None, None, failures


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--photos-only', action='store_true')
    args = parser.parse_args()
    with engine.connect() as c:
        if c.scalar(text('select current_schema()')) != 'kfood_app':
            raise SystemExit('앱 스키마가 kfood_app인 연결에서만 실행합니다.')
        source_foods = [dict(r) for r in c.execute(text('select id,name,recipe from public.foods order by id')).mappings()]
        source_photos = [dict(r) for r in c.execute(text('select id,food_id,split,storage_key,metadata from public.food_images order by id')).mappings()]
    report = {'source_foods': len(source_foods), 'source_photos': len(source_photos), 'linked_foods': 0, 'added_photos': 0, 'failures': []}
    with SessionLocal() as db:
        by_name = {f.name_ko: f for f in db.scalars(select(Food))}
        by_source = {f.source_food_id: f for f in by_name.values() if f.source_food_id is not None}
        categories = {'밥':'rice', '죽':'rice', '면':'noodles', '국':'stew', '찌개':'stew', '탕':'stew', '구이':'grill'}
        for row in source_foods:
            food = by_source.get(row['id']) or by_name.get(row['name'])
            if food is None:
                if args.photos_only:
                    continue
                recipe = row['recipe'] or {}
                food = Food(name_ko=row['name'], name_en=known_food_name(row['name']),
                            description_ko='수집 DB에 등록된 음식입니다. 상세 설명과 재료는 검수 중입니다.',
                            description_en='Dish from the source catalog. Details and ingredients are under review.',
                            category=categories.get(recipe.get('category'), 'other'), spice_level=None,
                            eating_guide_ko='실제 재료와 조리법은 매장에 확인해 주세요.',
                            eating_guide_en='Ask the restaurant about the actual ingredients and preparation.',
                            ingredient_summary_ko=[], ingredient_summary_en=[], verified=False, is_demo=True)
                db.add(food)
            food.source_food_id = row['id']
            report['linked_foods'] += 1
        db.commit()
        foods = list(db.scalars(select(Food).where(Food.source_food_id.is_not(None))))
        existing = set(db.scalars(select(FoodPhoto.food_id).where(FoodPhoto.display_approved.is_(True), FoodPhoto.split_type.in_(['reference', 'display']))))
        grouped = {}
        for row in source_photos:
            grouped.setdefault(row['food_id'], []).append(row)
        jobs = {f.food_id: grouped.get(f.source_food_id, []) for f in foods if f.food_id not in existing}
    print(f'Connected {report["linked_foods"]} source foods; downloading photos for {len(jobs)} dishes.', flush=True)
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = [pool.submit(fetch_photo, food_id, rows) for food_id, rows in jobs.items()]
        for future in as_completed(futures):
            food_id, row, key, digest, failures = future.result()
            report['failures'].extend(failures)
            if row is None:
                continue
            meta = row['metadata'] or {}
            with SessionLocal() as db:
                # 같은 사진이 서로 다른 음식으로 중복 등록되면 임의 연결하지 않습니다.
                if db.scalar(select(FoodPhoto).where((FoodPhoto.sha256==digest) | (FoodPhoto.source_url==meta['source_url']))):
                    report['failures'].append({'source_image_id':row['id'], 'reason':'duplicate_source_or_pixels'})
                    continue
                db.add(FoodPhoto(food_id=food_id, source_image_id=row['id'], source_review=meta,
                                 storage_key=key, source_url=meta['source_url'], author='수집 DB 원출처',
                                 license='이용조건 확인 필요 · 개발 검토용', license_url=meta['source_url'],
                                 split_type='display', display_approved=True, challenge_level='beginner', sha256=digest))
                db.commit()
                report['added_photos'] += 1
                if report['added_photos'] % 20 == 0:
                    print(f'Photos connected: {report["added_photos"]}', flush=True)
    target = Path('data/source-sync-report.json')
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k!='failures'}, ensure_ascii=False), flush=True)
    print(f'Failures: {len(report["failures"])}; report: {target}', flush=True)


if __name__ == '__main__':
    main()

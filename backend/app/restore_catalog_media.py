"""DB에 표시 승인된 도감 사진 파일을 해시 검증 후 복구합니다."""
import argparse
import hashlib
import json
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from itertools import chain
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import quote, urlsplit

import httpx
import requests
from sqlalchemy import select, text

from .catalog import photo_storage_path
from .db import SessionLocal, engine
from .entities import FoodPhoto
from .images import InputError, sanitize_image
from .models import Food
from .sync_source_catalog import download


def sha256(content):
    return hashlib.sha256(content).hexdigest()


def original_urls(url, width):
    parsed = urlsplit(url)
    if parsed.hostname in ('www.flickr.com', 'flickr.com'):
        match = re.fullmatch(r'/photos/[^/]+/(\d+)/?', parsed.path)
        if match:
            result = requests.get('https://www.flickr.com/services/oembed/', params={
                'url': f'https://www.flickr.com/photos/any/{match[1]}', 'format': 'json',
            }, timeout=10)
            result.raise_for_status()
            address = result.json()['url']
            yield address
            base = re.sub(r'(?:_[a-z])?\.jpg$', '', address)
            for suffix in ('_b', '_c', '_z', ''):
                yield base + suffix + '.jpg'
    elif parsed.hostname == 'commons.wikimedia.org' and parsed.path.startswith('/wiki/File:'):
        filename = quote(httpx.URL(url).path.removeprefix('/wiki/File:'), safe='')
        base = f'https://commons.wikimedia.org/wiki/Special:FilePath/{filename}'
        for size in dict.fromkeys((width, 960)):
            if size:
                yield f'{base}?width={size}'
        yield base
    else:
        yield url


def matching_bytes(raw, expected):
    # 원본과 기존 앱에서 재인코딩한 이미지 중 DB의 해시와 일치하는 바이트만 사용합니다.
    encoded = sanitize_image(raw)
    if sha256(raw) == expected:
        return raw
    return encoded if sha256(encoded) == expected else None


def load_sources():
    if engine.dialect.name != 'postgresql':
        return {}
    with engine.connect() as db:
        if not db.scalar(text("SELECT to_regclass('public.image_assets') IS NOT NULL")):
            return {}
        rows = db.execute(text('''
            SELECT p.id, p.food_id, a.storage_root, a.storage_key, a.sha256, a.width, a.source_url
            FROM public.food_images p JOIN public.image_assets a ON a.id = p.asset_id
            WHERE p.review_status IN ('reviewed','reference') AND a.processing_status = 'ready'
              AND a.dataset_split NOT IN ('validation','test')
        ''')).mappings()
        return {row['id']: dict(row) for row in rows}


def restore(photo, source, source_root, check):
    target = photo_storage_path(photo.storage_key)
    if target is None:
        return 'invalid_key'
    try:
        if target.is_file() and sha256(target.read_bytes()) == photo.sha256:
            return 'ok'
        if check:
            return 'missing_or_mismatched'
        raw = None
        if source and source_root and source['storage_root'] and source['storage_key']:
            local = (Path(source['storage_root']) / source['storage_key']).resolve()
            if local.is_relative_to(source_root) and local.is_file():
                candidate = local.read_bytes()
                if sha256(candidate) == source['sha256']:
                    raw = matching_bytes(candidate, photo.sha256)
        if raw is None:
            candidates = original_urls(photo.source_url, source['width'] if source else None)
            known_url = (photo.source_review or {}).get('image_download_url')
            if not known_url and source:
                known_url = source.get('source_url')
            urls = (known_url,) if known_url else ()
            for url in chain(urls, candidates):
                try:
                    raw = matching_bytes(download(url, clean=False), photo.sha256)
                except (httpx.HTTPError, OSError, ValueError, InputError):
                    continue
                if raw is not None:
                    break
        if raw is None:
            return 'verified_file_unavailable'
        target.parent.mkdir(parents=True, exist_ok=True)
        with NamedTemporaryFile(dir=target.parent, delete=False) as handle:
            staged = Path(handle.name)
            handle.write(raw)
        try:
            staged.replace(target)
        finally:
            staged.unlink(missing_ok=True)
        return 'restored'
    except (httpx.HTTPError, requests.RequestException, OSError, ValueError, InputError, KeyError):
        return 'restore_error'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='다운로드 없이 등록된 파일과 해시를 검사합니다.')
    parser.add_argument('--food', help='지정한 한국어 음식명의 사진만 검사합니다.')
    parser.add_argument('--source-root', type=Path, help='로컬 원본 사진 폴더입니다.')
    args = parser.parse_args()
    with SessionLocal() as db:
        select_photos = select(FoodPhoto, Food.source_food_id).join(Food).where(
            FoodPhoto.display_approved.is_(True), FoodPhoto.split_type.in_(['reference', 'display']),
        )
        if args.food:
            select_photos = select_photos.where(Food.name_ko == args.food)
        photos = db.execute(select_photos).all()
    sources = load_sources() if not args.check and photos else {}
    source_root = args.source_root.resolve() if args.source_root else None

    def recover(row):
        photo, food_id = row
        source = sources.get(photo.source_image_id)
        if source and source['food_id'] != food_id:
            return photo.image_id, 'source_food_mismatch'
        return photo.image_id, restore(photo, source, source_root, args.check)

    with ThreadPoolExecutor(max_workers=6) as pool:
        results = list(pool.map(recover, photos))
    counts = Counter(status for _, status in results)
    problems = [image_id for image_id, status in results if status not in ('ok', 'restored')]
    print(json.dumps({'checked': len(results), 'statuses': counts, 'unrestored_image_ids': problems}, ensure_ascii=False))
    return 1 if problems else 0


if __name__ == '__main__':
    raise SystemExit(main())

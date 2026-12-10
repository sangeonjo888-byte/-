"""Store the existing convenience-combination originals without recompressing them."""
import argparse
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import json

from PIL import Image
from sqlalchemy import select, text

from .content_policy import safe_media_name
from .convenience_preview import COMBINATION_MEDIA_TYPES, ROOT
from .db import SessionLocal
from .entities import Combination, CombinationPhotoCutout


def load_original(row, directories):
    if not safe_media_name(row.filename):
        raise ValueError(f'사진 파일명이 유효하지 않습니다. {row.combination_id}')
    for directory in directories:
        path = directory / row.filename
        if not path.is_file():
            continue
        raw = path.read_bytes()
        if sha256(raw).hexdigest() != row.source_sha256:
            continue
        with Image.open(BytesIO(raw)) as image:
            media_type = Image.MIME.get(image.format)
            image.verify()
        if media_type not in COMBINATION_MEDIA_TYPES:
            raise ValueError(f'지원하지 않는 원본 형식입니다. {row.filename}')
        return raw, media_type
    raise ValueError(f'기존 원본 해시와 일치하는 파일이 없습니다. {row.filename}')


def import_originals(db, directories, *, apply=False):
    if apply and db.bind.dialect.name == 'postgresql':
        db.execute(text("SET LOCAL lock_timeout TO '8s'"))
        db.execute(text('SELECT pg_advisory_xact_lock(312008531)'))
    query = (select(CombinationPhotoCutout, Combination.catalog_data)
             .join(Combination, Combination.combination_id == CombinationPhotoCutout.combination_id)
             .order_by(CombinationPhotoCutout.combination_id, CombinationPhotoCutout.filename))
    if apply:
        query = query.with_for_update(of=CombinationPhotoCutout)
    new = existing = 0
    for row, data in db.execute(query):
        sources = {(photo.get('file'), photo.get('source_url') or '') for photo in (data or {}).get('photos', [])}
        if (row.filename, row.source_url) not in sources:
            raise ValueError(f'조합의 현재 사진 출처와 다릅니다. {row.combination_id} {row.filename}')
        if row.original_media_type in COMBINATION_MEDIA_TYPES and row.original is not None:
            if sha256(row.original).hexdigest() != row.source_sha256:
                raise ValueError(f'저장된 원본의 검증값이 다릅니다. {row.filename}')
            existing += 1
            continue
        raw, media_type = load_original(row, directories)
        if apply:
            row.original, row.original_media_type = raw, media_type
        new += 1
    return {'ready': new, 'already_applied': existing}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--media', type=Path, action='append')
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    with SessionLocal() as db, db.begin():
        report = import_originals(db, args.media or [ROOT / 'media'], apply=args.apply)
    print(json.dumps(report, ensure_ascii=False))


if __name__ == '__main__':
    main()

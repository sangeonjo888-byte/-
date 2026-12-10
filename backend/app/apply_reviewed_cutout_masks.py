
"""Apply the reviewed transparency masks to the existing app cutout tables."""
import argparse
from collections import Counter
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile

import numpy as np
from PIL import Image, ImageOps
from sqlalchemy import select, text

from .catalog import photo_storage_path
from .content_policy import safe_media_name
from .convenience_preview import ROOT as CONVENIENCE_ROOT
from .db import SessionLocal
from .entities import (
    ChallengeRecord, FoodPhoto, FoodPhotoCutout, Mission,
    ProductPhotoCutout, RecipeIngredientPhotoCutout,
)
from .experience import today


BUNDLE = Path(__file__).resolve().parents[1] / 'database' / 'reviewed-cutout-masks-20261204.zip'
MODELS = {
    'food': FoodPhotoCutout,
    'product': ProductPhotoCutout,
    'ingredient': RecipeIngredientPhotoCutout,
}


def digest(raw):
    return sha256(raw).hexdigest()


def read_source(db, entry, media):
    kind = entry['kind']
    identifier = entry['key'][0]
    if kind == 'food':
        photo = db.get(FoodPhoto, identifier)
        if not photo or photo.sha256 != entry['source_sha']:
            raise ValueError(f'음식 사진 원본의 DB 연결을 확인할 수 없습니다. ID {identifier}')
        path = photo_storage_path(photo.storage_key)
    elif kind == 'ingredient':
        original = db.execute(text('''
            SELECT content
            FROM public.ingredient_images
            WHERE ingredient_id = :id AND sha256 = :sha
        '''), {'id': identifier, 'sha': entry['source_sha']}).scalar_one_or_none()
        if original is None:
            raise ValueError(f'재료 원본을 찾지 못했습니다. ID {identifier}')
        return bytes(original)
    else:
        filename = entry['key'][1]
        if not safe_media_name(filename):
            raise ValueError('파일명이 유효하지 않습니다.')
        path = next((directory / filename for directory in media if (directory / filename).is_file()), None)
    if path is None or not path.is_file():
        raise ValueError(f'사진 원본을 찾지 못했습니다. {kind} {identifier}')
    return path.read_bytes()


def render_png(source, mask, entry):
    if digest(source) != entry['source_sha'] or digest(mask) != entry['mask_sha']:
        raise ValueError(f'원본 또는 마스크 해시가 검수본과 다릅니다. ID {entry["key"]}')
    with Image.open(BytesIO(source)) as raw, Image.open(BytesIO(mask)) as alpha:
        picture = ImageOps.exif_transpose(raw).convert('RGBA')
        if alpha.format != 'PNG' or alpha.mode != 'L' or picture.size != alpha.size:
            raise ValueError(f'마스크의 형식 또는 크기가 다릅니다. ID {entry["key"]}')
        picture.putalpha(alpha)
    colors = np.array(picture)
    plane = colors[:, :, 3]
    if min(float((plane == 0).mean()), float((plane >= 248).mean())) < .005:
        raise ValueError(f'전경 또는 투명 배경이 부족합니다. ID {entry["key"]}')
    colors[plane == 0, :3] = 0
    if digest(colors.tobytes()) != entry['pixel_sha']:
        raise ValueError(f'복원한 픽셀이 검수본과 다릅니다. ID {entry["key"]}')
    with BytesIO() as output:
        Image.fromarray(colors).save(output, format='PNG', compress_level=3)
        return output.getvalue(), picture.width, picture.height


def load_entries(archive):
    manifest = json.loads(archive.read('index.json'))
    entries = manifest['entries']
    if manifest['version'] != 1 or len(entries) != len({
        (entry['kind'], tuple(entry['key'])) for entry in entries
    }):
        raise ValueError('중복 사진 또는 지원하지 않는 검수본입니다.')
    return entries


def verified_targets(db, bundle, media, *, lock):
    active = set(db.scalars(select(Mission.image_id).join(ChallengeRecord).where(
        Mission.mission_date == today().isoformat(),
    )))
    targets, applied = [], Counter()
    with ZipFile(bundle) as archive:
        for entry in load_entries(archive):
            kind = entry['kind']
            key = entry['key']
            row = db.get(MODELS[kind], tuple(key), with_for_update=lock)
            if row is None or row.source_sha256 != entry['source_sha']:
                raise ValueError(f'검수 시점의 사진 원본 연결이 없습니다. {kind} {key}')
            if row.sha256 == entry['target_sha']:
                applied[kind] += 1
                continue
            if row.sha256 != entry['before_sha']:
                with Image.open(BytesIO(row.png)) as image:
                    if digest(image.convert('RGBA').tobytes()) == entry['pixel_sha']:
                        applied[kind] += 1
                        continue
                raise ValueError(f'다른 누끼 버전이 적용되어 있습니다. {kind} {key}')
            if kind == 'food' and key[0] in active:
                raise ValueError(f'오늘 제출된 챌린지가 해당 사진을 사용 중입니다. ID {key[0]}')
            mask = archive.read(entry['mask'])
            png, width, height = render_png(read_source(db, entry, media), mask, entry)
            targets.append((entry, row, png, width, height))
    return targets, applied


def save_backup(path, targets):
    index = []
    with ZipFile(path, 'x', compression=ZIP_STORED) as archive:
        for position, (entry, row, *_new) in enumerate(targets):
            filename = f'original/{position:04d}.png'
            raw = row.png
            if digest(raw) != row.sha256:
                raise ValueError(f'기존 PNG의 해시가 일치하지 않습니다. {entry["key"]}')
            archive.writestr(filename, raw)
            index.append({'kind': entry['kind'], 'key': entry['key'], 'source_sha': row.source_sha256,
                          'sha256': row.sha256, 'width': row.width, 'height': row.height, 'path': filename})
        archive.writestr('restore-records.json', json.dumps(index, ensure_ascii=False, indent=2))
    with ZipFile(path) as archive:
        if archive.testzip():
            raise ValueError('백업 ZIP 검사에 실패했습니다.')


def apply_masks(db, bundle, media, *, apply=False, backup=None):
    if apply:
        if backup is None or not backup.parent.is_dir() or backup.exists():
            raise ValueError('기존에 사용하지 않은 백업 경로가 필요합니다.')
        if db.bind.dialect.name == 'postgresql':
            db.execute(text("SET LOCAL lock_timeout TO '8s'"))
            db.execute(text('SELECT pg_advisory_xact_lock(312008531)'))
    targets, already = verified_targets(db, bundle, media, lock=apply)
    report = {'ready': dict(Counter(entry['kind'] for entry, *_ in targets)), 'already_applied': dict(already)}
    if apply and targets:
        save_backup(backup, targets)
        for _entry, row, png, width, height in targets:
            row.png = png
            row.sha256 = digest(png)
            row.width, row.height = width, height
        db.flush()
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--convenience-media', type=Path, action='append')
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--backup', type=Path)
    args = parser.parse_args()
    with SessionLocal() as db, db.begin():
        media = args.convenience_media or [CONVENIENCE_ROOT / 'media']
        result = apply_masks(db, BUNDLE, media, apply=args.apply, backup=args.backup)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()

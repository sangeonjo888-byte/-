"""원본과 조리문을 검증해 지정된 음식 일곱 종의 게시용 내용을 갱신합니다."""
import argparse
from base64 import b64encode
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageOps
from sqlalchemy import delete, select

from .catalog import photo_storage_path
from .db import SessionLocal
from .entities import FoodIngredient, FoodPhoto, FoodPhotoCutout, FoodRecipe, Ingredient
from .models import Food
from .publish_catalog import confirmed_rights, publication_errors

MANIFEST = Path(__file__).with_name('editorial_catalog_20261203.json')


def fingerprint(value):
    return sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def recipe_snapshot(recipe):
    return {
        'ko': recipe.steps_ko, 'en': recipe.steps_en,
        'note_ko': recipe.name_notes, 'note_en': recipe.name_notes_en, 'verified': recipe.verified,
    }


def recipe_revision(data):
    urls = ' · '.join(url for url in (data['reference'], data.get('additional_reference')) if url)
    return {
        'ko': data['ko'], 'en': data['en'],
        'note_ko': f"{data['credit']} 자료를 바탕으로 조리 흐름을 정리했습니다. {urls}",
        'note_en': f"Preparation overview based on {data['credit_en']}. {urls}",
        'verified': True,
    }


def trace_path(commands):
    """Sample cubic curves into a smooth closed path at source-photo scale."""
    points = []
    for command, *coordinates in commands:
        if command in {'M', 'L'}:
            points.append(tuple(coordinates))
        elif command == 'C':
            x0, y0 = points[-1]
            x1, y1, x2, y2, x3, y3 = coordinates
            for step in range(1, 33):
                t = step / 32
                u = 1 - t
                points.append((
                    u**3*x0 + 3*u*u*t*x1 + 3*u*t*t*x2 + t**3*x3,
                    u**3*y0 + 3*u*u*t*y1 + 3*u*t*t*y2 + t**3*y3,
                ))
        elif command != 'Z':
            raise ValueError(f'Unsupported cutout path command: {command}')
    return points


def cutout_bytes(raw, outline):
    """외곽선에 투명도를 적용하고 사진의 음식 픽셀을 보존합니다."""
    with Image.open(BytesIO(raw)) as original:
        image = ImageOps.exif_transpose(original).convert('RGB')
    width, height = image.size
    scale = 3
    mask = Image.new('L', (width * scale, height * scale))
    draw = ImageDraw.Draw(mask)
    for path in outline['paths']:
        draw.polygon([(round(x * width * scale / 100), round(y * height * scale / 100))
                      for x, y in trace_path(path)], fill=255)
    mask = mask.resize(image.size, Image.Resampling.LANCZOS)
    if region := outline.get('retain_green'):
        boundary = Image.new('L', image.size)
        ImageDraw.Draw(boundary).polygon(
            [(round(x * width / 100), round(y * height / 100)) for x, y in region], fill=255)
        red, green, blue = np.asarray(image, dtype=np.int16).transpose(2, 0, 1)
        # In the traced garnish region, the beige tabletop has more red than green.
        foliage = np.clip((green - red + 8) * 28, 0, 255)
        foliage = np.minimum(foliage, np.clip((green - blue - 9) * 22, 0, 255))
        mask = ImageChops.lighter(mask, ImageChops.multiply(
            boundary, Image.fromarray(foliage.astype(np.uint8))))
    if mask.getextrema() != (0, 255):
        raise ValueError('투명 PNG에 빈 배경과 보존할 피사체가 모두 필요합니다.')
    image.putalpha(mask)
    output = BytesIO()
    image.save(output, 'PNG', optimize=True)
    return output.getvalue(), width, height


def inspect_entry(db, data, *, lock):
    food_id = data['food_id']
    food = db.get(Food, food_id, with_for_update=lock)
    recipe = db.get(FoodRecipe, food_id, with_for_update=lock)
    photo = db.get(FoodPhoto, data['photo_id'], with_for_update=lock)
    if not food or not recipe or food.name_ko != data['name_ko'] or food.catalog_status != 'approved':
        raise ValueError(f'음식 정보가 검수본과 다릅니다. ID {food_id}')
    if not photo or photo.food_id != food_id or not confirmed_rights(photo) or any(
        getattr(photo, key) != data[key] for key in ('source_url', 'license', 'author')
    ):
        raise ValueError(f'사진의 출처 또는 공개 조건이 검수본과 다릅니다. ID {food_id}')
    source = photo_storage_path(photo.storage_key)
    raw = source.read_bytes() if source and source.is_file() else b''
    if sha256(raw).hexdigest() != data['source_sha256'] or photo.sha256 != data['source_sha256']:
        raise ValueError(f'사진 원본 해시가 검수본과 다릅니다. ID {food_id}')
    current_recipe = recipe_snapshot(recipe)
    new_recipe = recipe_revision(data)
    if fingerprint(current_recipe) != data['previous_recipe_sha256'] and current_recipe != new_recipe:
        raise ValueError(f'다른 변경이 반영된 조리문입니다. ID {food_id}')
    return food, recipe, photo, raw


def current_ingredients(db, food_id):
    return list(db.scalars(select(FoodIngredient.ingredient_id).where(FoodIngredient.food_id == food_id)
                           .order_by(FoodIngredient.ingredient_id)))


def replace_ingredients(db, food_id, pairs):
    row_ids = {row.name_ko: row.ingredient_id for row in db.scalars(
        select(Ingredient).where(Ingredient.name_ko.in_([pair[0] for pair in pairs])))}
    ids = []
    for ko, en in pairs:
        ident = row_ids.get(ko)
        if ident is None:
            row = Ingredient(name_ko=ko, name_en=en)
            db.add(row)
            db.flush()
            ident = row.ingredient_id
        ids.append(ident)
    existing = set(current_ingredients(db, food_id))
    if existing - set(ids):
        db.execute(delete(FoodIngredient).where(FoodIngredient.food_id == food_id,
                   FoodIngredient.ingredient_id.in_(existing - set(ids))))
    db.add_all(FoodIngredient(food_id=food_id, ingredient_id=ident) for ident in ids if ident not in existing)


def apply_catalog(db, *, apply=False, backup=None, photos_only=False):
    manifest = json.loads(MANIFEST.read_text(encoding='utf8'))
    if apply and not backup:
        raise ValueError('적용하려면 변경 전 백업 파일 경로가 필요합니다.')
    changes = []
    report = []
    for data in manifest:
        if photos_only and 'cutout_outline' not in data:
            continue
        food, recipe, photo, raw = inspect_entry(db, data, lock=apply)
        before = {'food_id': food.food_id, 'name': food.name_ko, 'recipe': recipe_snapshot(recipe),
                  'ingredient_summary_ko': food.ingredient_summary_ko, 'ingredient_summary_en': food.ingredient_summary_en,
                  'ingredient_ids': current_ingredients(db, food.food_id), 'verified': food.verified,
                  'is_demo': food.is_demo, 'description_ko': food.description_ko, 'description_en': food.description_en}
        mask = None
        cutout = None
        if 'cutout_outline' in data:
            mask = cutout_bytes(raw, data['cutout_outline'])
            cutout = db.get(FoodPhotoCutout, photo.image_id, with_for_update=apply)
            if cutout is not None:
                before['cutout'] = {'image_id': cutout.image_id, 'source_sha256': cutout.source_sha256,
                                    'sha256': cutout.sha256, 'width': cutout.width, 'height': cutout.height,
                                    'png_base64': b64encode(cutout.png).decode('ascii')}
        report.append({'food_id': food.food_id, 'name': food.name_ko,
                       'previously_public': food.verified and not food.is_demo, 'cutout_updated': mask is not None})
        changes.append((data, food, recipe, photo, cutout, mask, before))
    if not apply:
        return report

    for data, food, recipe, photo, cutout, mask, _ in changes:
        if not photos_only:
            new = recipe_revision(data)
            recipe.steps_ko, recipe.steps_en = new['ko'], new['en']
            recipe.name_notes, recipe.name_notes_en = new['note_ko'], new['note_en']
            recipe.verified = True
            pairs = data['ingredients']
            food.ingredient_summary_ko = [ko for ko, _ in pairs]
            food.ingredient_summary_en = [en for _, en in pairs]
            if 'description_ko' in data:
                food.description_ko, food.description_en = data['description_ko'], data['description_en']
            replace_ingredients(db, food.food_id, pairs)
            food.verified = True
            food.is_demo = False
        if mask is not None:
            if cutout is None:
                cutout = FoodPhotoCutout(image_id=photo.image_id)
                db.add(cutout)
            cutout.png, cutout.width, cutout.height = mask
            cutout.source_sha256 = photo.sha256
            cutout.sha256 = sha256(cutout.png).hexdigest()
    db.flush()
    invalid = {food.food_id: problems for _, food, *_ in changes
               if (problems := publication_errors(db, food))}
    if invalid:
        raise ValueError(f'게시 조건을 충족하지 못했습니다. {invalid}')

    # 백업이 쓰이지 않으면 연결된 조리문, 재료, PNG도 반영하지 않습니다.
    with Path(backup).open('x', encoding='utf8') as stream:
        json.dump([row[-1] for row in changes], stream, ensure_ascii=False, indent=2)
    db.commit()
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--photos-only', action='store_true')
    parser.add_argument('--backup', type=Path)
    args = parser.parse_args()
    with SessionLocal() as session:
        print(json.dumps(apply_catalog(session, apply=args.apply, backup=args.backup, photos_only=args.photos_only),
                         ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()

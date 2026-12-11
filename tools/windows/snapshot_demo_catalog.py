"""로컬 시연에 필요한 카탈로그 테이블만 복사합니다."""
import json
from pathlib import Path
import sys

from sqlalchemy import select

from app.catalog import visible_foods
from app.db import engine
from app.entities import (
    Combination, CombinationItem, FoodIngredient, FoodPhoto, FoodPhotoCutout, FoodRecipe,
    Ingredient, Product, Region, RegionFood,
)
from app.models import Food


def snapshot(output, photo_directory=None):
    data = {}
    with engine.connect() as connection:
        if connection.dialect.name == 'postgresql':
            connection.exec_driver_sql('SET TRANSACTION READ ONLY')

        def collect(model, condition=None):
            query = select(model.__table__)
            if condition is not None:
                query = query.where(condition)
            rows = [dict(row) for row in connection.execute(query).mappings()]
            data[model.__tablename__] = rows
            return rows

        foods = collect(Food, visible_foods())
        if not foods:
            raise RuntimeError('시연용 음식 데이터가 없습니다.')
        ids = {row['food_id'] for row in foods}
        for row in foods:
            row['source_food_id'] = None
            row['is_demo'] = True
        collect(Region)
        for row in collect(RegionFood):
            if row['food_id'] not in ids:
                row['food_id'] = None
        collect(Ingredient)
        collect(FoodIngredient, FoodIngredient.food_id.in_(ids))
        collect(FoodRecipe, FoodRecipe.food_id.in_(ids))
        for model in (Product, Combination, CombinationItem):
            for row in collect(model):
                catalog = row.get('catalog_data') or {}
                if model is Combination:
                    row['catalog_data'] = {key: catalog[key] for key in ('category', 'original_name') if key in catalog}
                elif model is CombinationItem:
                    fields = ('position', 'quantity', 'name', 'name_en', 'volume', 'volume_en', 'unit', 'unit_en')
                    row['catalog_data'] = {'entries': [
                        {key: entry[key] for key in fields if key in entry}
                        for entry in catalog.get('entries', []) if 'position' in entry
                    ]}
                else:
                    row['catalog_data'] = {key: catalog[key] for key in ('source_id', 'barcode') if key in catalog}
                if 'image_key' in row:
                    row['image_key'] = None
        if photo_directory is not None:
            photo_directory.mkdir(parents=True, exist_ok=True)
            candidates = collect(FoodPhoto, FoodPhoto.food_id.in_(ids) & FoodPhoto.display_approved.is_(True)
                                 & FoodPhoto.source_image_id.is_(None) & (FoodPhoto.split_type == 'reference'))
            data['food_images'] = []
            data['food_photo_cutouts'] = []
            for row in candidates:
                rights = row['source_review'] or {}
                if rights.get('publication_rights') != 'confirmed' and rights.get('publication_rights_confirmed') is not True:
                    continue
                if not all(row[key] for key in ('author', 'license', 'license_url', 'source_url')):
                    continue
                cutout = connection.execute(select(FoodPhotoCutout.__table__).where(
                    FoodPhotoCutout.image_id == row['image_id'],
                    FoodPhotoCutout.source_sha256 == row['sha256'],
                )).mappings().one_or_none()
                if cutout is None:
                    continue
                image = dict(cutout)
                filename = f'{image["image_id"]}.png'
                (photo_directory / filename).write_bytes(image.pop('png'))
                image['png'] = filename
                data['food_images'].append(row)
                data['food_photo_cutouts'].append(image)
            if len(data['food_images']) < 3:
                raise RuntimeError('이용 조건이 확인된 챌린지 사진이 부족합니다.')

    output.write_text(json.dumps(data, ensure_ascii=False, default=lambda value: value.isoformat()), encoding='utf-8')
    print({name: len(rows) for name, rows in data.items()})


if __name__ == '__main__':
    snapshot(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) > 2 else None)

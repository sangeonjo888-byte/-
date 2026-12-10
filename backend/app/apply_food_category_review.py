"""검수한 음식 분류를 도감 DB에 적용합니다."""

import argparse
import json
from pathlib import Path
from typing import get_args

from sqlalchemy import select

from .db import SessionLocal
from .models import Food
from .schemas import FoodCategory

MANIFEST = Path(__file__).resolve().parents[1] / 'database' / 'food-category-review-20261207.json'


def apply_review(db, changes, *, backup=None):
    allowed = set(get_args(FoodCategory))
    by_id = {row['food_id']: row for row in changes}
    if len(by_id) != len(changes) or any(
        row['before'] not in allowed or row['category'] not in allowed for row in changes
    ):
        raise ValueError('검수 목록의 음식 ID 또는 분류가 유효하지 않습니다.')

    query = select(Food).where(Food.food_id.in_(by_id)).order_by(Food.food_id)
    entries = list(db.scalars(query.with_for_update() if backup else query))
    missing = sorted(by_id.keys() - {food.food_id for food in entries})
    update = []
    for food in entries:
        row = by_id[food.food_id]
        if food.name_ko != row['name_ko'] or food.category not in {row['before'], row['category']}:
            raise ValueError(f'검수 목록과 현재 음식 정보가 다릅니다. ID {food.food_id}')
        if food.category != row['category']:
            update.append((food, row))

    if backup and update:
        backup.parent.mkdir(parents=True, exist_ok=True)
        with backup.open('x', encoding='utf8') as stream:
            json.dump([row for _, row in update], stream, ensure_ascii=False, indent=2)
        for food, row in update:
            food.category = row['category']
        db.flush()

    return {'ready': len(update), 'already_applied': len(entries) - len(update), 'missing_ids': missing}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', type=Path, metavar='BACKUP_PATH', help='변경 전 분류를 백업하고 반영합니다.')
    args = parser.parse_args()
    review = json.loads(MANIFEST.read_text(encoding='utf8'))
    with SessionLocal() as db, db.begin():
        report = apply_review(db, review['changes'], backup=args.apply)
    print(json.dumps(report, ensure_ascii=False))


if __name__ == '__main__':
    main()

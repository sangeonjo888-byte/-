"""한국 날짜별 추천을 기존 편의점 조합 데이터에 연결합니다."""

from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as postgres_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from .convenience_preview import database_combinations, public_combinations
from .entities import Combination, CombinationItem, DailyCombinationRecommendation


def recommended_combination(db, day):
    recommendation = db.get(DailyCombinationRecommendation, day)
    if recommendation is None:
        candidates = list(db.scalars(
            select(Combination.combination_id).where(
                Combination.source_combination_id.is_not(None),
                Combination.catalog_data.is_not(None),
                Combination.combination_id.in_(select(CombinationItem.combination_id)),
                public_combinations(include_demo=False),
            ).order_by(Combination.combination_id),
        ))
        if not candidates:
            return None
        previous = db.get(DailyCombinationRecommendation, day - timedelta(days=1))
        if previous and previous.combination_id is not None:
            selected = next((candidate for candidate in candidates if candidate > previous.combination_id), candidates[0])
        else:
            selected = candidates[day.toordinal() % len(candidates)]

        # 동시에 요청해도 날짜별로 처음 확정된 추천만 저장합니다.
        insert = {'postgresql': postgres_insert, 'sqlite': sqlite_insert}[db.get_bind().dialect.name]
        db.execute(insert(DailyCombinationRecommendation).values(
            recommendation_date=day, combination_id=selected,
        ).on_conflict_do_nothing(index_elements=['recommendation_date']))
        db.commit()
        recommendation = db.get(DailyCombinationRecommendation, day)

    if recommendation is None or recommendation.combination_id is None:
        return None
    choices = database_combinations(
        db, combination_id=recommendation.combination_id, include_demo=False,
    )
    return choices[0] if choices else None

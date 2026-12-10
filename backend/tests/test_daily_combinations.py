"""한국 날짜 경계와 첫 요청이 겹쳤을 때 추천이 유지되는지 검증합니다."""

from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import experience
from app.config import settings
from app.entities import Combination, CombinationItem, DailyCombinationRecommendation, Product
from test_workflows import environment


def add_combo(db, identifier, *, demo=False):
    db.add(Product(product_id=identifier, catalog_key=f'public:{identifier}', brand='CU', name='밥', name_en='Rice',
                   volume='', ingredients='', is_demo=demo))
    db.add(Combination(combination_id=identifier, source_combination_id=100 + identifier,
                       name=f'조합 {identifier}', description='', steps=['섞기'], caution='', catalog_data={}))
    db.flush()
    db.add(CombinationItem(combination_id=identifier, product_id=identifier,
                           catalog_data={'entries': [{'position': 0}]}))


def test_daily_combination_persists_and_changes_at_seoul_midnight(environment, monkeypatch):
    client, engine, _ = environment
    instant = datetime(2026, 12, 4, 14, 59, 59, tzinfo=timezone.utc)

    class FixedClock(datetime):
        @classmethod
        def now(cls, tz=None):
            return instant.astimezone(tz)

    monkeypatch.setattr(experience, 'datetime', FixedClock)
    monkeypatch.setattr(settings, 'demo_data', True)
    with Session(engine) as db:
        add_combo(db, 10)
        add_combo(db, 20)
        add_combo(db, 30, demo=True)
        db.commit()

    path = '/api/combinations/today'
    with ThreadPoolExecutor(max_workers=6) as executor:
        responses = list(executor.map(lambda _: client.get(path), range(6)))
    assert all(response.status_code == 200 for response in responses)
    assert all(response.headers['Cache-Control'] == 'no-store' for response in responses)
    first = responses[0].json()
    assert all(response.json() == first for response in responses)
    assert first['date'] == '2026-12-04'
    assert first['next_update_at'] == '2026-12-05T00:00:00+09:00'
    assert first['combination']['combination_id'] in {110, 120}
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(DailyCombinationRecommendation)) == 1
        add_combo(db, 40)
        db.commit()
    assert client.get(path, headers={'Accept-Language': 'en'}).json() == first

    instant += timedelta(seconds=1)
    tomorrow = client.get(path).json()
    assert tomorrow['date'] == '2026-12-05'
    assert tomorrow['combination']['combination_id'] not in {first['combination']['combination_id'], 130}
    assert tomorrow == client.get(path).json()
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(DailyCombinationRecommendation)) == 2


def test_daily_combination_keeps_unavailable_choice_out_of_response(environment, monkeypatch):
    client, engine, _ = environment
    day = date(2026, 12, 4)
    monkeypatch.setattr(experience, 'today', lambda: day)
    path = '/api/combinations/today'
    assert client.get(path).json()['combination'] is None
    with Session(engine) as db:
        add_combo(db, 10)
        db.commit()
    assert client.get(path).json()['combination']['combination_id'] == 110
    with Session(engine) as db:
        add_combo(db, 20)
        db.get(Product, 10).is_demo = True
        db.commit()
    assert client.get(path).json()['combination'] is None
    with Session(engine) as db:
        assert db.get(DailyCombinationRecommendation, day).combination_id == 10

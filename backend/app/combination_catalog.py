"""조합 목록의 원본 ID를 저장용 앱 ID로 변환합니다."""
from sqlalchemy import select
from .config import settings
from .entities import Combination
from .images import InputError
from . import convenience_preview


def resolve_combination(db, ident, *, preview_status=404):
    """DB 연동과 파일 전용 미리보기를 구분하여 다른 조합의 잘못된 저장을 막습니다."""
    if convenience_preview.database_ready(db):
        row = db.scalar(select(Combination).where(Combination.source_combination_id == ident,
                      Combination.catalog_data.is_not(None), convenience_preview.public_combinations()))
    elif settings.demo_data and (catalog := convenience_preview.load_catalog()):
        if not any(item['combination_id']==ident for item in catalog[1]):
            raise InputError(404,'COMBINATION_NOT_FOUND','조합이 없습니다.')
        row=db.scalar(select(Combination).where(Combination.source_combination_id==ident))
        if row is None and preview_status==409:
            raise InputError(409,'COMBINATION_PREVIEW_ONLY','DB에 등록되지 않은 미리보기 조합은 저장할 수 없습니다.')
    else:
        row=db.scalar(select(Combination).where(Combination.combination_id == ident, convenience_preview.public_combinations()))
    if row is None:
        raise InputError(404,'COMBINATION_NOT_FOUND','조합이 없습니다.')
    return row


def public_combination_id(row):
    return row.source_combination_id if settings.demo_data and row.source_combination_id is not None else row.combination_id

"""꿀조합별 공개 후기, 신고 검토와 사진 첨부를 처리합니다."""
import logging
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Form, Header, Query, Response, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import authenticated_session, current_user
from .combination_catalog import resolve_combination
from .community import writer
from .db import get_session
from .entities import Combination, CombinationReview, CombinationReviewReport, User, now
from .images import InputError
from .review_evidence import (
    ReviewReportInput, already_reported, capture_review, combination_review_deleted,
    review_revision,
)
from .review_moderation import combination_review_hidden, publication_restricted
from .storage import private_path, remove_photo, save_photo

router = APIRouter(prefix='/api/combinations', tags=['combination reviews'])
logger = logging.getLogger(__name__)


class ReviewInput(BaseModel):
    rating: int = Field(ge=1, le=5)
    memo: str = Field(min_length=1, max_length=2000)
    public: bool = True
    photo_action: Literal['publish', 'remove'] | None = None

    @field_validator('memo', mode='before')
    @classmethod
    def trim(cls, value):
        return value.strip() if isinstance(value, str) else value


def target(db, ident):
    return resolve_combination(db, ident)


def info(row, ident, nickname=None):
    photo_url = (f'/api/combinations/{ident}/reviews/{row.review_id}/photo?v={row.photo_key[:-4]}'
                 if row.photo_key else None)
    return {
        'review_id': row.review_id, 'combination_id': ident, 'rating': row.rating,
        'memo': row.memo, 'public': row.public, 'nickname': nickname,
        'created_at': row.created_at, 'updated_at': row.updated_at, 'photo_url': photo_url,
    }


@router.get('/{ident}/reviews')
def public_reviews(ident: int, response: Response, page: int | None = Query(None, ge=1, le=1000000),
                   size: int = Query(15, ge=1, le=100), exclude_mine: bool = False,
                   authorization: str = Header(''), db: Session = Depends(get_session)):
    combo = target(db, ident)
    viewer_id = authenticated_session(authorization, db).user_id if authorization else None
    if viewer_id is not None:
        response.headers['Cache-Control'] = 'private, no-store'
        response.headers['Vary'] = 'Authorization'
    conditions = [CombinationReview.combination_id == combo.combination_id,
                  CombinationReview.public.is_(True)]
    if exclude_mine and viewer_id is not None:
        conditions.append(CombinationReview.user_id != viewer_id)
    query = select(CombinationReview, User.nickname).join(User).where(*conditions).order_by(
        CombinationReview.updated_at.desc(), CombinationReview.review_id.desc(),
    )
    if page is None:
        return [info(row, ident, name) for row, name in db.execute(query.limit(100))]
    rows = db.execute(query.offset((page - 1) * size).limit(size)).all()
    reports = {}
    if viewer_id is not None and rows:
        for report in db.scalars(select(CombinationReviewReport).where(
            CombinationReviewReport.user_id == viewer_id,
            CombinationReviewReport.review_id.in_([row.review_id for row, _ in rows]),
        )):
            reports.setdefault(report.review_id, []).append(report)
    items = [{**info(row, ident, name), 'own': row.user_id == viewer_id,
              'revision': review_revision(row),
              'reported': already_reported(reports.get(row.review_id, ()), review_revision(row))}
             for row, name in rows]
    total = db.scalar(select(func.count()).select_from(CombinationReview).where(*conditions))
    return {'items': items, 'total': total, 'page': page, 'size': size}


@router.get('/{ident}/reviews/mine')
def mine(ident: int, user: User = Depends(current_user), db: Session = Depends(get_session)):
    combo = target(db, ident)
    row = db.scalar(select(CombinationReview).where(
        CombinationReview.combination_id == combo.combination_id,
        CombinationReview.user_id == user.user_id,
    ))
    return info(row, ident, user.nickname) if row and not combination_review_deleted(row) else None


def cleanup_photo(key):
    if not key:
        return
    try:
        remove_photo(key)
    except OSError:
        logger.warning('combination_review_photo_cleanup_failed', exc_info=True)


def save_review(ident, data, user, db, image_file=None):
    db.scalar(select(User).where(User.user_id == user.user_id).with_for_update())
    combo = target(db, ident)
    row = db.scalar(select(CombinationReview).where(
        CombinationReview.combination_id == combo.combination_id,
        CombinationReview.user_id == user.user_id,
    ).with_for_update())
    previous_photo = row.photo_key if row else None
    if previous_photo and row and not row.public and data.public and not data.photo_action and image_file is None:
        raise InputError(422, 'REVIEW_PHOTO_ACTION_REQUIRED', '기존 사진을 공개할지 선택해 주세요.')
    if data.public:
        if publication_restricted(db, user.user_id):
            raise InputError(403, 'REVIEW_PUBLICATION_RESTRICTED', '이 계정의 공개 후기 작성이 제한되어 있습니다.')
        if row is not None and combination_review_hidden(db, row):
            raise InputError(403, 'REVIEW_HIDDEN', '운영자가 숨긴 후기는 검토가 끝난 뒤 공개할 수 있습니다.')
    if row is None:
        row = CombinationReview(combination_id=combo.combination_id, user_id=user.user_id)
        db.add(row)
    row.rating, row.memo, row.public = data.rating, data.memo, data.public
    row.updated_at = now()
    new_photo = None
    if image_file is not None:
        new_photo, _ = save_photo(image_file)
        row.photo_key = new_photo
    elif data.photo_action == 'remove':
        row.photo_key = None
    try:
        db.commit()
    except Exception:
        db.rollback()
        cleanup_photo(new_photo)
        raise
    if previous_photo != row.photo_key:
        cleanup_photo(previous_photo)
    return info(row, ident, user.nickname)


@router.put('/{ident}/reviews/mine')
def save(ident: int, data: ReviewInput, user: User = Depends(writer), db: Session = Depends(get_session)):
    return save_review(ident, data, user, db)


@router.put('/{ident}/reviews/mine/photo')
def save_with_photo(ident: int, image_file: Annotated[UploadFile, File()],
                    rating: Annotated[int, Form(ge=1, le=5)], memo: Annotated[str, Form(max_length=2000)],
                    public: Annotated[bool, Form()] = True,
                    user: User = Depends(writer), db: Session = Depends(get_session)):
    if not memo.strip():
        raise InputError(422, 'REVIEW_MEMO_REQUIRED', '리뷰 내용을 입력해 주세요.')
    return save_review(ident, ReviewInput(rating=rating, memo=memo, public=public), user, db, image_file)


@router.get('/{ident}/reviews/{review_id}/photo')
def read_photo(ident: int, review_id: int, authorization: str = Header(''), db: Session = Depends(get_session)):
    combo = target(db, ident)
    row = db.get(CombinationReview, review_id)
    if row is None or row.combination_id != combo.combination_id or not row.photo_key:
        raise InputError(404, 'PHOTO_NOT_FOUND', '사진이 없습니다.')
    if not row.public and authenticated_session(authorization, db).user_id != row.user_id:
        raise InputError(403, 'FORBIDDEN', '본인 사진만 볼 수 있습니다.')
    path = private_path(row.photo_key)
    if not path.is_file():
        raise InputError(404, 'PHOTO_NOT_FOUND', '사진이 없습니다.')
    return FileResponse(path, media_type='image/jpeg', headers={'Cache-Control': 'private, no-store'})


@router.delete('/{ident}/reviews/mine', status_code=204)
def remove(ident: int, user: User = Depends(current_user), db: Session = Depends(get_session)):
    db.scalar(select(User).where(User.user_id == user.user_id).with_for_update())
    combo = target(db, ident)
    row = db.scalar(select(CombinationReview).where(
        CombinationReview.combination_id == combo.combination_id,
        CombinationReview.user_id == user.user_id,
    ).with_for_update())
    if row is not None:
        reported = db.scalar(select(CombinationReviewReport.report_id).where(
            CombinationReviewReport.review_id == row.review_id,
        ).limit(1))
        if reported is not None or combination_review_hidden(db, row):
            key = row.photo_key
            row.memo, row.public, row.photo_key, row.updated_at = '', False, None, now()
            db.commit()
            cleanup_photo(key)
        else:
            key = row.photo_key
            db.delete(row)
            db.commit()
            cleanup_photo(key)


@router.post('/{ident}/reviews/{review_id}/reports', status_code=201)
def report_review(ident: int, review_id: int, data: ReviewReportInput,
                  user: User = Depends(current_user), db: Session = Depends(get_session)):
    combo = target(db, ident)
    row = db.scalar(select(CombinationReview).where(
        CombinationReview.review_id == review_id,
        CombinationReview.combination_id == combo.combination_id,
        CombinationReview.public.is_(True),
    ).with_for_update())
    if row is None:
        raise InputError(404, 'REVIEW_NOT_FOUND', '공개된 조합 후기를 찾을 수 없습니다.')
    if row.user_id == user.user_id:
        raise InputError(403, 'SELF_REPORT', '본인 후기는 신고할 수 없습니다.')
    previous = list(db.scalars(select(CombinationReviewReport).where(
        CombinationReviewReport.review_id == review_id,
        CombinationReviewReport.user_id == user.user_id,
    )))
    if already_reported(previous, review_revision(row)):
        raise InputError(409, 'REVIEW_ALREADY_REPORTED', '이미 신고한 후기입니다.')
    report = CombinationReviewReport(review_id=review_id, user_id=user.user_id, reason=data.reason,
                                     details=capture_review(row, data.details.strip()))
    db.add(report)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        duplicate = db.scalar(select(CombinationReviewReport.report_id).where(
            CombinationReviewReport.review_id == review_id,
            CombinationReviewReport.user_id == user.user_id,
            CombinationReviewReport.status == 'pending',
        ))
        if duplicate is not None:
            raise InputError(409, 'REVIEW_ALREADY_REPORTED', '이미 신고한 후기입니다.') from None
        raise
    return {'report_id': report.report_id, 'status': report.status}

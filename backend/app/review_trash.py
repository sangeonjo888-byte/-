"""내 리뷰의 일괄 삭제, 휴지통 및 복원을 제공합니다."""

from typing import Literal

from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel, Field
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .auth import current_user
from .db import get_session
from .entities import Combination, CombinationReview, Review, ReviewTrash, User, now
from .images import InputError
from .models import Food
from .review_evidence import review_deleted
from .review_evidence import combination_review_deleted
from .review_moderation import publication_restricted, review_hidden
from .storage import remove_photo

router = APIRouter(prefix='/api/users/me/review-trash', tags=['review trash'])
Kind = Literal['food', 'combinations']
SECONDS_PER_DAY = 86400
RETENTION = 30 * SECONDS_PER_DAY


class MoveInput(BaseModel):
    kind: Kind
    ids: list[int] = Field(min_length=1)


class RestoreInput(BaseModel):
    ids: list[int] = Field(min_length=1)
    replace_existing: bool = False


def review_type(kind):
    return (Review, Review.food_id) if kind == 'food' else (CombinationReview, CombinationReview.combination_id)


def active_reviews(kind, user_id):
    model, _ = review_type(kind)
    query = select(model).where(model.user_id == user_id)
    if kind == 'food':
        query = query.where(or_(Review.rating.is_not(None), Review.memo != '', Review.public.is_(True)))
    else:
        query = query.where(or_(CombinationReview.public.is_(True), CombinationReview.memo != ''))
    return query


def lock_account(db, user_id):
    db.scalar(select(User.user_id).where(User.user_id == user_id).with_for_update())


def archive(db, row, kind, timestamp):
    fields = ['rating', 'memo', 'public', 'created_at', 'photo_key']
    if kind == 'combinations':
        fields.append('updated_at')
    snapshot = {key: getattr(row, key) for key in fields}
    target_id = row.food_id if kind == 'food' else row.combination_id
    entry = ReviewTrash(user_id=row.user_id, kind=kind, target_id=target_id,
                        snapshot=snapshot, expires_at=timestamp + RETENTION)
    db.add(entry)
    if kind == 'food':
        # 후기 ID를 보존하여 신고 기록과 공개 제한을 유지합니다.
        row.rating, row.memo, row.public, row.photo_key = None, '', False, None
    else:
        # 조합 후기 신고의 연결 ID를 유지하면서 사용자 화면에서는 숨깁니다.
        row.memo, row.public, row.photo_key, row.updated_at = '', False, None, timestamp
    return entry


@router.get('/selection')
def selection(kind: Kind, response: Response, user: User = Depends(current_user),
              db: Session = Depends(get_session)):
    response.headers['Cache-Control'] = 'private, no-store'
    model, _ = review_type(kind)
    return list(db.scalars(active_reviews(kind, user.user_id).with_only_columns(model.review_id)))


@router.post('')
def move(data: MoveInput, user: User = Depends(current_user), db: Session = Depends(get_session)):
    lock_account(db, user.user_id)
    model, _ = review_type(data.kind)
    ids = set(data.ids)
    rows = list(db.scalars(active_reviews(data.kind, user.user_id).where(model.review_id.in_(ids))))
    if len(rows) != len(ids):
        raise InputError(409, 'REVIEW_SELECTION_CHANGED', '리뷰 목록이 변경되었습니다.')
    timestamp = now()
    entries = [archive(db, row, data.kind, timestamp) for row in rows]
    db.commit()
    return {'ids': [entry.trash_id for entry in entries]}


@router.get('')
def list_trash(response: Response, user: User = Depends(current_user), db: Session = Depends(get_session)):
    response.headers['Cache-Control'] = 'private, no-store'
    timestamp = now()
    lock_account(db, user.user_id)
    entries = list(db.scalars(select(ReviewTrash).where(ReviewTrash.user_id == user.user_id)
                             .order_by(ReviewTrash.trash_id.desc())))
    expired = [entry for entry in entries if entry.expires_at <= timestamp]
    active = [entry for entry in entries if entry.expires_at > timestamp]
    photos = {entry.snapshot.get('photo_key') for entry in expired} - {None}
    photos.difference_update(entry.snapshot.get('photo_key') for entry in active)
    if photos:
        for model in (Review, CombinationReview):
            photos.difference_update(db.scalars(select(model.photo_key).where(model.photo_key.in_(photos))))
    for entry in expired:
        db.delete(entry)
    result = []
    foods = {food.food_id: food for food in db.scalars(select(Food).where(
        Food.food_id.in_({entry.target_id for entry in active if entry.kind == 'food'})))}
    combinations = {combo.combination_id: combo for combo in db.scalars(select(Combination).where(
        Combination.combination_id.in_({entry.target_id for entry in active if entry.kind == 'combinations'})))}
    for entry in active:
        target = (foods if entry.kind == 'food' else combinations).get(entry.target_id)
        result.append({
            'id': entry.trash_id, 'kind': entry.kind, 'target_id': entry.target_id,
            'name': (target.name_ko if entry.kind == 'food' else target.name) if target else '',
            'name_en': target.name_en if target else '', 'memo': entry.snapshot['memo'],
            'days_remaining': (entry.expires_at - timestamp + SECONDS_PER_DAY - 1) // SECONDS_PER_DAY,
        })
    db.commit()
    for photo in photos:
        remove_photo(photo)
    return result


@router.post('/restore', status_code=204)
def restore(data: RestoreInput, user: User = Depends(current_user), db: Session = Depends(get_session)):
    lock_account(db, user.user_id)
    timestamp = now()
    ids = set(data.ids)
    entries = list(db.scalars(select(ReviewTrash).where(
        ReviewTrash.user_id == user.user_id, ReviewTrash.trash_id.in_(ids), ReviewTrash.expires_at > timestamp,
    )))
    if len(entries) != len(ids):
        raise InputError(404, 'REVIEW_TRASH_NOT_FOUND', '복원할 리뷰가 없거나 보관 기간이 지났습니다.')
    if len({(entry.kind, entry.target_id) for entry in entries}) != len(entries):
        raise InputError(409, 'REVIEW_RESTORE_CONFLICT', '같은 항목의 리뷰는 한 번에 하나만 복원할 수 있습니다.')
    for entry in entries:
        model, target_field = review_type(entry.kind)
        target_model = Food if entry.kind == 'food' else Combination
        if db.get(target_model, entry.target_id) is None:
            raise InputError(404, 'REVIEW_TRASH_NOT_FOUND', '리뷰의 원본 항목이 삭제되었습니다.')
        row = db.scalar(select(model).where(model.user_id == user.user_id, target_field == entry.target_id))
        deleted_row = (review_deleted(row) if entry.kind == 'food'
                       else combination_review_deleted(row)) if row is not None else False
        if row is not None and not deleted_row:
            if not data.replace_existing:
                raise InputError(409, 'REVIEW_RESTORE_CONFLICT', '이미 작성된 다른 리뷰가 있습니다.')
            archive(db, row, entry.kind, timestamp)
            db.flush()
        snapshot = dict(entry.snapshot)
        if entry.kind == 'food' and snapshot['public'] and (
            publication_restricted(db, user.user_id) or (row is not None and review_hidden(db, row))
        ):
            raise InputError(403, 'REVIEW_PUBLISH_RESTRICTED', '공개 리뷰 작성이 제한된 계정입니다.')
        if row is None:
            row = model(user_id=user.user_id, **{target_field.key: entry.target_id})
            db.add(row)
        for key, value in snapshot.items():
            setattr(row, key, value)
        db.delete(entry)
    db.commit()

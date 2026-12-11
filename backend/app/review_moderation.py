"""운영자가 음식·조합 후기 신고와 계정의 공개 작성 제한을 검토합니다."""
from base64 import b64decode
from collections import defaultdict
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel
from sqlalchemy import distinct, func, or_, select, update
from sqlalchemy.orm import Session

from .auth import current_user
from .config import settings
from .db import get_session
from .entities import Audit, Review, ReviewReport, User, Combination, CombinationReview, CombinationReviewReport
from .images import InputError
from .models import Food
from .review_evidence import report_evidence, review_deleted, combination_review_deleted
from .combination_catalog import public_combination_id


RESTRICTED = 'review_publish_restricted'
RESTORED = 'review_publish_restored'


def moderator(user: User = Depends(current_user)):
    if user.user_id not in settings.review_moderator_user_ids:
        raise InputError(403, 'REVIEW_MODERATOR_REQUIRED', '후기 관리 권한이 필요합니다.')
    return user


router = APIRouter(prefix='/api/moderation', tags=['review moderation'], dependencies=[Depends(moderator)])


def publication_restricted(db, user_id):
    return db.scalar(select(Audit.event).where(
        Audit.user_id == user_id, Audit.event.in_((RESTRICTED, RESTORED)),
    ).order_by(Audit.audit_id.desc()).limit(1)) == RESTRICTED


def _review_hidden(db, review, report_model, scope):
    hide = f'{scope}_hide:{review.review_id}:'
    restore = f'{scope}_restore:{review.review_id}:'
    event = db.scalar(select(Audit.event).where(
        Audit.user_id == review.user_id,
        or_(Audit.event.startswith(hide, autoescape=True), Audit.event.startswith(restore, autoescape=True)),
    ).order_by(Audit.audit_id.desc()).limit(1))
    if event is not None:
        return event.startswith(hide)
    return db.scalar(select(report_model.report_id).where(
        report_model.review_id == review.review_id, report_model.status == 'hidden',
    ).limit(1)) is not None


def review_hidden(db, review):
    return _review_hidden(db, review, ReviewReport, 'review')


def combination_review_hidden(db, review):
    return _review_hidden(db, review, CombinationReviewReport, 'combo')


def _reported_accounts(review_model, report_model, page, size, db):
    stats = select(
        review_model.user_id.label('author_id'),
        func.count(report_model.report_id).label('report_count'),
        func.count(distinct(review_model.review_id)).filter(report_model.status == 'pending').label('pending_reviews'),
        func.count(distinct(review_model.review_id)).filter(report_model.status == 'hidden').label('hidden_reviews'),
    ).join(report_model, report_model.review_id == review_model.review_id).group_by(review_model.user_id).subquery()
    latest = select(Audit.user_id, func.max(Audit.audit_id).label('audit_id')).where(
        Audit.event.in_((RESTRICTED, RESTORED)), Audit.user_id.is_not(None),
    ).group_by(Audit.user_id).subquery()
    query = (
        select(User.user_id, User.nickname, stats.c.report_count, stats.c.pending_reviews,
               stats.c.hidden_reviews, Audit.event)
        .select_from(User)
        .outerjoin(stats, stats.c.author_id == User.user_id)
        .outerjoin(latest, latest.c.user_id == User.user_id)
        .outerjoin(Audit, Audit.audit_id == latest.c.audit_id)
        .where(or_(stats.c.author_id.is_not(None), Audit.event == RESTRICTED))
        .order_by(func.coalesce(stats.c.pending_reviews, 0).desc(), User.user_id)
        .offset((page - 1) * size).limit(size + 1)
    )
    rows = db.execute(query).all()
    return {'items': [
        {'user_id': row.user_id, 'nickname': row.nickname, 'report_count': row.report_count or 0,
         'pending_reviews': row.pending_reviews or 0, 'hidden_reviews': row.hidden_reviews or 0,
         'publication_restricted': row.event == RESTRICTED}
        for row in rows[:size]
    ], 'has_more': len(rows) > size}


@router.get('/review-accounts')
def reported_accounts(page: int = Query(1, ge=1, le=1000000), size: int = Query(20, ge=1, le=50),
                      db: Session = Depends(get_session)):
    return _reported_accounts(Review, ReviewReport, page, size, db)


@router.get('/combination-review-accounts')
def combination_reported_accounts(page: int = Query(1, ge=1, le=1000000), size: int = Query(20, ge=1, le=50),
                                  db: Session = Depends(get_session)):
    return _reported_accounts(CombinationReview, CombinationReviewReport, page, size, db)


@router.get('/review-accounts/{user_id}/reviews')
def reported_reviews(user_id: int, page: int = Query(1, ge=1, le=1000000), size: int = Query(10, ge=1, le=25),
                     db: Session = Depends(get_session)):
    reported = select(ReviewReport.report_id).where(ReviewReport.review_id == Review.review_id).exists()
    pending = select(ReviewReport.report_id).where(
        ReviewReport.review_id == Review.review_id, ReviewReport.status == 'pending',
    ).exists()
    rows = db.execute(select(Review, Food.name_ko).join(Food).where(
        Review.user_id == user_id, reported,
    ).order_by(pending.desc(), Review.review_id.desc()).offset((page - 1) * size).limit(size + 1)).all()
    reports = defaultdict(list)
    for item in db.scalars(select(ReviewReport).where(
        ReviewReport.review_id.in_(review.review_id for review, _ in rows[:size]),
    ).order_by(ReviewReport.report_id)):
        details, snapshot = report_evidence(item.details)
        evidence = None if snapshot is None else {
            'memo': snapshot.get('memo'), 'rating': snapshot.get('rating'),
            'photo_url': f'/moderation/report-photos/{item.report_id}' if snapshot.get('photo') else None,
        }
        reports[item.review_id].append({'report_id': item.report_id, 'reason': item.reason,
                                        'details': details, 'status': item.status, 'evidence': evidence})
    return {'items': [
        {'review_id': review.review_id, 'food_name': food_name,
         'rating': review.rating if review.public else None, 'memo': review.memo if review.public else None,
         'public': review.public, 'deleted': review_deleted(review), 'hidden': review_hidden(db, review),
         'reports': reports[review.review_id]}
        for review, food_name in rows[:size]
    ], 'has_more': len(rows) > size}


@router.get('/combination-review-accounts/{user_id}/reviews')
def combination_reported_reviews(user_id: int, page: int = Query(1, ge=1, le=1000000),
                                 size: int = Query(10, ge=1, le=25), db: Session = Depends(get_session)):
    reported = select(CombinationReviewReport.report_id).where(
        CombinationReviewReport.review_id == CombinationReview.review_id).exists()
    pending = select(CombinationReviewReport.report_id).where(
        CombinationReviewReport.review_id == CombinationReview.review_id,
        CombinationReviewReport.status == 'pending').exists()
    rows = db.execute(select(CombinationReview, Combination).join(Combination).where(
        CombinationReview.user_id == user_id, reported,
    ).order_by(pending.desc(), CombinationReview.review_id.desc()).offset((page-1)*size).limit(size+1)).all()
    reports = defaultdict(list)
    for item in db.scalars(select(CombinationReviewReport).where(
        CombinationReviewReport.review_id.in_([review.review_id for review, _ in rows[:size]]),
    ).order_by(CombinationReviewReport.report_id)):
        details, snapshot = report_evidence(item.details)
        evidence = None if snapshot is None else {'memo': snapshot.get('memo'), 'rating': snapshot.get('rating')}
        reports[item.review_id].append({'report_id': item.report_id, 'reason': item.reason,
                                       'details': details, 'status': item.status, 'evidence': evidence})
    return {'items': [
        {'review_id': review.review_id, 'combination_id': public_combination_id(combo),
         'combination_name': combo.name, 'rating': review.rating if review.public else None,
         'memo': review.memo if review.public else None, 'public': review.public,
         'deleted': combination_review_deleted(review), 'hidden': combination_review_hidden(db, review),
         'reports': reports[review.review_id]}
        for review, combo in rows[:size]
    ], 'has_more': len(rows) > size}


@router.get('/report-photos/{report_id}')
def reported_photo(report_id: int, db: Session = Depends(get_session)):
    report = db.get(ReviewReport, report_id)
    evidence = report_evidence(report.details)[1] if report is not None else None
    if not evidence or not evidence.get('photo'):
        raise InputError(404, 'PHOTO_NOT_FOUND', '신고 당시 사진이 없습니다.')
    return Response(b64decode(evidence['photo']), media_type='image/jpeg',
                    headers={'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'})


class ReviewDecision(BaseModel):
    decision: Literal['hide', 'dismiss', 'restore']


def _decide_review(review_model, report_model, scope, review_id, data, actor, db):
    review = db.scalar(select(review_model).where(review_model.review_id == review_id).with_for_update())
    if review is None:
        raise InputError(404, 'REVIEW_NOT_FOUND', '후기를 찾을 수 없습니다.')
    was_hidden = data.decision == 'restore' and _review_hidden(db, review, report_model, scope)
    source, target = {'hide': ('pending', 'hidden'), 'dismiss': ('pending', 'dismissed'),
                      'restore': ('hidden', 'restored')}[data.decision]
    changed = db.execute(update(report_model).where(
        report_model.review_id == review_id, report_model.status == source,
    ).values(status=target))
    if not changed.rowcount and not was_hidden:
        raise InputError(409, 'REVIEW_DECISION_STALE', '처리할 신고가 변경되었습니다. 목록을 새로고침해 주세요.')
    if data.decision == 'hide':
        review.public = False
    db.add(Audit(user_id=review.user_id, event=f'{scope}_{data.decision}:{review_id}:{actor.user_id}'))
    db.commit()
    return {'review_id': review_id, 'status': target}


@router.post('/reviews/{review_id}/decision')
def decide_review(review_id: int, data: ReviewDecision, actor: User = Depends(moderator),
                  db: Session = Depends(get_session)):
    return _decide_review(Review, ReviewReport, 'review', review_id, data, actor, db)


@router.post('/combination-reviews/{review_id}/decision')
def decide_combination_review(review_id: int, data: ReviewDecision, actor: User = Depends(moderator),
                              db: Session = Depends(get_session)):
    return _decide_review(CombinationReview, CombinationReviewReport, 'combo', review_id, data, actor, db)


class ReviewPublication(BaseModel):
    restricted: bool


@router.put('/review-accounts/{user_id}/publication')
@router.put('/combination-review-accounts/{user_id}/publication')
def set_review_publication(user_id: int, data: ReviewPublication, actor: User = Depends(moderator),
                           db: Session = Depends(get_session)):
    user = db.scalar(select(User).where(User.user_id == user_id).with_for_update())
    if user is None:
        raise InputError(404, 'USER_NOT_FOUND', '계정을 찾을 수 없습니다.')
    restricted = publication_restricted(db, user_id)
    if data.restricted and not restricted:
        food_report = db.scalar(select(ReviewReport.report_id).join(Review).where(Review.user_id == user_id).limit(1))
        combo_report = db.scalar(select(CombinationReviewReport.report_id).join(CombinationReview).where(
            CombinationReview.user_id == user_id).limit(1))
        if food_report is None and combo_report is None:
            raise InputError(404, 'REPORTED_ACCOUNT_NOT_FOUND', '신고 이력이 있는 계정을 찾을 수 없습니다.')
    if data.restricted != restricted:
        event = RESTRICTED if data.restricted else RESTORED
        action = 'restrict' if data.restricted else 'restore'
        db.add_all([Audit(user_id=user_id, event=event),
                    Audit(user_id=actor.user_id, event=f'review_{action}_user:{user_id}')])
        db.commit()
    return {'user_id': user_id, 'publication_restricted': data.restricted}

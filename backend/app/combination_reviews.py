"""꿀조합별 공개 후기와 본인 후기의 조회·수정·삭제를 제공합니다."""
import logging
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Form, Header, Query, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel,Field,field_validator
from sqlalchemy import func,select
from sqlalchemy.orm import Session
from .auth import authenticated_session, current_user
from .community import writer
from .db import get_session
from .entities import Combination,CombinationReview,User,now
from .images import InputError
from .storage import private_path, remove_photo, save_photo
from .combination_catalog import resolve_combination

router=APIRouter(prefix='/api/combinations',tags=['combination reviews'])
logger = logging.getLogger(__name__)

class ReviewInput(BaseModel):
    rating:int=Field(ge=1,le=5)
    memo:str=Field(min_length=1,max_length=2000)
    public:bool=True
    photo_action: Literal['publish', 'remove'] | None = None
    @field_validator('memo',mode='before')
    @classmethod
    def trim(cls,value):return value.strip() if isinstance(value,str) else value

def target(db,ident):
    return resolve_combination(db,ident)

def info(row,ident,nickname=None):
    photo_url = (f'/api/combinations/{ident}/reviews/{row.review_id}/photo?v={row.photo_key[:-4]}'
                 if row.photo_key else None)
    return {'review_id':row.review_id,'combination_id':ident,'rating':row.rating,'memo':row.memo,
            'public':row.public,'nickname':nickname,'created_at':row.created_at,'updated_at':row.updated_at,
            'photo_url':photo_url}

@router.get('/{ident}/reviews')
def public_reviews(ident:int, page:int | None=Query(None,ge=1,le=1000000),
                   size:int=Query(15,ge=1,le=100), db:Session=Depends(get_session)):
    combo=target(db,ident)
    conditions = (CombinationReview.combination_id == combo.combination_id, CombinationReview.public.is_(True))
    query = select(CombinationReview, User.nickname).join(User).where(*conditions).order_by(
        CombinationReview.updated_at.desc(), CombinationReview.review_id.desc(),
    )
    if page is None:
        return [info(row, ident, nickname) for row, nickname in db.execute(query.limit(100))]
    rows = db.execute(query.offset((page - 1) * size).limit(size))
    total = db.scalar(select(func.count()).select_from(CombinationReview).join(User).where(*conditions))
    return {'items': [info(row, ident, nickname) for row, nickname in rows],
            'total': total, 'page': page, 'size': size}

@router.get('/{ident}/reviews/mine')
def mine(ident:int,user:User=Depends(current_user),db:Session=Depends(get_session)):
    combo=target(db,ident)
    row=db.scalar(select(CombinationReview).where(CombinationReview.combination_id==combo.combination_id,CombinationReview.user_id==user.user_id))
    return info(row,ident,user.nickname) if row else None

def cleanup_photo(key):
    try:
        remove_photo(key)
    except OSError:
        logger.warning('combination_review_photo_cleanup_failed', exc_info=True)


def save_review(ident, data, user, db, image_file=None):
    db.scalar(select(User).where(User.user_id == user.user_id).with_for_update())
    combo = target(db, ident)
    row = db.scalar(select(CombinationReview).where(
        CombinationReview.combination_id == combo.combination_id, CombinationReview.user_id == user.user_id,
    ))
    previous_photo = row.photo_key if row else None
    if previous_photo and not row.public and data.public and not data.photo_action and image_file is None:
        raise InputError(422, 'REVIEW_PHOTO_ACTION_REQUIRED', '기존 사진을 공개할지 선택해 주세요.')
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
        CombinationReview.combination_id == combo.combination_id, CombinationReview.user_id == user.user_id,
    ))
    if row:
        key = row.photo_key
        db.delete(row)
        db.commit()
        cleanup_photo(key)

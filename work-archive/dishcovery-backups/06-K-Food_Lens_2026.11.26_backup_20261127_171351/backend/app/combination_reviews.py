"""꿀조합별 공개 후기와 본인 후기의 조회·수정·삭제를 제공합니다."""
from fastapi import APIRouter,Depends
from pydantic import BaseModel,Field,field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session
from .auth import current_user
from .community import writer
from .config import settings
from .db import get_session
from .entities import Combination,CombinationReview,User,now
from .images import InputError
from . import convenience_preview

router=APIRouter(prefix='/api/combinations',tags=['combination reviews'])

class ReviewInput(BaseModel):
    rating:int=Field(ge=1,le=5)
    memo:str=Field(min_length=1,max_length=2000)
    public:bool=True
    @field_validator('memo',mode='before')
    @classmethod
    def trim(cls,value):return value.strip() if isinstance(value,str) else value

def target(db,ident):
    if settings.demo_data and convenience_preview.load_catalog():
        catalog=convenience_preview.load_catalog()[1]
        if not any(c['combination_id']==ident for c in catalog):
            raise InputError(404,'COMBINATION_NOT_FOUND','조합이 없습니다.')
        combo=db.scalar(select(Combination).where(Combination.source_combination_id==ident))
    else:combo=db.get(Combination,ident)
    if combo is None:raise InputError(404,'COMBINATION_NOT_FOUND','조합이 없습니다.')
    return combo

def info(row,ident,nickname=None):
    return {'review_id':row.review_id,'combination_id':ident,'rating':row.rating,'memo':row.memo,'public':row.public,'nickname':nickname,'created_at':row.created_at,'updated_at':row.updated_at}

@router.get('/{ident}/reviews')
def public_reviews(ident:int,db:Session=Depends(get_session)):
    combo=target(db,ident)
    return [info(r,ident,u.nickname) for r,u in db.execute(select(CombinationReview,User).join(User).where(CombinationReview.combination_id==combo.combination_id,CombinationReview.public.is_(True)).order_by(CombinationReview.updated_at.desc(),CombinationReview.review_id.desc()).limit(100))]

@router.get('/{ident}/reviews/mine')
def mine(ident:int,user:User=Depends(current_user),db:Session=Depends(get_session)):
    combo=target(db,ident)
    row=db.scalar(select(CombinationReview).where(CombinationReview.combination_id==combo.combination_id,CombinationReview.user_id==user.user_id))
    return info(row,ident,user.nickname) if row else None

@router.put('/{ident}/reviews/mine')
def save(ident:int,data:ReviewInput,user:User=Depends(writer),db:Session=Depends(get_session)):
    db.scalar(select(User).where(User.user_id==user.user_id).with_for_update())
    combo=target(db,ident)
    row=db.scalar(select(CombinationReview).where(CombinationReview.combination_id==combo.combination_id,CombinationReview.user_id==user.user_id))
    if row is None:
        row=CombinationReview(combination_id=combo.combination_id,user_id=user.user_id,**data.model_dump());db.add(row)
    else:
        for key,value in data.model_dump().items():setattr(row,key,value)
        row.updated_at=now()
    db.commit();return info(row,ident,user.nickname)

@router.delete('/{ident}/reviews/mine',status_code=204)
def remove(ident:int,user:User=Depends(current_user),db:Session=Depends(get_session)):
    combo=target(db,ident)
    row=db.scalar(select(CombinationReview).where(CombinationReview.combination_id==combo.combination_id,CombinationReview.user_id==user.user_id))
    if row:db.delete(row);db.commit()

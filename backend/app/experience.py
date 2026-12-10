from datetime import date, datetime, timedelta
from hashlib import sha256
import logging
from uuid import uuid4
from zipfile import BadZipFile, ZipFile
from zoneinfo import ZoneInfo
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, UploadFile, Form, Header, Query, Response
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import delete, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import convenience_preview
from .auth import current_user, authenticated_session
from .catalog import food_display_photos, food_info, photo_cutout, photo_info, photo_storage_path, visible_foods, usable_photos
from .config import settings
from .db import get_session
from .entities import (User, UserFood, Review, ReviewReport, Region, RegionFood, TravelCheck, TravelPhoto, Product, Combination, CombinationItem, SavedCombination, CombinationReview, Mission, ChallengeRecord, UserStats, GradeHistory, FoodPhoto)
from .images import InputError, MAX_BYTES, sanitize_image
from .models import Food
from .community import writer
from .storage import save_photo, private_path, remove_photo
from .combination_catalog import resolve_combination, public_combination_id
from .daily_combinations import recommended_combination
from .combination_reviews import info as combination_review_info
from .review_moderation import publication_restricted, review_hidden
from .review_evidence import already_reported, capture_review, review_deleted, review_revision
from .ai import challenge_score, image_vector, text_vectors

router=APIRouter(prefix='/api',tags=['experience'])
logger = logging.getLogger(__name__)

SEOUL = ZoneInfo('Asia/Seoul')

def today(): return datetime.now(SEOUL).date()
GRADES=[(0,'새싹'),(500,'입문'),(1500,'도전자'),(3000,'미식가'),(5000,'장인'),(8000,'마스터')]
LEVELS={
    'beginner':{'label':'초보','guide':'음식 한 접시를 크게 담아보세요. 음식과 색감만 비교해요.','weights':{'food':80,'shape':0,'color':20,'composition':0,'plating':0}},
    'intermediate':{'label':'중수','guide':'같은 음식을 선택하고 그릇의 방향과 전체 구도까지 맞춰보세요.','weights':{'food':55,'shape':15,'color':20,'composition':10,'plating':0}},
    'advanced':{'label':'고수','guide':'재료 위치, 촬영 각도, 색감과 담음새까지 세밀하게 맞춰보세요.','weights':{'food':40,'shape':20,'color':15,'composition':15,'plating':10}},
}
def grade(exp): return next(name for minimum,name in reversed(GRADES) if exp>=minimum)
def require_food(db,food_id):
    food=db.scalar(select(Food).where(Food.food_id==food_id,visible_foods()))
    if not food: raise InputError(404,'FOOD_NOT_FOUND','음식을 찾을 수 없습니다.')
    return food

class FoodFlags(BaseModel):
    favorite: bool=False
    wanted: bool=False
    eaten: bool=False

@router.get('/users/me/foods')
def my_foods(user: User=Depends(current_user),db: Session=Depends(get_session)):
    return [{**food_info(db,food),'favorite':r.favorite,'wanted':r.wanted,'eaten':r.eaten,'collected':r.collected} for r,food in db.execute(select(UserFood,Food).join(Food).where(UserFood.user_id==user.user_id,visible_foods()).order_by(UserFood.food_id))]

@router.put('/users/me/foods/{food_id}')
def save_food(food_id: int,data: FoodFlags,user: User=Depends(current_user),db: Session=Depends(get_session)):
    db.scalar(select(User).where(User.user_id==user.user_id).with_for_update())
    require_food(db,food_id)
    row=db.get(UserFood,(user.user_id,food_id))
    if row is None: row=UserFood(user_id=user.user_id,food_id=food_id); db.add(row)
    for key,value in data.model_dump().items(): setattr(row,key,value)
    db.commit(); return {'food_id':food_id,**data.model_dump(),'collected':row.collected}

@router.delete('/users/me/foods/{food_id}',status_code=204)
def delete_food(food_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    db.execute(delete(UserFood).where(UserFood.user_id==user.user_id,UserFood.food_id==food_id)); db.commit()

class ReviewInput(BaseModel):
    rating: int | None = Field(default=None, ge=1, le=5)
    memo: str=Field(max_length=2000)
    public: bool=False
    photo_action: Literal['publish', 'remove'] | None = None

    @model_validator(mode='after')
    def require_content(self):
        self.memo = self.memo.strip()
        if self.rating is None and not self.memo:
            raise ValueError('별점이나 리뷰 내용을 입력해 주세요.')
        return self

def review_info(row,user_name=None):
    return {'review_id':row.review_id,'food_id':row.food_id,'rating':row.rating,'memo':row.memo,'public':row.public,'nickname':user_name,'created_at':row.created_at,'photo_url':f'/api/reviews/{row.review_id}/photo' if row.photo_key else None}

@router.get('/foods/{food_id}/reviews')
def public_reviews(food_id: int, response: Response, page: int | None = Query(None, ge=1, le=1000000),
                   size: int = Query(15, ge=1, le=100), exclude_mine: bool = False,
                   authorization: str = Header(''), db: Session=Depends(get_session)):
    require_food(db,food_id)
    viewer_id = authenticated_session(authorization, db).user_id if authorization else None
    if viewer_id is not None:
        response.headers['Cache-Control'] = 'private, no-store'
        response.headers['Vary'] = 'Authorization'
    conditions = [Review.food_id == food_id, Review.public.is_(True)]
    if exclude_mine and viewer_id is not None:
        conditions.append(Review.user_id != viewer_id)
    query = select(Review, User.nickname).join(User).where(*conditions).order_by(
        Review.created_at.desc(), Review.review_id.desc(),
    )
    if page is None:
        return [review_info(row, name) for row, name in db.execute(query.limit(100))]
    rows = db.execute(query.offset((page - 1) * size).limit(size)).all()
    reports = {}
    if viewer_id is not None and rows:
        ids = [row.review_id for row, _ in rows]
        for report in db.scalars(select(ReviewReport).where(
            ReviewReport.user_id == viewer_id, ReviewReport.review_id.in_(ids),
        )):
            reports.setdefault(report.review_id, []).append(report)
    items = []
    for row, name in rows:
        previous = reports.get(row.review_id, ())
        revision = review_revision(row)
        items.append({**review_info(row, name), 'own': row.user_id == viewer_id, 'revision': revision,
                      'reported': bool(previous and already_reported(previous, revision))})
    total = db.scalar(select(func.count()).select_from(Review).where(*conditions))
    return {'items': items, 'total': total, 'page': page, 'size': size}

@router.get('/users/me/reviews')
def my_reviews(
    user: User=Depends(current_user), db: Session=Depends(get_session),
    page: int | None = Query(None, ge=1), size: int = Query(10, ge=1, le=100),
    sort: Literal['recent', 'rating-high', 'rating-low'] = 'recent',
):
    conditions = (
        Review.user_id == user.user_id,
        or_(Review.rating.is_not(None), Review.memo != '', Review.public.is_(True)),
    )
    query = select(Review).where(*conditions)
    if page is None:
        return [review_info(row) for row in db.scalars(query.order_by(Review.review_id.desc()).limit(100))]
    if sort == 'rating-high':
        query = query.order_by(Review.rating.desc().nulls_last())
    elif sort == 'rating-low':
        query = query.order_by(Review.rating.asc().nulls_last())
    query = query.order_by(Review.review_id.desc())
    items = [review_info(row) for row in db.scalars(query.offset((page - 1) * size).limit(size))]
    total = db.scalar(select(func.count()).select_from(Review).where(*conditions))
    return {'items': items, 'total': total, 'page': page, 'size': size}


@router.get('/users/me/combination-reviews')
def my_combination_reviews(user: User=Depends(current_user), db: Session=Depends(get_session)):
    query = select(CombinationReview, Combination).join(Combination).where(
        CombinationReview.user_id == user.user_id, convenience_preview.public_combinations(),
    ).order_by(CombinationReview.updated_at.desc(), CombinationReview.review_id.desc())
    rows = db.execute(query).all()
    if not rows:
        return []
    from_database = convenience_preview.database_ready(db)
    file_catalog = convenience_preview.load_catalog() if settings.demo_data and not from_database else None
    file_ids = {item['combination_id'] for item in file_catalog[1]} if file_catalog else None
    items = []
    for review, combination in rows:
        if from_database:
            if combination.source_combination_id is None or combination.catalog_data is None:
                continue
            ident = combination.source_combination_id
        elif file_ids is not None:
            ident = combination.source_combination_id
            if ident not in file_ids:
                continue
        else:
            ident = combination.combination_id
        items.append({
            **combination_review_info(review, ident, user.nickname),
            'combination_name': combination.name, 'combination_name_en': combination.name_en,
        })
    return items

@router.put('/foods/{food_id}/review')
def save_review(food_id: int,data: ReviewInput,user: User=Depends(writer),db: Session=Depends(get_session)):
    db.scalar(select(User).where(User.user_id==user.user_id).with_for_update())
    require_food(db,food_id)
    row=db.scalar(select(Review).where(Review.user_id==user.user_id,Review.food_id==food_id).with_for_update())
    if data.public:
        if publication_restricted(db, user.user_id):
            raise InputError(403, 'REVIEW_PUBLICATION_RESTRICTED', '이 계정의 공개 후기 작성이 제한되어 있습니다.')
        if row is not None and review_hidden(db, row):
            raise InputError(403, 'REVIEW_HIDDEN', '운영자가 숨긴 후기는 검토가 끝난 뒤 공개할 수 있습니다.')
        if row is not None and not row.public and row.photo_key and data.photo_action is None:
            raise InputError(409, 'REVIEW_PHOTO_CHOICE_REQUIRED', '기존 비공개 사진을 공개에 포함할지 선택해 주세요.')
    fields = data.model_dump(exclude={'photo_action'})
    removed_photo = None
    if row is None:
        row = Review(user_id=user.user_id, food_id=food_id, **fields)
        db.add(row)
    else:
        for key, value in fields.items():
            setattr(row, key, value)
        if data.photo_action == 'remove':
            removed_photo, row.photo_key = row.photo_key, None
    db.commit()
    if removed_photo:
        try:
            remove_photo(removed_photo)
        except OSError:
            logger.warning('review_photo_cleanup_failed review_id=%s', row.review_id)
    return review_info(row)

def own_review(db,review_id,user):
    row=db.scalar(select(Review).where(Review.review_id == review_id).with_for_update())
    if not row or review_deleted(row): raise InputError(404,'REVIEW_NOT_FOUND','리뷰가 없습니다.')
    if row.user_id!=user.user_id: raise InputError(403,'FORBIDDEN','본인 리뷰만 변경할 수 있습니다.')
    return row

class ReviewReportInput(BaseModel):
    reason: Literal[
        'profanity', 'sexual_harassment', 'family_insult', 'spam', 'malicious_off_topic',
        'abuse', 'privacy', 'false_info', 'other',
    ]
    details: str = Field(default='', max_length=300)


@router.post('/reviews/{review_id}/reports', status_code=201)
def report_review(review_id: int, data: ReviewReportInput, user: User=Depends(current_user),
                  db: Session=Depends(get_session)):
    review = db.scalar(select(Review).join(Food).where(
        Review.review_id == review_id, Review.public.is_(True), visible_foods()
    ).with_for_update(of=Review))
    if review is None:
        raise InputError(404, 'REVIEW_NOT_FOUND', '공개된 후기를 찾을 수 없습니다.')
    if review.user_id == user.user_id:
        raise InputError(403, 'SELF_REPORT', '본인 후기는 신고할 수 없습니다.')

    previous = list(db.scalars(select(ReviewReport).where(
        ReviewReport.review_id == review_id, ReviewReport.user_id == user.user_id,
    )))
    if already_reported(previous, review_revision(review)):
        raise InputError(409, 'REVIEW_ALREADY_REPORTED', '이미 신고한 후기입니다.')
    report = ReviewReport(review_id=review_id, user_id=user.user_id, reason=data.reason,
                          details=capture_review(review, data.details.strip()))
    db.add(report)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        duplicate = db.scalar(select(ReviewReport.report_id).where(
            ReviewReport.review_id == review_id, ReviewReport.user_id == user.user_id,
            ReviewReport.status == 'pending',
        ))
        if duplicate is not None:
            raise InputError(409, 'REVIEW_ALREADY_REPORTED', '이미 신고한 후기입니다.') from None
        raise
    return {'report_id': report.report_id, 'status': report.status}


@router.get('/foods/{food_id}/review')
def my_food_review(food_id:int,user:User=Depends(current_user),db:Session=Depends(get_session)):
    require_food(db,food_id)
    row=db.scalar(select(Review).where(Review.user_id==user.user_id,Review.food_id==food_id))
    return review_info(row,user.nickname) if row and not review_deleted(row) else None

@router.delete('/reviews/{review_id}',status_code=204)
def remove_review(review_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    row = own_review(db, review_id, user)
    key = row.photo_key
    has_reports = db.scalar(select(ReviewReport.report_id).where(
        ReviewReport.review_id == review_id,
    ).limit(1))
    if has_reports is not None or review_hidden(db, row):
        row.rating, row.memo, row.public, row.photo_key = None, '', False, None
    else:
        db.delete(row)
    db.commit()
    remove_photo(key)

@router.post('/reviews/{review_id}/photo')
def review_photo(review_id: int,image_file: UploadFile=File(),user: User=Depends(current_user),db: Session=Depends(get_session)):
    db.scalar(select(User).where(User.user_id == user.user_id).with_for_update())
    row = own_review(db, review_id, user)
    if row.public and publication_restricted(db, user.user_id):
        raise InputError(403, 'REVIEW_PUBLICATION_RESTRICTED', '이 계정의 공개 후기 작성이 제한되어 있습니다.')
    old=row.photo_key; key,_=save_photo(image_file)
    try: row.photo_key=key; db.commit()
    except Exception: remove_photo(key); raise
    remove_photo(old); return review_info(row)

@router.get('/reviews/{review_id}/photo')
def read_review_photo(review_id: int,authorization: str=Header(''),db: Session=Depends(get_session)):
    row=db.get(Review,review_id)
    if not row or review_deleted(row): raise InputError(404,'REVIEW_NOT_FOUND','리뷰가 없습니다.')
    if row.public: require_food(db,row.food_id)
    if not row.public:
        session=authenticated_session(authorization,db)
        if row.user_id!=session.user_id: raise InputError(403,'FORBIDDEN','본인 사진만 볼 수 있습니다.')
    if not row.photo_key: raise InputError(404,'PHOTO_NOT_FOUND','사진이 없습니다.')
    return FileResponse(private_path(row.photo_key),media_type='image/jpeg',headers={'Cache-Control':'private, no-store'})

@router.delete('/reviews/{review_id}/photo',status_code=204)
def delete_review_photo(review_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=own_review(db,review_id,user);key=row.photo_key;row.photo_key=None;db.commit();remove_photo(key)

@router.get('/regions')
def regions(db: Session=Depends(get_session)):
    visible = {food.food_id: food for food in db.scalars(
        select(Food).join(RegionFood, RegionFood.food_id == Food.food_id).where(visible_foods()))}
    photos = food_display_photos(db, list(visible))
    result=[]
    for region in db.scalars(select(Region).order_by(Region.region_id)):
        foods=[]
        for item in db.scalars(select(RegionFood).where(RegionFood.region_id==region.region_id).order_by(RegionFood.region_food_id)):
            food=visible.get(item.food_id)
            foods.append({'region_food_id':item.region_food_id,'name_ko':item.name_ko,'name_en':item.name_en,
                'food_id':food.food_id if food else None,'photo':next(iter(photos.get(item.food_id, [])), None),
                'description_ko':food.description_ko if food else '', 'description_en':food.description_en if food else ''})
        result.append({'region_id':region.region_id,'name_ko':region.name_ko,'name_en':region.name_en,'map_x':region.map_x,'map_y':region.map_y,'foods':foods})
    return result


def check_info(db,row):
    photos=list(db.scalars(select(TravelPhoto).where(TravelPhoto.check_id==row.check_id).order_by(TravelPhoto.created_at,TravelPhoto.photo_id)))
    return {'check_id':row.check_id,'region_food_id':row.region_food_id,'visited_on':row.visited_on,'place':row.place,'memo':row.memo,'cover_photo_id':row.cover_photo_id,'photos':[{'photo_id':p.photo_id,'url':f'/api/travel-photos/{p.photo_id}'} for p in photos]}

@router.get('/travel-checks')
def travel_checks(user: User=Depends(current_user),db: Session=Depends(get_session)):
    return [check_info(db,row) for row in db.scalars(select(TravelCheck).where(TravelCheck.user_id==user.user_id).order_by(TravelCheck.check_id))]

class CheckInput(BaseModel):
    visited_on: date
    place: str=Field('',max_length=200)
    memo: str=Field('',max_length=2000)

@router.put('/travel-checks/{region_food_id}')
def put_check(region_food_id: int,data: CheckInput,user: User=Depends(current_user),db: Session=Depends(get_session)):
    db.scalar(select(User).where(User.user_id==user.user_id).with_for_update())
    if data.visited_on>today(): raise InputError(422,'FUTURE_VISIT','미래 날짜는 방문 기록으로 저장할 수 없습니다.')
    if not db.get(RegionFood,region_food_id): raise InputError(404,'REGION_FOOD_NOT_FOUND','지역 음식이 없습니다.')
    row=db.scalar(select(TravelCheck).where(TravelCheck.user_id==user.user_id,TravelCheck.region_food_id==region_food_id))
    if row is None: row=TravelCheck(user_id=user.user_id,region_food_id=region_food_id,visited_on=data.visited_on.isoformat()); db.add(row)
    row.visited_on=data.visited_on.isoformat(); row.place=data.place; row.memo=data.memo
    db.commit(); return check_info(db,row)

def own_check(db,check_id,user):
    row=db.get(TravelCheck,check_id)
    if not row: raise InputError(404,'CHECK_NOT_FOUND','여행 기록이 없습니다.')
    if row.user_id!=user.user_id: raise InputError(403,'FORBIDDEN','본인 기록만 접근할 수 있습니다.')
    return row

@router.delete('/travel-checks/{region_food_id}',status_code=204)
def delete_check(region_food_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=db.scalar(select(TravelCheck).where(TravelCheck.user_id==user.user_id,TravelCheck.region_food_id==region_food_id))
    if row is None: return
    photos=list(db.scalars(select(TravelPhoto).where(TravelPhoto.check_id==row.check_id)))
    for p in photos: db.delete(p)
    db.flush()
    db.delete(row); db.commit()
    for p in photos: remove_photo(p.storage_key)

@router.post('/travel-checks/{check_id}/photos',status_code=201)
def add_travel_photo(check_id: int,image_file: UploadFile=File(),user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=own_check(db,check_id,user)
    db.execute(select(TravelCheck).where(TravelCheck.check_id==check_id).with_for_update()).scalar_one()
    if db.scalar(select(func.count()).select_from(TravelPhoto).where(TravelPhoto.check_id==check_id))>=5: raise InputError(422,'PHOTO_LIMIT','여행 기록에는 사진을 최대 5장 저장할 수 있습니다.')
    key,_=save_photo(image_file); photo=TravelPhoto(photo_id=str(uuid4()),check_id=check_id,storage_key=key)
    try:
        db.add(photo)
        if not row.cover_photo_id: row.cover_photo_id=photo.photo_id
        db.commit()
    except Exception: remove_photo(key); raise
    return check_info(db,row)

def own_travel_photo(db,photo_id,user):
    photo=db.get(TravelPhoto,photo_id)
    if not photo: raise InputError(404,'PHOTO_NOT_FOUND','사진이 없습니다.')
    return photo,own_check(db,photo.check_id,user)

@router.get('/travel-photos/{photo_id}')
def get_photo(photo_id: str,user: User=Depends(current_user),db: Session=Depends(get_session)):
    photo,_=own_travel_photo(db,photo_id,user)
    return FileResponse(private_path(photo.storage_key),media_type='image/jpeg',headers={'Cache-Control':'private, no-store'})

@router.put('/travel-photos/{photo_id}/cover')
def set_cover(photo_id: str,user: User=Depends(current_user),db: Session=Depends(get_session)):
    photo,row=own_travel_photo(db,photo_id,user); row.cover_photo_id=photo.photo_id; db.commit(); return check_info(db,row)

@router.delete('/travel-photos/{photo_id}',status_code=204)
def remove_travel_photo(photo_id: str,user: User=Depends(current_user),db: Session=Depends(get_session)):
    photo,row=own_travel_photo(db,photo_id,user); key=photo.storage_key; db.delete(photo); db.flush()
    if row.cover_photo_id==photo_id: row.cover_photo_id=db.scalar(select(TravelPhoto.photo_id).where(TravelPhoto.check_id==row.check_id).order_by(TravelPhoto.created_at,TravelPhoto.photo_id))
    db.commit(); remove_photo(key)

@router.get('/travel-map')
def travel_map(user: User=Depends(current_user),db: Session=Depends(get_session)):
    checked={r.region_food_id for r in db.scalars(select(TravelCheck).where(TravelCheck.user_id==user.user_id))}
    return [{**r,'checked':sum(f['region_food_id'] in checked for f in r['foods']),'total':len(r['foods']),'progress':round(100*sum(f['region_food_id'] in checked for f in r['foods'])/len(r['foods'])) if r['foods'] else 0} for r in regions(db)]

def product_info(p):
    from .content_policy import ingredient_information
    return {'product_id':p.product_id,'brand':p.brand,'name':p.name,'name_en':p.name_en,'volume':p.volume,'volume_en':p.volume_en,
            'is_demo':p.is_demo,**ingredient_information(p.ingredients,p.ingredients_en,p.catalog_data)}

@router.get('/convenience/brands')
def brands(db: Session=Depends(get_session)):
    if convenience_preview.database_ready(db):
        return sorted({p['brand'] for p in convenience_preview.database_products(db, 'all') if p['brand']})
    if settings.demo_data and (catalog := convenience_preview.load_catalog()):
        return sorted({product['brand'] for product in catalog[0].values() if product['brand']})
    return list(db.scalars(select(Product.brand).where(convenience_preview.public_products()).distinct().order_by(Product.brand)))

@router.get('/convenience/products')
def products(brand: str,db: Session=Depends(get_session)):
    if convenience_preview.database_ready(db):
        return convenience_preview.database_product_catalog(db, brand)
    if settings.demo_data and convenience_preview.load_catalog():
        return [convenience_preview.product_info(product) for product in convenience_preview.products_for_brand(brand)]
    return [product_info(p) for p in db.scalars(select(Product).where(convenience_preview.public_products(), True if brand == 'all' else Product.brand==brand).order_by(Product.product_id))]

@router.post('/convenience/search')
def product_search(brand: Annotated[str,Form()],image_file: UploadFile=File(),db: Session=Depends(get_session)):
    try:
        raw=sanitize_image(image_file.file.read(MAX_BYTES+1), white_background=True)
        from_database = convenience_preview.database_ready(db)
        if from_database or (settings.demo_data and convenience_preview.load_catalog()):
            rows = convenience_preview.database_products(db, brand) if from_database else None
            candidates = convenience_preview.search(brand, raw, rows, db=db if from_database else None)
            return {'candidates': candidates, 'notice': '' if candidates else '비슷한 포장 사진을 찾지 못했어요. 상품을 직접 골라주세요.'}
        rows=list(db.scalars(select(Product).where(convenience_preview.public_products(), True if brand == 'all' else Product.brand==brand)))
        if not rows: raise InputError(404,'BRAND_NOT_FOUND','브랜드에 등록된 상품이 없습니다.')
        scores=text_vectors(tuple(f'A photo of packaged {p.name_en}' for p in rows)) @ image_vector(raw)
        indexes=sorted(range(len(rows)),key=lambda i:-scores[i])[:3]
        return {'candidates':[{**product_info(rows[i]),'score':round(float((scores[i]+1)*50),2)} for i in indexes],'notice':'현재 제품군 수준의 시연 검색입니다. 실제 상품명·맛·용량 식별은 포장 기준 데이터 검수 후 가능합니다.'}
    finally: image_file.file.close()

def combo_info(db,c):
    return convenience_preview.combination_info({'combination_id':c.combination_id,'name':c.name,'description':c.description,'steps':c.steps,'caution':c.caution,'name_en':c.name_en,'description_en':c.description_en,'steps_en':c.steps_en,'caution_en':c.caution_en,'items':[{**product_info(p),'quantity':item.quantity} for item,p in db.execute(select(CombinationItem,Product).join(Product).where(CombinationItem.combination_id==c.combination_id))]})

@router.get('/combinations')
def combinations(product_id: int | None=None,db: Session=Depends(get_session)):
    if convenience_preview.database_ready(db):
        return convenience_preview.database_combinations(db, product_id)
    if settings.demo_data and convenience_preview.load_catalog():
        return convenience_preview.combinations_for(product_id)
    query=select(Combination).where(convenience_preview.public_combinations())
    if product_id: query=query.join(CombinationItem).where(CombinationItem.product_id==product_id)
    return [combo_info(db,c) for c in db.scalars(query.order_by(Combination.combination_id))]

@router.get('/combinations/today')
def today_combination(response: Response, db: Session = Depends(get_session)):
    day = today()
    next_update = datetime.combine(day + timedelta(days=1), datetime.min.time(), SEOUL)
    response.headers['Cache-Control'] = 'no-store'
    return {'date': day, 'next_update_at': next_update, 'combination': recommended_combination(db, day)}


@router.get('/users/me/combinations')
def saved_combinations(user: User=Depends(current_user),db: Session=Depends(get_session)):
    rows=list(db.scalars(select(Combination).join(SavedCombination).where(SavedCombination.user_id==user.user_id, convenience_preview.public_combinations()).order_by(Combination.combination_id)))
    source_ids = bool(rows) and convenience_preview.database_ready(db)
    if source_ids:
        catalog = {c['combination_id']: c for c in convenience_preview.database_combinations(db)}
        return [catalog[row.source_combination_id] for row in rows if row.source_combination_id in catalog]
    return [{**combo_info(db, row), 'combination_id': public_combination_id(row)} for row in rows]

@router.put('/users/me/combinations/{combination_id}',status_code=204)
def save_combination(combination_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    combo=resolve_combination(db,combination_id,preview_status=409)
    combination_id=combo.combination_id
    db.scalar(select(User).where(User.user_id==user.user_id).with_for_update())
    if not db.get(SavedCombination,(user.user_id,combination_id)): db.add(SavedCombination(user_id=user.user_id,combination_id=combination_id)); db.commit()

@router.delete('/users/me/combinations/{combination_id}',status_code=204)
def remove_combination(combination_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    combination_id=resolve_combination(db,combination_id).combination_id
    db.execute(delete(SavedCombination).where(SavedCombination.user_id==user.user_id,SavedCombination.combination_id==combination_id)); db.commit()

def challenge_reference(db, photo):
    """미션 화면과 점수 계산이 동일한 기준 사진을 사용하도록 연결합니다."""
    cutout = photo_cutout(db, photo)
    if cutout is not None:
        if cutout.source_sha256 == photo.sha256:
            return cutout.png
    else:
        path = photo_storage_path(photo.storage_key)
        if path is not None and path.is_file():
            return path
    raise InputError(503, 'MISSION_UNAVAILABLE', '미션 사진 파일을 준비 중입니다.')


def challenge_reference_bytes(photo):
    """로컬 원본이 없으면 ZIP에서 DB에 기록된 해시의 원본을 읽습니다."""
    path = photo_storage_path(photo.storage_key)
    if path is None:
        raise InputError(503, 'MISSION_UNAVAILABLE', '채점 기준 사진을 확인할 수 없습니다.')
    try:
        if path.is_file():
            return path.read_bytes()
    except OSError:
        pass
    if settings.challenge_reference_archive:
        try:
            with ZipFile(settings.challenge_reference_archive) as archive:
                member = archive.getinfo(f'backend/storage/public/{photo.storage_key}')
                if member.file_size <= MAX_BYTES:
                    raw = archive.read(member)
                    if sha256(raw).hexdigest() == photo.sha256:
                        return raw
        except (OSError, KeyError, BadZipFile, RuntimeError):
            pass
    raise InputError(503, 'MISSION_UNAVAILABLE', '채점 기준 원본 사진을 준비 중입니다.')



@router.get('/challenges/today')
def mission_today(difficulty: Literal['beginner','intermediate','advanced']='beginner',db: Session=Depends(get_session)):
    day=today().isoformat(); row=db.scalar(select(Mission).where(Mission.mission_date==day,Mission.difficulty==difficulty))
    if not row:
        photos=list(db.scalars(select(FoodPhoto).join(Food).where(visible_foods(),usable_photos(),FoodPhoto.split_type=='reference',FoodPhoto.challenge_level==difficulty).order_by(FoodPhoto.image_id)))
        if not photos: raise InputError(503,'MISSION_UNAVAILABLE','미션 기준 사진을 준비 중입니다.')
        p=photos[today().toordinal()%len(photos)]
        row=Mission(mission_date=day,food_id=p.food_id,image_id=p.image_id,difficulty=difficulty); db.add(row)
        try: db.commit()
        except IntegrityError: db.rollback(); row=db.scalar(select(Mission).where(Mission.mission_date==day,Mission.difficulty==difficulty))
    food=db.scalar(select(Food).where(Food.food_id==row.food_id,visible_foods()))
    if not food: raise InputError(503,'MISSION_UNAVAILABLE','오늘의 미션 콘텐츠를 검수 중입니다.')
    photo=db.scalar(select(FoodPhoto).where(FoodPhoto.image_id==row.image_id,FoodPhoto.food_id==row.food_id,usable_photos()))
    if not photo or photo.split_type!='reference': raise InputError(503,'MISSION_UNAVAILABLE','기준 사진을 교체 중입니다.')
    reference = challenge_reference(db, photo)
    return {'mission_id':row.mission_id,'mission_date':day,'difficulty':difficulty,**LEVELS[difficulty],'food':food_info(db,food),'reference':photo_info(photo, cutout=isinstance(reference, bytes)),'notice':'KST 자정 마감 · 난이도별 하루 1회 · 실험적 유사도 점수입니다.'}

@router.get('/users/me/stats')
def stats(user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=db.get(UserStats,user.user_id)
    exp=row.total_exp if row else 0
    active=row and row.last_date in {today().isoformat(),(today()-timedelta(days=1)).isoformat()}
    return {'total_exp':exp,'grade':grade(exp),'streak':row.streak if active else 0,'next_grade_exp':next((minimum-exp for minimum,_ in GRADES if minimum>exp),0)}

@router.get('/rankings')
def rankings(db: Session = Depends(get_session), difficulty: Literal['beginner','intermediate','advanced'] = 'beginner',
             season: Annotated[str | None, Query(pattern=r'^\d{4}-W\d{2}$')] = None,
             user: User = Depends(current_user)):
    current_season = today().strftime('%G-W%V')
    if season is not None:
        try:
            date.fromisocalendar(int(season[:4]), int(season[6:]), 1)
        except ValueError:
            raise InputError(422, 'INVALID_SEASON', '올바른 ISO 연도와 주차를 입력해 주세요.') from None
        if season > current_season:
            raise InputError(422, 'INVALID_SEASON', '아직 시작하지 않은 시즌입니다.')
    selected_season = season or current_season
    records = [ChallengeRecord.deleted.is_(False), Mission.difficulty == difficulty]
    old_seasons = db.scalars(
        select(ChallengeRecord.season).join(Mission).where(*records, ChallengeRecord.season <= current_season).distinct()
    )
    available = sorted({current_season, selected_season, *old_seasons}, reverse=True)
    points = func.sum(ChallengeRecord.total_score)
    participations = func.count(ChallengeRecord.record_id)
    rows = db.execute(
        select(User.user_id, User.nickname, points.label('score'), participations.label('count'))
        .join(ChallengeRecord).join(Mission)
        .where(*records, ChallengeRecord.season == selected_season)
        .group_by(User.user_id, User.nickname)
        .order_by(points.desc(), participations.desc(), User.user_id).limit(100)
    )
    return {'season': selected_season, 'current_season': current_season, 'available_seasons': available,
            'entries': [{'rank': i+1, 'user_id': r.user_id, 'nickname': r.nickname, 'score': round(r.score,1),
                         'participations': r.count} for i, r in enumerate(rows)]}

@router.post('/challenge-records',status_code=201)
def submit_challenge(mission_id: Annotated[int,Form()],image_file: UploadFile=File(),authorization: str=Header(''),db: Session=Depends(get_session)):
    session = authenticated_session(authorization, db) if authorization else None
    user = db.get(User, session.user_id) if session else None
    if user and not user.nickname_configured:
        raise InputError(403, 'NICKNAME_REQUIRED', '닉네임을 설정한 뒤 챌린지에 참여해 주세요.')
    mission=db.get(Mission,mission_id)
    if not mission or mission.mission_date!=today().isoformat(): raise InputError(409,'MISSION_CLOSED','오늘의 미션에만 제출할 수 있습니다.')
    require_food(db,mission.food_id)
    if user and db.scalar(select(ChallengeRecord).where(ChallengeRecord.user_id == user.user_id, ChallengeRecord.mission_id == mission_id)):
        raise InputError(409, 'ALREADY_SUBMITTED', '이미 제출한 미션입니다.')
    photo = db.scalar(select(FoodPhoto).where(FoodPhoto.image_id == mission.image_id, FoodPhoto.food_id == mission.food_id, usable_photos()))
    if photo is None:
        raise InputError(503, 'MISSION_UNAVAILABLE', '기준 사진을 교체 중입니다.')
    if not photo.display_approved or photo.split_type != 'reference':
        raise InputError(409, 'MISSION_CLOSED', '기준 사진을 교체 중입니다.')
    try:
        source = challenge_reference(db, photo)
    except InputError:
        source = challenge_reference_bytes(photo)
    reference = sanitize_image(source if isinstance(source, bytes) else source.read_bytes(), white_background=True)
    key = None
    if user:
        key, raw = save_photo(image_file, white_background=True)
    else:
        try:
            raw = sanitize_image(image_file.file.read(MAX_BYTES + 1), white_background=True)
        finally:
            image_file.file.close()
    try:
        subs,total=challenge_score(raw,reference)
        total=round(sum(subs[k]*w/100 for k,w in LEVELS[mission.difficulty]['weights'].items()),1)
        if not user:
            return {'recorded':False,'difficulty':mission.difficulty,'subscores':subs,'weights':LEVELS[mission.difficulty]['weights'],'total_score':total,'exp':0,'stats':None,'ranking':None,'scoring_version':f'{settings.ai_challenge_encoder}-pixel-levels-v3'}
        db.scalar(select(User).where(User.user_id==user.user_id).with_for_update())
        row=db.scalar(select(UserStats).where(UserStats.user_id==user.user_id).with_for_update())
        if row is None:
            row=UserStats(user_id=user.user_id,total_exp=0,streak=0);db.add(row)
        old=grade(row.total_exp); day=today()
        if mission.mission_date!=day.isoformat(): raise InputError(409,'MISSION_CLOSED','분석 중 미션이 마감되었습니다. 오늘의 미션으로 다시 참여해 주세요.')
        if row.last_date!=day.isoformat(): row.streak=row.streak+1 if row.last_date==(day-timedelta(days=1)).isoformat() else 1
        row.last_date=day.isoformat()
        exp=round(total)+min(row.streak,7)*5
        record=ChallengeRecord(user_id=user.user_id,mission_id=mission_id,photo_key=key,subscores=subs,total_score=total,exp=exp,season=day.strftime('%G-W%V'))
        db.add(record); row.total_exp+=exp
        if grade(row.total_exp)!=old: db.add(GradeHistory(user_id=user.user_id,grade=grade(row.total_exp)))
        if total>=60:
            collected=db.get(UserFood,(user.user_id,mission.food_id))
            if not collected: collected=UserFood(user_id=user.user_id,food_id=mission.food_id); db.add(collected)
            collected.collected=True
        db.commit()
    except IntegrityError:
        db.rollback()
        if key:
            remove_photo(key)
        raise InputError(409,'ALREADY_SUBMITTED','이미 제출한 미션입니다.') from None
    except Exception:
        db.rollback()
        if key:
            remove_photo(key)
        raise
    return {'recorded':True,'record_id':record.record_id,'difficulty':mission.difficulty,'subscores':subs,'weights':LEVELS[mission.difficulty]['weights'],'total_score':total,'exp':exp,'stats':stats(user,db),'ranking':rankings(db,mission.difficulty,record.season,user),'scoring_version':f'{settings.ai_challenge_encoder}-pixel-levels-v3'}

@router.get('/users/me/challenges')
def my_challenges(user: User=Depends(current_user),db: Session=Depends(get_session)):
    return [{'record_id':r.record_id,'mission_id':r.mission_id,'total_score':r.total_score,'subscores':r.subscores,'exp':r.exp,'season':r.season,'photo_url':f'/api/challenge-records/{r.record_id}/photo' if r.photo_key else None} for r in db.scalars(select(ChallengeRecord).where(ChallengeRecord.user_id==user.user_id,ChallengeRecord.deleted.is_(False)).order_by(ChallengeRecord.record_id.desc()).limit(100))]

@router.get('/challenge-records/{record_id}/photo')
def challenge_photo(record_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=db.get(ChallengeRecord,record_id)
    if not row: raise InputError(404,'RECORD_NOT_FOUND','기록이 없습니다.')
    if row.user_id!=user.user_id: raise InputError(403,'FORBIDDEN','본인 사진만 볼 수 있습니다.')
    if not row.photo_key: raise InputError(404,'PHOTO_NOT_FOUND','삭제한 사진입니다.')
    path = private_path(row.photo_key)
    if not path.is_file():
        raise InputError(404, 'PHOTO_NOT_FOUND', '제출 사진 파일을 찾을 수 없습니다.')
    return FileResponse(path,media_type='image/jpeg',headers={'Cache-Control':'private, no-store'})

@router.delete('/challenge-records/{record_id}/photo',status_code=204)
def delete_challenge_photo(record_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=db.get(ChallengeRecord,record_id)
    if not row: raise InputError(404,'RECORD_NOT_FOUND','기록이 없습니다.')
    if row.user_id!=user.user_id: raise InputError(403,'FORBIDDEN','본인 사진만 삭제할 수 있습니다.')
    key=row.photo_key; row.photo_key=''; db.commit(); remove_photo(key)

@router.delete('/challenge-records/{record_id}',status_code=204)
def delete_challenge_record(record_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=db.get(ChallengeRecord,record_id)
    if not row: raise InputError(404,'RECORD_NOT_FOUND','기록이 없습니다.')
    if row.user_id!=user.user_id: raise InputError(403,'FORBIDDEN','본인 기록만 삭제할 수 있습니다.')
    if row.deleted: return
    summary=db.scalar(select(UserStats).where(UserStats.user_id==user.user_id).with_for_update())
    previous_grade=grade(summary.total_exp); key=row.photo_key; mission=db.get(Mission,row.mission_id)
    row.deleted=True;row.photo_key='';row.exp=0;row.total_score=0;row.subscores={};db.flush()
    summary.total_exp=db.scalar(select(func.coalesce(func.sum(ChallengeRecord.exp),0)).where(ChallengeRecord.user_id==user.user_id,ChallengeRecord.deleted.is_(False)))
    dates=list(db.scalars(select(Mission.mission_date).join(ChallengeRecord).where(ChallengeRecord.user_id==user.user_id,ChallengeRecord.deleted.is_(False)).distinct().order_by(Mission.mission_date.desc())))
    summary.last_date=dates[0] if dates else None
    summary.streak=0
    if dates:
        last=date.fromisoformat(dates[0])
        for value in dates:
            if date.fromisoformat(value)==last-timedelta(days=summary.streak): summary.streak+=1
            else: break
    if grade(summary.total_exp)!=previous_grade: db.add(GradeHistory(user_id=user.user_id,grade=grade(summary.total_exp)))
    successful=db.scalar(select(ChallengeRecord.record_id).join(Mission).where(ChallengeRecord.user_id==user.user_id,ChallengeRecord.deleted.is_(False),Mission.food_id==mission.food_id,ChallengeRecord.total_score>=60).limit(1))
    collected=db.get(UserFood,(user.user_id,mission.food_id))
    if collected and not successful: collected.collected=False
    db.commit(); remove_photo(key)

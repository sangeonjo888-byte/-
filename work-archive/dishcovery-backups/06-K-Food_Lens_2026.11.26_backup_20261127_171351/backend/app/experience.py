from datetime import date, datetime, timedelta
from functools import lru_cache
from pathlib import Path
import unicodedata
from uuid import uuid4
from zoneinfo import ZoneInfo
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, UploadFile, Form, Header, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import current_user, authenticated_session
from .catalog import food_info, photo_info, photo_storage_path, visible_foods, usable_photos
from .config import settings
from .db import get_session
from .entities import (User, UserFood, Review, ReviewReport, Region, RegionFood, TravelCheck, TravelPhoto, Product, Combination, CombinationItem, SavedCombination, Mission, ChallengeRecord, UserStats, GradeHistory, FoodPhoto)
from .images import InputError, MAX_BYTES, sanitize_image
from .models import Food
from .storage import save_photo, private_path, remove_photo
from .ai import challenge_score, image_vector, text_vectors
from . import convenience_preview

router=APIRouter(prefix='/api',tags=['experience'])

def today(): return datetime.now(ZoneInfo('Asia/Seoul')).date()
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
    rating: int|None=Field(default=None,ge=1,le=5)
    memo: str=Field(default='',max_length=200)
    public: bool=False

    @model_validator(mode='after')
    def require_rating_or_memo(self):
        if self.rating is None and not self.memo.strip():
            raise ValueError('별점이나 리뷰 내용을 입력해 주세요.')
        return self

class ReviewReportInput(BaseModel):
    reason: Literal['spam', 'abuse', 'privacy', 'false_info', 'other']
    details: str=Field(default='',max_length=300)

def review_info(row,user_name=None):
    return {'review_id':row.review_id,'food_id':row.food_id,'rating':row.rating,'memo':row.memo,'public':row.public,'nickname':user_name,'photo_url':f'/api/reviews/{row.review_id}/photo' if row.photo_key else None}

@router.get('/foods/{food_id}/reviews')
def public_reviews(food_id: int,page: int=Query(1,ge=1),size: int=Query(15,ge=1,le=15),db: Session=Depends(get_session)):
    require_food(db,food_id)
    conditions=(Review.food_id==food_id,Review.public.is_(True))
    total=db.scalar(select(func.count(Review.review_id)).where(*conditions)) or 0
    rows=db.execute(select(Review,User).join(User).where(*conditions).order_by(Review.created_at.desc(),Review.review_id.desc()).offset((page-1)*size).limit(size))
    return {'items':[review_info(review,user.nickname) for review,user in rows],'total':total}

@router.get('/users/me/reviews')
def my_reviews(user: User=Depends(current_user),page: int=Query(1,ge=1),size: int=Query(15,ge=1,le=15),db: Session=Depends(get_session)):
    condition=Review.user_id==user.user_id
    total=db.scalar(select(func.count(Review.review_id)).where(condition)) or 0
    rows=db.execute(select(Review,Food).join(Food).where(condition).order_by(Review.created_at.desc(),Review.review_id.desc()).offset((page-1)*size).limit(size))
    items=[{**review_info(review),'food_name_ko':food.name_ko,'food_name_en':food.name_en} for review,food in rows]
    return {'items':items,'total':total}

@router.get('/foods/{food_id}/review')
def my_food_review(food_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    require_food(db,food_id)
    row=db.scalar(select(Review).where(Review.user_id==user.user_id,Review.food_id==food_id))
    return review_info(row) if row else None

@router.put('/foods/{food_id}/review')
def save_review(food_id: int,data: ReviewInput,user: User=Depends(current_user),db: Session=Depends(get_session)):
    db.scalar(select(User).where(User.user_id==user.user_id).with_for_update())
    require_food(db,food_id)
    row=db.scalar(select(Review).where(Review.user_id==user.user_id,Review.food_id==food_id))
    if row is None: row=Review(user_id=user.user_id,food_id=food_id,**data.model_dump()); db.add(row)
    else:
        for key,value in data.model_dump().items(): setattr(row,key,value)
    db.commit(); return review_info(row)

def own_review(db,review_id,user):
    row=db.get(Review,review_id)
    if not row: raise InputError(404,'REVIEW_NOT_FOUND','리뷰가 없습니다.')
    if row.user_id!=user.user_id: raise InputError(403,'FORBIDDEN','본인 리뷰만 변경할 수 있습니다.')
    return row

@router.post('/reviews/{review_id}/reports',status_code=201)
def report_review(review_id: int,data: ReviewReportInput,user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=db.get(Review,review_id)
    if not row or not row.public:
        raise InputError(404,'REVIEW_NOT_FOUND','공개된 리뷰를 찾을 수 없습니다.')
    if row.user_id==user.user_id:
        raise InputError(400,'CANNOT_REPORT_OWN_REVIEW','본인 리뷰는 신고할 수 없습니다.')
    if db.scalar(select(ReviewReport.report_id).where(ReviewReport.user_id==user.user_id,ReviewReport.review_id==review_id)):
        raise InputError(409,'REVIEW_ALREADY_REPORTED','이미 신고한 리뷰입니다.')
    db.add(ReviewReport(user_id=user.user_id,review_id=review_id,reason=data.reason,details=data.details.strip()))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise InputError(409,'REVIEW_ALREADY_REPORTED','이미 신고한 리뷰입니다.') from None
    return {'reported':True}

@router.delete('/reviews/{review_id}',status_code=204)
def remove_review(review_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=own_review(db,review_id,user); key=row.photo_key; db.delete(row); db.commit(); remove_photo(key)

@router.post('/reviews/{review_id}/photo')
def review_photo(review_id: int,image_file: UploadFile=File(),user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=own_review(db,review_id,user); old=row.photo_key; key,_=save_photo(image_file)
    try: row.photo_key=key; db.commit()
    except Exception: remove_photo(key); raise
    remove_photo(old); return review_info(row)

@router.get('/reviews/{review_id}/photo')
def read_review_photo(review_id: int,authorization: str=Header(''),db: Session=Depends(get_session)):
    row=db.get(Review,review_id)
    if not row: raise InputError(404,'REVIEW_NOT_FOUND','리뷰가 없습니다.')
    if row.public: require_food(db,row.food_id)
    if not row.public:
        session=authenticated_session(authorization,db)
        if row.user_id!=session.user_id: raise InputError(403,'FORBIDDEN','본인 사진만 볼 수 있습니다.')
    if not row.photo_key: raise InputError(404,'PHOTO_NOT_FOUND','사진이 없습니다.')
    return FileResponse(private_path(row.photo_key),media_type='image/jpeg',headers={'Cache-Control':'private, no-store'})

@router.delete('/reviews/{review_id}/photo',status_code=204)
def delete_review_photo(review_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=own_review(db,review_id,user);key=row.photo_key;row.photo_key=None;db.commit();remove_photo(key)

def regional_photo(db,food_id):
    if not food_id or not db.scalar(select(Food).where(Food.food_id==food_id,visible_foods())):return None
    photo=db.scalar(select(FoodPhoto).where(FoodPhoto.food_id==food_id,usable_photos()).order_by(FoodPhoto.image_id))
    return photo_info(photo) if photo else None

@router.get('/regions')
def regions(db: Session=Depends(get_session)):
    return [{'region_id':r.region_id,'name_ko':r.name_ko,'name_en':r.name_en,'map_x':r.map_x,'map_y':r.map_y,'foods':[{'region_food_id':f.region_food_id,'name_ko':f.name_ko,'name_en':f.name_en,'food_id':f.food_id,'photo':regional_photo(db,f.food_id)} for f in db.scalars(select(RegionFood).where(RegionFood.region_id==r.region_id).order_by(RegionFood.region_food_id))]} for r in db.scalars(select(Region).order_by(Region.region_id))]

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

def _normalized_product_name(value):
    return ''.join(char for char in unicodedata.normalize('NFKC', value or '').casefold() if char.isalnum())

_DRINK_PRODUCT_MARKERS = (
    '빅컵얼음', '벤티컵얼음', '얼음컵', '얼음', '우유', '커피', '에이드', '주스', '쥬스', '음료', '드링크',
    '탄산수', '밀키스', '솔의눈', '봉봉', '코코팜', '토마토농장', '꿀물', '칸타타',
    '파워에이드', '포카리스웨트', '비타500', '박카스', '갈아만든배', '아임리얼',
    '덴마크딸기', '유자청', '벌꿀', '알룰로스', '메이플시럽',
)
_SNACK_PRODUCT_MARKERS = (
    '곤약젤리', '쿠키', '에이스', '약과', '쿠크다스', '엑설런트', '오감자', '칸쵸',
    '빵빠레', '프링글스', '허니버터칩', '포테토칩', '빠다코코낫', '바나나2입',
    '맥스봉', '핫바', '스트링치즈', '그릭요거트', '투게더',
)

def product_category(name):
    normalized = _normalized_product_name(name)
    if any(_normalized_product_name(marker) in normalized for marker in _SNACK_PRODUCT_MARKERS):
        return 'snacks'
    if any(_normalized_product_name(marker) in normalized for marker in _DRINK_PRODUCT_MARKERS):
        return 'drinks'
    return 'meals'

@lru_cache(maxsize=1)
def _preview_photos_by_name():
    source = convenience_preview.load_catalog()
    if not source:
        return {}
    products, _ = source
    return {
        _normalized_product_name(row.get('name')): [
            {'url': f"/media/convenience/{filename}"} for filename in row.get('photos', [])
        ]
        for row in products.values()
        if row.get('name') and row.get('photos')
    }

def product_info(p):
    photo = _preview_photos_by_name().get(_normalized_product_name(p.name), [])
    return {'product_id':p.product_id,'brand':p.brand,'name':p.name,'name_en':p.name_en,'volume':p.volume,'volume_en':p.volume_en,'ingredients':p.ingredients,'ingredients_en':p.ingredients_en,'is_demo':p.is_demo,'category':product_category(p.name),'photos':photo}

def _photo_backed_products(db, brand):
    query = select(Product).order_by(Product.product_id)
    if brand != 'all':
        query = query.where(Product.brand == brand)
    photo_names = _preview_photos_by_name()
    return [
        product for product in db.scalars(query)
        if _normalized_product_name(product.name) in photo_names
    ]

@router.get('/convenience/brands')
def brands(db: Session=Depends(get_session)): return list(db.scalars(select(Product.brand).distinct().order_by(Product.brand)))

@router.get('/convenience/products')
def products(brand: str,source: Literal['database','preview']='database',db: Session=Depends(get_session)):
    if source=='preview' and settings.demo_data and convenience_preview.load_catalog():
        return [convenience_preview.product_info(p) for p in convenience_preview.products_for_brand(brand)]
    return [product_info(p) for p in _photo_backed_products(db, brand)]

@router.post('/convenience/search')
def product_search(brand: Annotated[str,Form()],image_file: UploadFile=File(),source: Annotated[Literal['database','preview'],Form()]='database',db: Session=Depends(get_session)):
    try:
        raw=sanitize_image(image_file.file.read(MAX_BYTES+1))
        if source=='preview' and settings.demo_data and convenience_preview.load_catalog():
            return {'candidates':convenience_preview.search(brand,raw),'notice':'등록된 상품 사진과 비교한 결과입니다. 포장과 상품명을 확인해 주세요.'}
        rows=_photo_backed_products(db, brand)
        if not rows: raise InputError(404,'BRAND_NOT_FOUND','브랜드에 등록된 상품이 없습니다.')
        scores=text_vectors(tuple(f'A photo of packaged {p.name_en}' for p in rows)) @ image_vector(raw)
        indexes=sorted(range(len(rows)),key=lambda i:-scores[i])[:3]
        return {'candidates':[{**product_info(rows[i]),'score':round(float((scores[i]+1)*50),2)} for i in indexes],'notice':'현재 제품군 수준의 시연 검색입니다. 실제 상품명·맛·용량 식별은 포장 기준 데이터 검수 후 가능합니다.'}
    finally: image_file.file.close()

def combo_info(db,c):
    category = None
    source = convenience_preview.load_catalog()
    if source:
        category = next((row.get('category') for row in source[1] if row.get('name') == c.name), None)
    if category not in {'drinks', 'meals', 'snacks'}:
        name = f'{c.name} {c.name_en}'.casefold()
        if any(word in name for word in ('라면', 'ramen', '밥', '도시락', '김밥', '볶음면', '떡볶이', 'meal', 'lunch', 'dinner')):
            category = 'meals'
        elif any(word in name for word in ('라떼', '에이드', '요구르트', '주스', '음료', '커피', '쉐이크', 'drink', 'juice', 'coffee', 'latte')):
            category = 'drinks'
        elif any(word in name for word in ('간식', '디저트', '과자', '아이스크림', '쿠키', '젤리', 'snack', 'dessert', 'cookie')):
            category = 'snacks'
        else:
            category = 'other'
    return {'combination_id':c.combination_id,'name':c.name,'description':c.description,'steps':c.steps,'caution':c.caution,'name_en':c.name_en,'description_en':c.description_en,'steps_en':c.steps_en,'caution_en':c.caution_en,'category':category,'items':[{**product_info(p),'quantity':item.quantity} for item,p in db.execute(select(CombinationItem,Product).join(Product).where(CombinationItem.combination_id==c.combination_id))]}

@router.get('/combinations')
def combinations(product_id: int | None=None,source: Literal['database','preview']='database',db: Session=Depends(get_session)):
    if source=='preview' and settings.demo_data and convenience_preview.load_catalog():
        return convenience_preview.combinations_for(product_id)
    query=select(Combination)
    if product_id: query=query.join(CombinationItem).where(CombinationItem.product_id==product_id)
    return [combo_info(db,c) for c in db.scalars(query.order_by(Combination.combination_id))]

@router.get('/users/me/combinations')
def saved_combinations(user: User=Depends(current_user),db: Session=Depends(get_session)):
    return [combo_info(db,c) for c in db.scalars(select(Combination).join(SavedCombination).where(SavedCombination.user_id==user.user_id))]

@router.put('/users/me/combinations/{combination_id}',status_code=204)
def save_combination(combination_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    db.scalar(select(User).where(User.user_id==user.user_id).with_for_update())
    if not db.get(Combination,combination_id): raise InputError(404,'COMBINATION_NOT_FOUND','조합이 없습니다.')
    if not db.get(SavedCombination,(user.user_id,combination_id)): db.add(SavedCombination(user_id=user.user_id,combination_id=combination_id)); db.commit()

@router.delete('/users/me/combinations/{combination_id}',status_code=204)
def remove_combination(combination_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    db.execute(delete(SavedCombination).where(SavedCombination.user_id==user.user_id,SavedCombination.combination_id==combination_id)); db.commit()

@router.get('/challenges/today')
def mission_today(difficulty: Literal['beginner','intermediate','advanced']='beginner',db: Session=Depends(get_session)):
    day=today().isoformat(); row=db.scalar(select(Mission).where(Mission.mission_date==day,Mission.difficulty==difficulty))

    def available_photos():
        photos=list(db.scalars(select(FoodPhoto).join(Food).where(visible_foods(),usable_photos(),FoodPhoto.split_type=='reference',FoodPhoto.challenge_level==difficulty).order_by(FoodPhoto.image_id)))
        return [photo for photo in photos if (path:=photo_storage_path(photo.storage_key)) is not None and path.is_file()]

    if row:
        food=db.scalar(select(Food).where(Food.food_id==row.food_id,visible_foods()))
        photo=db.get(FoodPhoto,row.image_id)
        path=photo_storage_path(photo.storage_key) if photo else None
        current_photo_is_usable=bool(food and photo and photo.display_approved and photo.split_type=='reference' and photo.challenge_level==difficulty and path and path.is_file())
        if not current_photo_is_usable:
            if db.scalar(select(ChallengeRecord.record_id).where(ChallengeRecord.mission_id==row.mission_id)):
                raise InputError(503,'MISSION_UNAVAILABLE','오늘의 미션 사진을 복구 중입니다.')
            photos=available_photos()
            if not photos: raise InputError(503,'MISSION_UNAVAILABLE','미션 기준 사진을 준비 중입니다.')
            replacement=photos[today().toordinal()%len(photos)]
            row.food_id=replacement.food_id
            row.image_id=replacement.image_id
            db.commit()

    if not row:
        photos=available_photos()
        if not photos: raise InputError(503,'MISSION_UNAVAILABLE','미션 기준 사진을 준비 중입니다.')
        p=photos[today().toordinal()%len(photos)]
        row=Mission(mission_date=day,food_id=p.food_id,image_id=p.image_id,difficulty=difficulty); db.add(row)
        try: db.commit()
        except IntegrityError: db.rollback(); row=db.scalar(select(Mission).where(Mission.mission_date==day,Mission.difficulty==difficulty))
    food=db.scalar(select(Food).where(Food.food_id==row.food_id,visible_foods()))
    if not food: raise InputError(503,'MISSION_UNAVAILABLE','오늘의 미션 콘텐츠를 검수 중입니다.')
    photo=db.get(FoodPhoto,row.image_id)
    if not photo.display_approved or photo.split_type!='reference' or photo.challenge_level!=difficulty: raise InputError(503,'MISSION_UNAVAILABLE','기준 사진을 교체 중입니다.')
    if (path:=photo_storage_path(photo.storage_key)) is None or not path.is_file(): raise InputError(503,'MISSION_UNAVAILABLE','미션 사진 파일을 준비 중입니다.')
    return {'mission_id':row.mission_id,'mission_date':day,'difficulty':difficulty,**LEVELS[difficulty],'food':food_info(db,food),'reference':photo_info(photo),'notice':'KST 자정 마감 · 난이도별 하루 1회 · 실험적 유사도 점수입니다.'}

@router.get('/users/me/stats')
def stats(user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=db.get(UserStats,user.user_id)
    exp=row.total_exp if row else 0
    active=row and row.last_date in {today().isoformat(),(today()-timedelta(days=1)).isoformat()}
    return {'total_exp':exp,'grade':grade(exp),'streak':row.streak if active else 0,'next_grade_exp':next((minimum-exp for minimum,_ in GRADES if minimum>exp),0)}

@router.get('/rankings')
def rankings(db: Session=Depends(get_session),difficulty: Literal['beginner','intermediate','advanced']='beginner'):
    season=today().strftime('%G-W%V')
    rows=db.execute(select(User.user_id,User.nickname,func.sum(ChallengeRecord.total_score).label('score'),func.count(ChallengeRecord.record_id).label('count')).join(ChallengeRecord).join(Mission,ChallengeRecord.mission_id==Mission.mission_id).where(ChallengeRecord.season==season,ChallengeRecord.deleted.is_(False),Mission.difficulty==difficulty).group_by(User.user_id,User.nickname).order_by(func.sum(ChallengeRecord.total_score).desc(),func.count(ChallengeRecord.record_id).desc(),User.user_id).limit(100)).all()
    return {'season':season,'entries':[{'rank':i+1,'user_id':r.user_id,'nickname':r.nickname,'score':round(r.score,1),'participations':r.count} for i,r in enumerate(rows)]}

@router.post('/challenge-records',status_code=201)
def submit_challenge(mission_id: Annotated[int,Form()],image_file: UploadFile=File(),user: User=Depends(current_user),db: Session=Depends(get_session)):
    mission=db.get(Mission,mission_id)
    if not mission or mission.mission_date!=today().isoformat(): raise InputError(409,'MISSION_CLOSED','오늘의 미션에만 제출할 수 있습니다.')
    require_food(db,mission.food_id)
    if db.scalar(select(ChallengeRecord).where(ChallengeRecord.user_id==user.user_id,ChallengeRecord.mission_id==mission_id)): raise InputError(409,'ALREADY_SUBMITTED','이미 제출한 미션입니다.')
    key,raw=save_photo(image_file)
    try:
        photo=db.get(FoodPhoto,mission.image_id)
        if not photo.display_approved or photo.split_type!='reference': raise InputError(409,'MISSION_CLOSED','기준 사진을 교체 중입니다.')
        reference=Path(settings.storage_dir)/'public'/photo.storage_key
        if not reference.is_file(): raise InputError(503,'MISSION_UNAVAILABLE','미션 사진 파일을 준비 중입니다.')
        subs,total=challenge_score(raw,reference.read_bytes())
        total=round(sum(subs[k]*w/100 for k,w in LEVELS[mission.difficulty]['weights'].items()),1)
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
        db.rollback(); remove_photo(key); raise InputError(409,'ALREADY_SUBMITTED','이미 제출한 미션입니다.') from None
    except Exception:
        db.rollback(); remove_photo(key); raise
    return {'record_id':record.record_id,'difficulty':mission.difficulty,'subscores':subs,'weights':LEVELS[mission.difficulty]['weights'],'total_score':total,'exp':exp,'stats':stats(user,db),'ranking':rankings(db,mission.difficulty),'scoring_version':f'{settings.ai_challenge_encoder}-pixel-levels-v2'}

@router.get('/users/me/challenges')
def my_challenges(user: User=Depends(current_user),db: Session=Depends(get_session)):
    return [{'record_id':r.record_id,'mission_id':r.mission_id,'total_score':r.total_score,'subscores':r.subscores,'exp':r.exp,'season':r.season,'photo_url':f'/api/challenge-records/{r.record_id}/photo' if r.photo_key else None} for r in db.scalars(select(ChallengeRecord).where(ChallengeRecord.user_id==user.user_id,ChallengeRecord.deleted.is_(False)).order_by(ChallengeRecord.record_id.desc()).limit(100))]

@router.get('/challenge-records/{record_id}/photo')
def challenge_photo(record_id: int,user: User=Depends(current_user),db: Session=Depends(get_session)):
    row=db.get(ChallengeRecord,record_id)
    if not row: raise InputError(404,'RECORD_NOT_FOUND','기록이 없습니다.')
    if row.user_id!=user.user_id: raise InputError(403,'FORBIDDEN','본인 사진만 볼 수 있습니다.')
    if not row.photo_key: raise InputError(404,'PHOTO_NOT_FOUND','삭제한 사진입니다.')
    return FileResponse(private_path(row.photo_key),media_type='image/jpeg',headers={'Cache-Control':'private, no-store'})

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

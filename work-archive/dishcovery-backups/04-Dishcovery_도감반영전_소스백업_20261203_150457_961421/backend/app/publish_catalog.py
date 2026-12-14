"""기존 검수 근거를 확인한 음식만 백업 후 운영 카탈로그에 공개합니다."""
import argparse
import hashlib
import json
from pathlib import Path
from sqlalchemy import select
from sqlalchemy.orm import Session
from .db import SessionLocal
from .models import Food
from .entities import FoodPhoto,FoodRecipe
from .catalog import photo_storage_path
from .content_policy import reviewed_rights

def confirmed_rights(photo):
    review=photo.source_review or {}
    return (photo.source_image_id is None and photo.display_approved
            and photo.split_type in {'reference','display'}
            and reviewed_rights(review)
            and all(str(v or '').strip() for v in [photo.source_url,photo.author,photo.license,photo.license_url]))

def publication_errors(db:Session,food:Food):
    errors=[]
    if food.catalog_status!='approved':errors.append('catalog_not_approved')
    if not all(str(getattr(food,key) or '').strip() for key in ['name_ko','name_en','description_ko','description_en','eating_guide_ko','eating_guide_en']):errors.append('bilingual_content_missing')
    recipe=db.get(FoodRecipe,food.food_id)
    if not recipe or not recipe.verified or not recipe.steps_ko or not recipe.steps_en or len(recipe.steps_ko)!=len(recipe.steps_en):errors.append('recipe_not_reviewed')
    photos=list(db.scalars(select(FoodPhoto).where(FoodPhoto.food_id==food.food_id)))
    usable=[]
    for photo in photos:
        if not confirmed_rights(photo):continue
        path=photo_storage_path(photo.storage_key)
        if path and path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest()==photo.sha256:usable.append(photo)
    if not usable:errors.append('reviewed_photo_missing_or_changed')
    return errors

def publish(db,ids,backup,apply=False):
    rows=list(db.scalars(select(Food).where(Food.food_id.in_(ids)).order_by(Food.food_id).with_for_update()))
    if len(rows)!=len(set(ids)):raise ValueError('요청한 음식 ID가 DB에 없습니다.')
    report=[{'food_id':f.food_id,'name':f.name_ko,'errors':publication_errors(db,f),'before':{'verified':f.verified,'is_demo':f.is_demo}} for f in rows]
    if not apply:return report
    if any(row['errors'] for row in report):raise ValueError('검수 조건을 충족하지 않은 음식이 있어 변경하지 않았습니다.')
    # 기존 파일을 덮어쓰지 않으며, 백업 기록이 성공한 뒤에만 DB를 변경합니다.
    path=Path(backup);path.parent.mkdir(parents=True,exist_ok=True)
    with path.open('x',encoding='utf-8') as stream:json.dump(report,stream,ensure_ascii=False,indent=2)
    for food in rows:food.verified=True;food.is_demo=False
    db.commit()
    return report

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--food-ids',type=int,nargs='+',required=True)
    parser.add_argument('--apply',action='store_true')
    parser.add_argument('--backup',default='')
    args=parser.parse_args()
    if args.apply and not args.backup:parser.error('--apply에는 --backup 경로가 필요합니다.')
    with SessionLocal() as db:print(json.dumps(publish(db,args.food_ids,args.backup,args.apply),ensure_ascii=False,indent=2))

if __name__=='__main__':main()

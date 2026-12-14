from pathlib import Path

from sqlalchemy import or_, select
from .config import settings
from .models import Food
from .food_names import food_name_en
from .entities import FoodPhoto, FoodIngredient, Ingredient, FoodRecipe, IngredientSubstitution
from .schemas import FoodOut

def visible_foods():
    return or_(Food.verified.is_(True),Food.is_demo.is_(True)) if settings.demo_data else Food.verified.is_(True) & Food.is_demo.is_(False)

def usable_photos():
    # 검증·시험 사진은 화면이나 미션에 사용하지 않아 평가 데이터가 유출되지 않게 합니다.
    # 원본 DB의 이용조건 미확인 사진은 개발 모드에서만 확인할 수 있습니다.
    rights = True if settings.demo_data else FoodPhoto.source_image_id.is_(None)
    return FoodPhoto.display_approved.is_(True) & FoodPhoto.split_type.in_(['reference', 'display']) & rights

def photo_info(photo):
    return {'image_id':photo.image_id,'url':f'/media/food/{photo.storage_key}','author':photo.author,'license':photo.license,'license_url':photo.license_url,'source_url':photo.source_url,'changes':'JPEG re-encoding, metadata removed; displayed with cropping','review_status':'source dataset review; publication rights unconfirmed' if photo.source_image_id else 'single dish visually checked; source rights review pending' if photo.display_approved else 'not approved'}

def photo_storage_path(storage_key):
    folder = (Path(settings.storage_dir) / 'public').resolve()
    path = (folder / storage_key).resolve()
    return path if path.is_relative_to(folder) else None


def food_info(db,food):
    result=FoodOut.model_validate(food).model_dump()
    result['name_en']=food_name_en(food)
    photos = db.scalars(select(FoodPhoto).where(FoodPhoto.food_id == food.food_id, usable_photos()).order_by(FoodPhoto.image_id))
    available = next((p for p in photos if (path := photo_storage_path(p.storage_key)) is not None and path.is_file()), None)
    result['photos'] = [photo_info(available)] if available else []
    result['ingredients']=[{'ingredient_id':i.ingredient_id,'name_ko':i.name_ko,'name_en':i.name_en} for i in db.scalars(select(Ingredient).join(FoodIngredient).where(FoodIngredient.food_id==food.food_id))]
    result['related_foods']=[{'food_id':f.food_id,'name_ko':f.name_ko} for f in db.scalars(select(Food).where(Food.category==food.category,Food.food_id!=food.food_id,visible_foods()).limit(3))]
    recipe=db.get(FoodRecipe,food.food_id)
    result['recipe']={'steps_ko':recipe.steps_ko,'steps_en':recipe.steps_en,'name_notes':recipe.name_notes,'name_notes_en':recipe.name_notes_en,'verified':recipe.verified} if recipe and (recipe.verified or settings.demo_data) else None
    result['substitutions']=[{'ingredient':db.get(Ingredient,r.ingredient_id).name_ko,'substitute':db.get(Ingredient,r.substitute_id).name_ko,'note':r.note,'ingredient_en':db.get(Ingredient,r.ingredient_id).name_en,'substitute_en':db.get(Ingredient,r.substitute_id).name_en,'note_en':r.note_en} for r in db.scalars(select(IngredientSubstitution).join(FoodIngredient,FoodIngredient.ingredient_id==IngredientSubstitution.ingredient_id).where(FoodIngredient.food_id==food.food_id))]
    return result

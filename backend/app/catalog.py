from pathlib import Path

from collections import defaultdict
from sqlalchemy import column, inspect, or_, select, table
from sqlalchemy.orm import aliased
from .config import settings
from .catalog_sources import catalog_source_addresses
from .models import Food
from .food_names import food_name_en
from .entities import FoodPhoto, FoodIngredient, Ingredient, FoodRecipe, IngredientSubstitution
from .schemas import FoodOut

catalog_cutouts = table('food_photo_cutouts', column('image_id'), column('source_sha256'), column('png'))

def visible_foods():
    public = or_(Food.verified.is_(True), Food.is_demo.is_(True)) if settings.demo_data else Food.verified.is_(True) & Food.is_demo.is_(False)
    return public & (Food.catalog_status == 'approved')

def usable_photos():
    # 검증·시험 사진은 화면이나 미션에 사용하지 않아 평가 데이터가 유출되지 않게 합니다.
    # 원본 DB의 이용조건 미확인 사진은 개발 모드에서만 확인할 수 있습니다.
    rights = True if settings.demo_data and settings.allow_unreviewed_media else (
        FoodPhoto.source_image_id.is_(None) & or_(
            FoodPhoto.source_review['publication_rights'].as_string()=='confirmed',
            FoodPhoto.source_review['publication_rights_confirmed'].as_boolean().is_(True))
        & (FoodPhoto.source_url!='') & (FoodPhoto.author!='') & (FoodPhoto.license!='') & (FoodPhoto.license_url!=''))
    return FoodPhoto.display_approved.is_(True) & FoodPhoto.split_type.in_(['reference', 'display']) & rights

def reference_photos():
    # 학습·검색을 위한 내부 참조는 화면 게시 권한과 분리하고 시험 사진은 제외합니다.
    return FoodPhoto.display_approved.is_(True) & FoodPhoto.split_type.in_(['reference','display'])

def photo_info(photo):
    review=photo.source_review or {}
    confirmed=review.get('publication_rights')=='confirmed' or review.get('publication_rights_confirmed') is True
    changes = 'Displayed with cropping' if settings.catalog_source_media else 'JPEG re-encoding, metadata removed; displayed with cropping'
    return {'image_id':photo.image_id,'url':f'/media/food/{photo.storage_key}','author':photo.author,'license':photo.license,'license_url':photo.license_url,'source_url':photo.source_url,'changes':changes,'review_status':'source dataset review; publication rights unconfirmed' if photo.source_image_id else 'publication rights confirmed' if confirmed and photo.display_approved else 'single dish visually checked; source rights review pending' if photo.display_approved else 'not approved'}

def photo_storage_path(storage_key):
    folder = (Path(settings.storage_dir) / 'public').resolve()
    path = (folder / storage_key).resolve()
    return path if path.is_relative_to(folder) else None


def catalog_cutout_urls(db, food_ids):
    """도감 목록에만 기존 투명 사진 주소를 추가합니다."""
    if not inspect(db.connection()).has_table(catalog_cutouts.name):
        return {}
    matches = db.execute(
        select(FoodPhoto.food_id, FoodPhoto.storage_key)
        .join(catalog_cutouts, catalog_cutouts.c.image_id == FoodPhoto.image_id)
        .where(FoodPhoto.food_id.in_(food_ids), usable_photos(), catalog_cutouts.c.source_sha256 == FoodPhoto.sha256)
        .order_by(FoodPhoto.image_id)
    )
    urls = {}
    for food_id, key in matches:
        urls.setdefault(food_id, f'/media/catalog-cutouts/{key}')
    return urls


def catalog_cutout_bytes(db, storage_key):
    if not inspect(db.connection()).has_table(catalog_cutouts.name):
        return None
    return db.scalar(
        select(catalog_cutouts.c.png)
        .select_from(FoodPhoto)
        .join(Food)
        .join(catalog_cutouts, catalog_cutouts.c.image_id == FoodPhoto.image_id)
        .where(FoodPhoto.storage_key == storage_key, usable_photos(), visible_foods(),
               catalog_cutouts.c.source_sha256 == FoodPhoto.sha256)
    )


def food_infos(db, foods, *, include_catalog_cutouts=False):
    """페이지의 관련 자료를 일괄 조회하여 음식 수만큼 SQL이 늘어나는 것을 막습니다."""
    foods = list(foods)
    if not foods:
        return []
    ids = [food.food_id for food in foods]
    cutout_urls = catalog_cutout_urls(db, ids) if include_catalog_cutouts else {}
    photos, ingredients, substitutions, related = (defaultdict(list) for _ in range(4))
    candidates = list(db.scalars(select(FoodPhoto).where(FoodPhoto.food_id.in_(ids), usable_photos()).order_by(FoodPhoto.image_id)))
    source_urls = catalog_source_addresses(db, candidates) if settings.catalog_source_media else None
    for photo in candidates:
        if photos[photo.food_id]:
            continue
        if source_urls is not None:
            available = photo.image_id in source_urls
        else:
            path = photo_storage_path(photo.storage_key)
            available = path is not None and path.is_file()
        if available:
            photos[photo.food_id].append(photo_info(photo))
    for food_id, ingredient in db.execute(select(FoodIngredient.food_id, Ingredient).join(Ingredient).where(FoodIngredient.food_id.in_(ids)).order_by(FoodIngredient.food_id, Ingredient.ingredient_id)):
        ingredients[food_id].append({'ingredient_id':ingredient.ingredient_id,'name_ko':ingredient.name_ko,'name_en':ingredient.name_en})
    for food in db.scalars(select(Food).where(Food.category.in_({f.category for f in foods}), visible_foods()).order_by(Food.food_id)):
        # 분류별 첫 4개를 확보하면 자신을 제외한 관련 음식 최대 3개를 구성할 수 있습니다.
        if len(related[food.category]) < 4:
            related[food.category].append({'food_id':food.food_id,'name_ko':food.name_ko})
    recipes = {recipe.food_id:recipe for recipe in db.scalars(select(FoodRecipe).where(FoodRecipe.food_id.in_(ids)))}
    original, substitute = aliased(Ingredient), aliased(Ingredient)
    query = (select(FoodIngredient.food_id, IngredientSubstitution, original, substitute)
             .join(IngredientSubstitution, FoodIngredient.ingredient_id == IngredientSubstitution.ingredient_id)
             .join(original, original.ingredient_id == IngredientSubstitution.ingredient_id)
             .join(substitute, substitute.ingredient_id == IngredientSubstitution.substitute_id)
             .where(FoodIngredient.food_id.in_(ids)).order_by(FoodIngredient.food_id, original.ingredient_id, substitute.ingredient_id))
    for food_id, row, ingredient, replacement in db.execute(query):
        substitutions[food_id].append({'ingredient':ingredient.name_ko,'substitute':replacement.name_ko,'note':row.note,
                                      'ingredient_en':ingredient.name_en,'substitute_en':replacement.name_en,'note_en':row.note_en})
    result=[]
    for food in foods:
        item=FoodOut.model_validate(food).model_dump()
        item['name_en']=food_name_en(food)
        item['photos']=photos[food.food_id]
        if food.food_id in cutout_urls:
            item['catalog_cutout_url'] = cutout_urls[food.food_id]
        item['ingredients']=ingredients[food.food_id]
        item['related_foods']=[value for value in related[food.category] if value['food_id'] != food.food_id][:3]
        recipe=recipes.get(food.food_id)
        item['recipe']={'steps_ko':recipe.steps_ko,'steps_en':recipe.steps_en,'name_notes':recipe.name_notes,'name_notes_en':recipe.name_notes_en,'verified':recipe.verified,
                        'content_type':'editorial_preparation_overview','cooking_tested':False} if recipe and (recipe.verified or settings.demo_data) else None
        item['substitutions']=substitutions[food.food_id]
        result.append(item)
    return result


def food_info(db, food):
    return food_infos(db, [food])[0]

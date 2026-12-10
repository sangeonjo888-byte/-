from io import BytesIO
import json
import logging
from math import atanh, tanh
import secrets
from uuid import uuid4
from typing import Annotated, Literal
from fastapi import APIRouter, Depends, File, Form, Header, UploadFile
from PIL import Image
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from .auth import digest
from .db import get_session
from .entities import FoodPhoto, SearchSession, now
from .models import Food
from .images import MAX_BYTES, InputError, decode_upload, encode_clean_jpeg, sanitize_image
from .catalog import food_display_photos, visible_foods, reference_photos
from .ai import (catalog_food_labels, food_photo_entries, rank_foods, ready_label_index,
                 ready_photo_index, score_foods, top_foods, validate_photo_input, warm_photo_index)
from .config import settings
from .food_photo_gate import PHOTO_REJECTION_MESSAGES
from .food_subject import CropBounds, find_food_subject, load_subject_model, subject_model_path
from .localization import TranslationLanguage
from .search_text import TEXT_NOT_RECOGNIZED, TEXT_REJECTION_MESSAGES, TEXT_SEARCH_MESSAGES, foods_matching_description

logger = logging.getLogger(__name__)

router=APIRouter(prefix='/api/searches',tags=['search'])
UNUSABLE_CROP_CODES = set(PHOTO_REJECTION_MESSAGES)

def search_state(row,db):
    ranked=[]
    for original in row.candidates:
        if not db.scalar(select(Food.food_id).where(Food.food_id==original['food_id'],visible_foods())): continue
        candidate=dict(original)
        bonus=0
        if row.answers.get('category') not in (None,'unknown'): bonus+=10 if candidate['category']==row.answers['category'] else -10
        if candidate.get('spicy') is not None and row.answers.get('spicy') not in (None,'unknown'): bonus+=5 if candidate['spicy']==(row.answers['spicy']=='yes') else -5
        candidate['adjusted_score']=max(0,min(100,round(candidate['score']+bonus,2)))
        ranked.append(candidate)
    photos = food_display_photos(db, [candidate['food_id'] for candidate in ranked])
    for candidate in ranked:
        candidate['photo'] = next(iter(photos.get(candidate['food_id'], [])), None)
    ranked.sort(key=lambda c: -c['adjusted_score'])
    if not ranked or row.final_food_id:
        question=None
    elif 'category' not in row.answers:
        names={'rice':'밥·죽','noodles':'면','stew':'국·찌개','street':'분식·간식','grill':'고기 요리','other':'기타'}
        options=[{'option_id':key,'label':names.get(key, '기타')} for key in dict.fromkeys(c['category'] for c in ranked)]
        question={'question_id':'category','text':'어떤 종류에 가까운가요?','options':options+[{'option_id':'unknown','label':'모르겠어요'}]}
    elif 'spicy' not in row.answers:
        question={'question_id':'spicy','text':'매운 양념이 보이거나 매운맛인가요?','options':[{'option_id':'yes','label':'네'},{'option_id':'no','label':'아니요'},{'option_id':'unknown','label':'모르겠어요'}]}
    else: question=None
    return {'search_id':row.search_id,'candidates':ranked,'question':question,'answers':row.answers,'final_food_id':row.final_food_id,'expires_at':row.expires_at,'score_note':'사진 유사도와 설명에서 찾은 단서를 반영한 점수입니다. 정답 확률로 해석할 수 없습니다.'}

def rank_automatic_crop(foods, photos, original, cropped, description, *, prefer_original=False):
    if settings.food_auto_crop_mix and not description and not prefer_original:
        return blend_automatic_crop(foods, photos, original, cropped)

    # 잘린 사진이 완전히 다른 음식 후보를 내놓으면 원본 결과를 우선합니다.
    try:
        full_candidates = rank_foods(foods, photos, original, description)
    except InputError as error:
        if error.code != 'FOOD_NOT_DETECTED':
            raise
        return rank_foods(foods, photos, cropped, description), 'crop'

    if prefer_original:
        return full_candidates, 'original'

    try:
        selected_candidates = rank_foods(foods, photos, cropped, description)
    except InputError as error:
        if error.code not in UNUSABLE_CROP_CODES:
            raise
        return full_candidates, 'original'

    original_top = {c['food_id'] for c in full_candidates[:2]}
    selected_top = {c['food_id'] for c in selected_candidates[:2]}
    if len(original_top) == 2 and original_top == selected_top:
        if full_candidates[0]['food_id'] != selected_candidates[0]['food_id']:
            # 화면 점수의 압축을 풀고 원본 1위가 충분히 앞서면 뒤집지 않습니다.
            first, second = (atanh(max(-.99998, min(.99998, candidate['score'] / 50 - 1)))
                             for candidate in full_candidates[:2])
            if first - second >= .55:
                return full_candidates, 'original'
        return selected_candidates, 'crop'
    return full_candidates, 'original'


def blend_automatic_crop(foods, photos, original, cropped):
    """반올림 전 유사도로 원본과 자동으로 자른 사진의 후보를 함께 계산합니다."""
    try:
        full = score_foods(foods, photos, original)
    except InputError as error:
        if error.code != 'FOOD_NOT_DETECTED':
            raise
        return rank_foods(foods, photos, cropped), 'crop'

    try:
        focused = score_foods(foods, photos, cropped)
    except InputError as error:
        if error.code not in UNUSABLE_CROP_CODES:
            raise
        return top_foods(full), 'original'

    def logit(score):
        return atanh(max(-1 + 1e-12, min(1 - 1e-12, score / 50 - 1)))

    focused_scores = {item['food_id']: logit(score) for score, item in focused}
    mix = settings.food_auto_crop_mix
    combined = []
    for full_score, item in full:
        raw = logit(full_score)
        blended = raw + mix * (focused_scores[item['food_id']] - raw)
        score = 50 * (1 + tanh(blended))
        displayed = round(score, 2)
        combined.append((score, {**item, 'image_score': displayed, 'score': displayed}))

    result = top_foods(combined)
    winner = result[0]['food_id']
    use_crop = winner != top_foods(full)[0]['food_id'] and winner == top_foods(focused)[0]['food_id']
    return result, 'crop' if use_crop else 'original'


def detect_crop(raw: bytes) -> CropBounds | None:
    model_path = subject_model_path()
    if not model_path.is_file():
        raise InputError(503, 'CROP_MODEL_UNAVAILABLE', '자동 영역 선택을 준비 중입니다.')
    try:
        model = load_subject_model(str(model_path))
        with Image.open(BytesIO(raw)) as image:
            subject = find_food_subject(image, model)
    except Exception as error:
        logger.warning('food_crop_unavailable type=%s', type(error).__name__)
        raise InputError(503, 'CROP_MODEL_UNAVAILABLE', '자동 영역 선택을 사용할 수 없습니다.') from None
    return subject.crop if subject else None


@router.post('',status_code=201)
def create_search(db: Session=Depends(get_session),image_file: Annotated[UploadFile | None, File()]=None,description: Annotated[str, Form(max_length=500)]='',language: Annotated[TranslationLanguage, Form()]='en',crop: Annotated[str | None, Form(max_length=180)]=None,crop_mode: Annotated[Literal['manual','auto'], Form()]='manual'):
    try:
        description = description.strip()
        if image_file is None and not description:
            raise InputError(400, 'EMPTY_SEARCH', TEXT_SEARCH_MESSAGES[language])
        bounds = None
        if crop is not None:
            try:
                coordinates = json.loads(crop)
                if not isinstance(coordinates, list) or len(coordinates) != 4 or any(type(value) not in (int, float) for value in coordinates):
                    raise ValueError
                left, top, right, bottom = coordinates
                if not image_file or not (0 <= left < right <= 1 and 0 <= top < bottom <= 1
                                           and right - left >= .0999 and bottom - top >= .0999):
                    raise ValueError
                bounds = (left, top, right, bottom)
            except (ValueError, RecursionError):
                raise InputError(422, 'INVALID_CROP', '사진에서 검색할 영역을 다시 선택해 주세요.') from None
        uploaded = image_file.file.read(MAX_BYTES + 1) if image_file else None
        original = raw = None
        if uploaded is not None:
            with decode_upload(uploaded, white_background=True) as image:
                original = encode_clean_jpeg(image)
                if bounds is None and crop_mode == 'auto':
                    try:
                        bounds = detect_crop(original)
                    except InputError as error:
                        if error.code != 'CROP_MODEL_UNAVAILABLE':
                            raise
                raw = encode_clean_jpeg(image, bounds) if bounds is not None else original
        if bounds is not None and crop_mode == 'manual':
            # 수동 자르기 전에 전체 사진으로 포장이나 빈 식기를 확인합니다.
            validate_photo_input(original, settings.ai_photo_encoder)
        foods = list(db.scalars(select(Food).where(visible_foods()).order_by(Food.food_id)))
        description_matches = None
        if description:
            description_matches = foods_matching_description(db, foods, description)
            if not description_matches:
                raise InputError(422, TEXT_NOT_RECOGNIZED, TEXT_REJECTION_MESSAGES[language])
            if original is None:
                foods = [food for food in foods if food.food_id in description_matches]
        photos = list(db.scalars(select(FoodPhoto).where(reference_photos()))) if original else []
        encoder = settings.ai_photo_encoder
        entries = food_photo_entries(foods, photos) if photos else ()
        labels = catalog_food_labels(foods) if entries else ()
        warmup = bool(entries) and (
            ready_photo_index(entries, encoder, True) is None or ready_label_index(labels, encoder) is None
        )
        if warmup:
            # 같은 요청의 원본과 자른 영역에는 동일한 기준을 사용합니다.
            photos = []
        view = None
        if original is None:
            candidates = rank_foods(foods, photos, description=description, description_matches=description_matches)
        elif bounds is None:
            candidates = rank_foods(foods, photos, original, description)
        elif crop_mode == 'auto':
            candidates, view = rank_automatic_crop(
                foods, photos, original, raw, description, prefer_original=warmup,
            )
        else:
            try:
                candidates = rank_foods(foods, photos, raw, description)
                view = 'crop'
            except InputError as error:
                if error.code != 'FOOD_NOT_DETECTED':
                    raise
                # 영역이 너무 좁아 판별하기 어려운 경우 원본으로 음식이 보이는지 재확인합니다.
                candidates = rank_foods(foods, photos, original, description)
                view = 'original'
        secret=secrets.token_urlsafe(32)
        row=SearchSession(search_id=str(uuid4()),secret_hash=digest(secret),candidates=candidates,answers={},expires_at=now()+1800)
        db.add(row); db.commit()
        result = {**search_state(row, db), 'search_token': secret}
        if view is not None:
            result['photo_view'] = view
        if warmup:
            result['photo_index_warming'] = True
            warm_photo_index(entries, labels, encoder)
        return result
    except InputError as error:
        messages = PHOTO_REJECTION_MESSAGES.get(error.code)
        if messages:
            raise InputError(error.status, error.code, messages[language]) from None
        raise
    finally:
        if image_file: image_file.file.close()

class FoodCropSuggestion(BaseModel):
    crop: CropBounds | None


@router.post('/suggest-crop', response_model=FoodCropSuggestion)
def suggest_food_crop(image_file: Annotated[UploadFile, File()]):
    try:
        raw = sanitize_image(image_file.file.read(MAX_BYTES + 1), white_background=True)
        return FoodCropSuggestion(crop=detect_crop(raw))
    finally:
        image_file.file.close()


def owned_search(search_id: str, db: Session=Depends(get_session), x_search_token: str=Header('')):
    row=db.scalar(select(SearchSession).where(SearchSession.search_id==search_id).with_for_update())
    if not row: raise InputError(404,'SEARCH_NOT_FOUND','검색을 찾을 수 없습니다.')
    if not secrets.compare_digest(row.secret_hash,digest(x_search_token)): raise InputError(403,'SEARCH_FORBIDDEN','이 검색에 접근할 수 없습니다.')
    if row.expires_at<=now(): raise InputError(410,'SEARCH_EXPIRED','검색 시간이 만료되었습니다. 다시 검색해 주세요.')
    return row

class Answer(BaseModel):
    question_id: Literal['category','spicy']
    option_id: str=Field(max_length=30)

@router.get('/{search_id}')
def get_search(row: SearchSession=Depends(owned_search),db: Session=Depends(get_session)): return search_state(row,db)

@router.post('/{search_id}/answers')
def answer(data: Answer,row: SearchSession=Depends(owned_search),db: Session=Depends(get_session)):
    if row.final_food_id: raise InputError(409,'SEARCH_CONFIRMED','이미 확정된 검색입니다.')
    state=search_state(row,db); question=state['question']
    if not question or data.question_id!=question['question_id'] or data.option_id not in [o['option_id'] for o in question['options']]: raise InputError(422,'INVALID_ANSWER','현재 질문의 선택지를 골라주세요.')
    row.answers={**row.answers,data.question_id:data.option_id}; db.commit()
    return search_state(row,db)

@router.delete('/{search_id}/answers/latest')
def undo(row: SearchSession=Depends(owned_search),db: Session=Depends(get_session),reopen: bool=False):
    if row.final_food_id:
        if not reopen or not row.answers:
            raise InputError(409,'SEARCH_CONFIRMED','이미 확정된 검색입니다.')
        row.final_food_id = None
    answers=dict(row.answers)
    if answers: answers.pop(list(answers)[-1])
    row.answers=answers; db.commit(); return search_state(row,db)

class Confirm(BaseModel): food_id: int

@router.post('/{search_id}/confirm')
def confirm(data: Confirm,row: SearchSession=Depends(owned_search),db: Session=Depends(get_session)):
    if row.final_food_id: raise InputError(409,'SEARCH_CONFIRMED','이미 확정된 검색입니다.')
    if data.food_id not in [c['food_id'] for c in row.candidates]: raise InputError(422,'INVALID_CANDIDATE','검색 후보에서 선택해 주세요.')
    if not db.scalar(select(Food.food_id).where(Food.food_id==data.food_id,visible_foods())): raise InputError(409,'FOOD_UNAVAILABLE','현재 공개되지 않은 음식입니다. 다시 검색해 주세요.')
    row.final_food_id=data.food_id; db.commit(); return search_state(row,db)

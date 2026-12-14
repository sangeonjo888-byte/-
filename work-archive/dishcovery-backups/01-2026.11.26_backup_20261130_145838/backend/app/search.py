import secrets
from uuid import uuid4
from typing import Annotated, Literal
from fastapi import APIRouter, Depends, File, Form, Header, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from .auth import digest
from .db import get_session
from .entities import FoodPhoto, SearchSession, now
from .models import Food
from .images import MAX_BYTES, InputError, sanitize_image
from .catalog import visible_foods, photo_info, usable_photos
from .ai import rank_foods

router=APIRouter(prefix='/api/searches',tags=['search'])
MIN_PHOTO_SEARCH_SCORE = 85.0
SINGLE_RESULT_SCORE = 95.0

def search_state(row,db):
    ranked=[]
    for original in row.candidates:
        if not db.scalar(select(Food.food_id).where(Food.food_id==original['food_id'],visible_foods())): continue
        candidate=dict(original)
        bonus=0
        if row.answers.get('category') not in (None,'unknown'): bonus+=10 if candidate['category']==row.answers['category'] else -10
        if candidate.get('spicy') is not None and row.answers.get('spicy') not in (None,'unknown'): bonus+=5 if candidate['spicy']==(row.answers['spicy']=='yes') else -5
        candidate['adjusted_score']=max(0,min(100,round(candidate['score']+bonus,2)))
        photo=db.scalar(select(FoodPhoto).where(FoodPhoto.food_id==candidate['food_id'],usable_photos()).order_by(FoodPhoto.image_id))
        candidate['photo']=photo_info(photo) if photo else None
        ranked.append(candidate)
    ranked.sort(key=lambda c:(-c['adjusted_score'],c['food_id']))
    # 질문 보너스가 유사도를 95점으로 끌어올려도 단일 후보로 줄이지 않습니다.
    single_result = (
        bool(ranked)
        and not row.answers
        and (not row.final_food_id or row.final_food_id == ranked[0]['food_id'])
        and ranked[0].get('image_score') is not None
        and ranked[0]['score'] >= SINGLE_RESULT_SCORE
    )
    if single_result:
        ranked = ranked[:1]
    if not ranked or row.final_food_id or single_result:
        question=None
    elif 'category' not in row.answers:
        names={'rice':'밥·죽','noodles':'면','stew':'국·찌개','street':'분식·간식','grill':'고기 요리','other':'기타'}
        options=[{'option_id':key,'label':names.get(key,'기타')} for key in dict.fromkeys(c['category'] for c in ranked)]
        question={'question_id':'category','text':'어떤 종류에 가까운가요?','options':options+[{'option_id':'unknown','label':'모르겠어요'}]}
    elif 'spicy' not in row.answers:
        question={'question_id':'spicy','text':'매운 양념이 보이거나 매운맛인가요?','options':[{'option_id':'yes','label':'네'},{'option_id':'no','label':'아니요'},{'option_id':'unknown','label':'모르겠어요'}]}
    else: question=None
    return {'search_id':row.search_id,'candidates':ranked,'question':question,'answers':row.answers,'final_food_id':row.final_food_id,'expires_at':row.expires_at,'score_note':'이미지·텍스트 모델의 유사도 점수입니다. 정답 확률로 해석할 수 없습니다.'}

@router.post('',status_code=201)
def create_search(db: Session=Depends(get_session),image_file: Annotated[UploadFile | None, File()]=None,description: Annotated[str, Form(max_length=500)]='',language: Annotated[Literal['ko','en'], Form()]='en'):
    try:
        if image_file is None and not description.strip(): raise InputError(400,'EMPTY_SEARCH','사진 또는 영어 설명을 입력해 주세요.')
        raw=sanitize_image(image_file.file.read(MAX_BYTES+1)) if image_file else None
        foods=list(db.scalars(select(Food).where(visible_foods()).order_by(Food.food_id)))
        candidates=rank_foods(foods,list(db.scalars(select(FoodPhoto).where(usable_photos()))),raw,description.strip())
        if raw is not None and (not candidates or candidates[0]['score'] < MIN_PHOTO_SEARCH_SCORE):
            message = ('음식을 찾지 못했어요. 음식이 화면에 잘 보이도록 다시 찍어 주세요.'
                       if language == 'ko' else 'No close match found. Retake the photo with the food clearly in frame.')
            raise InputError(422,'LOW_PHOTO_SIMILARITY',message)
        secret=secrets.token_urlsafe(32)
        row=SearchSession(search_id=str(uuid4()),secret_hash=digest(secret),candidates=candidates,answers={},expires_at=now()+1800)
        db.add(row); db.commit()
        return {**search_state(row,db),'search_token':secret}
    finally:
        if image_file: image_file.file.close()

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
def undo(row: SearchSession=Depends(owned_search),db: Session=Depends(get_session)):
    if row.final_food_id: raise InputError(409,'SEARCH_CONFIRMED','이미 확정된 검색입니다.')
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

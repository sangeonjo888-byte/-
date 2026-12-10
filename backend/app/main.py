import logging
import unicodedata
from typing import Annotated
from uuid import uuid4

from fastapi import Depends, FastAPI, File, Form, Query, Request, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse, RedirectResponse
from sqlalchemy import func, or_, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from starlette.exceptions import HTTPException

from .config import settings
from .db import get_session
from .images import InputError, MAX_BYTES, sanitize_image
from .models import Food
from .schemas import ErrorOut, FoodCategory, FoodOut, FoodPage
from .catalog import visible_foods, food_info, food_infos, photo_cutout, photo_storage_path, usable_photos
from .catalog_sources import catalog_source_addresses
from .entities import FoodPhoto
from . import auth, experience, google_login, search, menu, localization, community, convenience_preview, combination_reviews, review_moderation, review_trash, travel_journal
from .guard import RequestGuard

app = FastAPI(title='K-Food Lens API', version='0.2.0', description='K-Food Lens Android API: 계정, CLIP 검색, 도감, 챌린지, 여행 기록. 콘텐츠와 정확도는 검수 단계입니다.')
app.add_middleware(RequestGuard)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=['GET', 'POST', 'PUT', 'DELETE'], allow_headers=['Content-Type', 'Authorization', 'X-Search-Token', 'ngrok-skip-browser-warning'], expose_headers=['X-Request-ID'])
logger = logging.getLogger('kfood')


def error_response(request: Request, status: int, code: str, message: str, fields=None):
    request_id = getattr(request.state, 'request_id', str(uuid4()))
    body = {'error_code': code, 'message': message, 'request_id': request_id}
    if fields:
        body['field_errors'] = fields
    headers={'X-Request-ID': request_id}
    origin=request.headers.get('origin')
    if origin in settings.cors_origins:
        headers.update({'Access-Control-Allow-Origin':origin,'Access-Control-Expose-Headers':'X-Request-ID','Vary':'Origin'})
    return JSONResponse(body, status_code=status, headers=headers)


@app.middleware('http')
async def request_context(request: Request, call_next):
    request.state.request_id = str(uuid4())
    # 공개 서버로 배포할 때는 리버스 프록시에도 요청 본문 크기를
    # 12MB 이하로 제한하는 설정을 적용해야 합니다.
    response = await call_next(request)
    response.headers['X-Request-ID'] = request.state.request_id
    if request.url.path.startswith(('/api/auth', '/api/menu', '/api/moderation')):
        response.headers['Cache-Control'] = 'no-store'
    return response


@app.exception_handler(InputError)
async def input_error(request: Request, exc: InputError):
    return error_response(request, exc.status, exc.code, exc.message)


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    fields = [{'field': '.'.join(map(str, e['loc'])), 'type': e['type']} for e in exc.errors()]
    return error_response(request, 422, 'VALIDATION_ERROR', '입력값을 확인해 주세요.', fields)


@app.exception_handler(HTTPException)
async def http_error(request: Request, exc: HTTPException):
    response=error_response(request, exc.status_code, f'HTTP_{exc.status_code}', '요청한 경로나 메서드를 확인해 주세요.')
    if exc.headers: response.headers.update(exc.headers)
    return response


@app.exception_handler(Exception)
async def unexpected_error(request: Request, exc: Exception):
    logger.error('request_failed request_id=%s exception_type=%s', getattr(request.state, 'request_id', ''), type(exc).__name__)
    return error_response(request, 500, 'INTERNAL_ERROR', '서버에서 요청을 처리하지 못했습니다.')


@app.get('/health/live', tags=['health'])
def live():
    return {'status': 'ok'}


@app.get('/health/ready', tags=['health'])
def ready(session: Annotated[Session, Depends(get_session)]):
    try:
        session.execute(text('SELECT 1'))
        session.execute(select(Food.food_id).limit(1))
        food_count=session.scalar(select(func.count()).select_from(Food).where(visible_foods()))
    except SQLAlchemyError:
        raise InputError(503, 'DATABASE_UNAVAILABLE', '데이터베이스 연결 또는 마이그레이션을 확인해 주세요.') from None
    return {'status': 'ok',
            'ai_search': f'local_{settings.ai_photo_encoder}' if settings.ai_enabled else 'not_configured',
            'ai_challenge': f'local_{settings.ai_challenge_encoder}' if settings.ai_enabled else 'not_configured',
            'demo_data': settings.demo_data,
            'catalog': {'visible_foods':food_count,'status':'ready' if food_count else 'review_required'}}


@app.get('/api/foods', tags=['foods'])
def list_foods(session: Annotated[Session, Depends(get_session)], response: Response, q: str = Query('', max_length=100), category: FoodCategory | None = None, page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100), randomize: bool = False):
    conditions = [visible_foods()]
    query = unicodedata.normalize('NFC', q.strip()).casefold()
    if query:
        # 음식 이름으로 조회합니다. 의미를 분석하는 AI 검색은 별도 API에서 처리합니다.
        conditions.append(or_(func.lower(Food.name_en).contains(query, autoescape=True), Food.name_ko.contains(query, autoescape=True)))
    if category:
        conditions.append(Food.category == category)
    if randomize:
        # 대표 사진과 음식명을 함께 확인한 기본 음식만 홈에 추천합니다.
        conditions.append(Food.food_id <= 50)
        conditions.append(Food.food_id.not_in([29, 32]))
        conditions.append(select(FoodPhoto.image_id).where(FoodPhoto.food_id == Food.food_id, usable_photos()).exists())
        response.headers['Cache-Control'] = 'no-store'
    total = session.scalar(select(func.count()).select_from(Food).where(*conditions))
    ordering = [func.random()] if randomize else [Food.created_at, Food.food_id]
    rows = session.scalars(select(Food).where(*conditions).order_by(*ordering).offset((page - 1) * size).limit(size)).all()
    return {'items': food_infos(session, rows), 'total': total, 'page': page, 'size': size}


@app.get('/api/foods/{food_id}', responses={404: {'model': ErrorOut}}, tags=['foods'])
def food_detail(food_id: int, session: Annotated[Session, Depends(get_session)]):
    food = session.scalar(select(Food).where(Food.food_id == food_id, visible_foods()))
    if food is None:
        raise InputError(404, 'FOOD_NOT_FOUND', '등록된 음식 정보를 찾을 수 없습니다.')
    return food_info(session, food)



app.include_router(auth.router)
app.include_router(google_login.router)
app.add_api_route('/auth/google/callback', google_login.callback, methods=['GET'], include_in_schema=False)
app.include_router(search.router)
app.include_router(experience.router)
app.include_router(travel_journal.router)
app.include_router(menu.router)
app.include_router(localization.router)

@app.get('/media/food/{storage_key}',tags=['foods'])
def public_photo(storage_key:str,session:Annotated[Session,Depends(get_session)]):
    # 주소를 알고 있어도 미승인·비공개·평가용 사진은 내려받을 수 없습니다.
    photo=session.scalar(select(FoodPhoto).join(Food).where(FoodPhoto.storage_key==storage_key,usable_photos(),visible_foods()))
    if photo is None:
        raise InputError(404,'PHOTO_NOT_FOUND','공개된 사진을 찾을 수 없습니다.')
    cutout = photo_cutout(session, photo)
    if cutout is not None:
        source_sha256, png = cutout
        if source_sha256 != photo.sha256:
            raise InputError(404,'PHOTO_NOT_FOUND','공개된 사진을 찾을 수 없습니다.')
        return Response(png, media_type='image/png', headers={'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'})
    if settings.catalog_source_media:
        source_url = catalog_source_addresses(session, [photo]).get(photo.image_id)
        if source_url is None:
            raise InputError(404,'PHOTO_NOT_FOUND','원본 사진 주소를 찾을 수 없습니다.')
        return RedirectResponse(source_url, headers={'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer'})
    path = photo_storage_path(storage_key)
    if path is None or not path.is_file():
        raise InputError(404,'PHOTO_NOT_FOUND','공개된 사진을 찾을 수 없습니다.')
    return FileResponse(path,media_type='image/jpeg',headers={'Cache-Control':'no-store'})

app.include_router(community.router)
app.include_router(combination_reviews.router)
app.include_router(review_moderation.router)
app.include_router(review_trash.router)

@app.get('/media/convenience/combinations/{source_id}/{filename}', tags=['foods'])
def convenience_combination_photo(source_id: int, filename: str, session: Annotated[Session, Depends(get_session)]):
    original = convenience_preview.combination_original(session, source_id, filename)
    if original is None:
        raise InputError(404, 'PHOTO_NOT_FOUND', '공개된 사진을 찾을 수 없습니다.')
    raw, media_type = original
    return Response(raw, media_type=media_type, headers={
        'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    })


@app.get('/media/convenience/recipe-products/{source_id}/{filename}', tags=['foods'])
def recipe_product_photo(source_id: int, filename: str, session: Annotated[Session, Depends(get_session)]):
    png = convenience_preview.recipe_product_cutout(session, source_id, filename)
    if png is None:
        raise InputError(404, 'PHOTO_NOT_FOUND', '공개된 사진을 찾을 수 없습니다.')
    return Response(png, media_type='image/png', headers={
        'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    })


@app.get('/media/convenience/{filename}',tags=['foods'])
def convenience_photo(filename:str,session:Annotated[Session,Depends(get_session)]):
    if not convenience_preview.permitted_media(session,filename):
        raise InputError(404,'PHOTO_NOT_FOUND','공개된 사진을 찾을 수 없습니다.')
    path = convenience_preview.local_media(filename)
    if path is not None:
        return FileResponse(path, headers={'Cache-Control': 'no-store'})
    png = convenience_preview.missing_product_photo(session, filename)
    if png is not None:
        return Response(png, media_type='image/png', headers={
            'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
        })
    raise InputError(404, 'PHOTO_NOT_FOUND', '공개된 사진을 찾을 수 없습니다.')

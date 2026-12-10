"""지도 방문 기록과 첨부 사진을 로그인 계정별로 보관합니다."""
from collections import defaultdict
from datetime import date, datetime, timezone
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile
from pydantic import BaseModel, Field, StringConstraints, ValidationError
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import current_user
from .db import get_session
from .entities import TravelJournalEntry, TravelJournalPhoto, User, now
from .experience import today
from .images import InputError, MAX_BYTES, sanitize_image

router = APIRouter(prefix='/api/travel-journal', tags=['travel journal'])
Owner = Annotated[User, Depends(current_user)]
Database = Annotated[Session, Depends(get_session)]
Photo = TravelJournalPhoto
Entry = TravelJournalEntry


class JournalInput(BaseModel):
    provinceName: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30)]
    regionId: str = Field('', max_length=80)
    date: date
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
    memo: str = Field('', max_length=2000)
    ateSignature: Literal['yes', 'no']
    retainedPhotos: list[UUID] = Field(default_factory=list, max_length=10)
    markerIndex: int | None = Field(default=None, ge=0, lt=10)


class JournalDelete(BaseModel):
    ids: list[UUID] = Field(min_length=1, max_length=1000)


def info(entry, photos):
    return {
        'id': entry.entry_id,
        'provinceName': entry.province_name,
        'regionId': entry.region_id,
        'date': entry.visited_on,
        'title': entry.title,
        'memo': entry.memo,
        'ateSignature': entry.ate_signature,
        'photos': photos,
        'markerPhoto': entry.marker_photo_id,
        'savedAt': datetime.fromtimestamp(entry.updated_at, timezone.utc).isoformat(),
    }


@router.get('')
def list_journal(user: Owner, db: Database, response: Response):
    response.headers['Cache-Control'] = 'private, no-store'
    entries = list(db.scalars(select(Entry).where(Entry.user_id == user.user_id)
                             .order_by(Entry.visited_on.desc(), Entry.updated_at.desc(), Entry.entry_id)))
    photos = defaultdict(list)
    for entry_id, photo_id in db.execute(
        select(Photo.entry_id, Photo.photo_id).join(Entry).where(Entry.user_id == user.user_id)
        .order_by(Photo.entry_id, Photo.position)
    ):
        photos[entry_id].append(photo_id)
    return [info(row, photos[row.entry_id]) for row in entries]


@router.put('/{entry_id}')
def put_journal(entry_id: UUID, user: Owner, db: Database, metadata: Annotated[str, Form()],
                images: Annotated[list[UploadFile] | None, File()] = None):
    uploads = images or []
    try:
        payload = JournalInput.model_validate_json(metadata)
        retain = [str(photo_id) for photo_id in payload.retainedPhotos]
        count = len(retain) + len(uploads)
        if count > 10 or len(retain) != len(set(retain)) or (payload.markerIndex is not None and payload.markerIndex >= count):
            raise InputError(422, 'INVALID_JOURNAL_PHOTOS', '사진이나 대표 사진 선택을 확인해 주세요.')
        if payload.date > today():
            raise InputError(422, 'FUTURE_VISIT', '미래 날짜는 방문 기록으로 저장할 수 없습니다.')
        new_images = [sanitize_image(image.file.read(MAX_BYTES + 1), white_background=True) for image in uploads]
    except ValidationError:
        raise InputError(422, 'INVALID_JOURNAL', '방문 날짜, 지역, 제목과 메모를 확인해 주세요.') from None
    finally:
        for upload in uploads:
            upload.file.close()

    # 수정을 직렬화해 한 기록의 사진 선택과 대표 사진이 함께 반영되도록 합니다.
    db.execute(select(User.user_id).where(User.user_id == user.user_id).with_for_update()).scalar_one()
    entry = db.get(Entry, str(entry_id))
    if entry is not None and entry.user_id != user.user_id:
        raise InputError(404, 'JOURNAL_NOT_FOUND', '방문 기록을 찾을 수 없습니다.')
    current = set(db.scalars(select(Photo.photo_id).where(Photo.entry_id == str(entry_id))))
    if not set(retain).issubset(current):
        raise InputError(422, 'INVALID_JOURNAL_PHOTOS', '현재 기록에 저장된 사진만 선택해 주세요.')
    if entry is None:
        entry = Entry(entry_id=str(entry_id), user_id=user.user_id)
        db.add(entry)
    entry.province_name = payload.provinceName
    entry.region_id = payload.regionId
    entry.visited_on = payload.date.isoformat()
    entry.title = payload.title
    entry.memo = payload.memo
    entry.ate_signature = payload.ateSignature
    entry.updated_at = now()
    new_ids = [str(uuid4()) for _ in new_images]
    ordered = retain + new_ids
    choice = payload.markerIndex if payload.markerIndex is not None else 0
    entry.marker_photo_id = ordered[choice] if ordered else None
    try:
        db.flush()
        removed = current.difference(retain)
        if removed:
            db.execute(delete(Photo).where(Photo.entry_id == entry.entry_id, Photo.photo_id.in_(removed)))
        if retain:
            kept = {row.photo_id: row for row in db.scalars(
                select(Photo).where(Photo.entry_id == entry.entry_id, Photo.photo_id.in_(retain)))}
            for position, photo_id in enumerate(retain):
                kept[photo_id].position = position
        db.add_all(Photo(photo_id=photo_id, entry_id=entry.entry_id, position=position, jpeg=image)
                   for position, (photo_id, image) in enumerate(zip(new_ids, new_images), start=len(retain)))
        db.commit()
    except IntegrityError:
        db.rollback()
        raise InputError(409, 'JOURNAL_CONFLICT', '방문 기록이 변경되었습니다. 화면을 새로 고쳐 주세요.') from None
    return info(entry, ordered)


@router.get('/photos/{photo_id}')
def read_photo(photo_id: UUID, user: Owner, db: Database):
    jpeg = db.scalar(select(Photo.jpeg).join(Entry).where(
        Photo.photo_id == str(photo_id), Entry.user_id == user.user_id))
    if jpeg is None:
        raise InputError(404, 'PHOTO_NOT_FOUND', '사진을 찾을 수 없습니다.')
    return Response(jpeg, media_type='image/jpeg', headers={
        'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
    })


@router.post('/remove', status_code=204)
def remove_journal(payload: JournalDelete, user: Owner, db: Database):
    db.execute(select(User.user_id).where(User.user_id == user.user_id).with_for_update()).scalar_one()
    db.execute(delete(Entry).where(Entry.user_id == user.user_id,
                                   Entry.entry_id.in_([str(ident) for ident in payload.ids])))
    db.commit()

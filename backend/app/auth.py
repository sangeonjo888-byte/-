import hashlib
import json
import logging
import re
import secrets
import smtplib
import unicodedata
from email.message import EmailMessage
from pathlib import Path
from uuid import uuid4

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError, InvalidHashError
from fastapi import APIRouter, Depends, Header
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import settings
from .db import get_session
from .entities import (Audit, ChallengeRecord, Credential, GradeHistory, LoginSession, Review,
                       SavedCombination, Ticket, TravelCheck, TravelPhoto, User, UserFood, UserStats, now)
from .images import InputError
from .storage import remove_photo
from .nickname_policy import ensure_allowed_nickname

router = APIRouter(prefix='/api/auth', tags=['auth'])
logger = logging.getLogger(__name__)
hasher = PasswordHasher()
dummy_hash = hasher.hash('dummy-password-never-used')

def digest(value: str): return hashlib.sha256(value.encode()).hexdigest()

class EmailInput(BaseModel):
    email: str = Field(max_length=254)
    @field_validator('email')
    @classmethod
    def email_valid(cls, value):
        value = value.strip().lower()
        if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', value): raise ValueError('invalid email')
        return value

class LoginInput(EmailInput):
    password: str = Field(min_length=10, max_length=128)

class RegisterInput(LoginInput):
    nickname: str = Field(min_length=1, max_length=40)

class TokenInput(BaseModel):
    token: str = Field(min_length=20, max_length=200)

class ResetInput(TokenInput):
    password: str = Field(min_length=10, max_length=128)

class NicknameInput(BaseModel):
    nickname: str = Field(min_length=1, max_length=40)

    @field_validator('nickname', mode='before')
    @classmethod
    def normalize_nickname(cls, value):
        if isinstance(value, str):
            value = unicodedata.normalize('NFC', value).strip()
            if any(unicodedata.category(char) in ('Cc', 'Zl', 'Zp') for char in value):
                raise ValueError('닉네임은 한 줄로 입력해 주세요.')
        return value

def user_info(user):
    return {'user_id': user.user_id, 'nickname': user.nickname, 'email': user.email, 'verified': user.verified,
            'nickname_configured': user.nickname_configured}

def authenticated_session(authorization: str = Header(''), db: Session = Depends(get_session)):
    if not authorization.startswith('Bearer '): raise InputError(401, 'LOGIN_REQUIRED', '로그인이 필요합니다.')
    row = db.scalar(select(LoginSession).where(LoginSession.access_hash == digest(authorization[7:]), LoginSession.revoked.is_(False), LoginSession.access_expires > now()))
    if row is None: raise InputError(401, 'SESSION_EXPIRED', '로그인 세션이 만료되었습니다.')
    return row

def current_user(row: LoginSession = Depends(authenticated_session), db: Session = Depends(get_session)):
    user = db.get(User, row.user_id)
    if not user: raise InputError(401, 'SESSION_EXPIRED', '로그인이 필요합니다.')
    return user

def deliver_ticket(db, user, purpose):
    token = secrets.token_urlsafe(32)
    db.add(Ticket(token_hash=digest(token), user_id=user.user_id, purpose=purpose, expires_at=now() + 1800))
    body = f'K-Food Lens {purpose}\n앱의 계정 화면에서 다음 코드를 입력하세요. 30분 내 1회 사용 가능합니다.\n{token}'
    if settings.mail_mode == 'smtp':
        message = EmailMessage()
        message['Subject'] = f'K-Food Lens {purpose}'
        message['From'], message['To'] = settings.mail_from, user.email
        message.set_content(body)
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
            smtp.starttls()
            if settings.smtp_user: smtp.login(settings.smtp_user, settings.smtp_password)
            smtp.send_message(message)
    else:
        directory = Path(settings.outbox_dir)
        directory.mkdir(parents=True, exist_ok=True)
        (directory / f'{uuid4()}.json').write_text(json.dumps({'to': user.email, 'purpose': purpose, 'body': body}, ensure_ascii=False), encoding='utf-8')

@router.post('/register', status_code=201)
def register(data: RegisterInput, db: Session = Depends(get_session)):
    if db.scalar(select(User).where(User.email == data.email)):
        return {'message': '가입 가능한 주소라면 인증 안내를 보냈습니다.'}
    user = User(email=data.email, nickname=data.nickname.strip() or '여행자', nickname_configured=False)
    try:
        db.add(user); db.flush()
        db.add(Credential(user_id=user.user_id, password_hash=hasher.hash(data.password)))
        db.add(UserStats(user_id=user.user_id))
        deliver_ticket(db, user, 'verify')
        db.add(Audit(user_id=user.user_id, event='register'))
        db.commit()
    except IntegrityError:
        db.rollback()
    return {'message': '가입 가능한 주소라면 인증 안내를 보냈습니다.'}

def tokens(db, user):
    access, refresh = secrets.token_urlsafe(32), secrets.token_urlsafe(40)
    db.add(LoginSession(session_id=str(uuid4()), user_id=user.user_id, access_hash=digest(access), refresh_hash=digest(refresh), access_expires=now()+900, refresh_expires=now()+30*86400))
    return {'access_token': access, 'refresh_token': refresh, 'expires_in': 900, 'token_type': 'bearer', 'user': user_info(user)}

@router.post('/login')
def login(data: LoginInput, db: Session = Depends(get_session)):
    user = db.scalar(select(User).where(User.email == data.email))
    credential = db.scalar(select(Credential).where(Credential.user_id == user.user_id).with_for_update()) if user else None
    valid = False
    try: valid = hasher.verify(credential.password_hash if credential else dummy_hash, data.password)
    except (VerificationError, InvalidHashError): pass
    if credential and credential.locked_until and credential.locked_until <= now():
        credential.failed_count, credential.locked_until = 0, 0
    if not credential or not valid or credential.locked_until > now():
        if credential and credential.locked_until <= now():
            credential.failed_count += 1
            if credential.failed_count >= 5: credential.locked_until = now()+300
            db.add(Audit(user_id=user.user_id, event='login_failed')); db.commit()
        raise InputError(401, 'LOGIN_FAILED', '이메일·비밀번호를 확인하거나 잠시 후 다시 시도하세요.')
    credential.failed_count, credential.locked_until = 0, 0
    result = tokens(db, user)
    db.add(Audit(user_id=user.user_id, event='login')); db.commit()
    return result

@router.post('/refresh')
def refresh(data: TokenInput, db: Session = Depends(get_session)):
    old_hash = digest(data.token)
    row = db.scalar(select(LoginSession).where(LoginSession.refresh_hash == old_hash, LoginSession.revoked.is_(False), LoginSession.refresh_expires > now()))
    if not row: raise InputError(401, 'SESSION_EXPIRED', '다시 로그인해 주세요.')
    access, refresh_token = secrets.token_urlsafe(32), secrets.token_urlsafe(40)
    changed = db.execute(update(LoginSession).where(LoginSession.session_id == row.session_id, LoginSession.refresh_hash == old_hash, LoginSession.revoked.is_(False)).values(access_hash=digest(access), refresh_hash=digest(refresh_token), access_expires=now()+900))
    if changed.rowcount != 1:
        db.rollback(); raise InputError(401, 'SESSION_EXPIRED', '다시 로그인해 주세요.')
    db.commit()
    return {'access_token': access, 'refresh_token': refresh_token, 'expires_in': 900, 'token_type': 'bearer'}

@router.post('/logout', status_code=204)
def logout(row: LoginSession = Depends(authenticated_session), db: Session = Depends(get_session)):
    row.revoked = True
    db.add(Audit(user_id=row.user_id, event='logout')); db.commit()

@router.get('/me')
def me(user: User = Depends(current_user)): return user_info(user)


@router.post('/me/withdraw', status_code=204)
def withdraw(data: EmailInput, user: User = Depends(current_user), db: Session = Depends(get_session)):
    user_id = user.user_id
    account = db.scalar(select(User).where(User.user_id == user_id).with_for_update())
    if account is None:
        raise InputError(401, 'SESSION_EXPIRED', '로그인 세션이 만료되었습니다.')
    if account.email.strip().lower() != data.email:
        raise InputError(422, 'ACCOUNT_EMAIL_MISMATCH', '가입한 이메일을 정확히 입력해 주세요.')

    photo_keys = {
        *db.scalars(select(Review.photo_key).where(Review.user_id == user_id)),
        *db.scalars(select(ChallengeRecord.photo_key).where(ChallengeRecord.user_id == user_id)),
        *db.scalars(select(TravelPhoto.storage_key).join(TravelCheck).where(TravelCheck.user_id == user_id)),
    }
    # 기존 스키마에서 자동 삭제되지 않는 데이터부터 같은 트랜잭션에서 정리합니다.
    for model in (Review, ChallengeRecord, TravelCheck, SavedCombination, UserFood, GradeHistory, UserStats):
        db.execute(delete(model).where(model.user_id == user_id))
    db.delete(account)
    db.commit()

    for key in photo_keys:
        try:
            remove_photo(key)
        except (OSError, ValueError):
            logger.warning('withdrawal_photo_cleanup_failed storage_key=%s', key)


@router.put('/me/nickname')
def update_nickname(data: NicknameInput, user: User = Depends(current_user), db: Session = Depends(get_session)):
    ensure_allowed_nickname(data.nickname)
    key = digest(unicodedata.normalize('NFKC', data.nickname).casefold())
    owner = db.scalar(select(User.user_id).where(User.nickname_key == key, User.user_id != user.user_id))
    if owner is not None:
        raise InputError(409, 'NICKNAME_TAKEN', '닉네임 중복입니다')
    if not user.nickname_configured or user.nickname != data.nickname:
        user.nickname = data.nickname
        user.nickname_key = key
        user.nickname_configured = True
        db.add(Audit(user_id=user.user_id, event='nickname_updated'))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            if db.scalar(select(User.user_id).where(User.nickname_key == key, User.user_id != user.user_id)) is not None:
                raise InputError(409, 'NICKNAME_TAKEN', '닉네임 중복입니다') from None
            raise
    return user_info(user)

@router.post('/verify')
def verify(data: TokenInput, db: Session = Depends(get_session)):
    ticket = use_ticket(db, data.token, 'verify')
    db.get(User, ticket.user_id).verified = True
    db.add(Audit(user_id=ticket.user_id, event='email_verified')); db.commit()
    return {'message': '이메일 인증이 완료되었습니다.'}

def use_ticket(db, token, purpose):
    hashed = digest(token)
    ticket = db.get(Ticket, hashed)
    if not ticket or ticket.purpose != purpose or ticket.used or ticket.expires_at <= now():
        raise InputError(400, 'INVALID_TOKEN', '코드가 올바르지 않거나 만료되었습니다.')
    changed = db.execute(update(Ticket).where(Ticket.token_hash == hashed, Ticket.used.is_(False), Ticket.expires_at > now()).values(used=True))
    if changed.rowcount != 1: raise InputError(400, 'INVALID_TOKEN', '코드를 이미 사용했습니다.')
    return ticket

@router.post('/forgot-password')
def forgot(data: EmailInput, db: Session = Depends(get_session)):
    user = db.scalar(select(User).where(User.email == data.email))
    if user and db.get(Credential, user.user_id):
        deliver_ticket(db, user, 'reset')
        db.commit()
    return {'message': '가입된 주소라면 비밀번호 재설정 안내를 보냈습니다.'}

@router.post('/resend-verification')
def resend(user: User = Depends(current_user), db: Session = Depends(get_session)):
    if not user.verified: deliver_ticket(db, user, 'verify'); db.commit()
    return {'message': '인증 안내를 확인해 주세요.'}

@router.post('/reset-password')
def reset(data: ResetInput, db: Session = Depends(get_session)):
    ticket = use_ticket(db, data.token, 'reset')
    credential = db.get(Credential, ticket.user_id)
    if credential is None:
        raise InputError(400, 'INVALID_TOKEN', '코드가 올바르지 않거나 만료되었습니다.')
    credential.password_hash = hasher.hash(data.password)
    credential.failed_count, credential.locked_until = 0, 0
    db.execute(update(LoginSession).where(LoginSession.user_id == ticket.user_id).values(revoked=True))
    db.execute(update(Ticket).where(Ticket.user_id == ticket.user_id, Ticket.purpose == 'reset').values(used=True))
    db.add(Audit(user_id=ticket.user_id, event='password_reset')); db.commit()
    return {'message': '비밀번호를 변경했습니다. 다시 로그인해 주세요.'}

"""Google 계정을 확인하고 앱의 기존 로그인 세션을 발급합니다."""
from base64 import urlsafe_b64encode
from hashlib import sha256
from hmac import compare_digest
import secrets
from urllib.parse import urlencode, urlsplit

import httpx
from authlib.jose import JsonWebToken, JoseError
from fastapi import APIRouter, Depends, Request
from fastapi.responses import HTMLResponse, RedirectResponse
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import EmailInput, digest, tokens
from .config import settings
from .db import get_session
from .entities import Audit, GoogleIdentity, GoogleLoginFlow, User, UserStats, now
from .images import InputError
from pydantic import BaseModel, Field

router = APIRouter(prefix='/api/auth/google', tags=['auth'])
jwt = JsonWebToken(['RS256'])
COOKIE = 'kfood_google_flow'


class LoginProof(BaseModel):
    state: str = Field(min_length=40, max_length=100)
    proof: str = Field(min_length=40, max_length=100)


def configured_uri():
    uri = urlsplit(settings.google_redirect_uri)
    local = uri.hostname in ('localhost', '127.0.0.1', '::1')
    if (not settings.google_client_id or not settings.google_client_secret or
        not uri.hostname or uri.username or uri.password or uri.query or uri.fragment or
        uri.path not in ('/api/auth/google/callback', '/auth/google/callback') or
        not (uri.scheme == 'https' or (local and uri.scheme == 'http'))):
        raise InputError(503, 'GOOGLE_LOGIN_UNAVAILABLE', 'Google 로그인 설정을 확인해 주세요.')
    return uri


@router.post('/start')
def start(db: Session = Depends(get_session)):
    uri = configured_uri()
    timestamp = now()
    state, proof = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    db.execute(delete(GoogleLoginFlow).where(GoogleLoginFlow.expires_at <= timestamp))
    db.add(GoogleLoginFlow(state_hash=digest(state), proof_hash=digest(proof), verifier=secrets.token_urlsafe(48),
                           nonce=secrets.token_urlsafe(32), status='new', expires_at=timestamp+300))
    db.commit()
    authorize_url = f'{uri.scheme}://{uri.netloc}/api/auth/google/authorize?{urlencode({"state": state})}'
    return {'state': state, 'proof': proof, 'authorize_url': authorize_url}


@router.get('/authorize')
def authorize(state: str, db: Session = Depends(get_session)):
    uri = configured_uri()
    flow = db.get(GoogleLoginFlow, digest(state))
    if not flow or flow.expires_at <= now():
        return result_page(False)
    browser = secrets.token_urlsafe(32)
    updated = db.execute(update(GoogleLoginFlow).where(
        GoogleLoginFlow.state_hash == flow.state_hash, GoogleLoginFlow.status == 'new',
    ).values(status='waiting', browser_hash=digest(browser)))
    if updated.rowcount != 1:
        db.rollback()
        return result_page(False)
    params = {'client_id': settings.google_client_id, 'redirect_uri': settings.google_redirect_uri,
              'response_type': 'code', 'scope': 'openid email profile', 'prompt': 'select_account',
              'state': state, 'nonce': flow.nonce, 'code_challenge_method': 'S256',
              'code_challenge': urlsafe_b64encode(sha256(flow.verifier.encode()).digest()).rstrip(b'=').decode()}
    db.commit()
    response = RedirectResponse('https://accounts.google.com/o/oauth2/v2/auth?' + urlencode(params))
    response.set_cookie(COOKIE, browser, max_age=300, httponly=True, secure=uri.scheme=='https',
                        samesite='lax', path=uri.path)
    response.headers['Referrer-Policy'] = 'no-referrer'
    return response


def google_profile(code, flow):
    with httpx.Client(timeout=10) as client:
        reply = client.post('https://oauth2.googleapis.com/token', data={
            'grant_type': 'authorization_code', 'code': code, 'code_verifier': flow.verifier,
            'client_id': settings.google_client_id, 'client_secret': settings.google_client_secret,
            'redirect_uri': settings.google_redirect_uri,
        })
        reply.raise_for_status()
        key_reply = client.get('https://www.googleapis.com/oauth2/v3/certs')
        key_reply.raise_for_status()
    claims = jwt.decode(reply.json()['id_token'], key_reply.json(), claims_options={
        'iss': {'essential': True, 'values': ['https://accounts.google.com', 'accounts.google.com']},
        'aud': {'essential': True, 'value': settings.google_client_id},
        'exp': {'essential': True}, 'iat': {'essential': True},
        'nonce': {'essential': True, 'value': flow.nonce},
        'sub': {'essential': True}, 'email': {'essential': True},
    })
    claims.validate(leeway=30)
    if claims.get('azp', settings.google_client_id) != settings.google_client_id:
        raise ValueError('잘못된 클라이언트')
    return claims


def resolve_user(db, claims):
    sub, raw_email = claims.get('sub'), claims.get('email')
    if not isinstance(sub, str) or not sub or len(sub)>255 or not isinstance(raw_email, str):
        raise ValueError('잘못된 계정 정보')
    if claims.get('email_verified') is not True:
        raise ValueError('미확인 이메일')
    email = EmailInput(email=raw_email).email
    linked = db.get(GoogleIdentity, sub)
    if linked:
        return db.get(User, linked.user_id)
    # 이메일이 같은 기존 앱 계정을 자동으로 연결하지 않습니다.
    if db.scalar(select(User.user_id).where(User.email == email)) is not None:
        raise ValueError('기존 계정과 이메일이 일치함')
    nickname = claims.get('name')
    nickname = nickname.strip()[:40] if isinstance(nickname, str) else ''
    authoritative = email.endswith('@gmail.com') or bool(claims.get('hd'))
    user = User(email=email, nickname=nickname or '여행자', nickname_configured=False, verified=authoritative)
    db.add(user)
    db.flush()
    db.add_all([GoogleIdentity(subject=sub, user_id=user.user_id), UserStats(user_id=user.user_id)])
    return user


def result_page(ok, *, clear_cookie=False):
    headline = 'Google 확인 완료' if ok else 'Google 로그인을 완료하지 못했어요'
    detail = 'Dishcovery 앱으로 돌아가면 로그인이 완료됩니다.' if ok else 'Dishcovery 앱으로 돌아가서 다시 시도해 주세요.'
    response = HTMLResponse(f'<!doctype html><html lang="ko"><meta charset="utf-8"><title>{headline}</title>'
                            f'<main><h1>{headline}</h1><p>{detail}</p></main></html>',
                            status_code=200 if ok else 400)
    response.headers.update({'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
                             'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'"})
    if clear_cookie:
        response.delete_cookie(COOKIE, path=urlsplit(settings.google_redirect_uri).path)
    return response


@router.get('/callback')
def callback(request: Request, state: str = '', code: str = '', db: Session = Depends(get_session)):
    if request.url.path != configured_uri().path:
        return result_page(False)
    flow = db.get(GoogleLoginFlow, digest(state))
    cookie = request.cookies.get(COOKIE, '')
    if (not flow or flow.status != 'waiting' or flow.expires_at <= now() or not cookie or
        not compare_digest(flow.browser_hash or '', digest(cookie))):
        return result_page(False)
    updated = db.execute(update(GoogleLoginFlow).where(
        GoogleLoginFlow.state_hash == flow.state_hash, GoogleLoginFlow.status == 'waiting',
    ).values(status='exchanging'))
    if updated.rowcount != 1:
        db.rollback()
        return result_page(False)
    db.commit()
    try:
        if not code:
            raise ValueError('Google 요청이 취소됨')
        claims = google_profile(code, flow)
        try:
            user = resolve_user(db, claims)
            db.flush()
        except IntegrityError:
            db.rollback()
            user = resolve_user(db, claims)
        changed = db.execute(update(GoogleLoginFlow).where(
            GoogleLoginFlow.state_hash == flow.state_hash, GoogleLoginFlow.status == 'exchanging',
            GoogleLoginFlow.expires_at > now(),
        ).values(status='complete', user_id=user.user_id))
        if changed.rowcount != 1:
            db.rollback()
            return result_page(False, clear_cookie=True)
        db.commit()
    except (ValueError, KeyError, TypeError, JoseError, httpx.HTTPError, IntegrityError):
        db.rollback()
        db.execute(update(GoogleLoginFlow).where(GoogleLoginFlow.state_hash == digest(state),
                   GoogleLoginFlow.status == 'exchanging').values(status='failed'))
        db.commit()
        return result_page(False, clear_cookie=True)
    return result_page(True, clear_cookie=True)


@router.get('/status')
def status(state: str, request: Request, db: Session = Depends(get_session)):
    flow = db.get(GoogleLoginFlow, digest(state))
    scheme, _, proof = request.headers.get('Authorization', '').partition(' ')
    if scheme != 'Bearer' or not proof or not flow or not compare_digest(flow.proof_hash, digest(proof)) or flow.expires_at <= now():
        raise InputError(400, 'GOOGLE_LOGIN_EXPIRED', 'Google 로그인을 다시 시작해 주세요.')
    return {'status': 'ready' if flow.status == 'complete' else
            'failed' if flow.status in ('failed', 'consumed') else 'pending'}


@router.post('/complete')
def complete(data: LoginProof, db: Session = Depends(get_session)):
    flow = db.get(GoogleLoginFlow, digest(data.state))
    if (not flow or flow.status != 'complete' or flow.expires_at <= now() or
        not compare_digest(flow.proof_hash, digest(data.proof))):
        raise InputError(400, 'GOOGLE_LOGIN_EXPIRED', 'Google 로그인을 다시 시작해 주세요.')
    claimed = db.execute(update(GoogleLoginFlow).where(
        GoogleLoginFlow.state_hash == flow.state_hash, GoogleLoginFlow.status == 'complete',
        GoogleLoginFlow.expires_at > now(),
    ).values(status='consumed'))
    if claimed.rowcount != 1:
        db.rollback()
        raise InputError(400, 'GOOGLE_LOGIN_EXPIRED', 'Google 로그인을 다시 시작해 주세요.')
    user = db.get(User, flow.user_id)
    result = tokens(db, user)
    db.add(Audit(user_id=user.user_id, event='google_login'))
    db.commit()
    return result


class NativeLogin(BaseModel):
    id_token: str = Field(min_length=1, max_length=8192)


def native_profile(id_token):
    if not settings.google_client_id:
        raise InputError(503, 'GOOGLE_LOGIN_UNAVAILABLE', 'Google 로그인 설정을 확인해 주세요.')
    with httpx.Client(timeout=10) as client:
        response = client.get('https://www.googleapis.com/oauth2/v3/certs')
        response.raise_for_status()
    claims = jwt.decode(id_token, response.json(), claims_options={
        'iss': {'essential': True, 'values': ['https://accounts.google.com', 'accounts.google.com']},
        'aud': {'essential': True, 'value': settings.google_client_id},
        'exp': {'essential': True}, 'iat': {'essential': True},
        'sub': {'essential': True}, 'email': {'essential': True},
    })
    claims.validate(leeway=30)
    return claims


@router.post('/native')
def native_login(data: NativeLogin, db: Session = Depends(get_session)):
    # 단말에서 전달한 계정 정보는 신뢰하지 않고 Google 서명 토큰을 검증합니다.
    try:
        claims = native_profile(data.id_token)
        user = resolve_user(db, claims)
        db.flush()
    except httpx.HTTPError:
        db.rollback()
        raise InputError(503, 'GOOGLE_LOGIN_UNAVAILABLE', 'Google 계정 확인 서버에 연결하지 못했어요.') from None
    except (JoseError, ValueError, KeyError, TypeError):
        db.rollback()
        raise InputError(401, 'GOOGLE_TOKEN_INVALID', 'Google 계정 확인에 실패했어요. 다시 로그인해 주세요.') from None
    except IntegrityError:
        db.rollback()
        # 동시에 같은 Google 계정이 가입했을 때 확정된 계정에 연결합니다.
        linked = db.get(GoogleIdentity, claims['sub'])
        user = db.get(User, linked.user_id) if linked else None
        if user is None:
            raise InputError(409, 'GOOGLE_ACCOUNT_CONFLICT', '기존 계정 정보를 확인해 주세요.') from None
    result = tokens(db, user)
    db.add(Audit(user_id=user.user_id, event='google_login'))
    db.commit()
    return result

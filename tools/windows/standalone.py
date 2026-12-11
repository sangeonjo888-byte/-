"""프론트와 로컬 백엔드를 함께 실행하는 Dishcovery 시연 앱입니다."""
from datetime import datetime
from hashlib import sha256
import json
import logging
import os
from pathlib import Path
import re
import socket
import sys
from threading import Thread
import tkinter as tk
from tkinter import messagebox, ttk
from urllib.request import urlopen
import webbrowser

import uvicorn
from fastapi import Depends, HTTPException, Request
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import DateTime, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.engine import URL

from app import config


ROOT = Path(__file__).resolve().parent
INSTALL = Path(sys.executable).parent if getattr(sys, 'frozen', False) else ROOT
RELEASE_FILE = ROOT / 'release.json'
RELEASE = json.loads(RELEASE_FILE.read_text(encoding='utf-8')) if RELEASE_FILE.is_file() else {}
RELEASE_ID = RELEASE.get('id', '')
if RELEASE_ID and not re.fullmatch(r'[a-f0-9]{32}', RELEASE_ID):
    raise RuntimeError('시연 버전 식별자를 읽을 수 없습니다.')
FULL_AI = RELEASE.get('ai') is True
DATA = Path(os.environ['LOCALAPPDATA']) / 'Dishcovery'
DATA = DATA / 'Versions' / RELEASE_ID if RELEASE_ID else DATA / 'Demo'
HOST = '127.0.0.1'
PORT = 50000 + int(RELEASE_ID[:8], 16) % 15000 if RELEASE_ID else 52648
AUTHORITY = f'{HOST}:{PORT}'
ORIGIN = f'http://{AUTHORITY}'
OPEN_URL = ORIGIN + '/?screen=login'
LOCAL_ACCOUNT = 'demo@dishcovery.invalid'
GOOGLE_CALLBACK = '/api/auth/google/callback'


def configure():
    DATA.mkdir(parents=True, exist_ok=True)
    logging.basicConfig(filename=DATA / 'dishcovery.log', level=logging.INFO, encoding='utf-8')
    # 실행 파일은 개발 환경 설정과 상관없이 이 PC의 시연 DB만 사용합니다.
    values = dict(
        database_url=str(URL.create('sqlite', database=str(DATA / 'dishcovery.db'))),
        demo_data=True,
        ai_enabled=FULL_AI,
        storage_dir=str(DATA / 'storage'),
        outbox_dir=str(DATA / 'outbox'),
        translation_url='http://127.0.0.1:1',
        rate_limit_enabled=False,
    )
    if FULL_AI:
        models = INSTALL / 'models'
        values.update(
            ai_cache_dir=str(models),
            food_classifier_path=str(models / 'team-food-search-v1' / 'food-classifier.pt'),
            food_classifier_robust_path=str(models / 'team-food-search-v1' / 'food-classifier-robust.pt'),
            food_prototypes_path=str(models / 'team-food-search-v1' / 'food-prototypes.npz'),
            food_subject_model_path=str(models / 'u2netp.onnx'),
        )
        values.update(RELEASE['model_settings'])
        auth_file = ROOT / 'desktop-oauth.json'
        if auth_file.is_file():
            client = json.loads(auth_file.read_text(encoding='utf-8-sig')).get('installed') or {}
            if not all(client.get(key) for key in ('client_id', 'client_secret')):
                raise RuntimeError('Windows용 Google OAuth 설정 파일을 확인해 주세요.')
            values.update(google_client_id=client['client_id'], google_client_secret=client['client_secret'],
                          google_redirect_uri=ORIGIN + GOOGLE_CALLBACK)
    config.settings = config.Settings.model_construct(**values)


def create_application():
    from app.auth import tokens
    from app.db import Base, SessionLocal, engine, get_session
    from app.entities import FoodPhoto, Mission, User, UserStats
    from app.experience import today
    from app.main import app, error_response
    Base.metadata.create_all(engine)
    bundle = (ROOT / 'demo-catalog.json').read_bytes()
    version = sha256(bundle).hexdigest()
    installed_version = DATA / 'catalog-version'
    if not installed_version.exists() or installed_version.read_text(encoding='utf-8') != version:
        # 실행 파일을 교체할 때 카탈로그만 갱신하고 사용자 기록은 보존합니다.
        catalog = json.loads(bundle)
        with SessionLocal.begin() as db:
            for table in Base.metadata.sorted_tables:
                rows = catalog.get(table.name, [])
                for row in rows:
                    if table.name == 'food_photo_cutouts':
                        row['png'] = (ROOT / 'demo-photos' / row['png']).read_bytes()
                    for column in table.columns:
                        if isinstance(column.type, DateTime) and row.get(column.name):
                            row[column.name] = datetime.fromisoformat(row[column.name])
                if rows:
                    query = insert(table)
                    key_columns = tuple(table.primary_key.columns)
                    update = {c.name: query.excluded[c.name] for c in table.columns if not c.primary_key}
                    if update:
                        query = query.on_conflict_do_update(index_elements=key_columns, set_=update)
                    else:
                        query = query.on_conflict_do_nothing(index_elements=key_columns)
                    db.execute(query, rows)
        installed_version.write_text(version, encoding='utf-8')

    def prepare_daily_challenges():
        day = today()
        with SessionLocal.begin() as db:
            photos = db.scalars(select(FoodPhoto).where(FoodPhoto.display_approved.is_(True))
                                .order_by(FoodPhoto.image_id)).all()
            if not photos:
                return
            for i, difficulty in enumerate(('beginner', 'intermediate', 'advanced')):
                photo = photos[(day.toordinal() + i) % len(photos)]
                db.execute(insert(Mission).values(
                    mission_date=day.isoformat(), difficulty=difficulty,
                    food_id=photo.food_id, image_id=photo.image_id,
                ).on_conflict_do_nothing(index_elements=['mission_date', 'difficulty']))

    if FULL_AI:
        prepare_daily_challenges()

    @app.middleware('http')
    async def same_origin(request: Request, call_next):
        origin = request.headers.get('origin')
        google_return = FULL_AI and request.method == 'GET' and request.url.path == GOOGLE_CALLBACK
        if (request.headers.get('host') != AUTHORITY or origin not in (None, ORIGIN)
                or (request.headers.get('sec-fetch-site') == 'cross-site' and not google_return)):
            return PlainTextResponse('Forbidden', status_code=403)
        if not FULL_AI and request.method == 'POST' and request.url.path in {
            '/api/menu/translate', '/api/menu/ocr', '/api/convenience/search',
        }:
            return error_response(request, 503, 'MODEL_UNAVAILABLE', '시연용 앱에는 해당 AI 모델이 포함되어 있지 않습니다.')
        return await call_next(request)

    @app.get('/api/standalone/status', include_in_schema=False)
    def status():
        return {'app': 'Dishcovery', 'mode': 'standalone', 'release': RELEASE_ID}

    @app.post('/api/standalone/login', include_in_schema=False)
    def local_login(request: Request, db=Depends(get_session)):
        if request.headers.get('origin') != ORIGIN:
            raise HTTPException(403)
        user = db.scalar(select(User).where(User.email == LOCAL_ACCOUNT))
        if user is None:
            user = User(email=LOCAL_ACCOUNT, nickname='시연 사용자', verified=True)
            db.add(user)
            db.flush()
            db.add(UserStats(user_id=user.user_id))
        session = tokens(db, user)
        db.commit()
        return session

    web = ROOT / 'web'
    app.mount('/assets', StaticFiles(directory=web / 'assets'), name='desktop_assets')

    @app.get('/{path:path}', include_in_schema=False)
    def index(path: str):
        if path.startswith(('api/', 'media/')):
            raise HTTPException(404)
        return FileResponse(web / 'HTML' / 'index.html', headers={'Cache-Control': 'no-store'})

    return app


def another_instance():
    try:
        with urlopen(ORIGIN + '/api/standalone/status', timeout=2) as response:
            return json.load(response) == {'app': 'Dishcovery', 'mode': 'standalone', 'release': RELEASE_ID}
    except (OSError, ValueError):
        return False


def main():
    with socket.socket() as listener:
        if hasattr(socket, 'SO_EXCLUSIVEADDRUSE'):
            listener.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        try:
            listener.bind((HOST, PORT))
        except OSError:
            if another_instance():
                webbrowser.open(OPEN_URL)
                return
            raise RuntimeError(f'{PORT}번 포트를 사용하는 앱을 닫고 다시 실행해 주세요.') from None

        configure()
        api = create_application()
        listener.listen(128)
        server = uvicorn.Server(uvicorn.Config(
            api, host=HOST, port=PORT, loop='asyncio', http='h11', ws='none',
            access_log=False, log_config=None,
        ))
        thread = Thread(target=server.run, kwargs={'sockets': [listener]}, daemon=True)
        thread.start()
        try:
            panel = tk.Tk()
            panel.title('Dishcovery 통합 시연본')
            panel.resizable(False, False)
            content = ttk.Frame(panel, padding=18)
            content.pack(fill='both', expand=True)
            ttk.Label(content, text='음식과 기록을 이 PC에서 볼 수 있습니다.').pack(anchor='w')
            notes = ('구글 로그인에는 인터넷 연결이 필요합니다.' if FULL_AI and config.settings.google_client_id
                     else '이 버전의 실행 계정과 기록은 이 PC에만 저장됩니다.')
            ttk.Label(content, text=notes).pack(anchor='w', pady=(5, 12))
            ttk.Button(content, text='앱 열기', command=lambda: webbrowser.open(OPEN_URL)).pack(side='left')
            ttk.Button(content, text='데이터 폴더', command=lambda: os.startfile(DATA)).pack(side='left', padx=8)
            ttk.Button(content, text='종료', command=panel.destroy).pack(side='right')

            def open_when_ready():
                if server.started:
                    webbrowser.open(OPEN_URL)
                elif thread.is_alive():
                    panel.after(100, open_when_ready)
                else:
                    messagebox.showerror('Dishcovery', '로컬 서버를 시작하지 못했습니다.')
                    panel.destroy()

            panel.after(100, open_when_ready)
            panel.mainloop()
        finally:
            server.should_exit = True
            thread.join(timeout=6)


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        logging.exception('Dishcovery 실행 오류')
        messagebox.showerror('Dishcovery', str(exc))

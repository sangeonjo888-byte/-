# K-Food Lens React 웹

Vite로 실행하는 브라우저 앱입니다. API와 미디어 요청은 Vite가 FastAPI로 전달하며, 음식과 사진 메타데이터는 백엔드가 팀 PostgreSQL에서 조회합니다.

## 백엔드 준비

Python 가상환경의 `backend` 폴더에서 시작합니다. `.env.example`을 참고해 `.env`에 팀 PostgreSQL의 연결 주소와 스키마, 팀의 사진 저장소 경로를 설정합니다. Google 로그인을 사용할 때는 같은 파일에 OAuth 설정을 추가합니다. 도감과 미션에는 팀 DB의 데이터와 등록된 기준 사진 파일이 필요합니다. [백엔드 상세 설정](../../backend/README.md)

```powershell
cd backend
python -m pip install -r requirements.txt
python -m alembic upgrade head
python -m app.download_model
python -m app.download_menu_models
python -m app.download_food_subject_model
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

음식 사진 검색의 자동 영역 선택 모델은 기본적으로 `AI_CACHE_DIR/u2netp.onnx`에 설치됩니다. 공식 모델을 이미 보유한 경우 `python -m app.download_food_subject_model --source <파일 경로>`를 실행하면 체크섬을 검증해 설치합니다. 팀 DB에 기록한 이미지 원본 주소를 사용하는 환경은 백엔드의 `CATALOG_SOURCE_MEDIA=true`를 설정합니다. [.env 설정 예시](../../backend/.env.example)

## 웹 실행

다른 터미널에서 저장소 루트 기준으로 실행합니다. Node.js 24에서 검증했습니다.

```powershell
cd mobile/react-web/REACT
npm ci
npm run dev
```

브라우저에서 Vite가 안내한 로컬 주소로 접속합니다. API 기본 주소는 `http://127.0.0.1:8000`입니다. 다른 주소가 필요하면 웹 실행 전에 PowerShell에서 `$env:KFOOD_BACKEND_URL='http://127.0.0.1:8078'`처럼 지정합니다.

## 빌드와 검증

```powershell
npm test
npm run build
npm run preview
```

업로드 원본의 크기, 해상도, JPG·PNG·WebP 형식과 정지 이미지 여부를 검사한 후 표시용 JPEG로 변환합니다. 음식 사진 검색은 앱의 8개 화면 언어를 받으며, 자동 영역이 제공되면 서버가 원본 검색 결과와 비교해 사용할 이미지를 선택합니다.

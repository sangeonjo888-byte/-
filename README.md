# Dishcovery

한국 음식을 사진과 설명으로 찾고, 메뉴판을 번역하고, 음식 도감과 여행 지도를 탐색하는 서비스입니다. 음식 챌린지와 편의점 꿀조합도 제공합니다. 이 문서는 현재 웹 작업본을 다른 PC에서 이어서 개발할 때의 기준입니다. 상세 작업 상태는 [WORK_PROGRESS.md](WORK_PROGRESS.md)를 참고하세요.

## 폴더 구조

| 경로 | 역할 |
| --- | --- |
| frontend/REACT/ | 현재 웹 앱의 React 화면, 번역 및 Vite 실행 설정 |
| frontend/CSS/, frontend/JS/, frontend/assets/, frontend/public/ | 웹 스타일, API 연동, 화면 리소스 및 PWA 파일 |
| backend/app/, backend/migrations/, backend/tests/ | FastAPI, Alembic 마이그레이션 및 테스트 |
| mobile/ | Expo 모바일 앱과 이전 React 웹 작업본인 react-web/ |
| docs/ | API 연동 문서와 지도·이미지 출처 |

## Windows에서 실행하기

Python 3.13과 Node.js를 준비합니다. 현재 프론트엔드 빌드에 사용한 Node.js는 24이며, 설치는 잠금 파일을 기준으로 합니다. 저장소를 내려받고 두 개의 PowerShell 터미널을 프로젝트 루트에서 엽니다.

~~~powershell
git clone https://github.com/sangeonjo888-byte/- Dishcovery
Set-Location Dishcovery
~~~

집에 이미 작업 복사본이 있다면 먼저 `git status`로 로컬 변경을 확인하고, 변경이 없을 때 `git pull --ff-only origin main`으로 최신 커밋을 가져옵니다.

**백엔드 터미널**

~~~powershell
Set-Location backend
py -3.13 -m venv .venv313
.\.venv313\Scripts\python.exe -m pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# .env의 예시 값을 집에서 사용할 설정으로 바꾼 뒤 실행합니다.
.\.venv313\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
~~~

준비 상태는 [백엔드 readiness](http://127.0.0.1:8000/health/ready), API 계약은 [OpenAPI](http://127.0.0.1:8000/openapi.json)에서 확인합니다.
준비 상태 응답의 `catalog.visible_foods`로 조회 가능한 음식 수를 확인할 수 있습니다. `ai_search`와 `ai_challenge`는 설정된 인코더를 나타내므로 모델 로딩은 실제 사진 검색과 챌린지 분석을 각각 요청하여 확인합니다.

**프론트엔드 터미널**

~~~powershell
Set-Location frontend/REACT
npm ci
npm run dev
~~~

터미널이 안내한 Vite 주소를 엽니다. 기본 로컬 주소는 [웹 앱](http://localhost:5173)이고, Vite는 기본적으로 백엔드의 8000번 포트로 API와 미디어를 전달합니다. 백엔드 주소가 다르면 프론트엔드 실행 전에 KFOOD_BACKEND_URL 환경변수를 지정합니다. 정적 빌드는 같은 디렉터리에서 npm run build로 확인합니다.

## 필요한 환경설정

- DB: DATABASE_URL과 DATABASE_SCHEMA를 준비합니다. 팀에서 사용하던 승인된 개발용 PostgreSQL 접속 정보를 별도 경로로 전달받거나, 집에서 별도 개발 DB를 사용합니다.
- 미디어: STORAGE_DIR을 복구한 폴더로 지정합니다. DEMO_DATA, ALLOW_UNREVIEWED_MEDIA, CATALOG_SOURCE_MEDIA는 사용 중인 개발 DB와 공개 범위에 맞춥니다.
- 웹: APP_URL을 실제 프론트엔드 주소로 설정합니다. CORS_ORIGINS에도 사용하는 주소를 넣습니다. localhost와 127.0.0.1은 서로 다른 출처입니다.
- Google OAuth: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI를 백엔드에 설정합니다. 콜백 URI는 Google에 등록된 값과 정확히 일치해야 합니다. 현재 백엔드는 /api/auth/google/callback과 기존 /auth/google/callback을 지원합니다.
- AI와 번역: AI_ENABLED, AI_CACHE_DIR, AI_PHOTO_ENCODER, AI_CHALLENGE_ENCODER와 설치된 모델 경로를 확인합니다. 별도 분류기가 필요하면 FOOD_CLASSIFIER_PATH, FOOD_CLASSIFIER_ROBUST_PATH, FOOD_PROTOTYPES_PATH를 확인합니다. 로컬 번역은 TRANSLATION_URL, TRANSLATION_MODEL 설정 및 실행 상태를 확인합니다.

## Git에 포함되지 않은 자료 복구

1. **DB**는 승인된 개발 DB에 연결하거나 승인된 백업을 별도 개발 DB에 복원합니다. 백엔드 폴더에서 가상환경 Python으로 -m alembic current를 실행해 적용 상태를 확인합니다. 팀과 합의한 개발 DB에서 필요한 경우에만 -m alembic upgrade head를 실행합니다. backend/database/schema.sql은 구조 확인용입니다. 앱 음식·사진·조합 데이터는 해당 DB에서 따로 제공해야 합니다.
2. **이미지**는 팀에서 확인한 공개 사진을 STORAGE_DIR의 public 하위에 저장합니다. 개인 업로드 사진은 권한이 있는 환경에서만 별도 보안 경로로 복구합니다. 기존 승인·출처·해시 정보를 기준으로 연결합니다. 도감의 배경 제거 WebP는 DB 투명 이미지에서 만들어집니다. 레시피 가이드 이미지와 앱 디자인 리소스는 저장소에 포함합니다.
3. **모델**은 backend 폴더의 가상환경 Python으로 -m app.download_model --encoder all 및 -m app.download_menu_models를 실행해 기본 이미지 모델과 OCR 모델을 준비합니다. 음식 영역 모델이 필요한 경우 -m app.download_food_subject_model을 실행합니다. 팀 전용 분류기와 프로토타입은 팀이 제공한 파일을 별도로 전달받아 환경변수의 경로를 해당 PC에 맞춥니다.
4. **지도 방문 기록**은 브라우저의 계정별 로컬 저장소에 보관됩니다. 집 PC에서 자동 동기화되지 않습니다. 소유자가 확인된 기록만 승인된 개인 백업으로 다루며, 기존 공용 키의 기록은 그대로 둡니다.

복구 후에는 먼저 음식 도감에서 사진을 열고, AI 음식 찾기에서 사진 단독·특징 문장 단독·사진과 문장 동시 입력을 각각 확인합니다. 이후 챌린지 기준 사진과 실제 Google 로그인·로그아웃을 확인합니다. 승인된 팀 원본 사진·전용 모델과 개발 DB 접속 설정은 팀이 사용하는 별도 전달 경로에서 받아야 합니다.

백엔드 폴더에서 공개 카탈로그 파일을 점검하는 명령입니다. --check는 파일 다운로드 없이 등록값과 해시를 확인합니다.

~~~powershell
.\.venv313\Scripts\python.exe -m app.restore_catalog_media --check
# 검사 결과를 검토하고 승인된 로컬 원본에서 복구할 때
.\.venv313\Scripts\python.exe -m app.restore_catalog_media --source-root 'D:\DishcoveryMedia'
~~~

사진 복구는 검사 결과를 검토한 뒤 별도로 진행합니다. ZIP 채점 원본 자동 복구는 후속 작업입니다. GitHub에 올리는 것은 소스 공유이며, 집에서 실제 휴대폰의 카메라나 PWA 설치를 확인하려면 해당 환경에서 HTTPS와 접근 가능한 주소를 설정해야 합니다.

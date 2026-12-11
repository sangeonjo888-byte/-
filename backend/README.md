# 백엔드 실행과 데이터 준비

이 폴더는 FastAPI 서버 전용입니다. `mobile/` 없이도 실행할 수 있습니다. DB 접속 정보는 `.env`에서 읽으며 프론트엔드에 전달하지 않습니다.

프로젝트 루트에 Python 3.12 가상환경 `.venv312`가 준비된 현재 PC 기준:

```powershell
cd backend
..\.venv312\Scripts\python.exe -m alembic upgrade head
..\.venv312\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

다른 PC에서는 가상환경을 만들고 `requirements.txt`를 설치한 뒤 `.env.example`을 참고해 PostgreSQL 연결을 설정합니다. 기존 `.env`는 덮어쓰지 않습니다.

## 음식 리뷰 신고 관리

백엔드 실행 환경의 `REVIEW_MODERATOR_USER_IDS`에 권한을 줄 기존 사용자 ID를 JSON 배열로 설정합니다. 예를 들어 운영자 계정의 ID가 42이면 `REVIEW_MODERATOR_USER_IDS=[42]`로 설정한 뒤 백엔드를 재시작합니다. 사용자 ID는 운영자 계정으로 인증한 뒤 `GET /api/auth/me`의 응답에서 확인합니다. 해당 계정으로 로그인한 뒤 웹의 `/moderation/reviews`에서 신고를 검토합니다.

관리 화면에서 작성자별 검토 대기 리뷰 수, 신고 사유와 리뷰 내용을 확인할 수 있습니다. 운영자가 숨긴 리뷰는 작성자가 바로 다시 공개할 수 없으며, 숨김 해제 후 작성자가 공개 여부를 선택합니다. 계정의 공개 리뷰 작성 제한은 기존 공개 리뷰에 소급되지 않습니다. 제한과 해제 작업은 기존 보안 감사 로그에 저장합니다.

최신 백엔드를 시작하기 전에 `python -m alembic upgrade head`를 실행합니다. 신고 당시의 본문·별점·사진은 기존 신고 상세 컬럼에 보관합니다. 적용 전에 들어온 신고는 기존 추가 설명을 유지하고, 당시 리뷰는 저장본이 없는 상태로 표시합니다. 신고자가 탈퇴하면 신고자 ID가 제거되고 신고 내용은 대상 리뷰에 연결됩니다. 공개 작성 제한이 적용된 계정은 이미 공개된 리뷰에 새 사진을 붙이거나 사진을 교체할 수 없습니다.

## 팀 음식 사진 분석 모델 설치

저장소 읽기 권한이 있는 GitHub 계정으로 [팀 음식 검색 모델 릴리스](https://github.com/HyeonWoo0406/NOPE-team/releases/tag/food-search-models-v1)에서 `kfood-food-search-models-v1.zip`을 받습니다. 최신 `main`을 받은 뒤 가상환경을 활성화하고 아래 명령을 실행합니다.

```powershell
cd backend
python -m app.install_team_models "$env:USERPROFILE\Downloads\kfood-food-search-models-v1.zip"
```

설치 명령은 분류기 두 개와 기준 벡터의 SHA-256을 확인해 `data/models/team-food-search-v1/`에 저장합니다. 공개 SigLIP·CLIP 모델과 자동 영역 선택 모델도 준비하고, 실제 분류기와 벡터를 읽어 검증합니다. 팀 모델 설정은 `data/models/team-food-search.env`에서 읽습니다. 기존 `.env`나 실행 환경에 예전 모델 경로가 설정되어 있으면 명령에 표시된 키를 확인합니다.

설치 후 백엔드를 다시 시작하면 프론트의 `/api/searches` 요청에 팀 모델이 적용됩니다. 이 묶음은 모델 파일만 제공하므로 도감 조회와 대표 사진을 사용하는 팀 DB·사진 저장소 설정도 이어서 사용합니다.

## 데이터베이스 구조

DB 접속 주소와 계정은 Git에 저장하지 않습니다. 각 개발 환경에서 `.env`에 설정하고 프론트엔드에는 전달하지 않습니다.

팀 PostgreSQL에 연결할 때 `backend/.env` 또는 실행 환경에 아래 값을 지정합니다.

```dotenv
DATABASE_URL=postgresql+psycopg://user:password@localhost:5432/TEAM_DATABASE
DATABASE_SCHEMA=kfood_app
```

비밀번호에 URL 예약 문자가 있으면 퍼센트 인코딩합니다. `DATABASE_SCHEMA`는 API와 온라인 Alembic 마이그레이션에서 사용하는 PostgreSQL 연결의 기본 스키마를 지정합니다. 로컬 SQLite를 사용할 때는 이 값을 비워 둡니다. 서버를 시작한 뒤 `GET /health/ready`와 `GET /api/foods?size=1`로 연결과 도감 조회를 확인합니다.

- `public`: 팀에서 수집·업로드하는 원본 데이터입니다. 기존 구조와 내용을 변경하지 않았습니다.
- `kfood_app`: 앱 전용 테이블을 보관하는 스키마입니다.
- 두 스키마의 음식 ID는 서로 다릅니다. `public.foods.id`를 앱의 `food_id`로 그대로 사용하면 안 됩니다. 음식은 `foods.source_food_id`, 사진은 `food_images.source_image_id`로 원본과 연결합니다. `python -m app.sync_source_catalog`로 추가 자료를 반영합니다. 이 명령은 신규 음식과 대표 사진을 추가하며 기존 앱 콘텐츠를 덮어쓰지 않습니다. 원본 수정·삭제는 자동 전파하지 않습니다.
- 편의점 원본 상품·조합의 변환은 음식/메뉴판 연동에 포함하지 않았습니다.
- DB의 사진 경로는 이미지 파일 자체가 아닙니다. 앱은 DB의 원본 이미지 URL에서 대표 사진을 내려받아 `backend/storage/public/`에 캐시합니다. 원본 URL 접근에 실패하면 다른 음식 사진을 대신 연결하지 않습니다. 다른 서버로 옮길 때 실제 파일도 이전해야 합니다. 이용 조건 미확인 수집 사진은 `split_type=display`로 개발 모드에서만 보여 줍니다. 학습 기준 사진·챌린지·검증·시험 데이터로 승격하지 않습니다. `DEMO_DATA=false`에서는 숨깁니다.

SQL 도구에서 `Schemas → kfood_app → Tables`를 펼치면 앱 테이블을 볼 수 있습니다. `database/schema.sql`은 이 스키마의 구조를 내보낸 파일이며 데이터나 비밀번호는 없습니다. 원본 자료를 계속 업로드할 때는 기존 `public`을 사용합니다.

로컬 DB, 백업, 환경 설정 파일은 Git에서 제외합니다.
저장소에는 DB 행이나 시연용 seed 콘텐츠를 넣지 않습니다. 마이그레이션은 스키마만 생성하며, 앱 데이터는 연동할 DB에서 제공합니다. 원본 데이터 스키마가 있는 환경에서만 `python -m app.sync_source_catalog`으로 콘텐츠를 동기화합니다.

- 상태 확인: `GET /health/ready`
- 대화형 API 문서: `/docs`
- API 계약: `/openapi.json`
- SQL 구조 확인: `database/schema.sql`
- 이미지 모델 최초 다운로드: `python -m app.download_model`

### 이미지 모델

- 음식 사진과 도감 기준 사진은 `google/siglip-base-patch16-224`로 비교합니다. 기존 CLIP은 텍스트 설명 검색, 편의점 제품군 비교, 챌린지의 음식 유사도에 사용합니다. 사진과 설명을 함께 입력하면 각 모델에서 계산한 점수를 합칩니다.
- 수동 검수한 독립 시험 사진 101장과 후보 383종을 비교했을 때, 사진만 사용한 Top-3는 CLIP 21장, SigLIP 36장이었습니다. 전체 사용자 사진에 대한 정확도는 별도로 평가해야 합니다.
- `python -m app.download_model --encoder siglip`으로 SigLIP만 추가할 수 있습니다. 추론은 로컬 캐시를 사용합니다. `AI_PHOTO_ENCODER`, `AI_CHALLENGE_ENCODER`로 인코더를 설정하고 `GET /health/ready`로 적용값을 확인할 수 있습니다. 이미 점수를 쌓은 시즌은 같은 챌린지 인코더로 유지하면 점수 비교 기준을 맞출 수 있습니다.
- 학습한 음식 분류기를 다른 서버에서 사용하려면 검증으로 선택한 `best.pt`를 서버의 모델 디렉터리로 복사하고 `FOOD_CLASSIFIER_PATH=data/models/food-classifier.pt`처럼 파일 경로를 설정합니다. 서버에는 같은 SigLIP 기본 모델과 기존 도감 DB·사진도 준비합니다. 분류기는 CPU에서도 실행되며, 학습 데이터와 GPU는 추론 과정에 필요하지 않습니다.
- 학습한 음식은 분류기 점수와 도감 사진 점수를 함께 사용합니다. 그 외 음식은 도감 검색 후보로 유지됩니다. 새 서버에서 실제 사진을 `POST /api/searches`에 올려 응답을 확인한 뒤, 앱을 빌드하는 환경의 `EXPO_PUBLIC_API_URL`에 해당 서버의 HTTPS 주소를 지정합니다.

### Google 로그인

Google Cloud의 웹 애플리케이션 OAuth 클라이언트를 사용합니다. 백엔드 환경의 `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`를 설정하고, 같은 리디렉션 주소를 OAuth 클라이언트에 등록합니다. 등록할 백엔드 주소는 `/api/auth/google/callback`으로 끝납니다. 기존에 `/auth/google/callback`으로 등록한 주소도 지원합니다. 운영과 실기기 테스트에서는 휴대폰에서 접근할 수 있는 HTTPS 주소를 사용합니다.

`python -m alembic upgrade head`를 실행한 뒤 서버를 재시작합니다. 로그인 화면에서 Google로 계정을 선택하면 기존 K-Food Lens 세션이 발급됩니다. 동일 이메일의 기존 계정은 자동으로 합치지 않습니다. 웹과 Expo의 계정 화면에서 가입 이메일을 입력해 탈퇴할 수 있습니다.

### 기존 팀 DB 업그레이드

배포할 백엔드에서 기존 DB의 백업을 확보한 뒤 `python -m alembic current`로 연결 대상과 버전을 확인합니다. `python -m alembic upgrade head`는 `d53b0e4a912c`에서 기존 리뷰·신고를 보존하며 `7d15bc265f49`까지 적용합니다. 적용 후 백엔드를 재시작합니다.

웹 지도 방문 기록과 첨부 사진은 로그인 계정별로 DB에 저장됩니다. 이전 브라우저 저장 기록에는 작성 계정 정보가 없으므로 자동 이관하지 않습니다. 계정 탈퇴 시 서버에 저장한 방문 기록과 사진도 삭제됩니다.

### DB 연결 후 도감 사진 복구

사진 행이 있어도 현재 서버의 `STORAGE_DIR/public`에 실제 파일이 없으면 사진이 표시되지 않습니다. 백엔드 디렉터리에서 다음 명령으로 확인하고 복구합니다.

```powershell
python -m app.restore_catalog_media --check
python -m app.restore_catalog_media
```

로컬 원본이 있는 경우 복구 명령에 `--source-root "C:\데이터"`를 추가하면 해당 폴더 아래의 원본을 우선 사용합니다. 특정 음식은 `--food "잡채"`로 지정합니다. 해시가 DB에 기록된 값과 일치하는 파일만 저장하고, 복구할 수 없는 사진은 이미지 ID를 출력합니다. 서버를 옮길 때 기존 `storage/public` 폴더를 함께 이전합니다.

### 팀 서버에서 학습 모델 사용

- 서버의 `AI_CACHE_DIR`에 SigLIP 기본 모델을 준비하고 도감 DB와 대표 사진 저장소를 연결합니다. `AI_PHOTO_ENCODER=siglip`, `FOOD_CLASSIFIER_PATH`에 기존 분류기, `FOOD_CLASSIFIER_ROBUST_PATH`에 검증을 통과한 추가 체크포인트의 서버 경로를 설정합니다. 추가 체크포인트를 읽을 수 없으면 기존 검색으로 돌아갑니다.
- 웹앱을 API와 같은 주소로 배포할 경우 `mobile`에서 `npx expo export --platform web`을 실행한 뒤 정적 파일과 `/api`, `/media`를 같은 HTTPS 주소에 연결합니다. 별도 주소나 Android 빌드는 `EXPO_PUBLIC_API_URL`에 서버 HTTPS 주소를 설정합니다.
- 모델·DB 연결 정보는 서버에서 관리합니다. 팀원이 사용하는 기기에는 별도 모델 설치가 필요 없습니다.

### 업로드한 음식 사진의 영역 자동 선택

백엔드에서 `python -m app.download_food_subject_model`을 실행합니다. 설치 명령은 [rembg의 U²-NetP 배포 파일](https://github.com/danielgatis/rembg/blob/main/rembg/sessions/u2netp.py)을 다운로드하고 SHA-256을 확인합니다. 이미 받은 공식 파일은 `--source <ONNX 파일 경로>`를 지정해 설치할 수 있습니다. 기본 경로는 `AI_CACHE_DIR/u2netp.onnx`이며, `FOOD_SUBJECT_MODEL_PATH`를 지정하면 그 경로를 우선합니다. 업로드 이미지의 영역 검출은 서버에서 로컬로 수행합니다.

`POST /api/searches/suggest-crop`에 `image_file`을 보내면 `crop`에 EXIF 회전에 맞춘 0~1 비율 좌표를 반환합니다. 영역을 찾기 어려우면 `crop: null`을 반환합니다. 웹앱에서 자동 선택한 범위는 직접 수정하거나 사진 전체로 돌릴 수 있습니다. 자동 선택 범위로 검색하면 원본과 해당 영역에서 각각 후보를 구합니다. 두 결과의 상위 두 음식 ID가 일치하면 영역 결과를 검토합니다. 두 목록의 상위 음식이 다르거나 원본 1위가 뚜렷한 상태에서 영역 결과가 순서를 바꾸려 하면 원본을 사용합니다. 이 검색의 생성 응답에서 `photo_view`로 적용된 범위를 확인할 수 있습니다.

## 사진을 받았을 때

`database/photo-manifest.example.json`을 복사하여 파일별 정보를 작성합니다. `food_id`는 `/api/foods`의 식별자를 사용합니다. 예시 파일 자체에는 실제 사진이 포함되지 않습니다.

```powershell
..\.venv312\Scripts\python.exe -m app.validate_dataset C:\데이터\photos.json --root C:\데이터\음식사진
```

검사 항목: 등록된 음식 ID, 폴더 밖 경로, 파일 존재/크기/손상, JPG·PNG·WebP 형식, 동일 이미지, 출처·라이선스 링크, 촬영 그룹의 데이터 분할 혼입. 결과가 정상일 때 종료 코드 0, 오류가 있으면 1입니다. 이 명령은 DB와 원본 사진을 변경하지 않습니다.

- `split`: `reference`(기준), `validation`(검증), `test`(최종 시험)
- `source_group`: 같은 원본·연속 촬영·같은 촬영 장면은 같은 이름을 사용합니다. 한 그룹을 서로 다른 split에 나누지 않습니다.
- `license`: 직접 촬영은 `OWN`, 외부 사진은 허용된 이용 조건을 확인하여 입력합니다. 자동 검사는 이용 권한을 판정하지 않습니다.
- 저해상도와 유사 사진은 추가 육안 검수가 필요합니다. 크롭·재압축한 사진은 동일 이미지 검사로 모두 찾아낼 수 없습니다.
- 단독 음식 여부·음식명·출처를 사람이 검수한 후 별도 등록합니다. `display_approved`만 켜도 검증·시험 사진이 공개되는 일은 없도록 API에서 `reference` 조건을 함께 확인합니다.
- 검증·시험 원본은 공개 폴더가 아닌 별도 수집 폴더에 보관합니다.

## 테스트

```powershell
..\.venv312\Scripts\python.exe -m pytest -q
```

현재 PC에서 PostgreSQL까지 검사하려면 먼저 `$env:TEST_POSTGRES='1'`을 설정합니다. 테스트는 `TEST_DATABASE_URL` 환경 변수(없으면 `.env.pg`)의 DB에 전용 임시 스키마를 만들고 해당 스키마만 정리합니다. 실제 사용자 데이터는 검사하지 않습니다.


## 메뉴판 촬영·번역

홈의 **메뉴판 번역 · 음식 사진 보기**에서 촬영/갤러리 선택을 사용합니다. 메뉴판 사진의 원래 위치에 번역 버튼을 겹쳐 표시합니다. 버튼을 누르면 음식 사진과 원산지가 팝업으로 열리며 긴 카드 목록은 제공하지 않습니다. 확대/축소와 사진 이동을 지원합니다. 메뉴명·가격·원산지·설명을 자동 분리하며, 원산지는 해당 메뉴 아래 표시합니다. 사용자가 텍스트를 수정하는 화면은 제공하지 않습니다. 같은 사진 다시 분석으로 재시도할 수 있습니다.

- `POST /api/menu/scan`은 multipart `image_file`과 선택 필드 `language`를 받습니다. JPEG/PNG/WebP 사진 최대 10MiB를 지원합니다.
- `POST /api/menu/translate`은 JSON `{"text":"비빔밥 10,000원","language":"ja"}` 형식입니다. 메뉴 원문은 최대 4,000자·40항목입니다.
- 두 API의 대상 언어는 `en`, `ko`, `ja`, `zh-CN`, `zh-TW`, `vi`, `th`, `id`입니다. 생략하면 기존 영어 결과를 반환합니다. 사진에서는 EasyOCR로 한국어·영어 원문을 인식합니다.
- 응답은 `language`, `text`, `items[]`, 공통 `notes[]`를 포함합니다. 대상 언어의 메뉴명은 `translation`과 `short_translation`에 담깁니다. 영어 외 언어의 원산지·설명은 `origin_translation[]`·`notes_translation[]`, 후보 이름은 `candidates[].name_localized`로 제공합니다. 번역하지 못한 설명은 해당 위치가 `null`이며 원문 배열을 함께 반환합니다.
- 대표 메뉴 용어집과 검증된 번역 캐시를 우선 사용합니다. 원산지는 등록 용어로 옮기고 해석할 수 없는 줄은 원문으로 제공합니다. 다른 메뉴 설명의 추가 번역은 서버의 Ollama 모델에서 짧은 문구를 묶어 처리합니다. 인식 원문·좌표·가격·음식 후보는 보존하고, 메뉴 사진은 DB에 저장하지 않습니다.
- 최초 모델 준비: `python -m app.download_menu_models`. 설치된 모델만 사용하므로 앱 요청 중 자동 다운로드하지 않습니다.
- 음식명 용어집을 우선 사용합니다. 수집 과정의 미검수 기계 번역은 도감·메뉴 사진 팝업에 노출하지 않으며, 확인되지 않은 이름은 번역 미확인으로 표시합니다. OCR 오타 후보는 확정하거나 억지 번역하지 않고 확인을 요청합니다. 원문 가격을 환산하지 않습니다. 복잡한 다단 배치·손글씨는 정확성을 보장하지 않습니다.
- 실제 메뉴판 다양성에 대한 평가는 별도입니다.
- 모델 참고: https://github.com/JaidedAI/EasyOCR / https://huggingface.co/Helsinki-NLP/opus-mt-ko-en

메뉴판 사진 응답에는 `image.width/height`, 각 메뉴의 `bbox: [x,y,width,height]`(0~1 비율 좌표), `price_original`, `price_status`가 포함됩니다. 가격의 O/C 오인식은 숫자 영역에서만 보정하며 자릿수가 불명확하면 uncertain으로 표시합니다. OCR 한 상자에 여러 메뉴가 있으면 문자 폭 비율로 위치를 나누므로 정확한 단어 윤곽과 차이가 있을 수 있습니다. 원산지는 위치가 확인될 때 같은 열의 위쪽 메뉴에 연결합니다.

2026-11-16 품질 보강: 수제비·고기만두 등 확인된 영어 이름 18건을 앱 DB에서 정정했습니다(이전 값은 data/backups/food-name-review-*.json). 수집 동기화도 모르는 음식의 영어 이름을 기계 번역으로 채우지 않습니다. 공통 안내/메뉴 안내에는 의미 있는 원산지·제공·주문 문구만 표시합니다. OCR 가격 신뢰도가 낮거나 비정상 자릿수가 의심되면 금액을 확정 표시하지 않습니다.


## 2026-11-26 백엔드·DB 정리

기존 팀 DB와 로컬에서 준비한 모델·카탈로그를 사용합니다. 사용자 데이터와 모델 파일은 Git에 포함하지 않습니다. 신규 서버는 `.env.example`을 복사해 접속 정보·저장소 경로·모델 경로를 설정하고 `python -m alembic upgrade head`를 실행합니다. 이번 반영에는 로컬에서 사용 중이던 Google 로그인, 닉네임 설정, 커뮤니티, 조합 후기, 번역 캐시, 편의점 카탈로그용 마이그레이션 7개를 포함합니다. `database/schema.sql`은 내보낸 시점의 앱 스키마 구조이며, 마이그레이션 대신 실행하는 초기화 SQL이 아닙니다.

### 조회·즐겨찾기 ID 일관성

- 음식 목록의 사진·재료·대체 재료·레시피·관련 음식은 페이지 단위 일괄 조회합니다. 100개 페이지도 개수와 무관하게 7회 이내 SELECT를 사용합니다. 없는 사진 파일과 검증·시험용 사진은 기존처럼 제외합니다.
- 시연 모드의 편의점 조합 목록은 `source_combination_id`를 외부 ID로 사용합니다. 즐겨찾기 등록·삭제와 후기도 같은 변환 함수를 거쳐 실제 `combination_id` 외래 키에 저장합니다. 같은 숫자의 기존 조합에 연결되지 않도록 검사합니다.
- DB에 연결된 시연 카탈로그는 로그인 후 저장할 수 있습니다. DB 행 없이 파일에만 있는 미리보기 조합은 409 `COMBINATION_PREVIEW_ONLY`로 구분합니다. 저장은 사용자 행 잠금과 복합 기본 키로 중복 등록을 방지합니다.
- `/health/ready`의 `catalog.visible_foods`와 `catalog.status`로 DB 접속 성공과 공개 콘텐츠 준비 상태를 구분합니다.

### 기존 검수 데이터를 운영 공개로 전환

`DEMO_DATA=false`에서는 `catalog_status=approved`, `verified=true`, `is_demo=false` 조건을 모두 만족해야 음식이 노출됩니다. 시연 데이터를 일괄 승인하지 않습니다. 기존 음식의 한·영 설명·먹는 방법, 검수 완료된 한·영 레시피, 공개 권한 확인 기록, 사진 출처·저작자·이용조건, 서버 사진 파일의 SHA-256을 검사합니다. 이 명령이 새로 음식의 정확성이나 저작권을 판정하지는 않습니다.

```powershell
python -m app.publish_catalog --food-ids 22 27
python -m app.publish_catalog --food-ids 22 27 --apply --backup data/backups/publish-before.json
```

첫 명령은 점검만 합니다. 두 번째는 모든 요청 항목이 조건을 충족했을 때만 변경 전 공개 플래그를 새 JSON 파일로 기록하고 트랜잭션으로 공개합니다. 같은 백업 경로는 덮어쓰지 않습니다. 실패하면 DB를 변경하지 않습니다. 사진 검수 근거는 `source_review.publication_rights=confirmed` 또는 `publication_rights_confirmed=true`입니다. 원본 데이터셋의 출처 미확인 사진과 레시피 미검수 항목은 공개하지 않습니다. 변경 취소는 백업의 음식 ID별 `before.verified`, `before.is_demo` 값으로 복원합니다.

### 검수 카탈로그 적용

2026-12-03 검수본은 음식 7종의 한·영 조리문과 재료 연결을 보정합니다. 음식과 그릇 외곽을 원본에서 다시 확인한 7종의 투명 PNG를 제공합니다. 기존 카탈로그와 원본 사진이 연결된 환경에서 먼저 현재 버전과 원본 해시를 점검합니다.

```powershell
python -m app.apply_editorial_catalog
python -m app.apply_editorial_catalog --apply --backup data/backups/editorial-20261203-before.json
```

적용 시 변경 전 내용과 기존 누끼 PNG를 새 JSON 파일에 기록합니다. 7종 모두 검사를 통과하면 하나의 트랜잭션으로 적용합니다. 공개 모드의 편의점 상품과 조합은 시연 상품을 제외하며, 관련 사진에도 기존 게시 권한 조건을 적용합니다.

조리문과 재료 교정을 적용한 DB의 사진만 교체할 때는 `--photos-only`를 사용합니다.

```powershell
python -m app.apply_editorial_catalog --photos-only
python -m app.apply_editorial_catalog --photos-only --apply --backup data/backups/editorial-mask-before.json
```

### 화면 문구·설명 번역

- `POST /api/localization`: `{"language":"vi","texts":["Cook for 15 minutes."]}`. 언어는 `en`, `ko`, `ja`, `zh-CN`, `zh-TW`, `vi`, `th`, `id`입니다. 본문은 1~24개, 문구당 6,000자, 합계 24,000자 이하입니다.
- 자주 반복되는 조리 지시와 음식명은 검토 표현을 우선 사용합니다. 그 외 문장은 로컬 Ollama의 `TRANSLATION_MODEL`로 생성합니다. 기본 `TRANSLATION_NUM_GPU=0`으로 CPU에서 번역하여 음식 이미지 모델·다른 GPU 작업과의 메모리 충돌을 피합니다. GPU 전용 서버는 `-1`로 자동 배치할 수 있습니다. 문맥은 4,096토큰이며 모델의 추론 설명 출력은 비활성화합니다. 서버는 API 요청 중 모델을 내려받거나 원문을 외부 번역 서비스로 전송하지 않습니다.
- 긴 설명은 최대 900자 조각으로 나눠 처리합니다. 수량·비율의 값과 등장 횟수, 금지 조건, 목표 문자 체계, 원문 복사, 약불 조리·물 버리기 핵심 용어를 검증합니다. 검증 실패 시 한 번 재생성하고, 계속 실패하면 오류를 반환합니다. 이 검사는 모든 문장의 의미 정확성을 보장하지 않습니다.
- 한 요청의 모델 처리 예산은 총 95초이며, 동시 생성은 잠금으로 제한합니다. 잠금 대기 8초 초과는 `TRANSLATION_BUSY`, 생성·검증 실패는 `TRANSLATION_UNAVAILABLE`(503)입니다.
- 원문·모델·번역 규칙 버전을 해시 키로 캐시합니다. 규칙 변경 전 캐시와 검증 실패 캐시는 재사용하지 않습니다. 문구별 정상 캐시를 즉시 저장해 뒤 문구가 실패해도 재시도에서 앞 문구를 재생성하지 않습니다.
- 클라이언트는 문구별로 호출해 큰 묶음의 길이 제한·시간 초과가 다른 문구로 번지지 않게 합니다. 일시 오류는 최대 3회까지 지수 간격으로 시도하고 영구 오류는 자동 반복하지 않습니다. 실패 문구는 기존 재시도 동작으로 다시 요청합니다. API 주소·언어·원문을 구분해 중복 호출과 다른 언어의 캐시 혼용을 막습니다.
- `EXPO_PUBLIC_MODEL_TRANSLATION`은 기본 활성화입니다. `false`는 화면 공통 문구의 모델 번역을 끕니다. 명시적으로 번역 대상으로 지정한 콘텐츠는 계속 번역합니다. 사용자 리뷰·원문 보기의 원본 텍스트는 보존합니다. 화면 배치·색상·기존 글꼴 스타일은 변경하지 않습니다.

### 회귀 검증

```powershell
python -m pytest -q
$env:TEST_POSTGRES='1'
# TEST_DATABASE_URL은 팀의 비밀 설정에서 주입합니다. 접속 문자열을 문서나 Git에 기록하지 않습니다.
python -m pytest -q
cd ../mobile
npm test
npm run typecheck
```

PostgreSQL 테스트는 무작위 이름의 테스트 전용 스키마만 만들고 지웁니다. 빈 PostgreSQL 스키마에서 `alembic upgrade head`도 별도로 확인했습니다. 실제 DB 검수·공개 작업은 테스트와 분리합니다.


## 서비스 게시 자료의 제공 범위

`ALLOW_UNREVIEWED_MEDIA=false`가 기본값입니다. `DEMO_DATA=true`로 음식 메타데이터를 확인하는 경우에도 사진의 게시 승인 조건은 적용됩니다. 음식 사진에는 `source_review.publication_rights=confirmed` 또는 `publication_rights_confirmed=true` 기록과 출처·저작자·라이선스 링크, 표시 승인, reference/display 용도가 필요합니다. 기존 원본 데이터셋 사진은 내부 검색 기준으로 사용하며 게시 사진과 분리합니다. `/media/food` 직접 접근에도 같은 규칙을 적용합니다.

`ALLOW_UNREVIEWED_MEDIA=true`는 `DEMO_DATA=true`일 때만 제한을 완화하는 내부 점검 설정입니다. 외부 접속 가능한 서버에서는 사용하지 않습니다. 운영 모드는 이 설정만으로 권한 검사를 우회할 수 없습니다.

편의점 상품의 DB 누끼 PNG는 로컬 원본이 없는 환경에서도 표시와 포장 유사도 검색에 사용됩니다. 준비된 기준 사진이 없는 상품은 상품 목록에서 직접 고를 수 있습니다. `/media/convenience/{filename}`은 DB·카탈로그의 파일 연결, 명시적 권한 확인 기록, 원출처·저작자·라이선스 정보를 확인한 뒤 제공합니다. `photo_rights`는 상품의 `catalog_data`에서 파일명별 메타데이터로 관리하고, 조합은 `catalog_data.photos[]`에 같은 근거를 기록합니다. `reference=true`나 파일이 존재한다는 사실만으로 게시를 승인하지 않습니다. 이미지 권한을 새로 획득한 것으로 간주하지 않습니다.

음식 검색은 내부 기준 사진을 계속 사용합니다. 응답에 붙이는 사진, 메뉴 사진, 챌린지 기준 사진과 직접 URL은 게시 조건을 만족해야 합니다. 기존 일일 미션도 제공·제출 시 현재 게시 조건을 다시 검사합니다. 해당 난이도에 승인 사진이 없으면 기존 `MISSION_UNAVAILABLE`로 응답합니다.

음식 레시피에는 `content_type=editorial_preparation_overview`, `cooking_tested=false`를 명시합니다. 편의점 조합은 `content_type=preparation_idea`와 제품 표시 조리법 안내를 반환하며 `caution`에도 안내를 연결합니다. 모델 생성·자료 대조·실조리는 같은 검증 수준으로 표현하지 않습니다.

상품의 원재료 정보는 `ingredients_status`, `ingredient_information_type`, `ingredients_notice`, `allergen_assessment=not_determined`로 제공 범위를 구분합니다. 자료가 없으면 실제 포장 확인 안내를 반환합니다. 참고 수준의 성분 문자열은 원문을 유지하면서 포장 확인 안내를 함께 표시합니다. 알레르기 안전 여부나 현재 판매 포장과의 일치를 임의로 확정하지 않습니다.

2026-11-26 데이터 교정: 음식 ID 2의 영문 설명 및 ID 27의 한영 설명에서 중복 재료 표현을 수정했습니다. 변경 전 값은 별도 작업 백업에 보관했고, 원본 `public.foods`의 자동 생성 컬럼을 직접 수정하지 않고 `recipe.service_content`의 대응 문구를 갱신했습니다. 원출처의 상세 레시피와 전체 공개 플래그는 보존했습니다.

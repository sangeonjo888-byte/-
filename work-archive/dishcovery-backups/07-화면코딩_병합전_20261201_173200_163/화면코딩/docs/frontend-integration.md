# 다른 프론트엔드 연결 안내

## 역할 분리

`backend/`는 PostgreSQL·사진 저장·AI 추론·인증 API를 담당합니다. `mobile/`은 교체 가능한 UI입니다. 공통 코드나 DB 접속을 공유하지 않으며 HTTP 요청으로 연결합니다. 서버 실행 시 `/openapi.json`에서 최신 계약을 확인할 수 있습니다.

웹 프론트엔드의 주소가 달라지면 백엔드 `.env`의 `CORS_ORIGINS`에 해당 origin을 추가하고 서버를 다시 실행합니다. 예: `["http://localhost:8081","http://localhost:5173"]`. 실제 프론트엔드가 사용하는 주소만 등록합니다.

## 주요 호출

| 기능 | 요청 |
|---|---|
| 도감 | `GET /api/foods`, `GET /api/foods/{food_id}` |
| 음식 검색 | `POST /api/searches` (multipart: `image_file`, `description`, `language`) |
| 검색 질문 | `POST /api/searches/{id}/answers` |
| 음식 확정 | `POST /api/searches/{id}/confirm` |
| 지역별 음식·승인 사진 | `GET /api/regions` |
| 일일 미션 | `GET /api/challenges/today?difficulty=beginner` |
| 미션 제출 | `POST /api/challenge-records` (multipart: `mission_id`, `image_file`) |
| 난이도별 랭킹 | `GET /api/rankings?difficulty=beginner` |
| 상품·조합 | `GET /api/convenience/products?brand=CU`, `GET /api/combinations` |

난이도는 `beginner`, `intermediate`, `advanced`입니다. 음식·상품·조합의 영어 필드는 `name_en`, `steps_en` 등으로 명시되어 있으므로 UI 언어에 맞게 선택합니다. 사용자 메모는 번역하거나 변경하지 않습니다.

검색 세션은 응답의 `search_token`을 `X-Search-Token` 헤더로 전달합니다. 개인 API는 `Authorization: Bearer <access_token>`을 사용합니다. Google 로그인은 아직 연결하지 않았으며 인증 결과를 임의로 만들어서는 안 됩니다. 기존 세션 API는 향후 로그인 연동을 위한 구조로 유지합니다.

## 오류와 상태 처리

오류 응답은 `error_code`, `message`, `request_id`입니다. `X-Request-ID` 헤더로도 요청을 추적합니다.

- 401: 토큰 갱신 또는 재로그인. 네트워크·서버 장애만으로 저장 토큰을 지우지 않습니다.
- 403: 다른 사용자의 기록 또는 잘못된 검색 토큰.
- 409: 중복 미션 제출, 마감, 이미 확정된 검색 등 상태 충돌.
- 410: 검색 세션 만료. 새 검색을 시작합니다.
- 413/415/422: 파일 크기·형식·입력 오류.
- 503: 모델·DB·미션 사진 준비가 필요합니다. 성공한 것처럼 가짜 결과를 표시하지 않습니다.

공개 사진은 응답의 상대 `url`에 API 기본 주소를 붙여 표시합니다. 파일 주소를 알고 있어도 미승인·검증·시험 사진은 내려받을 수 없습니다. 개인 사진에는 인증 헤더를 전달합니다. 다른 서버·계정·화면으로 바뀌면 이전 개인 데이터를 화면에서 지웁니다.

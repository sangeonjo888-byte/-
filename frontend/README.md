# K-Food Lens — 로딩·가이드·로그인 화면 추출본

이 묶음은 현재 React + Vite 프로젝트에서 다음 화면 흐름을 담당하는 원본 파일과 상대 경로 의존 파일을 모은 것입니다.

- 로딩 페이지 및 진행 표시
- 가이드 페이지와 프로필의 가이드 표시 온/오프 설정
- 로그인 시작 페이지 (Google 로그인 / 로그인 없이 건너뛰기)
- Google 로그인 클릭 이후 인증 및 로그인 완료 흐름

## 주요 파일

- `REACT/로딩_시작_홈/HomePage.jsx`: 화면 흐름과 로딩 상태, 로그인/건너뛰기 이동, 가이드 설정 상태
- `REACT/로딩_시작_홈/KFoodEntryScreens.jsx`: 가이드·로그인 시작 화면
- `REACT/공통/GoogleLoginButton.jsx`: Google 인증 UI 및 콜백 연결
- `REACT/공통/ProfileSidebar.jsx`: 가이드 페이지 온/오프 스위치
- `CSS/로딩_시작_홈/`, `CSS/공통/`: 화면 및 앱 공통 스타일
- `assets/`: 추출 파일에서 직접 참조하는 로고, 아이콘, 배경, 글꼴 및 이미지

## 연결 방법과 제한

폴더 구조는 원 프로젝트 상대 경로를 유지합니다. 기존 프로젝트에 합칠 때 `REACT`, `CSS`, `JS`, `assets` 아래 파일을 동일 상대 경로에 놓으세요. 이 추출본은 단독 실행용 앱이 아니며, 기존 React/Vite 앱의 라우터, 앱 셸, 전역 스타일 및 의존성에 연결해야 합니다. 새 라이브러리는 추가하지 않았습니다.

Google 로그인 버튼은 현재 웹 주소의 `/api/auth/google` 아래에 있는 `/start`, `/status`, `/complete`를 호출합니다. 서버가 반환한 인증 주소를 팝업으로 엽니다. Vite 개발·미리보기에서는 `/api` 요청을 `KFOOD_BACKEND_URL`로 전달하며, 기본 대상은 `http://127.0.0.1:8000`입니다. 정적 배포에서도 같은 경로가 기존 백엔드로 전달되도록 설정합니다.

Google 클라이언트 ID, 비밀값, 콜백 주소는 백엔드 설정에서 관리합니다. 서버 콜백 URL을 Google OAuth 설정의 승인된 리디렉션 URI와 일치시킵니다.

## 참고

원본 빌드에서 `assets/hanok-home-interior-natural.png`와 `assets/entry/{foothills,pavilion,roof,welcome-icons}.webp` 경로가 해석되지 않는 기존 경고가 있었습니다. 이 다섯 경로의 에셋은 추출본에 추가하지 않았습니다.


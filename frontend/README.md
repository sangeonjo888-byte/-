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

Google 인증에는 기존 앱 환경 변수 `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_AUTH_ENDPOINT` 설정이 필요합니다. 값 자체는 추출본에 포함하지 않았습니다.

## 참고

원본 빌드에서 `assets/hanok-home-interior-natural.png`와 `assets/entry/{foothills,pavilion,roof,welcome-icons}.webp` 경로가 해석되지 않는 기존 경고가 있었습니다. 이 다섯 경로의 에셋은 추출본에 추가하지 않았습니다.

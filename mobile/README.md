# 프론트엔드 실행

이 폴더는 React Native/Expo Android 앱입니다. 백엔드 코드를 가져오거나 DB에 직접 연결하지 않고 HTTP API만 사용합니다. 다른 프론트엔드로 교체해도 `backend/`는 그대로 사용할 수 있습니다.

```powershell
cd mobile
npm ci
npm run web
```

화면은 `http://localhost:8081`에서 확인합니다. 백엔드는 별도 터미널에서 실행합니다.

- 웹 기본 API: `http://localhost:8000`
- Android 에뮬레이터 기본 API: `http://10.0.2.2:8000`
- 실제 휴대폰: 앱의 서버 설정에서 같은 Wi-Fi의 PC 주소를 입력합니다.
- 고정 주소: `.env.example`을 참고하여 `EXPO_PUBLIC_API_URL`을 설정합니다. 여기에 DB 비밀번호나 OAuth 비밀 키를 넣지 않습니다.
- Android SDK/JDK 준비 후 `npm run android`로 네이티브 빌드를 실행합니다.

## 검사

```powershell
npm test
npm run typecheck
npx expo export --platform android
```

`npm test`는 통신 실패와 토큰 갱신 경합을 모의 환경에서 검사합니다. 카메라·사진 선택·지도 터치 등 실제 기기 검사는 별도로 필요합니다. Google 로그인은 백엔드의 Google OAuth 설정을 사용합니다. 설정 절차는 [백엔드 안내](../backend/README.md#google-로그인)를 참고합니다.

API 연동 기준은 `../docs/frontend-integration.md`에 있습니다.

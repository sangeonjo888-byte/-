import { jsonBody, request, User } from './api';

type GoogleSession = { access_token: string; refresh_token: string; user: User };

export async function nativeGoogleSession(base: string, signal: AbortSignal): Promise<GoogleSession | null> {
  // Android 계정 선택은 네이티브 SDK로 처리하고, 앱 세션 발급은 기존 서버에 맡깁니다.
  const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } = await import('@react-native-google-signin/google-signin');
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  if (!webClientId) throw new Error('Google 웹 클라이언트 ID를 앱 환경 설정에 추가해 주세요.');
  GoogleSignin.configure({
    webClientId,
    offlineAccess: false,
  });
  if (signal.aborted) return null;
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    if (signal.aborted) return null;
    const response = await GoogleSignin.signIn();
    if (signal.aborted || !isSuccessResponse(response)) return null;
    const idToken = response.data.idToken;
    if (!idToken) throw new Error('Google 계정 확인 토큰을 받지 못했어요. 클라이언트 설정을 확인해 주세요.');
    return await request<GoogleSession>(base, '/api/auth/google/native', jsonBody({ id_token: idToken }));
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) return null;
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Google Play 서비스를 업데이트한 뒤 다시 로그인해 주세요.');
      }
      if (error.code === '10' || error.code === 'DEVELOPER_ERROR') {
        throw new Error('Android 클라이언트의 패키지명과 이 앱 서명의 SHA-1 등록을 확인해 주세요.');
      }
    }
    throw error;
  }
}


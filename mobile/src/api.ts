import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
export type Photo = { image_id: number; url: string; author: string; license: string; license_url: string; source_url: string; changes: string };
export type Food = { food_id: number; name_ko: string; name_en: string; description_ko: string; description_en: string; category: string; spice_level: number | null; eating_guide_ko: string; eating_guide_en: string; ingredient_summary_ko: string[]; ingredient_summary_en: string[]; is_demo: boolean; photos?: Photo[]; related_foods?: {food_id: number; name_ko: string}[]; recipe?: {steps_ko:string[];steps_en:string[];name_notes:string;name_notes_en:string;verified:boolean}|null; substitutions?: {ingredient:string;substitute:string;note:string;ingredient_en:string;substitute_en:string;note_en:string}[] };
export type FoodPage = { items: Food[]; total: number; page: number; size: number };
export const defaultBaseUrl = process.env.EXPO_PUBLIC_API_URL || (Platform.OS === 'web' ? 'http://localhost:8000' : 'http://10.0.2.2:8000');
export function requestHeaders(baseUrl: string, initial?: HeadersInit): Headers {
  const headers = new Headers(initial);
  if (/^https:\/\/[^/]+\.(?:ngrok-free\.dev|ngrok-free\.app|ngrok\.app|ngrok\.io)(?::\d+)?(?:\/|$)/i.test(baseUrl)) {
    headers.set('ngrok-skip-browser-warning', '1');
  }
  return headers;
}
export class ApiError extends Error {
  constructor(message: string, public code: string, public requestId?: string) { super(message); }
}
export async function request<T>(baseUrl: string, path: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.body instanceof FormData || path.includes('search') || path.startsWith('/api/menu/') || path.startsWith('/api/localization') || path.includes('challenge-records') ? 120000 : 20000);
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, { ...options, headers: requestHeaders(baseUrl, options.headers), signal: controller.signal });
    if (response.status === 204) return undefined as T;
    const data = await response.json().catch(() => { throw new ApiError('서버 응답을 읽지 못했어요. 잠시 후 다시 시도해 주세요.', `HTTP_${response.status}`, response.headers.get('X-Request-ID') || undefined); });
    if (!response.ok) throw new ApiError(data.message || '요청을 처리하지 못했어요.', data.error_code || 'UNKNOWN_ERROR', data.request_id);
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) throw new ApiError('응답 시간이 초과됐어요. 잠시 후 다시 시도해 주세요.', 'REQUEST_TIMEOUT');
    throw new ApiError('서버에 연결하지 못했어요. 설정의 서버 주소와 네트워크를 확인해 주세요.', 'NETWORK_ERROR');
  } finally { clearTimeout(timeout); }
}

export type User = { user_id: number; nickname: string; email: string; verified: boolean; nickname_configured?: boolean };
type Tokens = {access_token: string; refresh_token: string};
const sessions = new Map<string, Tokens>();
const refreshes = new Map<string, Promise<void>>();
const sessionListeners = new Set<(base: string) => void>();
export function onSessionCleared(listener: (base: string) => void) { sessionListeners.add(listener); return () => { sessionListeners.delete(listener); }; }
const storageKey = (base: string) => `kfood_${base.replace(/[^a-zA-Z0-9]/g, '_')}`;
export const accessToken = (base: string) => sessions.get(base)?.access_token;
export const sessionTokens = (base: string) => sessions.get(base);
export const jsonBody = (value: unknown, method = 'POST'): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });
export async function storeTokens(base: string, tokens: Tokens) {
  sessions.set(base, tokens);
  if (Platform.OS !== 'web') await SecureStore.setItemAsync(storageKey(base), JSON.stringify({base, tokens}));
}
export async function clearSession(base: string) {
  sessions.delete(base);
  sessionListeners.forEach(listener => listener(base));
  if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(storageKey(base));
}
export async function restoreSession(base: string) {
  if (Platform.OS !== 'web') {
    try {
      const raw = await SecureStore.getItemAsync(storageKey(base));
      if (raw) {
        const value = JSON.parse(raw);
        if (value.base === base && typeof value.tokens?.access_token==='string' && typeof value.tokens?.refresh_token==='string') sessions.set(base, value.tokens);
        else await SecureStore.deleteItemAsync(storageKey(base));
      }
    } catch (error) {
      if (error instanceof SyntaxError) { try { await SecureStore.deleteItemAsync(storageKey(base)); } catch {} }
      return null;
    }
  }
  if (!sessions.has(base)) return null;
  try {
    const user = await authRequest<User>(base, '/api/auth/me');
    return sessions.has(base) ? user : null;
  }
  catch (error) {
    if (error instanceof ApiError && ['SESSION_EXPIRED','LOGIN_REQUIRED','INVALID_TOKEN'].includes(error.code)) await clearSession(base);
    return null;
  }
}
export async function authRequest<T>(base: string, path: string, options: RequestInit = {}): Promise<T> {
  const attemptedToken = accessToken(base);
  const send = () => request<T>(base, path, { ...options, headers: { ...options.headers, Authorization: `Bearer ${accessToken(base) || ''}` } });
  try { return await send(); }
  catch (error) {
    const token = sessions.get(base)?.refresh_token;
    if (!(error instanceof ApiError) || !['SESSION_EXPIRED','LOGIN_REQUIRED'].includes(error.code) || !token) throw error;
    if (accessToken(base) !== attemptedToken) return await send();
    if (!refreshes.has(base)) refreshes.set(base, request<Tokens>(base, '/api/auth/refresh', jsonBody({ token })).then(async tokens => {
      // 갱신 도중 로그아웃했거나 다른 계정으로 바뀌었다면 이전 응답을 버립니다.
      if (sessions.get(base)?.refresh_token===token) await storeTokens(base, tokens);
    }).catch(async error => {
      if (sessions.get(base)?.refresh_token===token && error instanceof ApiError && ['SESSION_EXPIRED','LOGIN_REQUIRED','INVALID_TOKEN'].includes(error.code)) await clearSession(base);
      throw error;
    }).finally(() => { refreshes.delete(base); }));
    await refreshes.get(base);
    if (!accessToken(base)) throw new ApiError('다시 로그인해 주세요.','LOGIN_REQUIRED');
    return await send();
  }
}

// 실제 Android 앱 안에서만 네이티브 계정 선택과 보안 저장소를 사용합니다.
const pending = new Map();
let sequence = 0;
export const isNativeApp = () => Boolean(window.ReactNativeWebView?.postMessage);

window.addEventListener('dishcovery:native-result', event => {
  const {id, result, error} = event.detail || {};
  const request = pending.get(id);
  if (!request) return;
  pending.delete(id);
  request.cleanup();
  if (error) request.reject(new Error(error));
  else request.resolve(result);
});

export function nativeRequest(type, payload, signal) {
  if (!isNativeApp()) return Promise.reject(new Error('Android 앱에서 실행해 주세요.'));
  return new Promise((resolve, reject) => {
    const id = String(++sequence);
    const abort = () => {
      pending.delete(id);
      cleanup();
      window.ReactNativeWebView.postMessage(JSON.stringify({type:'cancel', id}));
      reject(new DOMException('요청을 취소했습니다.', 'AbortError'));
    };
    const timer = setTimeout(abort, type === 'google-login' ? 300000 : 30000);
    const cleanup = () => { clearTimeout(timer); signal?.removeEventListener('abort', abort); };
    pending.set(id, {resolve, reject, cleanup});
    signal?.addEventListener('abort', abort, {once:true});
    if (signal?.aborted) return abort();
    window.ReactNativeWebView.postMessage(JSON.stringify({type, id, payload}));
  });
}

export function persistNativeSession(session) {
  if (isNativeApp()) void nativeRequest('save-session', session).catch(() => {
    window.dispatchEvent(new CustomEvent('dishcovery:session-storage-error'));
  });
}

export async function restoreNativeSession() {
  if (!isNativeApp()) return;
  try {
    const session = await nativeRequest('restore-session');
    if (session) {
      sessionStorage.setItem('kfoodApiSession', JSON.stringify(session));
      sessionStorage.setItem('kfoodLoggedIn', 'true');
    } else {
      sessionStorage.removeItem('kfoodApiSession');
      sessionStorage.removeItem('kfoodLoggedIn');
    }
  } catch {
    // 일시적인 네트워크 오류는 저장된 세션을 폐기하지 않습니다.
  }
}

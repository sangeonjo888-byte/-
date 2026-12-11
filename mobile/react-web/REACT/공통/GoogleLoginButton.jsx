import { useEffect, useRef, useState } from 'react';
import { getSessionVersion, storeSession } from '../../JS/공통/backendApi.js';
import { translate, useLanguage } from './i18n/language.js';
import { isNativeApp, nativeRequest } from '../../JS/공통/nativeApp.js';

const authPath = '/api/auth/google';
const loginTimeout = 5 * 60 * 1000;

async function authRequest(path, options) {
  const response = await fetch(authPath + path, options);
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Google 로그인 요청에 실패했어요.');
  }
  return result;
}

export default function GoogleLoginButton({ onSuccess, onMessage, label = '계속하기', icon }) {
  const language = useLanguage();
  const attempt = useRef(null);
  const [pending, setPending] = useState(false);

  useEffect(() => () => attempt.current?.abort(), []);

  async function signIn() {
    if (attempt.current) return;
    if (isNativeApp()) {
      const controller = new AbortController();
      const sessionVersion = getSessionVersion();
      attempt.current = controller;
      setPending(true);
      onMessage('');
      try {
        const session = await nativeRequest('google-login', null, controller.signal);
        if (!session || controller.signal.aborted || sessionVersion !== getSessionVersion()) return;
        storeSession(session);
        onSuccess();
      } catch (error) {
        if (!controller.signal.aborted) onMessage(error.message);
      } finally {
        attempt.current = null;
        setPending(false);
      }
      return;
    }
    const sessionVersion = getSessionVersion();

    const popup = window.open('about:blank', '_blank', 'popup,width=500,height=650');
    if (!popup) {
      onMessage('팝업을 허용한 뒤 Google 로그인을 다시 눌러 주세요.');
      return;
    }
    popup.opener = null;

    const controller = new AbortController();
    const { signal } = controller;
    attempt.current = controller;
    const popupMonitor = window.setInterval(() => {
      if (popup.closed && attempt.current === controller) {
        onMessage('');
        controller.abort();
      }
    }, 300);
    const timeout = window.setTimeout(() => controller.abort(
      new Error('Google 로그인 시간이 지났어요. 다시 시도해 주세요.')
    ), loginTimeout);
    setPending(true);
    onMessage('Google 창에서 계정을 선택해 주세요.');

    try {
      const { state, proof, authorize_url } = await authRequest('/start', { method: 'POST', signal });
      popup.location.replace(authorize_url);
      const query = new URLSearchParams({ state });

      while (!signal.aborted) {
        const { status } = await authRequest('/status?' + query, {
          headers: { Authorization: 'Bearer ' + proof },
          signal,
        });
        if (status === 'failed') {
          throw new Error('Google 계정 확인을 완료하지 못했어요. 다시 시도해 주세요.');
        }
        if (status === 'ready') {
          const session = await authRequest('/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ state, proof }),
            signal,
          });
          signal.throwIfAborted();
          if (sessionVersion !== getSessionVersion()) return;
          storeSession(session);
          onMessage('');
          onSuccess();
          return;
        }
        await new Promise(resolve => window.setTimeout(resolve, 1500));
      }
      signal.throwIfAborted();
    } catch (error) {
      if (error.name !== 'AbortError') onMessage(error.message);
    } finally {
      window.clearTimeout(timeout);
      window.clearInterval(popupMonitor);
      popup.close();
      attempt.current = null;
      setPending(false);
    }
  }

  return (
    <button className={`kf-entry__primary${pending ? ' is-pending' : ''}`} type="button" onClick={signIn} disabled={pending}>
      {icon && <span className="kf-entry__google" aria-hidden="true"><img src={icon} alt="" /></span>}
      {pending ? translate('계정 확인 중…', language) : translate(label, language)}
    </button>
  );
}

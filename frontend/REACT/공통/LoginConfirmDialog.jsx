import { useEffect, useId, useRef, useState } from 'react';
import { translate, useLanguage } from './i18n/language.js';
import GoogleLoginButton from './GoogleLoginButton.jsx';
import googleMark from '../../assets/entry/google-g-logo.png';
import { hasSession } from '../../JS/공통/backendApi.js';
import '../../CSS/공통/login-confirm-dialog.css';

export default function LoginConfirmDialog({ open, initialStep = 'confirm', onCancel, onConfirm, onAuthenticated, showCancel = false }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const language = useLanguage();
  const [step, setStep] = useState(initialStep);
  const [loginMessage, setLoginMessage] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      setStep(initialStep);
      setLoginMessage('');
    }
    if (!open) {
      if (dialog.open) dialog.close();
      setStep('confirm');
      setLoginMessage('');
    }
  }, [open, initialStep]);

  function continueToLogin() {
    setLoginMessage('');
    setStep('login');
  }

  function finishLogin() {
    if (!hasSession()) {
      setLoginMessage('Google 로그인 요청에 실패했어요.');
      return;
    }
    sessionStorage.setItem('kfoodLoggedIn', 'true');
    window.dispatchEvent(new CustomEvent('kfood:auth-state-change', { detail: { loggedIn: true } }));
    (onAuthenticated || onCancel)?.();
  }

  return (
    <dialog
      ref={dialogRef}
      className="login-confirm-dialog"
      aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onCancel?.(); }}
      onClick={event => { if (event.target === event.currentTarget) onCancel?.(); }}
    >
      <section>
        {step === 'confirm' ? <>
          <h2 id={titleId}>{translate('로그인하시겠습니까?', language)}</h2>
          <div className="login-confirm-actions">
            <button type="button" className="login-confirm-no" onClick={onCancel}>{translate('아니요', language)}</button>
            <button type="button" className="login-confirm-yes" onClick={onConfirm || continueToLogin}>{translate('예', language)}</button>
          </div>
        </> : <>
          <h2 id={titleId}>{translate('Google 로그인', language)}</h2>
          <p className="login-confirm-description">
            {language === 'ko'
              ? <>처음 오셨다면 Google 계정으로<br />가입까지 한 번에 진행돼요.</>
              : translate('처음 오셨다면 Google 계정으로 가입까지 한 번에 진행돼요.', language)}
          </p>
          <div className={showCancel ? 'login-confirm-actions login-confirm-google-actions' : undefined}>
            {open && <GoogleLoginButton onSuccess={finishLogin} onMessage={setLoginMessage} label="계속하기" icon={googleMark} />}
            {showCancel && <button type="button" onClick={onCancel}>{translate('취소', language)}</button>}
          </div>
          {loginMessage && <p className="login-confirm-message" role="status">{translate(loginMessage, language)}</p>}
        </>}
      </section>
    </dialog>
  );
}

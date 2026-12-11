import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, hasSession, storeSession } from '../../JS/공통/backendApi.js';
import { translate, useLanguage } from '../공통/i18n/language.js';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import { AppBackButton } from '../공통/AppHeader.jsx';
import { ProfileIconGlyph, PROFILE_ICON_COLORS, PROFILE_ICON_OPTIONS, saveProfileIcon, useProfileIcon } from '../공통/ProfileIcon.jsx';
import '../../CSS/프로필/profile-edit.css';

const nicknameKey = 'kfoodNickname';

function LockIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>;
}

export default function ProfileEditPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const selectedIcon = useProfileIcon();
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [withdrawError, setWithdrawError] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);
  const withdrawDialog = useRef(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const t = value => translate(value, language);

  function goBackToPreviousPage() {
    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) navigate(-1);
    else navigate('/profile', { replace: true });
  }

  useEffect(() => {
    const handlePageBack = () => goBackToPreviousPage();
    window.kfoodHandlePageBack = handlePageBack;
    return () => {
      if (window.kfoodHandlePageBack === handlePageBack) delete window.kfoodHandlePageBack;
    };
  }, [location.key, navigate]);

  useEffect(() => {
    if (sessionStorage.getItem('kfoodLoggedIn') !== 'true') {
      navigate('/?screen=login', { replace: true });
      return undefined;
    }
    if (!hasSession()) return undefined;
    let active = true;
    api('/auth/me', { auth: true })
      .then(user => {
        if (!active) return;
        setNickname(user.nickname_configured === false ? '' : user.nickname || '');
        setEmail(user.email || '');
      })
      .catch(error => { if (active) setMessage(error.message); });
    return () => { active = false; };
  }, [navigate]);

  useEffect(() => {
    if (!message) return undefined;
    const timer = window.setTimeout(() => setMessage(''), 2800);
    return () => window.clearTimeout(timer);
  }, [message]);

  async function saveChanges(event) {
    event.preventDefault();
    const nextNickname = nickname.trim();
    if (!nextNickname) {
      setMessage(t('닉네임을 입력해 주세요.'));
      return;
    }
    if (nextNickname.length > 10) {
      setMessage(t('닉네임은 10자 이내로 입력해 주세요.'));
      return;
    }
    setSaving(true);
    try {
      if (!hasSession()) throw new Error('로그인이 필요합니다. 다시 로그인해 주세요.');
      const user = await api('/auth/me/nickname', { method: 'PUT', auth: true, json: { nickname: nextNickname } });
      setNickname(user.nickname);
      localStorage.setItem(nicknameKey, user.nickname);
      window.dispatchEvent(new Event('kfood:nickname-change'));
      goBackToPreviousPage();
    } catch (error) {
      setMessage(t(error.message));
    } finally {
      setSaving(false);
    }
  }

  async function withdraw(event) {
    event.preventDefault();
    if (!email || confirmEmail.trim().toLowerCase() !== email.trim().toLowerCase() || withdrawing) return;
    setWithdrawError('');
    setWithdrawing(true);
    try {
      await api('/auth/me/withdraw', { auth: true, method: 'POST', json: { email: confirmEmail } });
      storeSession(null);
      localStorage.removeItem(nicknameKey);
      window.dispatchEvent(new Event('kfood:auth-state-change'));
      navigate('/?screen=login', { replace: true });
    } catch (error) {
      setWithdrawError(error.message);
    } finally {
      setWithdrawing(false);
    }
  }

  return (
    <div className="app-shell account-edit-shell">
      <section className="account-edit-sheet hanji-card">
        <header className="account-edit-header">
          <AppBackButton onBack={goBackToPreviousPage} />
          <h1>{t('회원정보 수정')}</h1>
          <span aria-hidden="true" />
        </header>

        <main className="account-edit-main">
          <div className="account-edit-icon-section">
            <button className={`account-edit-avatar profile-avatar--${selectedIcon.split('-')[0]}`} type="button" aria-label={t('아이콘 변경')}
              aria-expanded={iconPickerOpen} aria-controls="accountIconPicker"
              onClick={() => setIconPickerOpen(open => !open)}>
              <ProfileIconGlyph icon={selectedIcon} />
            </button>
            <span className="account-edit-icon-action">{t('아이콘 변경')}</span>
            <div className="account-icon-picker" id="accountIconPicker" role="group" aria-label={t('아이콘 선택')} hidden={!iconPickerOpen}>
              {PROFILE_ICON_COLORS.map(color => <section className={`account-icon-color-group profile-avatar--${color.id}`} key={color.id}>
                <h2>{t(color.label)}</h2>
                <div>
                  {PROFILE_ICON_OPTIONS.filter(option => option.color === color.id).map(option => <button key={option.id} type="button"
                    className={'account-icon-choice' + (selectedIcon === option.id ? ' is-selected' : '')}
                    aria-label={`${t(color.label)} ${option.variant}`} aria-pressed={selectedIcon === option.id}
                    onClick={() => { saveProfileIcon(option.id); setIconPickerOpen(false); }}>
                    <span><ProfileIconGlyph icon={option.id} /></span>
                    <small>{option.variant}</small>
                  </button>)}
                </div>
              </section>)}
            </div>
          </div>

          <form className="account-edit-form" onSubmit={saveChanges}>
            <label className="account-edit-field-label" htmlFor="accountNickname">
              {t('앱 닉네임')}<span className="account-edit-field-note">({t('최대 10글자')})</span>
            </label>
            <input id="accountNickname" className="account-edit-input" value={nickname} maxLength={10}
              onChange={event => setNickname(event.target.value)} autoComplete="nickname" placeholder={t('사용할 닉네임을 입력해 주세요.')} />

            <label className="account-edit-field-label" htmlFor="accountEmail">{t('이메일')}</label>
            <div className="account-edit-email-wrap">
              <input id="accountEmail" className="account-edit-input is-locked" value={email || 'Google 계정'} readOnly aria-describedby="accountEmailNote" />
              <LockIcon />
            </div>
            <p className="account-edit-email-note" id="accountEmailNote">{t('Google 계정으로 로그인됨')}</p>

            <button className="account-edit-save" type="submit" disabled={saving}>
              {saving ? t('저장 중…') : t('변경사항 저장')}
            </button>
          </form>
          <div className="account-edit-actions">
            <button className="account-edit-withdraw" type="button" disabled={!email || saving} onClick={() => {
              setConfirmEmail('');
              setWithdrawError('');
              withdrawDialog.current?.showModal();
            }}>
              {t('회원탈퇴')}
            </button>
          </div>

          <dialog ref={withdrawDialog} className="account-withdraw-dialog" aria-labelledby="accountWithdrawTitle"
            onCancel={event => { if (withdrawing) event.preventDefault(); }}>
            <form className="account-edit-form" onSubmit={withdraw}>
              <h2 id="accountWithdrawTitle">{t('회원 탈퇴 확인')}</h2>
              <p>{t('계정과 개인 기록을 삭제하려면 가입한 이메일을 입력해 주세요.')}</p>
              <label htmlFor="accountWithdrawEmail">{t('가입한 이메일')}</label>
              <input id="accountWithdrawEmail" className="account-edit-input" type="email" autoComplete="off"
                value={confirmEmail} onChange={event => setConfirmEmail(event.target.value)} required />
              {withdrawError && <p role="alert">{withdrawError}</p>}
              <button className="account-edit-save" type="submit" disabled={withdrawing || confirmEmail.trim().toLowerCase() !== email.trim().toLowerCase()}>
                {t('계정 삭제')}
              </button>
              <button className="account-edit-withdraw" type="button" disabled={withdrawing}
                onClick={() => withdrawDialog.current?.close()}>{t('취소')}</button>
            </form>
          </dialog>

        </main>
      </section>
      <BottomNavigation />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)} isOpen={sidebarOpen} isLoggedIn={sessionStorage.getItem('kfoodLoggedIn') === 'true'}
        onClose={() => setSidebarOpen(false)} onMessage={setMessage} />
      {message && <div className="account-edit-toast" role="status">{message}</div>}
    </div>
  );
}

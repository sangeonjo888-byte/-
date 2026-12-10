import CommonDesignLayout from '../공통/CommonDesignLayout.jsx';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, getSessionVersion, hasSession, storeSession, subscribeSession } from '../../JS/공통/backendApi.js';
import { translate, useLanguage } from '../공통/i18n/language.js';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import AppHeader from '../공통/AppHeader.jsx';
import { ProfileIconGlyph, PROFILE_ICON_COLORS, PROFILE_ICON_OPTIONS, saveProfileIcon, useProfileIcon } from '../공통/ProfileIcon.jsx';
import '../../CSS/프로필/profile-edit.css';
import ReviewTrashPanel from './ReviewTrashPanel.jsx';
import '../../CSS/프로필/review-trash.css';

const nicknameKey = 'kfoodNickname';

function LockIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>;
}

export default function ProfileEditPage() {
  const navigate = useNavigate();
  const language = useLanguage();
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const selectedIcon = useProfileIcon();
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const withdrawDialog = useRef(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const [trashSession, setTrashSession] = useState(null);
  const t = value => translate(value, language);

  function goBackToPreviousPage() {
    if (Number(window.history.state?.idx) > 0) {
      navigate(-1);
      return;
    }
    navigate('/profile', { replace: true });
  }

  useEffect(() => {
    const handlePageBack = () => goBackToPreviousPage();
    window.kfoodHandlePageBack = handlePageBack;
    return () => {
      if (window.kfoodHandlePageBack === handlePageBack) delete window.kfoodHandlePageBack;
    };
  }, [navigate]);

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

  async function withdrawAccount() {
    if (!email || withdrawing) return;
    const version = getSessionVersion();
    setWithdrawing(true);
    setWithdrawError('');
    try {
      await api('/auth/me/withdraw', { method: 'POST', auth: true, json: { email } });
      if (version !== getSessionVersion()) return;
      withdrawDialog.current?.close();
      storeSession(null);
      navigate('/', { replace: true });
    } catch (error) {
      if (version === getSessionVersion()) setWithdrawError(error.message || '회원 탈퇴를 처리하지 못했어요.');
    } finally {
      setWithdrawing(false);
    }
  }

  return (
    <CommonDesignLayout className="app-shell account-edit-shell">
      <AppHeader onBack={goBackToPreviousPage} />
      <section className="account-edit-sheet hanji-card common-design-content">
        <header className="account-edit-header">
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
            <button className="account-edit-withdraw" type="button" onClick={() => { setWithdrawError(''); withdrawDialog.current?.showModal(); }}>
              {t('회원탈퇴')}
            </button>
          </div>

          {hasSession() && (
            <button className="button button-outline review-trash-entry" type="button"
              aria-expanded={trashSession === sessionVersion}
              aria-controls={trashSession === sessionVersion ? 'review-trash-panel' : undefined}
              onClick={() => setTrashSession(trashSession === sessionVersion ? null : sessionVersion)}>{t('휴지통')}</button>
          )}
          {trashSession === sessionVersion && hasSession() && (
            <ReviewTrashPanel language={language} />
          )}
        </main>
      </section>
      <BottomNavigation />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)} isOpen={sidebarOpen} isLoggedIn={sessionStorage.getItem('kfoodLoggedIn') === 'true'}
        onClose={() => setSidebarOpen(false)} onMessage={setMessage} />
        <dialog ref={withdrawDialog} className="account-withdraw-dialog" aria-labelledby="accountWithdrawTitle"
          aria-describedby="accountWithdrawDescription" onCancel={event => { if (withdrawing) event.preventDefault(); }}>
          <h2 id="accountWithdrawTitle">{t('회원탈퇴')}</h2>
          <p id="accountWithdrawDescription">{t('탈퇴하면 계정과 연결된 리뷰, 관심 목록, 방문 기록 등이 삭제되며 복구할 수 없습니다. 계속할까요?')}</p>
          <p className="account-withdraw-email">{email}</p>
          {withdrawError && <p className="account-withdraw-error" role="alert">{t(withdrawError)}</p>}
          <div className="account-withdraw-buttons">
            <button autoFocus type="button" onClick={() => withdrawDialog.current?.close()} disabled={withdrawing}>{t('취소')}</button>
            <button className="is-danger" type="button" onClick={withdrawAccount} disabled={withdrawing || !email}>
              {withdrawing ? t('탈퇴 처리 중…') : t('탈퇴하기')}
            </button>
          </div>
        </dialog>
      {message && <div className="account-edit-toast" role="status">{message}</div>}
    </CommonDesignLayout>
  );
}

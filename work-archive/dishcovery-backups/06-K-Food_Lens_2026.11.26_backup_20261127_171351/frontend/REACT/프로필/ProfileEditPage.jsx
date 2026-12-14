import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, hasSession, storeSession } from '../../JS/공통/backendApi.js';
import { translate, useLanguage } from '../공통/i18n/language.js';
import AppHeader from '../공통/AppHeader.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const t = value => translate(value, language);

  function goBackToProfile() {
    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) navigate(-1);
    else navigate('/profile', { replace: true });
  }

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
      setMessage(t('변경사항을 저장했어요.'));
    } catch (error) {
      setMessage(t(error.message));
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    if (hasSession()) await api('/auth/logout', { method: 'POST', auth: true }).catch(() => {});
    storeSession(null);
    ['kfoodBackScreen', 'kfoodReturnToFinder', 'kfoodReturnToProfile', 'kfoodReturnToFoodEncyclopedia', 'kfoodMapReturn']
      .forEach(key => sessionStorage.removeItem(key));
    navigate('/?screen=start', { replace: true });
  }

  return (
    <div className="app-shell account-edit-shell">
      <AppHeader onBack={goBackToProfile} onProfileClick={() => setSidebarOpen(open => !open)} showCategoryMenu={false} />
      <section className="account-edit-sheet hanji-card">
        <header className="account-edit-header">
          <span aria-hidden="true" />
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
            <label className="account-edit-field-label" htmlFor="accountNickname">{t('앱 닉네임')}</label>
            <p className="account-edit-field-note">{t('최대 10글자')}</p>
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
            <button type="button" onClick={logout}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M14 16l4-4-4-4M8 12h10" />
              </svg>
              {t('로그아웃')}
            </button>
          </div>

        </main>
      </section>
      <ProfileSidebar isOpen={sidebarOpen} isLoggedIn={sessionStorage.getItem('kfoodLoggedIn') === 'true'}
        onClose={() => setSidebarOpen(false)} onMessage={setMessage} />
      {message && <div className="account-edit-toast" role="status">{message}</div>}
    </div>
  );
}

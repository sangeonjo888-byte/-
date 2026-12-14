import { useDialogFocus } from '../../JS/공통/useDialogFocus.js';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { translate, useLanguage } from './i18n/language.js';
import { api, hasSession, storeSession } from '../../JS/공통/backendApi.js';
import { ProfileAvatar, ProfileIconGlyph } from './ProfileIcon.jsx';
import GoogleLoginButton from './GoogleLoginButton.jsx';
import LanguageSelector, { GlobeIcon, languageCodes } from './i18n/LanguageSelector.jsx';
import '../../CSS/공통/profile-sidebar-login.css';
import googleMark from '../../assets/entry/google-g-logo.png';

const nicknameStorageKey = 'kfoodNickname';
const visitRecordsPath = '/map?view=records';
const accountMenu = [
  { label: '마이페이지', path: '/profile/edit', icon: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 9h8M8 13h8M8 17h5' },
  { label: '방문 기록', path: visitRecordsPath, icon: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z' },
  { label: '관심 목록', path: '/profile', icon: 'M12 20.5 4.7 13a4.9 4.9 0 1 1 7.3-6.5 4.9 4.9 0 1 1 7.3 6.5L12 20.5Z' },
  { label: '리뷰', path: '/reviews', icon: 'M21 12a8 8 0 0 1-8 8H4l1.6-3.5A8 8 0 1 1 21 12ZM8 12h8M8 15h5' },
];
const settingsIcon = 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2m0 16v2m10-10h-2M4 12H2m17.1-7.1-1.4 1.4M6.3 17.7l-1.4 1.4m14.2 0-1.4-1.4M6.3 6.3 4.9 4.9';

function AccountMenuIcon({ path }) {
  return (
    <svg className="account-drawer-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export default function ProfileSidebar({
  isOpen,
  isLoggedIn,
  onOpen,
  onClose,
  onLogout,
  guidePageEnabled,
  onGuidePageEnabledChange,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  // Treat a stale UI flag as a guest unless an authenticated backend session
  // is present. This keeps member-only rows out of guest sidebars everywhere.
  const [localAuthOverride, setLocalAuthOverride] = useState(false);
  const isAuthenticated = Boolean((isLoggedIn || localAuthOverride) && hasSession());
  const drawerId = useId();
  const loginDialogId = useId();
  const loginDialogRef = useRef(null);
  const [pendingDestination, setPendingDestination] = useState(null);
  const isLoginOpen = pendingDestination !== null;
  const [loginMessage, setLoginMessage] = useState('');
  const languageDialogId = useId();
  const [languageDialogOpen, setLanguageDialogOpen] = useState(false);
  const settingsId = useId();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storedGuidePageEnabled, setStoredGuidePageEnabled] = useState(
    () => localStorage.getItem('kfoodGuidePageEnabled') !== 'false'
  );
  const [nickname, setNickname] = useState(() => localStorage.getItem(nicknameStorageKey) || '');
  const drawerDragRef = useRef(null);
  const drawerDragFrameRef = useRef(null);
  const drawerDragPendingRef = useRef(null);
  const suppressDrawerClickRef = useRef(false);
  const isGuidePageEnabled = guidePageEnabled ?? storedGuidePageEnabled;

  useEffect(() => {
    if (!isAuthenticated) {
      setNickname('');
      return undefined;
    }

    let active = true;
    const cachedNickname = localStorage.getItem(nicknameStorageKey) || '';
    setNickname(cachedNickname);
    if (isOpen) {
      api('/auth/me', { auth: true })
        .then(user => {
          if (!active) return;
          const nextNickname = user.nickname_configured === false ? '' : user.nickname || '';
          setNickname(nextNickname);
          if (nextNickname) localStorage.setItem(nicknameStorageKey, nextNickname);
          else localStorage.removeItem(nicknameStorageKey);
        })
        .catch(() => {});
    }

    const syncNickname = event => {
      if (event.type === 'storage' && event.key !== nicknameStorageKey) return;
      setNickname(localStorage.getItem(nicknameStorageKey) || '');
    };
    window.addEventListener('storage', syncNickname);
    window.addEventListener('kfood:nickname-change', syncNickname);
    return () => {
      active = false;
      window.removeEventListener('storage', syncNickname);
      window.removeEventListener('kfood:nickname-change', syncNickname);
    };
  }, [isAuthenticated, isOpen]);
  useEffect(() => () => {
    if (drawerDragFrameRef.current !== null) window.cancelAnimationFrame(drawerDragFrameRef.current);
  }, []);
  useEffect(() => {
    if (!isOpen) {
      setLanguageDialogOpen(false);
      closeLogin();
    }
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!isOpen || !isLoginOpen || isAuthenticated) return;
    const dialog = loginDialogRef.current;
    function keepModalKeys(event) {
      if (event.key === 'Escape' || event.key === 'Tab') event.stopPropagation();
    }
    dialog.addEventListener('keydown', keepModalKeys);
    dialog.showModal();
    return () => {
      dialog.removeEventListener('keydown', keepModalKeys);
      dialog.close();
    };
  }, [isOpen, isLoginOpen, isAuthenticated]);

  const panelRef = useDialogFocus(isOpen, onClose);
  const openClass = isOpen ? ' is-open' : '';

  function openDestination(path) {
    onClose();
    if (path === visitRecordsPath && location.pathname === '/map') {
      window.dispatchEvent(new CustomEvent('kfood:show-map-records'));
    } else {
      navigate(path);
    }
  }

  function chooseDestination(path) {
    if (isAuthenticated) {
      openDestination(path);
      return;
    }
    setLoginMessage('');
    setPendingDestination(path);
  }

  function closeLogin() {
    setPendingDestination(null);
    setLoginMessage('');
  }

  function finishSidebarLogin() {
    if (!hasSession()) {
      setLoginMessage('Google 로그인 요청에 실패했어요.');
      return;
    }
    sessionStorage.setItem('kfoodLoggedIn', 'true');
    setLocalAuthOverride(true);
    closeLogin();
    window.dispatchEvent(new CustomEvent('kfood:auth-state-change', { detail: { loggedIn: true } }));
    if (pendingDestination) openDestination(pendingDestination);
  }

  function logout() {
    const revokeSession = hasSession()
      ? api('/auth/logout', { method: 'POST', auth: true }).catch(() => {})
      : Promise.resolve();
    storeSession(null);
    localStorage.removeItem(nicknameStorageKey);
    setLocalAuthOverride(false);
    closeLogin();
    ['kfoodBackScreen', 'kfoodReturnToFinder', 'kfoodReturnToProfile', 'kfoodReturnToFoodEncyclopedia', 'kfoodMapReturn']
      .forEach(key => sessionStorage.removeItem(key));
    onClose();
    if (onLogout) onLogout();
    else navigate('/?screen=start');
    return revokeSession;
  }

  function updateGuidePageEnabled(enabled) {
    setStoredGuidePageEnabled(enabled);
    localStorage.setItem('kfoodGuidePageEnabled', String(enabled));
    onGuidePageEnabledChange?.(enabled);
  }

  function startDrawerDrag(event) {
    if (!isOpen) return;
    const startedOnBackdrop = event.currentTarget.classList.contains('account-drawer-backdrop');
    if (event.button !== 0 || (!startedOnBackdrop && event.target.closest('a, button, input, select, textarea'))) return;
    const panel = panelRef.current;
    if (!panel) return;
    drawerDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      width: panel.getBoundingClientRect().width,
      offset: 0,
      moved: false,
    };
    panel.setPointerCapture(event.pointerId);
  }

  function moveDrawerDrag(event) {
    const drag = drawerDragRef.current;
    const panel = panelRef.current;
    if (!drag || !panel || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved && Math.abs(deltaY) > 8 && Math.abs(deltaY) > Math.abs(deltaX)) {
      // Let the browser keep vertical scrolling the drawer contents.
      drawerDragRef.current = null;
      return;
    }
    if (!drag.moved && deltaX < -8) {
      // A leftward movement is not the dismissal direction for this right-side drawer.
      drawerDragRef.current = null;
      return;
    }
    const offset = Math.max(0, deltaX);
    if (offset < 8 && !drag.moved) return;
    drag.moved = true;
    drag.offset = offset;
    drawerDragPendingRef.current = { panel, offset, width: drag.width };
    if (drawerDragFrameRef.current === null) {
      drawerDragFrameRef.current = window.requestAnimationFrame(() => {
        drawerDragFrameRef.current = null;
        const pending = drawerDragPendingRef.current;
        drawerDragPendingRef.current = null;
        if (!pending?.panel.isConnected) return;
        pending.panel.classList.add('is-dragging');
        pending.panel.style.setProperty('--account-drawer-drag-offset', `${pending.offset}px`);
        const backdrop = pending.panel.previousElementSibling;
        if (backdrop) backdrop.style.opacity = String(Math.max(0, 1 - pending.offset / Math.max(pending.width, 1)));
      });
    }
  }

  function finishDrawerDrag(event) {
    const drag = drawerDragRef.current;
    const panel = panelRef.current;
    if (!drag || !panel || drag.pointerId !== event.pointerId) return;
    drawerDragRef.current = null;
    if (drawerDragFrameRef.current !== null) {
      window.cancelAnimationFrame(drawerDragFrameRef.current);
      drawerDragFrameRef.current = null;
    }
    drawerDragPendingRef.current = null;
    if (drag.moved) {
      panel.classList.add('is-dragging');
      panel.style.setProperty('--account-drawer-drag-offset', `${drag.offset}px`);
      const backdrop = panel.previousElementSibling;
      if (backdrop) backdrop.style.opacity = String(Math.max(0, 1 - drag.offset / Math.max(drag.width, 1)));
    }
    if (drag.moved) {
      suppressDrawerClickRef.current = true;
      window.setTimeout(() => { suppressDrawerClickRef.current = false; }, 500);
      if (drag.offset >= Math.max(80, drag.width * 0.28)) {
        onClose();
        window.requestAnimationFrame(() => {
          panel.classList.remove('is-dragging');
          panel.style.removeProperty('--account-drawer-drag-offset');
          panel.previousElementSibling?.style.removeProperty('opacity');
        });
        return;
      }
    }
    panel.classList.remove('is-dragging');
    panel.style.removeProperty('--account-drawer-drag-offset');
    const backdrop = panel.previousElementSibling;
    backdrop?.style.removeProperty('opacity');
  }

  return (
    <>
      <button
        className={'account-drawer-backdrop' + openClass}
        type="button"
        aria-label="사이드바 닫기"
        aria-hidden={!isOpen}
        tabIndex={-1}
        onClick={onClose}
      />
      <aside
        ref={panelRef}
        role={isOpen ? 'dialog' : undefined}
        aria-modal={isOpen || undefined}
        className={'account-drawer' + openClass}
        aria-label="프로필 사이드바"
        onPointerDown={startDrawerDrag}
        onPointerMove={moveDrawerDrag}
        onPointerUp={finishDrawerDrag}
        onPointerCancel={finishDrawerDrag}
        onClickCapture={event => {
          if (!suppressDrawerClickRef.current) return;
          suppressDrawerClickRef.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <button type="button" className="account-drawer-side-tab"
          aria-label={isOpen ? '사이드바 닫기' : '프로필 메뉴 열기'}
          aria-controls={drawerId} aria-expanded={isOpen} onClick={isOpen ? onClose : onOpen}>
          <ProfileIconGlyph />
        </button>
        <div id={drawerId} className="account-drawer-content" inert={!isOpen} aria-hidden={!isOpen}>
          <div className="account-drawer-scroll">
            <div className="account-drawer-user">
              <ProfileAvatar icon={isAuthenticated ? undefined : 'wood-1'} />
              <div>
                <strong>프로필</strong>
                {isAuthenticated ? (
                  nickname && <small translate="no">{nickname}</small>
                ) : <small>로그인 후 이용 가능</small>}
              </div>
            </div>

            <nav className="account-drawer-menu" aria-label="프로필 메뉴">
              {accountMenu.map(({ label, path, icon }) => (
                <button key={path} type="button" aria-haspopup={!isAuthenticated ? 'dialog' : undefined}
                  onClick={() => chooseDestination(path)}>
                  <AccountMenuIcon path={icon} />
                  <span>{label}</span>
                </button>
              ))}
              <button type="button" aria-expanded={settingsOpen} aria-controls={settingsId}
                onClick={() => setSettingsOpen(open => !open)}>
                <AccountMenuIcon path={settingsIcon} />
                <span>설정</span>
              </button>
              <div id={settingsId} hidden={!settingsOpen}>
                <label className="account-drawer-guide-setting">
                  <span>가이드</span>
                  <input type="checkbox" role="switch" aria-label="가이드"
                    checked={isGuidePageEnabled}
                    onChange={event => updateGuidePageEnabled(event.target.checked)} />
                </label>
              </div>
            </nav>
          </div>

          <footer className="account-drawer-footer">
            <button className="account-drawer-language" type="button" aria-haspopup="dialog"
              aria-controls={languageDialogId} aria-expanded={languageDialogOpen}
              aria-label={translate('언어 선택', language)}
              onClick={() => setLanguageDialogOpen(true)}>
              <GlobeIcon />
              <span className="language-current-code" translate="no">{languageCodes[language] || 'EN'}</span>
            </button>
            {isAuthenticated && (
              <button className="account-drawer-logout" type="button" aria-label="로그아웃" title="로그아웃" onClick={logout}>
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M14 16l4-4-4-4M8 12h10" />
                </svg>
              </button>
            )}
          </footer>
        </div>
        {isOpen && isLoginOpen && !isAuthenticated && (
          <>
            <span className="account-drawer-login-scrim" aria-hidden="true" />
            <dialog
              ref={loginDialogRef}
              className="account-drawer-login-popover"
              aria-labelledby={loginDialogId}
              onCancel={event => {
                event.preventDefault();
                closeLogin();
              }}
              onPointerDown={event => event.stopPropagation()}
              onClick={event => {
                if (event.target !== event.currentTarget) return;
                const bounds = event.currentTarget.getBoundingClientRect();
                if (event.clientX < bounds.left || event.clientX > bounds.right
                  || event.clientY < bounds.top || event.clientY > bounds.bottom) closeLogin();
              }}
            >
              <span className="account-drawer-login-handle" aria-hidden="true" />
              <h2 id={loginDialogId}>Google 로그인</h2>
              <p>처음 오셨다면 Google 계정으로 가입까지 한 번에 진행돼요.</p>
              <GoogleLoginButton onSuccess={finishSidebarLogin} onMessage={setLoginMessage}
                label="계속하기" icon={googleMark} />
              {loginMessage && <p className="account-drawer-login-message" role="status">{translate(loginMessage, language)}</p>}
            </dialog>
          </>
        )}
        <LanguageSelector id={languageDialogId} open={isOpen && languageDialogOpen}
          onClose={() => setLanguageDialogOpen(false)}
          onSelect={() => {
            setLanguageDialogOpen(false);
            onClose();
          }} />
      </aside>
    </>
  );
}

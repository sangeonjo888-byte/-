import { useDialogFocus } from '../../JS/공통/useDialogFocus.js';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { translate, useLanguage } from './i18n/language.js';
import { KFoodFeatureGuide } from '../로딩_시작_홈/KFoodEntryScreens.jsx';
import { api, hasSession, logoutSession } from '../../JS/공통/backendApi.js';
import { useRecentCombinations } from '../../JS/공통/storeRecentCombinations.js';
import { ProfileAvatar } from './ProfileIcon.jsx';
import GoogleLoginButton from './GoogleLoginButton.jsx';
import LanguageSelector from './i18n/LanguageSelector.jsx';
import '../../CSS/공통/profile-sidebar-login.css';
import '../../CSS/공통/profile-sidebar-reference.css';
import googleMark from '../../assets/entry/google-g-logo.png';

const nicknameStorageKey = 'kfoodNickname';
const guidePreferenceKey = `kfoodGuidePageEnabled.${__KFOOD_GUIDE_RELEASE_ID__}`;
const visitRecordsPath = '/map?view=records';
export function SidebarIcon({ name }) {
  const paths = {
    profile: <><circle cx="12" cy="8" r="3" /><path d="M5 20v-2a7 7 0 0 1 14 0v2z" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 4h2" /></>,
    heart: <path d="M20.8 8.5c0 4.7-8.8 10.7-8.8 10.7S3.2 13.2 3.2 8.5a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2z" />,
    review: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M10 2h4l.6 2.3 2 .9 2.1-1.1 2.8 2.8-1.1 2.1.9 2L23 11v4l-2.3.6-.9 2 1.1 2.1-2.8 2.8-2.1-1.1-2 .9L14 23h-4l-.6-2.3-2-.9-2.1 1.1-2.8-2.8 1.1-2.1-.9-2L1 15v-4l2.3-.6.9-2-1.1-2.1 2.8-2.8 2.1 1.1 2-.9z" /></>,
    logout: <><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5" /><path d="m14 8 4 4-4 4M8 12h10" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'review' ? 2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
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
  const recentCombinations = useRecentCombinations();
  const drawerId = useId();
  const loginDialogId = useId();
  const loginDialogRef = useRef(null);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [loginMessage, setLoginMessage] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [storedGuidePageEnabled, setStoredGuidePageEnabled] = useState(
    () => localStorage.getItem(guidePreferenceKey) !== 'false'
  );
  const [nickname, setNickname] = useState(() => localStorage.getItem(nicknameStorageKey) || '');
  const drawerDragRef = useRef(null);
  const drawerDragFrameRef = useRef(null);
  const drawerDragPendingRef = useRef(null);
  const suppressDrawerClickRef = useRef(false);
  const triggerSwipeRef = useRef(null);
  const suppressTriggerClickRef = useRef(false);
  const isGuidePageEnabled = guidePageEnabled ?? storedGuidePageEnabled;

  useEffect(() => {
    if (!onOpen || isOpen) return;
    let start = null;
    function startEdgeSwipe(event) {
      const touch = event.touches[0];
      const shell = panelRef.current?.parentElement.getBoundingClientRect();
      start = event.touches.length === 1 && shell
        && touch.clientX >= shell.right - 56 && touch.clientX <= shell.right
        && !event.target.closest('.account-drawer-edge-trigger, dialog, input, select, textarea, [data-swipe-back="off"]')
        ? { x: touch.clientX, y: touch.clientY } : null;
    }
    function finishEdgeSwipe(event) {
      const touch = event.changedTouches[0];
      if (start && touch) {
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (dx < -28 && Math.abs(dx) > Math.abs(dy) * 1.15) onOpen();
      }
      start = null;
    }
    function cancelEdgeSwipe() { start = null; }
    document.addEventListener('touchstart', startEdgeSwipe, { passive: true });
    document.addEventListener('touchend', finishEdgeSwipe, { passive: true });
    document.addEventListener('touchcancel', cancelEdgeSwipe, { passive: true });
    return () => {
      document.removeEventListener('touchstart', startEdgeSwipe);
      document.removeEventListener('touchend', finishEdgeSwipe);
      document.removeEventListener('touchcancel', cancelEdgeSwipe);
    };
  }, [onOpen, isOpen]);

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
    if (isOpen) suppressDrawerClickRef.current = false;
    else closeLogin();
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

  useEffect(() => {
    if (!guideOpen) return undefined;
    const previousFocus = document.activeElement;
    const onKeyDown = event => {
      if (event.key === 'Escape') setGuideOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.querySelector('.account-guide-popup-close')?.focus();
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus?.();
    };
  }, [guideOpen]);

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
    setIsLoginOpen(true);
  }

  function closeLogin() {
    setIsLoginOpen(false);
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
  }

  function logout() {
    const revokeSession = logoutSession().catch(() => {});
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
    localStorage.setItem(guidePreferenceKey, String(enabled));
    onGuidePageEnabledChange?.(enabled);
  }

  function startDrawerDrag(event) {
    if (!isOpen) return;
    const startedOnBackdrop = event.currentTarget.classList.contains('account-drawer-backdrop');
    if (event.button !== 0 || (!startedOnBackdrop && event.target.closest('a, button, input, select, textarea, summary'))) return;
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
        inert={!isOpen}
        tabIndex={-1}
        onClick={onClose}
      />
      <aside
        ref={panelRef}
        role={isOpen ? 'dialog' : undefined}
        aria-modal={isOpen || undefined}
        className={'account-drawer account-drawer--reference' + openClass}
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
        <button type="button" className="account-drawer-edge-trigger"
          aria-label={isOpen ? '사이드바 닫기' : '프로필 메뉴 열기'}
          aria-controls={drawerId} aria-expanded={isOpen}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return;
            suppressTriggerClickRef.current = false;
            triggerSwipeRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={event => {
            const start = triggerSwipeRef.current;
            triggerSwipeRef.current = null;
            if (start?.id !== event.pointerId) return;
            const dx = event.clientX - start.x;
            const min = event.pointerType === 'touch' ? 24 : 32;
            const slope = event.pointerType === 'touch' ? 1.15 : 1.25;
            if (Math.abs(dx) < min || Math.abs(dx) <= Math.abs(event.clientY - start.y) * slope) return;
            suppressTriggerClickRef.current = true;
            if (dx < 0 && !isOpen) onOpen?.();
            if (dx > 0 && isOpen) onClose();
          }}
          onPointerCancel={() => { triggerSwipeRef.current = null; }}
          onClick={() => {
            if (!suppressTriggerClickRef.current) (isOpen ? onClose : onOpen)?.();
            suppressTriggerClickRef.current = false;
          }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.3" /><path d="M4.5 21c.3-4.6 3-7 7.5-7s7.2 2.4 7.5 7" /></svg>
        </button>
        <div id={drawerId} className="account-drawer-content" inert={!isOpen} aria-hidden={!isOpen}>
          <div className="account-drawer-scroll">
            <div className="account-drawer-user">
              <ProfileAvatar icon={isAuthenticated ? undefined : 'wood-1'} />
              <div>
                {isAuthenticated && nickname
                  ? <strong>{nickname}</strong>
                  : <button
                    type="button"
                    className="account-drawer-login-entry"
                    onClick={() => {
                      setLoginMessage('');
                      setIsLoginOpen(true);
                    }}
                  >
                    <strong>{translate('로그인하기', language)}</strong>
                  </button>}
              </div>
            </div>
    
            <nav className="account-drawer-menu" aria-label="프로필 메뉴">
              <button type="button" onClick={() => chooseDestination('/profile/edit')}>
                <span className="account-drawer-icon"><SidebarIcon name="profile" /></span>
                <span>{translate('마이페이지', language)}</span>
              </button>
              <button type="button" onClick={() => chooseDestination('/profile')}>
                <span className="account-drawer-icon"><SidebarIcon name="heart" /></span>
                <span>{translate('관심 목록', language)}</span>
              </button>
              <Link to="/reviews" onClick={onClose}>
                <span className="account-drawer-icon"><SidebarIcon name="review" /></span>
                <span>{translate('리뷰', language)}</span>
              </Link>
              <button type="button" onClick={() => chooseDestination(visitRecordsPath)}>
                <span className="account-drawer-icon"><SidebarIcon name="calendar" /></span>
                <span>{translate('방문 기록', language)}</span>
              </button>
              <button type="button" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(open => !open)}>
                <span className="account-drawer-icon"><SidebarIcon name="settings" /></span>
                <span>{translate('설정', language)}</span>
              </button>
              {settingsOpen && <label className="account-drawer-guide-setting account-drawer-reference-guide">
                <span>{translate('가이드 표시', language)}</span>
                <input type="checkbox" role="switch" aria-label={translate('가이드 표시', language)} checked={isGuidePageEnabled} onChange={event => updateGuidePageEnabled(event.target.checked)} />
              </label>}
              {settingsOpen && recentCombinations.userId && <label className="account-drawer-guide-setting account-drawer-reference-guide">
                <span>{translate('최근 본 꿀조합 표시', language)}</span>
                <input type="checkbox" role="switch" checked={recentCombinations.visible}
                  onChange={event => recentCombinations.setVisible(event.target.checked)} />
              </label>}
              {settingsOpen && <button type="button" className="account-drawer-show-guide" onClick={() => setGuideOpen(true)}>
                {translate('가이드 보기', language)}
              </button>}
            </nav>
          </div>
          <footer className="account-drawer-footer-controls">
            <div className="account-drawer-globe"><LanguageSelector showCurrentLanguage /></div>
            {isAuthenticated && (
              <button className="account-drawer-footer-logout" type="button" aria-label="로그아웃" onClick={logout}>
                <span className="account-drawer-icon"><SidebarIcon name="logout" /></span>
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
              <h2 id={loginDialogId}>Google 로그인</h2>
              <p>처음 오셨다면 Google 계정으로<br />가입까지 한 번에 진행돼요.</p>
              <GoogleLoginButton onSuccess={finishSidebarLogin} onMessage={setLoginMessage}
                label="계속하기" icon={googleMark} />
              {loginMessage && <p className="account-drawer-login-message" role="status">{translate(loginMessage, language)}</p>}
            </dialog>
          </>
        )}
      </aside>
      {guideOpen && <div className="account-guide-overlay" role="presentation" onClick={event => {
        if (event.target === event.currentTarget) setGuideOpen(false);
      }}>
        <section className="account-guide-popup" role="dialog" aria-modal="true" aria-label={translate('Guide', language)}>
          <button type="button" className="account-guide-popup-close" aria-label={translate('닫기', language)} onClick={() => setGuideOpen(false)}>×</button>
          <KFoodFeatureGuide heading="Guide" popupMode showStartButton={false} showGuideToggle={false} />
        </section>
      </div>}
    </>
  );
}

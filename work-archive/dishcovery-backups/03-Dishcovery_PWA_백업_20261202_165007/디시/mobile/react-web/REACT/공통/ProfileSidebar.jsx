import { useDialogFocus } from '../../JS/공통/useDialogFocus.js';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { translate, useLanguage } from './i18n/language.js';
import { api, hasSession, storeSession } from '../../JS/공통/backendApi.js';
import { foodCategories } from '../../JS/음식 도감/foodCatalog.js';
import FoodCategoryIcon from '../음식도감/FoodCategoryIcon.jsx';
import { ProfileAvatar } from './ProfileIcon.jsx';
import '../../CSS/공통/category-menu.css';

export default function ProfileSidebar({
  isOpen,
  isLoggedIn,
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
  const isAuthenticated = Boolean(isLoggedIn && hasSession());
  const [isRendered, setIsRendered] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);
  const [encyclopediaCategoriesOpen, setEncyclopediaCategoriesOpen] = useState(false);
  const [storedGuidePageEnabled, setStoredGuidePageEnabled] = useState(
    () => localStorage.getItem('kfoodGuidePageEnabled') !== 'false'
  );
  const drawerDragRef = useRef(null);
  const drawerDragFrameRef = useRef(null);
  const drawerDragPendingRef = useRef(null);
  const suppressDrawerClickRef = useRef(false);
  const isGuidePageEnabled = guidePageEnabled ?? storedGuidePageEnabled;
  useEffect(() => {
    if (isOpen) {
      setIsRendered(true);
      const animationFrame = window.requestAnimationFrame(() => setIsVisible(true));
      return () => window.cancelAnimationFrame(animationFrame);
    }

    setIsVisible(false);
    // Keep the drawer mounted until its transform transition has fully settled.
    const closeTimer = window.setTimeout(() => setIsRendered(false), 360);
    return () => window.clearTimeout(closeTimer);
  }, [isOpen]);

  useEffect(() => () => {
    if (drawerDragFrameRef.current !== null) window.cancelAnimationFrame(drawerDragFrameRef.current);
  }, []);

  const panelRef = useDialogFocus(isOpen, onClose);
  if (!isRendered) return null;

  const openClass = isOpen && isVisible ? ' is-open' : '';

  function openLogin() {
    sessionStorage.removeItem('kfoodBackScreen');
    sessionStorage.removeItem('kfoodReturnToFinder');
    sessionStorage.removeItem('kfoodReturnToProfile');
    sessionStorage.removeItem('kfoodReturnToFoodEncyclopedia');

    if (location.pathname === '/') {
      sessionStorage.setItem('kfoodBackScreen', 'home');
      sessionStorage.setItem('kfoodReturnToProfile', 'true');
    } else if (location.pathname === '/food-finder' || location.pathname === '/food-encyclopedia') {
      sessionStorage.setItem('kfoodReturnToFinder', 'true');
    }

    onClose();
    navigate('/?screen=login');
  }

  function logout() {
    const revokeSession = hasSession()
      ? api('/auth/logout', { method: 'POST', auth: true }).catch(() => {})
      : Promise.resolve();
    storeSession(null);
    ['kfoodBackScreen', 'kfoodReturnToFinder', 'kfoodReturnToProfile', 'kfoodReturnToFoodEncyclopedia', 'kfoodMapReturn']
      .forEach(key => sessionStorage.removeItem(key));
    onClose();
    if (onLogout) onLogout();
    else navigate('/?screen=start');
    return revokeSession;
  }

  function openMapRecords() {
    onClose();
    if (location.pathname === '/map') {
      window.dispatchEvent(new CustomEvent('kfood:show-map-records'));
      return;
    }
    navigate('/map?view=records');
  }

  function updateGuidePageEnabled(enabled) {
    setStoredGuidePageEnabled(enabled);
    localStorage.setItem('kfoodGuidePageEnabled', String(enabled));
    onGuidePageEnabledChange?.(enabled);
  }

  function startDrawerDrag(event) {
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
        tabIndex={-1}
        onClick={onClose}
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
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
        <div className="account-drawer-user">
          <ProfileAvatar />
          <div>
            <strong>{isAuthenticated ? '회원님, 반가워요' : '비회원으로 이용 중이에요'}</strong>
          </div>
        </div>

        {isAuthenticated ? (
          <>
            <nav className="account-drawer-menu" aria-label="프로필 메뉴">
              <Link to="/profile/edit" onClick={onClose}>
                <span className="account-drawer-icon" aria-hidden="true">♙</span>
                <span>개인 정보 및 수정</span>
              </Link>
              <Link to="/profile" onClick={onClose}>
                <span className="account-drawer-icon" aria-hidden="true">▤</span>
                <span>{translate('관심 목록', language)}</span>
              </Link>
              <Link to="/reviews" onClick={onClose}>
                <span className="account-drawer-icon" aria-hidden="true">☆</span>
                <span>{translate('리뷰', language)}</span>
              </Link>
              <button type="button" onClick={openMapRecords}>
                <span className="account-drawer-icon" aria-hidden="true">⌖</span>
                <span>{translate('지도 기록', language)}</span>
              </button>
            </nav>
          </>
        ) : (
          <section className="account-drawer-login">
            <span className="account-drawer-icon" aria-hidden="true">♙</span>
            <p>로그인을 하셔야 기록이 저장됩니다</p>
            <button className="button button-red" type="button" onClick={openLogin}>
              로그인하기
            </button>
            <button className="account-drawer-continue" type="button" onClick={onClose}>
              계속 둘러보기
            </button>
          </section>
        )}

        <section
          id="profileMegaMenu"
          className="account-drawer-mega-menu"
          aria-label="전체 메뉴"
        >
          <div className="mega-menu-grid account-drawer-mega-grid">
            <label className={`account-drawer-guide-setting account-drawer-guide-setting--grid ${isGuidePageEnabled ? 'is-enabled' : 'is-disabled'}`}>
              <span className="account-drawer-guide-copy">
                <strong>{translate('Guide', language)}</strong>
              </span>
              <input
                type="checkbox"
                role="switch"
                aria-label={translate(isGuidePageEnabled ? '가이드 끄기' : '가이드 켜기', language)}
                checked={isGuidePageEnabled}
                onChange={event => updateGuidePageEnabled(event.target.checked)}
              />
            </label>
            <Link to="/?openSearch=1" onClick={onClose}><span>음식찾기</span></Link>
            <Link to="/store-combos" onClick={onClose}><span>편의점</span></Link>
            <Link to="/challenge" onClick={onClose}><span>챌린지</span></Link>
            <Link to="/map" onClick={onClose}><span>지도</span></Link>
            <button
              type="button"
              aria-expanded={encyclopediaCategoriesOpen}
              aria-controls="profile-encyclopedia-categories"
              onClick={() => setEncyclopediaCategoriesOpen(open => !open)}
            >
              음식 도감 <span aria-hidden="true">{encyclopediaCategoriesOpen ? '−' : '⌄'}</span>
            </button>
          </div>
          <div
            id="profile-encyclopedia-categories"
            className={'mega-menu-categories' + (encyclopediaCategoriesOpen ? ' is-open' : '')}
            aria-hidden={!encyclopediaCategoriesOpen}
            inert={!encyclopediaCategoriesOpen}
          >
            <nav className="category-menu-grid account-drawer-mega-grid" aria-label="음식 도감 카테고리">
              {foodCategories.map(({ icon, name, route }) => (
                <Link key={route} to={'/encyclopedia/' + route} onClick={onClose}>
                  <span><FoodCategoryIcon icon={icon} /></span>
                  <strong>{name}</strong>
                </Link>
              ))}
            </nav>
          </div>
        </section>
        {isAuthenticated && (
          <div className="account-drawer-logout-footer">
            <button className="account-drawer-logout" type="button" aria-label={translate('로그아웃', language)} title={translate('로그아웃', language)} onClick={logout}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M14 16l4-4-4-4M8 12h10" />
              </svg>
            </button>
          </div>
        )}
      </aside>
    </>
  );
}

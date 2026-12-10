import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { lazy, Suspense, useDeferredValue, useEffect, useRef, useSyncExternalStore } from 'react';
import { getPrivateViewVersion, subscribeSession } from '../JS/공통/backendApi.js';
import ChallengePage from './챌린지/ChallengePage.jsx';
import GlobalHelpTooltip from './공통/GlobalHelpTooltip.jsx';
import { SharedNavigationProvider } from './공통/BottomNavigation.jsx';

const HomePage = lazy(() => import('./로딩_시작_홈/HomePage.jsx'));
const FoodJournalPage = lazy(() => import('./음식기록/FoodJournalPage.jsx'));
const EncyclopediaPage = lazy(() => import('./음식도감/EncyclopediaPage.jsx'));
const FoodEncyclopediaPage = lazy(() => import('./음식찾기/FoodEncyclopediaPage.jsx'));
const FoodFinderPage = lazy(() => import('./음식찾기/FoodFinderPage.jsx'));
const ProfilePage = lazy(() => import('./프로필/ProfilePage.jsx'));
const ReviewsPage = lazy(() => import('./프로필/ReviewsPage.jsx'));
const ProfileEditPage = lazy(() => import('./프로필/ProfileEditPage.jsx'));
const StoreComboPage = lazy(() => import('./편의점 꿀조합/StoreComboPage.jsx'));
const MenuTranslationPage = lazy(() => import('./음식찾기/MenuTranslationPage.jsx'));
const MapPage = lazy(() => import('./지도/MapPage.jsx'));
const BACK_SWIPE_EDGE_WIDTH = 40;
const BACK_SWIPE_MIN_DISTANCE = 52;

function FoodFinderRoute() {
  const location = useLocation();
  const query = new URLSearchParams(location.search);
  const isSearchFlow = query.get('from') === 'home' && query.get('start') === 'candidates';
  const isRestoringResult = Boolean(
    location.state?.restoreFoodSearchResult
    || sessionStorage.getItem('kfoodFoodFinderSnapshot')
  );

  return isSearchFlow || isRestoringResult
    ? <FoodFinderPage />
    : <Navigate to="/?openSearch=1" replace />;
}

function SideScrollFrameSizer() {
  useEffect(() => {
    let cleanupPage = () => {};

    function connectPageFrame() {
      cleanupPage();
      const shell = document.querySelector('.app-shell:not(.is-home):not(.store-combo-page)');
      const main = shell?.querySelector(':scope > main');
      if (!shell || !main) return;

      const updateFrameSize = () => {
        const shellTop = shell.getBoundingClientRect().top;
        const mainTop = main.getBoundingClientRect().top - shellTop;
        shell.style.setProperty('--side-scroll-top', `${mainTop - main.scrollTop}px`);
        shell.style.setProperty('--side-scroll-height', `${main.scrollHeight}px`);
      };

      const contentObserver = new ResizeObserver(updateFrameSize);
      contentObserver.observe(main);
      Array.from(main.children).forEach(child => contentObserver.observe(child));
      main.addEventListener('scroll', updateFrameSize, { passive: true });
      window.addEventListener('resize', updateFrameSize);
      updateFrameSize();

      cleanupPage = () => {
        contentObserver.disconnect();
        main.removeEventListener('scroll', updateFrameSize);
        window.removeEventListener('resize', updateFrameSize);
        shell.style.removeProperty('--side-scroll-top');
        shell.style.removeProperty('--side-scroll-height');
      };
    }

    const pageObserver = new MutationObserver(connectPageFrame);
    pageObserver.observe(document.querySelector('#root'), { childList: true, subtree: true });
    connectPageFrame();

    return () => {
      pageObserver.disconnect();
      cleanupPage();
    };
  }, []);

  return null;
}

function RouteSwipeBack() {
  const location = useLocation();
  const navigate = useNavigate();
  const touchStart = useRef(null);

  useEffect(() => {
    function handleTouchStart(event) {
      if (event.touches.length !== 1 || location.pathname === '/') {
        touchStart.current = null;
        return;
      }
      if (document.querySelector('dialog[open], [aria-modal="true"], .category-menu-drawer.is-open')) {
        touchStart.current = null;
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"], [data-swipe-back="off"]')) {
        touchStart.current = null;
        return;
      }
      const touch = event.touches[0];
      const shell = document.querySelector('#root > .app-shell');
      const bounds = shell?.getBoundingClientRect();
      const leftEdge = bounds?.left ?? 0;
      const activeEdgeWidth = Math.min(BACK_SWIPE_EDGE_WIDTH, (bounds?.width ?? window.innerWidth) * 0.12);
      const startsAtLeftEdge = touch.clientX >= leftEdge && touch.clientX <= leftEdge + activeEdgeWidth;
      touchStart.current = startsAtLeftEdge ? { x: touch.clientX, y: touch.clientY } : null;
    }

    function handleTouchEnd(event) {
      if (!touchStart.current || event.changedTouches.length !== 1) return;
      const touch = event.changedTouches[0];
      const deltaX = touch.clientX - touchStart.current.x;
      const deltaY = touch.clientY - touchStart.current.y;
      touchStart.current = null;
      if (deltaX < BACK_SWIPE_MIN_DISTANCE || Math.abs(deltaX) < Math.abs(deltaY) * 1.2) return;

      if (event.cancelable) event.preventDefault();
      event.stopImmediatePropagation();
      if (typeof window.kfoodHandlePageBack === 'function') {
        window.kfoodHandlePageBack();
        return;
      }
      const routeRoots = [
        [/^\/encyclopedia\//, '/encyclopedia'],
        [/^\/food-encyclopedia\/?$/, '/encyclopedia'],
        [/^\/food-finder\/?$/, '/?openSearch=1'],
        [/^\/menu-translation\/?$/, '/?openSearch=1'],
        [/^\/challenge(?:\/.*)?$/, '/challenge'],
        [/^\/store-combos\/?$/, '/store-combos'],
        [/^\/map\/?$/, '/map'],
        [/^\/reviews\/?$/, '/reviews'],
        [/^\/profile\/edit\/?$/, '/profile'],
        [/^\/profile\/?$/, '/profile']
      ];
      const fallback = location.state?.returnTo
        || routeRoots.find(([pattern]) => pattern.test(location.pathname))?.[1];
      if (fallback && fallback !== location.pathname + location.search) {
        navigate(fallback, { replace: true });
      } else if (!fallback && location.key !== 'default' && Number(window.history.state?.idx) > 0) {
        navigate(-1);
      }
    }

    function handleTouchCancel() { touchStart.current = null; }

    document.addEventListener('touchstart', handleTouchStart, { capture: true, passive: true });
    document.addEventListener('touchend', handleTouchEnd, { capture: true, passive: false });
    document.addEventListener('touchcancel', handleTouchCancel, { capture: true, passive: true });
    return () => {
      document.removeEventListener('touchstart', handleTouchStart, true);
      document.removeEventListener('touchend', handleTouchEnd, true);
      document.removeEventListener('touchcancel', handleTouchCancel, true);
    };
  }, [location.key, location.pathname, location.state, navigate]);

  return null;
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const privateViewVersion = useSyncExternalStore(subscribeSession, getPrivateViewVersion);
  // Keep the current route visible while a code-split destination is loading.
  const visibleLocation = useDeferredValue(location);

  useEffect(() => {
    let backgroundedAt = null;
    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        backgroundedAt = Date.now();
        return;
      }
      if (backgroundedAt === null) return;
      const wasAwayLongEnough = Date.now() - backgroundedAt >= 5 * 60 * 1000;
      backgroundedAt = null;
      if (wasAwayLongEnough) navigate('/?screen=loading', { replace: true });
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [navigate]);

  return (
    <>
      <SideScrollFrameSizer />
      <RouteSwipeBack />
      <GlobalHelpTooltip />
      <SharedNavigationProvider location={visibleLocation}>
        <Suspense fallback={null}>
          <Routes key={privateViewVersion} location={visibleLocation}>
            <Route path="/" element={<HomePage />} />
            <Route path="/food-finder" element={<FoodFinderRoute />} />
            <Route path="/food-journal" element={<FoodJournalPage />} />
            <Route path="/menu-translation" element={<MenuTranslationPage />} />
            <Route path="/encyclopedia/:category" element={<EncyclopediaPage />} />
            <Route path="/encyclopedia" element={<EncyclopediaPage />} />
            <Route path="/food-encyclopedia" element={<FoodEncyclopediaPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/edit" element={<ProfileEditPage />} />
            <Route path="/reviews" element={<ReviewsPage />} />
              <Route path="/challenge/records" element={<ChallengePage />} />
              <Route path="/challenge" element={<ChallengePage />} />
            <Route path="/store-combos" element={<StoreComboPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </SharedNavigationProvider>
    </>
  );
}

import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { lazy, Suspense, useEffect, useRef } from 'react';
import ChallengePage from './챌린지/ChallengePage.jsx';

const HomePage = lazy(() => import('./로딩_시작_홈/HomePage.jsx'));
const EncyclopediaPage = lazy(() => import('./음식도감/EncyclopediaPage.jsx'));
const FoodEncyclopediaPage = lazy(() => import('./음식찾기/FoodEncyclopediaPage.jsx'));
const FoodFinderPage = lazy(() => import('./음식찾기/FoodFinderPage.jsx'));
const ProfilePage = lazy(() => import('./프로필/ProfilePage.jsx'));
const ReviewsPage = lazy(() => import('./프로필/ReviewsPage.jsx'));
const ProfileEditPage = lazy(() => import('./프로필/ProfileEditPage.jsx'));
const StoreComboPage = lazy(() => import('./편의점 꿀조합/StoreComboPage.jsx'));
const MapPage = lazy(() => import('./지도/MapPage.jsx'));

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
      if (target?.closest('button, a, input, textarea, select, [contenteditable="true"], [data-swipe-back="off"]')) {
        touchStart.current = null;
        return;
      }
      const touch = event.touches[0];
      touchStart.current = touch.clientX <= 26 ? { x: touch.clientX, y: touch.clientY } : null;
    }

    function handleTouchEnd(event) {
      if (!touchStart.current) return;
      const touch = event.changedTouches[0];
      const deltaX = touch.clientX - touchStart.current.x;
      const deltaY = touch.clientY - touchStart.current.y;
      touchStart.current = null;
      if (deltaX < 72 || Math.abs(deltaX) < Math.abs(deltaY) * 1.35) return;

      if (event.cancelable) event.preventDefault();
      event.stopImmediatePropagation();
      if (typeof window.kfoodHandlePageBack === 'function') {
        window.kfoodHandlePageBack();
        return;
      }
      if (location.key !== 'default' && Number(window.history.state?.idx) > 0) {
        navigate(-1);
        return;
      }
      const fallback = location.state?.returnTo
        || (location.pathname === '/profile/edit' ? '/profile' : '/');
      if (fallback !== location.pathname) navigate(fallback, { replace: true });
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

  return (
    <>
      <SideScrollFrameSizer />
      <RouteSwipeBack />
      <Suspense fallback={null}>
        <Routes location={location} key={location.state?.screenRefreshKey || 'app-route'}>
          <Route path="/" element={<HomePage />} />
          <Route path="/food-finder" element={<FoodFinderPage />} />
          <Route path="/encyclopedia/:category" element={<EncyclopediaPage />} />
          <Route path="/encyclopedia" element={<EncyclopediaPage />} />
          <Route path="/food-encyclopedia" element={<FoodEncyclopediaPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/profile/edit" element={<ProfileEditPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/challenge" element={<ChallengePage />} />
          <Route path="/store-combos" element={<StoreComboPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}

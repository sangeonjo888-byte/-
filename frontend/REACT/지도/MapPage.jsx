import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import mapDataUrl from '../../assets/geo/korea-map.svg?url';
import '../../CSS/지도/map-page.css';
import '../../CSS/공통/PageTurnArrows.css';
import '../../CSS/공통/hover-help.css';
import '../../CSS/공통/login-confirm-dialog.css';
import AppHeader from '../공통/AppHeader.jsx';
import CommonDesignLayout from '../공통/CommonDesignLayout.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import LoginConfirmDialog from '../공통/LoginConfirmDialog.jsx';
import { mountMapFeature } from '../../JS/지도/mapFeature.js';
import { useLanguage } from '../공통/i18n/language.js';
import { api, getSessionUserId, getSessionVersion, hasSession, subscribeSession } from '../../JS/공통/backendApi.js';
import { localizeMap } from '../공통/i18n/mapLanguage.js';


export default function MapPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mapLoginOpen, setMapLoginOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [mapBackEnabled, setMapBackEnabled] = useState(false);
  const mapRef = useRef(null);
  const language = useLanguage();
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const sessionUserId = getSessionUserId();
  const [resolvedAccount, setResolvedAccount] = useState(null);
  const userId = sessionUserId ?? (resolvedAccount?.version === sessionVersion ? resolvedAccount.id : null);

  useEffect(() => {
    const mapElement = mapRef.current;
    if (!mapElement) return undefined;
    const syncSelection = () => {
      setMapBackEnabled(Boolean(mapElement.querySelector('.map-page-view .map-panel:is(.has-selected-region, .is-zoomed)')));
    };
    const observer = new MutationObserver(syncSelection);
    observer.observe(mapElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    syncSelection();
    return () => observer.disconnect();
  }, [userId, sessionVersion]);

  useEffect(() => {
    if (sessionUserId || !hasSession()) return undefined;
    const controller = new AbortController();
    api('/auth/me', { auth: true, signal: controller.signal }).then(user => {
      if (Number.isSafeInteger(user?.user_id) && user.user_id > 0) {
        setResolvedAccount({ version: sessionVersion, id: user.user_id });
      }
    }).catch(error => {
      if (error.name !== 'AbortError') setNotice(error.message);
    });
    return () => controller.abort();
  }, [sessionUserId, sessionVersion]);
  function goBack() {
    const mapBackEvent = new Event('kfood-map-back', { cancelable: true });
    mapRef.current?.dispatchEvent(mapBackEvent);
    navigate('/map', { replace: true });
  }
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!mapRef.current) return undefined;
    const mapElement = mapRef.current;
    const cleanupMapFeature = mountMapFeature(mapElement, {
      mapDataUrl,
      userId,
      initialView: new URLSearchParams(location.search).get('view') || '',
      onLogin: () => setMapLoginOpen(true),
      onRepresentativeFoodClick: (selectedFood, region) => {
        const food = typeof selectedFood === 'string' ? { name: selectedFood } : selectedFood || {};
        const regionName = region?.name || '';
        navigate('/food-encyclopedia', {
          state: {
            food: { ...food, introduction: food.introduction || food.description || '' },
            regionName,
            returnTo: '/map'
          }
        });
      }
    });
    return cleanupMapFeature;
  }, [navigate, location.search, userId, sessionVersion]);

  useEffect(() => {
    if (!mapRef.current) return undefined;
    return localizeMap(mapRef.current, language);
  }, [language, location.search, userId, sessionVersion]);

  return (
    <CommonDesignLayout className="app-shell is-light-menu map-app-shell">
      <AppHeader key="map-app-header" onBack={goBack} showBack={mapBackEnabled} />
      <main key="map-screen" id="mapScreen" ref={mapRef} aria-live="polite" />
      <BottomNavigation key="map-bottom-navigation" />
      <FloatingScrollButton key="map-scroll-button" />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)} key="map-profile-sidebar" isOpen={sidebarOpen} isLoggedIn={sessionStorage.getItem('kfoodLoggedIn') === 'true'}
        onClose={() => setSidebarOpen(false)} onMessage={setNotice} />
      <LoginConfirmDialog open={mapLoginOpen} initialStep="login" onAuthenticated={() => setMapLoginOpen(false)} onCancel={() => setMapLoginOpen(false)} />
      {notice && <div key="map-notice" className="toast show" role="status">{notice}</div>}
    </CommonDesignLayout>
  );
}

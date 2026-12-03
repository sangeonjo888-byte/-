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
  const mapRef = useRef(null);
  const language = useLanguage();
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const sessionUserId = getSessionUserId();
  const [resolvedAccount, setResolvedAccount] = useState(null);
  const userId = sessionUserId ?? (resolvedAccount?.version === sessionVersion ? resolvedAccount.id : null);

  useEffect(() => {
    if (sessionUserId || !hasSession()) return undefined;
    const controller = new AbortController();
    api('/auth/me', { auth: true, sessionGuard: true, signal: controller.signal }).then(user => {
      if (!controller.signal.aborted && sessionVersion === getSessionVersion()
        && Number.isSafeInteger(user?.user_id) && user.user_id > 0) {
        setResolvedAccount({ version: sessionVersion, id: user.user_id });
      }
    }).catch(error => {
      if (!controller.signal.aborted && getSessionVersion() === sessionVersion && error.name !== 'AbortError') {
        setNotice(error.message);
      }
    });
    return () => controller.abort();
  }, [sessionUserId, sessionVersion]);
  function goBack() {
    const mapBackEvent = new Event('kfood-map-back', { cancelable: true });
    mapRef.current?.dispatchEvent(mapBackEvent);
    if (mapBackEvent.defaultPrevented) return;
    if (mapRef.current?.dataset.selectedProvince) {
      navigate('/', { replace: true });
      return;
    }
    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) navigate(-1);
    else navigate('/', { replace: true });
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
  }, [navigate, location.search]);

  useEffect(() => {
    mapRef.current?.dispatchEvent(new CustomEvent('kfood-map-account-change', {
      detail: { id: userId, version: sessionVersion },
    }));
  }, [navigate, location.search, sessionVersion, userId]);

  useEffect(() => {
    if (!mapRef.current) return undefined;
    return localizeMap(mapRef.current, language);
  }, [language, location.search]);

  return (
    <div className="app-shell map-app-shell">
      <AppHeader key="map-app-header" onBack={goBack} />
      <main key="map-screen" id="mapScreen" ref={mapRef} aria-live="polite" />
      <BottomNavigation key="map-bottom-navigation" />
      <FloatingScrollButton key="map-scroll-button" />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)} key="map-profile-sidebar" isOpen={sidebarOpen} isLoggedIn={hasSession()}
        onClose={() => setSidebarOpen(false)} onMessage={setNotice} />
      <LoginConfirmDialog open={mapLoginOpen} initialStep="login" onAuthenticated={() => setMapLoginOpen(false)} onCancel={() => {
        sessionStorage.removeItem('kfoodMapReturnState');
        sessionStorage.removeItem('kfoodMapReturn');
        setMapLoginOpen(false);
      }} />
      {notice && <div key="map-notice" className="toast show" role="status">{notice}</div>}
    </div>
  );
}

import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import mapDataUrl from '../../assets/geo/korea-map.svg?url';
import '../../CSS/지도/map-page.css';
import '../../CSS/공통/PageTurnArrows.css';
import '../../CSS/공통/hover-help.css';
import '../../CSS/공통/login-confirm-dialog.css';
import AppHeader from '../공통/AppHeader.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import { mountMapFeature } from '../../JS/지도/mapFeature.js';
import { useLanguage } from '../공통/i18n/language.js';
import { localizeMap } from '../공통/i18n/mapLanguage.js';


export default function MapPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const mapRef = useRef(null);
  const language = useLanguage();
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
      onLogin: () => navigate('/?screen=login'),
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
    if (!mapRef.current) return undefined;
    return localizeMap(mapRef.current, language);
  }, [language]);

  return (
    <div className="app-shell map-app-shell">
      <AppHeader key="map-app-header" onBack={goBack} onProfileClick={() => setSidebarOpen(open => !open)} />
      <main key="map-screen" id="mapScreen" ref={mapRef} aria-live="polite" />
      <BottomNavigation key="map-bottom-navigation" />
      <FloatingScrollButton key="map-scroll-button" />
      <ProfileSidebar key="map-profile-sidebar" isOpen={sidebarOpen} isLoggedIn={sessionStorage.getItem('kfoodLoggedIn') === 'true'}
        onClose={() => setSidebarOpen(false)} onMessage={setNotice} />
      {notice && <div key="map-notice" className="toast show" role="status">{notice}</div>}
    </div>
  );
}

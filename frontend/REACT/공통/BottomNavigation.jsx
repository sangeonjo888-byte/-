import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import BottomNavIcon from './BottomNavIcon.jsx';
import { clearNavigationDrafts } from '../../JS/공통/navigation.js';
import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/login-confirm-dialog.css';
import '../../CSS/공통/app-exit-back.css';

const localizedNavLabels = {
  en: ['Food Atlas', 'Journal', 'Home', 'Store', 'Map'],
  ko: ['도감', '기록', '홈', '편의점', '지도'],
  ja: ['図鑑', '記録', 'ホーム', 'コンビニ', '地図'],
  'zh-CN': ['图鉴', '记录', '首页', '便利店', '地图'],
  'zh-TW': ['圖鑑', '記錄', '首頁', '便利商店', '地圖'],
  vi: ['Cẩm nang', 'Nhật ký', 'Trang chủ', 'Cửa hàng', 'Bản đồ'],
  th: ['คู่มือ', 'บันทึก', 'หน้าแรก', 'ร้านสะดวกซื้อ', 'แผนที่'],
  id: ['Panduan', 'Catatan', 'Beranda', 'Minimarket', 'Peta']
};

const localizedNavNames = {
  en: 'Main navigation',
  ko: '주요 메뉴',
  ja: 'メインメニュー',
  'zh-CN': '主菜单',
  'zh-TW': '主選單',
  vi: 'Điều hướng chính',
  th: 'เมนูหลัก',
  id: 'Navigasi utama'
};

const destinations = [
  { id: 'encyclopedia', label: '도감', icon: 'book', path: '/encyclopedia' },
  { id: 'journal', label: '기록', icon: 'journal', path: '/food-journal' },
  { id: 'home', label: '홈', icon: 'home', path: '/?return=home' },
  { id: 'store', label: '편의점', icon: 'store', path: '/store-combos' },
  { id: 'map', label: '지도', icon: 'map', path: '/map' }
];

const SharedNavigationContext = createContext(null);

export function SharedNavigationProvider({ children, location }) {
  const [navigation] = useState(() => document.createElement('nav'));
  return <SharedNavigationContext.Provider value={navigation}>
    {children}
    <BottomNavigation sharedNavigation={navigation} visibleLocation={location} />
  </SharedNavigationContext.Provider>;
}

export function SharedNavigationSlot() {
  const navigation = useContext(SharedNavigationContext);
  const slotRef = useRef(null);
  useLayoutEffect(() => {
    const slot = slotRef.current;
    if (!navigation || !slot) return;
    // CSS와 오버레이 순서는 현재 화면에 그대로 맡기고, 탭 바 DOM만 재사용합니다.
    slot.before(navigation);
    return () => {
      if (navigation.nextSibling === slot) navigation.remove();
    };
  }, [navigation]);

  return navigation ? <><span ref={slotRef} hidden /><AppExitBack /></> : <BottomNavigation />;
}

function AppExitBack() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const dialogId = useId();
  const dialogRef = useRef(null);

  useEffect(() => {
    if (dialogRef.current?.open) dialogRef.current.close();
  }, [location.key]);

  function confirmExit() {
    dialogRef.current.close();
    navigate('/?screen=closed', { replace: true });
  }

  return <>
    <button type="button" className="button app-exit-back-trigger" aria-label={translate('뒤로 가기', language)}
      aria-haspopup="dialog" aria-controls={dialogId} onClick={() => dialogRef.current.showModal()}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
        strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" /></svg>
    </button>
    {createPortal(<dialog ref={dialogRef} id={dialogId} className="login-confirm-dialog app-exit-confirm-dialog"
      aria-labelledby={dialogId + '-title'} onKeyDownCapture={event => {
        if (event.key === 'Escape' || event.key === 'Tab') event.stopPropagation();
      }}>
      <section>
        <h2 id={dialogId + '-title'}>{translate('앱을 종료할까요?', language)}</h2>
        <div className="login-confirm-actions">
          <button type="button" onClick={() => dialogRef.current.close()}>{translate('취소', language)}</button>
          <button type="button" className="login-confirm-yes" onClick={confirmExit}>{translate('종료', language)}</button>
        </div>
      </section>
    </dialog>, document.body)}
  </>;
}

export default function BottomNavigation({ className = '', sharedNavigation, visibleLocation }) {
  const currentLocation = useLocation();
  const { pathname, search } = visibleLocation ?? currentLocation;
  const navigate = useNavigate();
  const language = useLanguage();
  const navRef = useRef(null);
  const swipeRef = useRef(null);
  const suppressClickRef = useRef(false);
  const activePath = pathname.startsWith('/challenge')
      ? '/food-journal'
      : pathname.startsWith('/encyclopedia') || pathname === '/food-encyclopedia'
        ? '/encyclopedia'
        : pathname;

  function openDestination(destination) {
    const targetPath = destination.path.split('?')[0];
    if (destination.id === 'store' && pathname === targetPath && new URLSearchParams(search).get('step') === 'photo') {
      clearNavigationDrafts();
      navigate(destination.path, { replace: true });
      return;
    }

    if (pathname === targetPath) return;

    clearNavigationDrafts();
    navigate(destination.path);
  }

  function startMenuSwipe(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const button = event.currentTarget;
    const nav = sharedNavigation ?? navRef.current;
    if (!nav?.contains(button)) return;
    swipeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startedAt: performance.now(),
      startIndex: Array.from(nav.querySelectorAll('button')).indexOf(button),
    };
  }

  function finishMenuSwipe(event) {
    const swipe = swipeRef.current;
    swipeRef.current = null;
    if (!swipe || swipe.pointerId !== event.pointerId) return;
    const dx = event.clientX - swipe.startX;
    const dy = event.clientY - swipe.startY;
    const heldLongEnough = performance.now() - swipe.startedAt >= 100;
    const isHorizontalSwipe = Math.abs(dx) >= 20 && Math.abs(dx) > Math.abs(dy) * 1.2;
    if (!heldLongEnough || !isHorizontalSwipe) return;
    suppressClickRef.current = true;
    window.setTimeout(() => { suppressClickRef.current = false; }, 0);
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.bottom-nav button');
    const nav = sharedNavigation ?? navRef.current;
    if (!target || !nav?.contains(target)) return;
    const index = Array.from(nav.querySelectorAll('button')).indexOf(target);
    if (index < 0 || index >= destinations.length || index === swipe.startIndex) return;
    openDestination(destinations[index]);
  }

  const finishMenuSwipeRef = useRef(finishMenuSwipe);
  finishMenuSwipeRef.current = finishMenuSwipe;
  useEffect(() => {
    const handlePointerUp = event => finishMenuSwipeRef.current(event);
    const clearPointer = event => {
      if (swipeRef.current?.pointerId === event.pointerId) swipeRef.current = null;
    };
    document.addEventListener('pointerup', handlePointerUp, true);
    document.addEventListener('pointercancel', clearPointer, true);
    return () => {
      document.removeEventListener('pointerup', handlePointerUp, true);
      document.removeEventListener('pointercancel', clearPointer, true);
    };
  }, []);

  const navigationClass = `bottom-nav ${className}`.trim();
  const navigationName = localizedNavNames[language] || localizedNavNames.ko;
  useLayoutEffect(() => {
    if (!sharedNavigation) return;
    sharedNavigation.className = navigationClass;
    sharedNavigation.lang = language;
    sharedNavigation.translate = false;
    sharedNavigation.setAttribute('aria-label', navigationName);
  }, [sharedNavigation, navigationClass, language, navigationName]);

  const buttons = destinations.map(({ id, label: koreanLabel, icon, path }, index) => {
    const label = localizedNavLabels[language]?.[index] || koreanLabel;
    const selected = activePath === path.split('?')[0];
    return (
      <button key={id} type="button" onPointerDown={startMenuSwipe} className={selected ? 'active' : ''}
        aria-current={selected ? 'page' : undefined} onClick={event => {
          if (suppressClickRef.current) {
            event.preventDefault();
            return;
          }
          openDestination(destinations[index]);
        }}>
        <span key="icon"><BottomNavIcon name={icon} /></span>
        <small key="label">{label}</small>
      </button>
    );
  });

  if (sharedNavigation) return createPortal(buttons, sharedNavigation);

  return <>
    <nav ref={navRef} className={navigationClass} lang={language} translate="no" aria-label={navigationName}>
      {buttons}
    </nav>
    <AppExitBack />
  </>;
}

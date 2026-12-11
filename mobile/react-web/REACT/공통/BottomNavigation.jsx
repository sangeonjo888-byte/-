import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import BottomNavIcon from './BottomNavIcon.jsx';
import { clearNavigationDrafts } from '../../JS/공통/navigation.js';
import { useLanguage } from './i18n/language.js';

const localizedNavLabels = {
  en: ['Guide', 'Challenge', 'Home', 'Store', 'Map'],
  ko: ['도감', '챌린지', '홈', '편의점', '지도'],
  ja: ['図鑑', 'チャレンジ', 'ホーム', 'コンビニ', '地図'],
  'zh-CN': ['图鉴', '挑战', '首页', '便利店', '地图'],
  'zh-TW': ['圖鑑', '挑戰', '首頁', '便利商店', '地圖'],
  vi: ['Cẩm nang', 'Thử thách', 'Trang chủ', 'Cửa hàng', 'Bản đồ'],
  th: ['คู่มือ', 'ชาเลนจ์', 'หน้าแรก', 'ร้านสะดวกซื้อ', 'แผนที่'],
  id: ['Panduan', 'Tantangan', 'Beranda', 'Minimarket', 'Peta']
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
  { id: 'challenge', label: '챌린지', icon: 'challenge', path: '/challenge' },
  { id: 'home', label: '홈', icon: 'home', path: '/?return=home' },
  { id: 'store', label: '편의점', icon: 'store', path: '/store-combos' },
  { id: 'map', label: '지도', icon: 'map', path: '/map' }
];

export default function BottomNavigation({ className = '' }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const language = useLanguage();
  const navRef = useRef(null);
  const swipeRef = useRef(null);
  const suppressClickRef = useRef(false);
  const activePath = pathname.startsWith('/challenge')
      ? '/challenge'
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
    const button = event.target.closest('.bottom-nav button');
    if (!button || !event.currentTarget.contains(button)) return;
    swipeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startedAt: performance.now(),
      startIndex: Array.from(event.currentTarget.querySelectorAll('button')).indexOf(button),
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
    const nav = navRef.current;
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

  return (
    <nav
      ref={navRef}
      className={`bottom-nav ${className}`.trim()}
      aria-label={localizedNavNames[language] || localizedNavNames.ko}
      onPointerDown={startMenuSwipe}
    >
      {destinations.map(({ id, label: koreanLabel, icon, path }, index) => {
        const label = localizedNavLabels[language]?.[index] || koreanLabel;
        const selected = activePath === path.split('?')[0];
        return (
          <button key={id} type="button" className={selected ? 'active' : ''}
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
      })}
    </nav>
  );
}

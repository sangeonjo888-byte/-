import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import BottomNavIcon from './BottomNavIcon.jsx';
import { clearNavigationDrafts, navigateOrRefresh } from '../../JS/공통/navigation.js';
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
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const language = useLanguage();
  const pointerRef = useRef(null);
  const skipClickRef = useRef(false);
  const [pressedTab, setPressedTab] = useState(null);
  const activePath = pathname.startsWith('/encyclopedia') || pathname === '/food-encyclopedia'
    ? '/encyclopedia'
    : pathname;

  function openDestination(destination) {
    const targetPath = destination.path.split('?')[0];
    if (activePath === targetPath) {
      navigateOrRefresh(destination.path);
      return;
    }

    const currentIndex = destinations.findIndex(item => item.path.split('?')[0] === activePath);
    const targetIndex = destinations.indexOf(destination);
    const direction = targetIndex > currentIndex ? 'forward' : 'back';
    clearNavigationDrafts();
    sessionStorage.setItem('kfoodBottomNavSlide', JSON.stringify({
      pathname: targetPath,
      direction,
      expiresAt: Date.now() + 1500
    }));
    navigate(destination.path);
  }

  function handlePointerDown(event) {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const button = event.target.closest('.bottom-nav button[data-tab]');
    if (!button || !event.currentTarget.contains(button)) return;
    pointerRef.current = { pointerId: event.pointerId, tab: button.dataset.tab };
    setPressedTab(button.dataset.tab);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event) {
    const pointer = pointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    const button = document.elementFromPoint(event.clientX, event.clientY)?.closest('.bottom-nav button[data-tab]');
    if (button && event.currentTarget.contains(button)) {
      pointer.tab = button.dataset.tab;
      setPressedTab(pointer.tab);
    }
  }

  function handlePointerUp(event) {
    const pointer = pointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    const button = document.elementFromPoint(event.clientX, event.clientY)?.closest('.bottom-nav button[data-tab]');
    if (button && event.currentTarget.contains(button)) pointer.tab = button.dataset.tab;
    pointerRef.current = null;
    setPressedTab(null);
    const destination = destinations.find(item => item.id === pointer.tab);
    if (!destination) return;
    skipClickRef.current = true;
    openDestination(destination);
    window.setTimeout(() => { skipClickRef.current = false; }, 0);
  }

  function handlePointerCancel(event) {
    if (pointerRef.current?.pointerId !== event.pointerId) return;
    pointerRef.current = null;
    setPressedTab(null);
  }

  return (
    <nav
      className={`bottom-nav ${className}`.trim()}
      aria-label={localizedNavNames[language] || localizedNavNames.ko}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      {destinations.map(({ id, label: koreanLabel, icon, path }, index) => {
        const label = localizedNavLabels[language]?.[index] || koreanLabel;
        const selected = activePath === path.split('?')[0];
        const highlighted = pressedTab ? pressedTab === id : selected;
        return (
          <button key={icon} type="button" data-tab={id} className={highlighted ? 'active' : ''}
            aria-current={selected ? 'page' : undefined} onClick={() => {
              if (skipClickRef.current) {
                skipClickRef.current = false;
                return;
              }
              openDestination(destinations.find(item => item.path === path));
            }}>
            <span key="icon"><BottomNavIcon name={icon} /></span>
            <small key="label">{label}</small>
          </button>
        );
      })}
    </nav>
  );
}

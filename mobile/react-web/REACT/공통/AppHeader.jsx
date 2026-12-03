import { useDialogFocus } from '../../JS/공통/useDialogFocus.js';
import LanguageSelector from './i18n/LanguageSelector.jsx';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { foodCategories } from '../../JS/음식 도감/foodCatalog.js';
import FoodCategoryIcon from '../음식도감/FoodCategoryIcon.jsx';
import BrandTitle from './BrandTitle.jsx';
import { ProfileAvatar } from './ProfileIcon.jsx';
import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/app-header.css';
import '../../CSS/공통/category-menu.css';

export function DeviceStatusBar({ label }) {
  const [time, setTime] = useState('--:--');
  const language = useLanguage();

  useEffect(() => {
    function updateTime() {
      const formattedTime = new Intl.DateTimeFormat(language, {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      }).format(new Date());

      setTime(formattedTime.replace(/^0(?=\d:)/, ''));
    }

    updateTime();
    const timer = window.setInterval(updateTime, 30000);
    return () => window.clearInterval(timer);
  }, [language]);

  return (
    <div className="status-bar">
      <span key="device-time" aria-label="현재 기기 시간">{time}</span>
      {label && <span key="status-label" className="app-status-label">{label}</span>}
    </div>
  );
}

export default function AppHeader({
  onProfileClick,
  onBack,
  statusLabel,
  brandLabel = 'K-Food Lens',
  showBrand = true,
  showStatus = true,
  showProfile = true,
  showCategoryMenu: showCategoryMenuOverride
}) {
  const location = useLocation();
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [foodCategoriesOpen, setFoodCategoriesOpen] = useState(false);
  const language = useLanguage();
  const showCategoryMenu = showCategoryMenuOverride ?? location.pathname.startsWith('/store-combos');

  const menuRef = useDialogFocus(categoryMenuOpen, () => setCategoryMenuOpen(false));

  useEffect(() => {
    if (!onBack) return undefined;
    const handlePageBack = () => onBack();
    window.kfoodHandlePageBack = handlePageBack;
    return () => {
      if (window.kfoodHandlePageBack === handlePageBack) delete window.kfoodHandlePageBack;
    };
  }, [onBack]);

  return (
    <>
      {showStatus && <DeviceStatusBar key="app-header-status" label={statusLabel} />}
      <header key="app-header-main" className="topbar app-header">
        {showCategoryMenu && (
          <div key="app-header-actions" className="app-header-actions">
            <button
              className="category-menu-trigger"
              type="button"
              aria-label={categoryMenuOpen ? '음식 카테고리 메뉴 닫기' : '음식 카테고리 메뉴 열기'}
              aria-expanded={categoryMenuOpen}
              onClick={() => setCategoryMenuOpen(open => !open)}
            >
              <span className="category-menu-dots" aria-hidden="true">
                {Array.from({ length: 9 }, (_, index) => <i key={index} />)}
              </span>
            </button>
          </div>
        )}
        {showBrand && <span key="app-header-brand" className="brand app-header-brand" aria-label={brandLabel}>
          <BrandTitle>{brandLabel}</BrandTitle>
        </span>}
        {showProfile && <LanguageSelector key="app-header-language" />}
        {showProfile ? (
          <button
            key="app-header-profile"
            className="profile-button"
            type="button"
            aria-label="프로필 메뉴 열기 또는 닫기"
            onClick={onProfileClick}
          >
            <ProfileAvatar />
          </button>
        ) : (
          <span key="app-header-spacer" className="topbar-spacer" aria-hidden="true" />
        )}
      </header>
      {showCategoryMenu && (
        <>
          <button
            key="category-menu-backdrop"
            className={'category-menu-backdrop' + (categoryMenuOpen ? ' is-open' : '')}
            type="button"
            aria-label="카테고리 메뉴 닫기"
            onClick={() => setCategoryMenuOpen(false)}
            tabIndex={-1}
            aria-hidden={!categoryMenuOpen}
          />
          <aside
            key="category-menu-drawer"
            ref={menuRef}
            role="dialog"
            aria-modal={categoryMenuOpen || undefined}
            inert={!categoryMenuOpen}
            className={'category-menu-drawer' + (categoryMenuOpen ? ' is-open' : '')}
            aria-label="음식 카테고리 메뉴"
            aria-hidden={!categoryMenuOpen}
            onClick={event => {
              if (event.target === event.currentTarget) setCategoryMenuOpen(false);
            }}
          >
            <div className="category-menu-heading">
              <div><strong>전체 메뉴</strong><small>원하는 기능을 선택하세요</small></div>
            </div>
            <nav className="mega-menu-grid">
              <Link to="/?openSearch=1" onClick={() => setCategoryMenuOpen(false)}><span>음식찾기</span></Link>
              <Link to="/encyclopedia" onClick={() => setCategoryMenuOpen(false)}><span>음식 도감</span></Link>
              <button type="button" aria-expanded={foodCategoriesOpen} onClick={() => setFoodCategoriesOpen(open => !open)}>카테고리 <span aria-hidden="true">{foodCategoriesOpen ? '−' : '+'}</span></button>
              <Link to="/challenge" onClick={() => setCategoryMenuOpen(false)}><span>챌린지</span></Link>
              <Link to="/store-combos" onClick={() => setCategoryMenuOpen(false)}><span>편의점</span></Link>
              <Link to="/map" onClick={() => setCategoryMenuOpen(false)}><span>지도</span></Link>
              <Link to="/reviews" onClick={() => setCategoryMenuOpen(false)}><span>리뷰</span></Link>
            </nav>
            <div className={'mega-menu-categories' + (foodCategoriesOpen ? ' is-open' : '')} aria-hidden={!foodCategoriesOpen}>
              <nav className="category-menu-grid" aria-label="음식도감 카테고리">
                {foodCategories.map(({ icon, name, route }) => (
                  <Link key={route} to={'/encyclopedia/' + route} onClick={() => setCategoryMenuOpen(false)}>
                    <span><FoodCategoryIcon icon={icon} /></span><strong>{name}</strong>
                  </Link>
                ))}
              </nav>
            </div>
          </aside>
        </>
      )}
    </>
  );
}

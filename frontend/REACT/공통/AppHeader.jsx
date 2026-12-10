import { useDialogFocus } from '../../JS/공통/useDialogFocus.js';
import { useContext, useEffect, useState } from 'react';
import { CommonDesignContext } from './CommonDesignLayout.jsx';
import commonLogo from '../../assets/home-atlas/dishcovery-logo.svg';
import { Link, useLocation } from 'react-router-dom';
import { encyclopediaCategories } from '../../JS/음식 도감/foodCatalog.js';
import FoodCategoryIcon from '../음식도감/FoodCategoryIcon.jsx';
import BrandTitle from './BrandTitle.jsx';
import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/app-header.css';
import '../../CSS/공통/category-menu.css';

export function AppBackButton({ onBack }) {
  const language = useLanguage();
  return (
    <button className="app-back-button" type="button" aria-label={translate('뒤로 가기', language)} onClick={onBack}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m11 5-7 7 7 7M4 12h16" />
      </svg>
    </button>
  );
}

export default function AppHeader({
  onBack,
  showBack = Boolean(onBack),
  brandLabel = 'Dishcovery',
  brandContent,
  showCategoryMenu: showCategoryMenuOverride
}) {
  const location = useLocation();
  const commonDesign = useContext(CommonDesignContext);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [foodCategoriesOpen, setFoodCategoriesOpen] = useState(false);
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
      <header key="app-header-main" className="topbar app-header">
        <div className="app-device-safe-area" aria-hidden="true" />
        <div className="app-header-art" aria-hidden="true" />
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
        {onBack && showBack && <AppBackButton onBack={onBack} />}
        <span key="app-header-brand" className="brand app-header-brand" aria-label={brandLabel}>
          {brandContent ?? (commonDesign ? <img className="atlas-logo" src={commonLogo} alt="" /> : <BrandTitle>{brandLabel}</BrandTitle>)}
        </span>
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
              <div><strong>{translate('전체 메뉴', language)}</strong><small>{translate('원하는 기능을 선택하세요', language)}</small></div>
            </div>
            <nav className="mega-menu-grid">
              <Link to="/?openSearch=1" onClick={() => setCategoryMenuOpen(false)}><span>{translate('음식찾기', language)}</span></Link>
              <Link to="/encyclopedia" onClick={() => setCategoryMenuOpen(false)}><span>{translate('음식 도감', language)}</span></Link>
              <button type="button" aria-expanded={foodCategoriesOpen} onClick={() => setFoodCategoriesOpen(open => !open)}>{translate('카테고리', language)} <span aria-hidden="true">{foodCategoriesOpen ? '−' : '+'}</span></button>
              <Link to="/food-journal" onClick={() => setCategoryMenuOpen(false)}><span>{translate('음식 기록', language)}</span></Link>
              <Link to="/store-combos" onClick={() => setCategoryMenuOpen(false)}><span>{translate('편의점', language)}</span></Link>
              <Link to="/map" onClick={() => setCategoryMenuOpen(false)}><span>{translate('지도', language)}</span></Link>
              <Link to="/reviews" onClick={() => setCategoryMenuOpen(false)}><span>{translate('리뷰', language)}</span></Link>
            </nav>
            <div className={'mega-menu-categories' + (foodCategoriesOpen ? ' is-open' : '')} aria-hidden={!foodCategoriesOpen}>
              <nav className="category-menu-grid" aria-label="음식도감 카테고리">
                {encyclopediaCategories.map(({ icon, name, route }) => (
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

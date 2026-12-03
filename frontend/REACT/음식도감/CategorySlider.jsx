import { Link } from 'react-router-dom';
import { useLayoutEffect, useRef } from 'react';
import { foodCategories, getFoodCategoryLabel } from '../../JS/음식 도감/foodCatalog.js';
import '../../CSS/음식도감/category-slider.css';
import FoodCategoryIcon from './FoodCategoryIcon.jsx';
import { translate, useLanguage } from '../공통/i18n/language.js';

export default function CategorySlider({ activeCategory }) {
  const sliderRef = useRef(null);
  const language = useLanguage();

  useLayoutEffect(() => {
    const slider = sliderRef.current;
    const activeLink = slider?.querySelector('[aria-current="page"]');
    if (!slider || !activeLink) return;

    const main = slider.parentElement?.querySelector(':scope > main');
    if (main) main.scrollTop = 0;

    const sliderRect = slider.getBoundingClientRect();
    const activeRect = activeLink.getBoundingClientRect();
    const style = window.getComputedStyle(slider);
    const left = sliderRect.left + slider.clientLeft + (Number.parseFloat(style.paddingLeft) || 0);
    const right = sliderRect.left + slider.clientLeft + slider.clientWidth - (Number.parseFloat(style.paddingRight) || 0);
    if (activeRect.left < left) slider.scrollLeft += activeRect.left - left;
    else if (activeRect.right > right) slider.scrollLeft += activeRect.right - right;
  }, [activeCategory]);

  return (
    <nav
      ref={sliderRef}
      className="encyclopedia-category-slider"
      aria-label={translate('음식 도감 카테고리 바로가기', language)}
    >
      <div className="encyclopedia-category-track">
        {foodCategories.map(({ icon, route }) => (
          <Link
            className={activeCategory === route ? 'is-active' : ''}
            key={route}
            to={'/encyclopedia/' + route}
            aria-current={activeCategory === route ? 'page' : undefined}
            onClick={event => {
              if (activeCategory === route && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
                event.preventDefault();
                // 같은 탭을 다시 누르면 검색 상태를 유지하면서 목록 상단을 보여줍니다.
                const main = sliderRef.current?.parentElement?.querySelector(':scope > main');
                main?.scrollTo({ top: 0, behavior: 'instant' });
              }
            }}
          >
            <span className="category-slider-icon"><FoodCategoryIcon icon={icon} /></span>
            <strong>{getFoodCategoryLabel(route, language)}</strong>
          </Link>
        ))}
      </div>
    </nav>
  );
}

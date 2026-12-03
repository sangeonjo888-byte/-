import { Link } from 'react-router-dom';
import { useLayoutEffect, useRef } from 'react';
import { foodCategories } from '../../JS/음식 도감/foodCatalog.js';
import '../../CSS/음식도감/category-slider.css';
import FoodCategoryIcon from './FoodCategoryIcon.jsx';

export default function CategorySlider({ activeCategory }) {
  const sliderRef = useRef(null);

  useLayoutEffect(() => {
    const slider = sliderRef.current;
    const activeLink = slider?.querySelector('[aria-current="page"]');
    if (!slider || !activeLink) return;

    const main = slider.parentElement?.querySelector(':scope > main');
    if (main) main.scrollTop = 0;

    const sliderRect = slider.getBoundingClientRect();
    const activeRect = activeLink.getBoundingClientRect();
    const paddingLeft = Number.parseFloat(window.getComputedStyle(slider).paddingLeft) || 0;
    const activeLeft = activeRect.left - sliderRect.left + slider.scrollLeft - slider.clientLeft;
    slider.scrollLeft = Math.max(0, activeLeft - paddingLeft);
  }, [activeCategory]);

  return (
    <nav
      ref={sliderRef}
      className={`encyclopedia-category-slider${activeCategory === 'rice' ? ' is-rice-active' : ''}`}
      aria-label="음식 도감 카테고리 바로가기"
    >
      <div className="encyclopedia-category-track">
        {foodCategories.map(({ icon, name, route }) => (
          <Link
            className={activeCategory === route ? 'is-active' : ''}
            key={route}
            to={'/encyclopedia/' + route}
            aria-current={activeCategory === route ? 'page' : undefined}
          >
            <span className="category-slider-icon"><FoodCategoryIcon icon={icon} /></span>
            <strong>{name}</strong>
          </Link>
        ))}
      </div>
    </nav>
  );
}

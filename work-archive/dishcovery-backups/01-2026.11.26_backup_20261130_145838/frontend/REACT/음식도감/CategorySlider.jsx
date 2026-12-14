import { Link } from 'react-router-dom';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { foodCategories } from '../../JS/음식 도감/foodCatalog.js';
import { useLanguage, translate } from '../공통/i18n/language.js';
import '../../CSS/음식도감/category-slider.css';

export default function CategorySlider({ activeCategory }) {
  const sliderRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const language = useLanguage();

  function updateScrollEdges() {
    const slider = sliderRef.current;
    if (!slider) return;
    const maxScroll = Math.max(0, slider.scrollWidth - slider.clientWidth);
    setCanScrollLeft(slider.scrollLeft > 1);
    setCanScrollRight(slider.scrollLeft < maxScroll - 1);
  }

  function moveCategories(direction) {
    const slider = sliderRef.current;
    if (!slider) return;
    slider.scrollBy({
      left: direction * Math.max(120, slider.clientWidth * 0.72),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    });
  }

  useEffect(() => {
    const slider = sliderRef.current;
    if (!slider) return undefined;
    updateScrollEdges();
    slider.addEventListener('scroll', updateScrollEdges, { passive: true });
    window.addEventListener('resize', updateScrollEdges);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateScrollEdges);
    observer?.observe(slider);
    if (slider.firstElementChild) observer?.observe(slider.firstElementChild);
    return () => {
      slider.removeEventListener('scroll', updateScrollEdges);
      window.removeEventListener('resize', updateScrollEdges);
      observer?.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    const slider = sliderRef.current;
    const activeLink = slider?.querySelector('[aria-current="page"]');
    if (!slider || !activeLink) return;

    const sliderRect = slider.getBoundingClientRect();
    const activeRect = activeLink.getBoundingClientRect();
    const paddingLeft = Number.parseFloat(window.getComputedStyle(slider).paddingLeft) || 0;
    const activeLeft = activeRect.left - sliderRect.left + slider.scrollLeft - slider.clientLeft;
    slider.scrollLeft = Math.max(0, activeLeft - paddingLeft);
    updateScrollEdges();
  }, [activeCategory]);

  return (
    <div className="encyclopedia-category-slider-shell">
      <button type="button" className="encyclopedia-category-arrow is-left"
        aria-label={translate('이전 카테고리', language)}
        disabled={!canScrollLeft} onClick={() => moveCategories(-1)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
      </button>
      <nav ref={sliderRef} className="encyclopedia-category-slider" aria-label="음식 도감 카테고리 바로가기">
        <div className="encyclopedia-category-track">
          {foodCategories.map(({ icon, homeIcon, name, route }) => (
            <Link
              className={activeCategory === route ? 'is-active' : ''}
              key={route}
              to={'/encyclopedia/' + route}
              aria-current={activeCategory === route ? 'page' : undefined}
            >
              <span aria-hidden="true">{homeIcon || icon}</span>
              <strong>{name}</strong>
            </Link>
          ))}
        </div>
      </nav>
      <button type="button" className="encyclopedia-category-arrow is-right"
        aria-label={translate('다음 카테고리', language)}
        disabled={!canScrollRight} onClick={() => moveCategories(1)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
      </button>
    </div>
  );
}

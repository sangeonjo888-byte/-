import { useEffect, useState } from 'react';

export default function FloatingScrollButton() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    function getScrollTargets() {
      return [
        window,
        document.scrollingElement,
        ...document.querySelectorAll('.app-shell, .app-shell main')
      ].filter(Boolean);
    }

    function updateVisibility() {
      const hasScrolled = getScrollTargets().some(target => (
        (target === window ? window.scrollY : target.scrollTop) > 80
      ));
      setIsVisible(hasScrolled);
    }

    window.addEventListener('scroll', updateVisibility, { passive: true });
    document.addEventListener('scroll', updateVisibility, true);
    updateVisibility();

    return () => {
      window.removeEventListener('scroll', updateVisibility);
      document.removeEventListener('scroll', updateVisibility, true);
    };
  }, []);

  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });

    document.querySelectorAll('.app-shell, .app-shell main').forEach(target => {
      if (target.scrollTop > 0) {
        target.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  return (
    <div
      className={'floating-scroll-controls' + (isVisible ? ' is-visible' : '')}
      aria-label="화면 위로 이동"
      aria-hidden={!isVisible}
    >
      <button type="button" aria-label="화면 맨 위로 이동" onClick={scrollToTop} tabIndex={isVisible ? 0 : -1}>
        ↑
      </button>
    </div>
  );
}

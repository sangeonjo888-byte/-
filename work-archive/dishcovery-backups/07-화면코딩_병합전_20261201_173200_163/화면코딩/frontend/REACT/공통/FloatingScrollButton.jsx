import { useEffect, useRef, useState } from 'react';

function getPageScrollTargets(controls) {
  const shell = controls?.closest('.app-shell');
  return [
    shell?.querySelector(':scope > main'),
    shell,
    document.scrollingElement
  ].filter(Boolean);
}

export default function FloatingScrollButton() {
  const controlsRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    function updateVisibility() {
      setIsVisible(getPageScrollTargets(controlsRef.current).some(target => target.scrollTop > 0));
    }

    window.addEventListener('scroll', updateVisibility, { capture: true, passive: true });
    updateVisibility();

    return () => {
      window.removeEventListener('scroll', updateVisibility, true);
    };
  }, []);

  function scrollToTop() {
    getPageScrollTargets(controlsRef.current).forEach(target => {
      if (target.scrollTop > 0) {
        target.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  return (
    <div
      ref={controlsRef}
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

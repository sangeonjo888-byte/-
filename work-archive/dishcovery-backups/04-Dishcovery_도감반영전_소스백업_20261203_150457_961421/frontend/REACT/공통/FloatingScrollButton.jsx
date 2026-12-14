import { useEffect, useRef, useState } from 'react';

function getPageScrollTargets(controls, scrollTarget) {
  if (scrollTarget) return [scrollTarget];
  const shell = controls?.closest('.app-shell');
  return [
    shell?.querySelector(':scope > main'),
    shell,
    document.scrollingElement
  ].filter(Boolean);
}

export default function FloatingScrollButton({ scrollTargetRef } = {}) {
  const controlsRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    function updateVisibility() {
      setIsVisible(getPageScrollTargets(controlsRef.current, scrollTargetRef?.current).some(target => target.scrollTop > 0));
    }

    window.addEventListener('scroll', updateVisibility, { capture: true, passive: true });
    updateVisibility();

    return () => {
      window.removeEventListener('scroll', updateVisibility, true);
    };
  }, [scrollTargetRef]);

  function scrollToTop() {
    getPageScrollTargets(controlsRef.current, scrollTargetRef?.current).forEach(target => {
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
        <svg className="floating-scroll-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none">
          <path d="M12 20V5M6 11l6-6 6 6" stroke="#796d5b" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

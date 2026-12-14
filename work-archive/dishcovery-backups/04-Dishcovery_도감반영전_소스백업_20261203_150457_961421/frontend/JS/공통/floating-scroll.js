(function () {
  const appShell = document.querySelector('.app-shell');
  if (!appShell) return;

  const controls = document.querySelector('#scrollControls') || document.createElement('div');
  controls.id = 'scrollControls';
  controls.className = 'floating-scroll-controls';
  controls.setAttribute('aria-label', '화면 위로 이동');
  controls.innerHTML = '<button type="button" id="scrollUp" aria-label="화면 맨 위로 이동" tabindex="-1">↑</button>';
  appShell.append(controls);

  const homeScreen = document.querySelector('#homeScreen');
  const scrollTargets = () => [
    document.scrollingElement,
    ...document.querySelectorAll('.app-shell, .app-shell main')
  ].filter(Boolean);

  function updateVisibility() {
    const homeIsVisible = !homeScreen || !homeScreen.hidden;
    const hasScrolled = Math.max(
      window.scrollY,
      ...scrollTargets().map(target => target.scrollTop)
    ) > 80;
    const isVisible = homeIsVisible && hasScrolled;

    controls.classList.toggle('is-visible', isVisible);
    controls.setAttribute('aria-hidden', String(!isVisible));
    controls.querySelector('button').tabIndex = isVisible ? 0 : -1;
  }

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    scrollTargets().forEach(target => {
      if (target.scrollTop > 0) target.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  controls.querySelector('button').addEventListener('click', scrollToTop);
  window.addEventListener('scroll', updateVisibility, { passive: true });
  document.addEventListener('scroll', updateVisibility, true);
  updateVisibility();
})();

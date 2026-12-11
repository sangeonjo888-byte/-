import { useEffect, useRef } from 'react';
import { setLanguage, useLanguage } from './language.js';
import { nativeNames } from './locales.js';
import LanguageFlag from './LanguageFlag.jsx';
import './language.css';

export default function LanguageSelector({ showCurrentLanguage = false }) {
  const language = useLanguage();
  const menu = useRef(null);
  useEffect(() => {
    const details = menu.current;
    function closeWithEscape(event) {
      if (event.key !== 'Escape' || !details.open) return;
      event.preventDefault();
      event.stopPropagation();
      details.open = false;
      details.querySelector('summary')?.focus({ preventScroll: true });
    }
    const closeMenu = event => {
      if (!details.contains(event.target)) details.open = false;
    };
    document.addEventListener('pointerdown', closeMenu);
    details.addEventListener('keydown', closeWithEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      details.removeEventListener('keydown', closeWithEscape);
    };
  }, []);
  return (
    <details className="header-language-menu" ref={menu}>
      <summary key="language-current" aria-label="언어 선택" title={nativeNames[language]}>
        <span className="language-flag-icon"><LanguageFlag code={language} /></span>
        {showCurrentLanguage && (
          <>
            <span className="sidebar-language-name" lang={language} translate="no">{nativeNames[language]}</span>
            <span className="sidebar-language-chevron" aria-hidden="true" />
          </>
        )}
      </summary>
      <div key="language-options" className="language-options" role="group" aria-label="언어 선택">
        {Object.entries(nativeNames).map(([code, label]) => (
          <button key={code} type="button" aria-label={label} aria-pressed={language === code}
            onClick={() => { setLanguage(code); menu.current.open = false; }}>
            <span key="flag" className="language-flag-icon"><LanguageFlag code={code} /></span>
            <span key="name" lang={code} translate="no">{label}</span>
            {language === code && <span key="selected" className="language-selected-mark" aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
    </details>
  );
}

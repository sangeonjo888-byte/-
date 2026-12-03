import { useEffect, useRef } from 'react';
import { setLanguage, useLanguage } from './language.js';
import { nativeNames } from './locales.js';
import LanguageFlag from './LanguageFlag.jsx';
import './language.css';

export default function LanguageSelector() {
  const language = useLanguage();
  const menu = useRef(null);
  useEffect(() => {
    const closeMenu = event => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && menu.current?.contains(event.target)) return;
      if (menu.current) menu.current.open = false;
    };
    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', closeMenu);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      document.removeEventListener('keydown', closeMenu);
    };
  }, []);
  return (
    <details className="header-language-menu" ref={menu}>
      <summary key="language-current" aria-label="언어 선택" title={nativeNames[language]}>
        <span className="language-flag-icon"><LanguageFlag code={language} /></span>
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

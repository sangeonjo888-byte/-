import { useLayoutEffect, useId, useRef } from 'react';
import { setLanguage, useLanguage } from './language.js';
import { nativeNames } from './locales.js';
import LanguageFlag from './LanguageFlag.jsx';
import './language.css';

export const languageCodes = { en: 'EN', ko: 'KO', ja: 'JA', 'zh-CN': 'CN', 'zh-TW': 'TW', vi: 'VI', th: 'TH', id: 'ID' };

export function GlobeIcon() {
  return <svg className="language-globe" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <ellipse cx="12" cy="12" rx="4" ry="9" />
    <path d="M3.7 8.5h16.6M3.7 15.5h16.6" />
  </svg>;
}

export default function LanguageSelector({ open, id, onClose, onSelect }) {
  const language = useLanguage();
  const dialogRef = useRef(null);
  const titleId = useId();

  useLayoutEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    function keepModalKeys(event) {
      if (event.key === 'Escape' || event.key === 'Tab') event.stopPropagation();
    }
    // Keep the nested modal's keys from reaching the sidebar's DOM focus handler.
    dialog.addEventListener('keydown', keepModalKeys);
    dialog.showModal();
    return () => {
      dialog.removeEventListener('keydown', keepModalKeys);
      dialog.close();
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      id={id}
      className="sidebar-language-dialog"
      aria-labelledby={titleId}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={event => event.stopPropagation()}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="language-options">
        <div className="language-options-heading">
          <h2 id={titleId}><GlobeIcon />언어 선택</h2>
          <button type="button" className="language-options-close" aria-label="닫기"
            onClick={onClose}>×</button>
        </div>
        {Object.entries(nativeNames).map(([code, label]) => (
          <button key={code} type="button" className="language-choice" aria-pressed={language === code}
            onClick={() => {
              onSelect();
              if (code !== language) setLanguage(code);
            }}>
            <span key="flag" className="language-flag-icon"><LanguageFlag code={code} /></span>
            <span key="name" lang={code} translate="no">{label}</span>
            <span key="selected" className="language-selected-mark" aria-hidden="true">✓</span>
          </button>
        ))}
      </div>
    </dialog>
  );
}

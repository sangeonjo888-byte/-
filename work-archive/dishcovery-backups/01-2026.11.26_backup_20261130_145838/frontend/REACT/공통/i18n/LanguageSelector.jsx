import { createElement, useEffect, useRef } from 'react';
import { setLanguage, translate, useLanguage } from './language.js';
import LanguageFlag from './LanguageFlag.jsx';
import './language.css';

// Keep these names in their own writing systems. They are intentionally not
// passed through the app's automatic JSX translation wrapper.
const LANGUAGE_OPTIONS = [
  { code: 'en', name: 'English' },
  { code: 'ko', name: '한국어' },
  { code: 'ja', name: '日本語' },
  { code: 'zh-CN', name: '简体中文' },
  { code: 'zh-TW', name: '繁體中文' },
  { code: 'vi', name: 'Tiếng Việt' },
  { code: 'th', name: 'ไทย' },
  { code: 'id', name: 'Bahasa Indonesia' },
];
const LANGUAGE_CODES = {
  en: 'EN', ko: 'KO', ja: 'JP', 'zh-CN': 'CN', 'zh-TW': 'TW', vi: 'VI', th: 'TH', id: 'ID',
};

const globeIcon = createElement('svg', {
  className: 'header-language-globe',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
},
createElement('circle', { cx: 12, cy: 12, r: 9 }),
createElement('path', { d: 'M3 12h18M12 3c2.2 2.4 3.3 5.4 3.3 9S14.2 19.6 12 21c-2.2-1.4-3.3-5.4-3.3-9S9.8 4.4 12 3' }));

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

  const flag = code => createElement('span', { className: 'language-flag-icon' },
    createElement(LanguageFlag, { code }));
  const options = LANGUAGE_OPTIONS.map(({ code, name }) => createElement('button', {
    key: code,
    type: 'button',
    'aria-label': name,
    'aria-pressed': language === code,
    onClick: () => {
      setLanguage(code);
      if (menu.current) menu.current.open = false;
    },
  },
  flag(code),
  createElement('span', { lang: code }, name),
  language === code && createElement('span', {
    className: 'language-selected-mark',
    'aria-hidden': 'true',
  }, '✓')));

  return createElement('details', { className: 'header-language-menu', ref: menu },
    createElement('summary', {
      'aria-label': translate('언어 선택', language),
      title: LANGUAGE_OPTIONS.find(item => item.code === language)?.name,
    },
    globeIcon,
    createElement('span', { className: 'header-language-code', 'aria-hidden': 'true' }, LANGUAGE_CODES[language] || 'EN'),
    ),
    createElement('div', {
      className: 'language-options',
      role: 'group',
      'aria-label': translate('언어 선택', language),
    }, options));
}

import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '../CSS/공통/styles.css';
import App from './App.jsx';
import { restoreNativeSession } from '../JS/공통/nativeApp.js';
import { LanguageProvider } from './공통/i18n/language.js';
import '../CSS/공통/page-consistency.css';
import '../CSS/공통/home-page-unification.css';
import '../CSS/공통/feature-frame-position.css';
import '../CSS/공통/logo-plaque.css';
import '../CSS/공통/banner-text.css';
import '../CSS/공통/wood-door-frame.css';
import '../CSS/공통/typography-fonts.css';
import '../CSS/공통/typography.css';
import '../CSS/공통/mobile-layout.css';
import '../CSS/공통/fixed-page-backgrounds.css';
import '../CSS/공통/responsive-layout.css';

void restoreNativeSession().finally(() => ReactDOM.createRoot(document.querySelector('#root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </BrowserRouter>
  </React.StrictMode>
));

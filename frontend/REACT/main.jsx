import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import '../CSS/공통/styles.css';
import App from './App.jsx';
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
import '../CSS/로딩_시작_홈/guide-home.css';
import '../CSS/공통/light-menu-pages.css';
import '../CSS/로딩_시작_홈/home-atlas.css';
import '../CSS/로딩_시작_홈/home-search.css';

const router = createBrowserRouter([{
  path: '*',
  element: <LanguageProvider><App /></LanguageProvider>
}]);

ReactDOM.createRoot(document.querySelector('#root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);


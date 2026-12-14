import { createElement, useEffect, useSyncExternalStore } from 'react';
import { jsx as reactJsx, jsxs as reactJsxs } from 'react/jsx-runtime';
import { messages } from './messages.js';
import { nativeNames, sharedTranslation } from './locales.js';
import { requestTranslation } from './translationRequestQueue.js';

const supported = new Set(Object.keys(nativeNames));
const eventName = 'kfood-language-change';
const translationEventName = 'kfood-translations-ready';
const storageKey = 'kfoodLanguage';
const defaultLanguage = 'en';
let currentLanguage = defaultLanguage;
const generatedTranslations = new Map();
const generatedStaticTranslations = new Map();
const pendingTranslations = new Map();
const retryAfter = new Map();
const scheduledLanguages = new Set();
let localeRevision = 0;
let scrollInteractionRevision = 0;
const localeLoaders = {
  'zh-CN': () => import('./generated/zh_cn.js'),
  'zh-TW': () => import('./generated/zh_tw.js'),
  vi: () => import('./generated/vi.js'),
  th: () => import('./generated/th.js'),
  id: () => import('./generated/id.js')
};
const loadedLocales = new Set();
const loadingLocales = new Map();
const messageKeys = Object.keys(messages).map(key => key.trim().replace(/\s+/gu, ' '));
const languageFonts = {
  en: ['Noto Sans', 'English'],
  ko: ['Noto Sans KR', '한국어'],
  ja: ['Noto Sans JP', '日本語'],
  'zh-CN': ['Noto Sans SC', '简体中文'],
  'zh-TW': ['Noto Sans TC', '繁體中文'],
  vi: ['Noto Sans', 'Tiếng Việt'],
  th: ['Noto Sans Thai', 'ภาษาไทย'],
  id: ['Noto Sans', 'Bahasa Indonesia']
};
let languageSelectionRevision = 0;
try {
  const stored = localStorage.getItem(storageKey);
  if (supported.has(stored)) currentLanguage = stored;
  document.documentElement.lang = currentLanguage;
} catch { /* Keep the default language when storage is unavailable. */ }

export function readLanguage() { return currentLanguage; }

function readLanguageRevision() {
  return `${currentLanguage}:${generatedTranslations.size + generatedStaticTranslations.size}:${localeRevision}`;
}

function readNoTranslationRevision() { return 0; }

function subscribeTranslations(listener) {
  window.addEventListener(translationEventName, listener);
  return () => window.removeEventListener(translationEventName, listener);
}

function subscribeNothing() { return () => {}; }

function captureScrollPositions() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  const containers = Array.from(document.querySelectorAll(
    '.app-shell > main, .app-shell > .app-screen:not(.loading-screen), .app-shell > .guest-screen, .app-shell > .auth-screen:not([hidden])'
  ));
  return {
    windowLeft: window.scrollX,
    windowTop: window.scrollY,
    interactionRevision: scrollInteractionRevision,
    containers: containers.map(element => ({
      element,
      left: element.scrollLeft,
      top: element.scrollTop
    }))
  };
}

function restoreScrollPositions(snapshot) {
  if (!snapshot || typeof window === 'undefined') return;
  const restore = () => {
    // Do not undo a scroll the user intentionally made while a font/translation loaded.
    if (snapshot.interactionRevision !== scrollInteractionRevision) return;
    snapshot.containers.forEach(({ element, left, top }) => {
      if (element.isConnected && (element.scrollLeft !== left || element.scrollTop !== top)) {
        element.scrollTo({ left, top, behavior: 'instant' });
      }
    });
    if (window.scrollX !== snapshot.windowLeft || window.scrollY !== snapshot.windowTop) {
      window.scrollTo({ left: snapshot.windowLeft, top: snapshot.windowTop, behavior: 'instant' });
    }
  };
  window.requestAnimationFrame(() => window.requestAnimationFrame(restore));
}

if (typeof window !== 'undefined') {
  for (const eventName of ['wheel', 'touchmove', 'pointerdown']) {
    window.addEventListener(eventName, () => { scrollInteractionRevision += 1; }, { passive: true });
  }
  window.addEventListener('keydown', event => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) {
      scrollInteractionRevision += 1;
    }
  });
  window.addEventListener(translationEventName, event => {
    // Ignore a slow response for the previous locale after the user has switched again.
    if (event.detail?.language !== currentLanguage) return;
    restoreScrollPositions(captureScrollPositions());
  });
}

function ensureLocaleLoaded(language) {
  const loader = localeLoaders[language];
  if (!loader || loadedLocales.has(language)) return Promise.resolve();
  if (loadingLocales.has(language)) return loadingLocales.get(language);
  const loading = loader().then(({ localeRows }) => {
    localeRows.forEach(([index, value]) => {
      const key = messageKeys[index];
      if (key && typeof value === 'string' && value.trim()) {
        generatedStaticTranslations.set(JSON.stringify([language, key]), value);
      }
    });
  }).catch(() => {
    // Existing locale rows and the localization API remain as fallbacks.
  }).finally(() => {
    loadedLocales.add(language);
    loadingLocales.delete(language);
    localeRevision += 1;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(translationEventName, { detail: { language } }));
    }
  });
  loadingLocales.set(language, loading);
  return loading;
}

export function setLanguage(value) {
  if (!supported.has(value)) return;
  const revision = ++languageSelectionRevision;
  const applyLanguage = () => {
    if (revision !== languageSelectionRevision) return;
    const scrollPositions = captureScrollPositions();
    currentLanguage = value;
    document.documentElement.lang = value;
    try { localStorage.setItem(storageKey, value); } catch { /* Apply the current tab selection anyway. */ }
    window.dispatchEvent(new Event(eventName));
    restoreScrollPositions(scrollPositions);
    ensureLocaleLoaded(value);
  };
  const [font, sample] = languageFonts[value] || languageFonts.en;
  const fontSpec = `14px "${font}"`;
  if (!document.fonts?.check(fontSpec, sample)) {
    const fontReady = document.fonts?.load(fontSpec, sample) || Promise.resolve();
    fontReady.catch(() => {}).then(applyLanguage);
    return;
  }
  applyLanguage();
}

function subscribeLanguage(listener) {
  function syncStorage(event) {
    if (event.key !== storageKey && event.key !== null) return;
    const scrollPositions = captureScrollPositions();
    currentLanguage = supported.has(event.newValue) ? event.newValue : defaultLanguage;
    document.documentElement.lang = currentLanguage;
    listener();
    restoreScrollPositions(scrollPositions);
  }
  window.addEventListener(eventName, listener);
  window.addEventListener('storage', syncStorage);
  return () => {
    window.removeEventListener(eventName, listener);
    window.removeEventListener('storage', syncStorage);
  };
}

export function useLanguage() {
  useSyncExternalStore(subscribeLanguage, readLanguage, () => defaultLanguage);
  return currentLanguage;
}

export function useLocalizedLanguage(enabled = true) {
  useSyncExternalStore(
    enabled ? subscribeLanguage : subscribeNothing,
    readLanguage,
    () => defaultLanguage
  );
  return currentLanguage;
}

// Only text-bearing JSX elements subscribe to late translation batches. This
// prevents every structural element from rerendering for each API response.
export function useTranslationRevision(enabled = true) {
  useSyncExternalStore(
    enabled ? subscribeTranslations : subscribeNothing,
    enabled ? readLanguageRevision : readNoTranslationRevision,
    enabled ? () => `${defaultLanguage}:0` : readNoTranslationRevision
  );
}

function queueTranslation(key, language) {
  if (localeLoaders[language] && !loadedLocales.has(language)) {
    ensureLocaleLoaded(language);
    return;
  }
  const hasKorean = /[가-힣]/u.test(key);
  const hasEnglishText = /[A-Za-z]/.test(key) && (key.length > 3 || /\s/.test(key));
  if (typeof window === 'undefined' || (!hasKorean && (language === 'en' || !hasEnglishText))) return;
  if (/^K-Food Lens$/iu.test(key)) return;
  const cacheKey = JSON.stringify([language, key]);
  if (generatedTranslations.has(cacheKey) || pendingTranslations.has(cacheKey)) return;
  if ((retryAfter.get(cacheKey) || 0) > Date.now()) return;
  pendingTranslations.set(cacheKey, { key, language });
  if (scheduledLanguages.has(language)) return;
  scheduledLanguages.add(language);

  window.setTimeout(() => {
    async function translateBatch(batch) {
      try {
        const result = await requestTranslation(async () => {
          const response = await fetch('/api/localization', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept-Language': language },
            body: JSON.stringify({ language, texts: batch.map(([, item]) => item.key) }),
            signal: AbortSignal.timeout(210000)
          });
          if (!response.ok) {
            const error = new Error('Translation request failed');
            error.status = response.status;
            const retryAfter = Number(response.headers.get('Retry-After'));
            if (Number.isFinite(retryAfter) && retryAfter > 0) error.retryAfterMs = retryAfter * 1000;
            throw error;
          }
          return response.json();
        });
        if (!Array.isArray(result.translations) || result.translations.length !== batch.length) {
          const error = new Error('Invalid translation response');
          error.recoverableBatch = true;
          throw error;
        }

        batch.forEach(([id], index) => {
          const translation = result.translations[index];
          if (typeof translation !== 'string' || !translation.trim()) {
            const error = new Error('Empty translation');
            error.recoverableBatch = true;
            throw error;
          }
          generatedTranslations.set(id, translation.trim());
          pendingTranslations.delete(id);
        });
        window.dispatchEvent(new CustomEvent(translationEventName, { detail: { language } }));
        return true;
      } catch (error) {
        // Split only requests rejected for size/content validation or malformed
        // model output. A server/network failure must not fan out into many
        // duplicate requests for the same untranslated UI strings.
        if (batch.length > 1 && (error?.status === 422 || error?.recoverableBatch)) {
          const middle = Math.ceil(batch.length / 2);
          const firstSucceeded = await translateBatch(batch.slice(0, middle));
          const secondSucceeded = await translateBatch(batch.slice(middle));
          return firstSucceeded && secondSucceeded;
        }

        for (const [id] of batch) {
          pendingTranslations.delete(id);
          retryAfter.set(id, Date.now() + Math.max(30000, error?.retryAfterMs || 0));
        }
        return false;
      }
    }

    async function generateBatch() {
      try {
        while (true) {
          const batch = [...pendingTranslations.entries()]
            .filter(([, item]) => item.language === language)
            .slice(0, 24);
          if (!batch.length) break;
          await translateBatch(batch);
        }
      } catch {
        for (const [id, item] of pendingTranslations) {
          if (item.language !== language) continue;
          pendingTranslations.delete(id);
          retryAfter.set(id, Date.now() + 30000);
        }
      } finally {
        scheduledLanguages.delete(language);
      }
    }

    generateBatch();
  }, 0);
}

export function LanguageProvider({ children }) {
  const language = useLanguage();
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  return children;
}

export function translate(value, language = readLanguage()) {
  if (typeof value !== 'string' || language === 'ko') return value;
  const key = value.trim().replace(/\s+/g, ' ');
  const entry = Object.hasOwn(messages, key) ? messages[key] : undefined;
  const english = Array.isArray(entry) ? entry[0] : typeof entry === 'string' ? entry : undefined;
  const japanese = Array.isArray(entry) ? entry[1] : undefined;
  const formatNumber = number => new Intl.NumberFormat(language).format(Number(number));
  const shared = sharedTranslation(key, english || key, language);
  const localGenerated = generatedStaticTranslations.get(JSON.stringify([language, key]));
  const generated = generatedTranslations.get(JSON.stringify([language, key]));
  const result = shared || localGenerated || generated || (language === 'ja' ? japanese : language === 'en' ? english : undefined);
  if (result) return value.replace(value.trim(), () => result);
  const serverError = key.match(/^서버 요청에 실패했습니다\. \((\d+)\)$/u);
  if (serverError) return translate('서버 요청에 실패했습니다.', language) + ' (' + serverError[1] + ')';
  if (language !== 'ko') queueTranslation(key, language);
  const comingSoon = key.match(/^(.+) 화면은 다음 단계에서 만들게요\.$/u);
  if (comingSoon && language === 'en') return translate(comingSoon[1], language) + ' is coming soon.';
  if (language === 'en') {
    const regionFood = key.match(/^(.+)의 음식을 둘러보세요\.$/u);
    if (regionFood) return 'Explore food in ' + translate(regionFood[1], language) + '.';
    const visit = key.match(/^(.+) 방문 기록 작성하기$/u);
    if (visit) return 'Write a visit record for ' + translate(visit[1], language);
    const visitList = key.match(/^(.+) 나의 방문 기록$/u);
    if (visitList) return 'My visit records · ' + translate(visitList[1], language);
    const recent = key.match(/^최근 방문 · (.+)$/u);
    if (recent) return 'Latest visit · ' + recent[1];
    const countList = key.match(/^전체 (\d+)개 · 최신순$/u);
    if (countList) return 'Total ' + formatNumber(countList[1]) + ' · Newest first';
    const detail = key.match(/^(.+) 음식 도감 상세 보기$/u);
    if (detail) return 'View food details · ' + detail[1];
  }
  const candidate = key.match(/^후보 (\d+)$/u);
  if (candidate) return translate('후보', language) + ' ' + formatNumber(candidate[1]);
  const count = key.match(/^(\d+)개$/u);
  if (count) return formatNumber(count[1]);
  const category = key.match(/^(.+) 음식 목록$/u);
  if (category) return translate(category[1], language) + ' · ' + translate('음식 목록', language);
  const rating = key.match(/^(?:별점 )?(\d+(?:\.\d+)?)점$/u);
  if (rating) return formatNumber(rating[1]) + ' / ' + formatNumber(5);
  const suffix = key.match(/^(.+) 검색 결과$/u);
  if (suffix) return translate('검색 결과', language) + ' · ' + suffix[1];
  const brand = key.match(/^(CU|GS25) 꿀조합$/u);
  if (brand) return brand[1] + ' · ' + translate('편의점 꿀조합', language);
  const prefix = key.match(/^([^가-힣\w]+)\s*(.+)$/u);
  if (prefix) {
    const remainder = translate(prefix[2], language);
    if (remainder !== prefix[2]) return prefix[1] + ' ' + remainder;
  }
  return value;
}

// Keep translated elements React-owned so language changes preserve local UI state.
export function LocalizedElement({ tag, originalProps, staticChildren = false }) {
  const props = { ...originalProps };
  const containsString = child => typeof child === 'string'
    || (Array.isArray(child) && child.some(containsString));
  const hasTranslatableContent = props.translate !== 'no' && (
    (props.children !== undefined && !['textarea', 'script', 'style'].includes(tag) && containsString(props.children))
    || ['placeholder', 'title', 'aria-label', 'alt'].some(name => typeof props[name] === 'string' && props[name].length > 0)
  );
  const language = useLocalizedLanguage(hasTranslatableContent);
  useTranslationRevision(hasTranslatableContent);
  if (props.translate !== 'no') {
    for (const name of ['placeholder', 'title', 'aria-label', 'alt']) {
      if (props[name]) props[name] = translate(props[name], language);
    }
    const translateChild = child => typeof child === 'string' ? translate(child, language)
      : Array.isArray(child) ? child.map(translateChild) : child;
    if (props.children !== undefined && !['textarea', 'script', 'style'].includes(tag)) {
      props.children = translateChild(props.children);
    }
  }
  if (Array.isArray(props.children) && staticChildren) return reactJsxs(tag, props);
  if (Array.isArray(props.children)) return createElement(tag, props);
  return reactJsx(tag, props);
}

ensureLocaleLoaded(currentLanguage);

import { readLanguage } from '../../REACT/공통/i18n/language.js';
import collectedBibimbap from '../../assets/start-foods/collected-386.png';
import collectedGopchang from '../../assets/start-foods/collected-124.png';
import collectedBraisedChicken from '../../assets/start-foods/collected-179.png';
import collectedKimchi from '../../assets/start-foods/collected-264.png';
import collectedBraisedRibs from '../../assets/start-foods/collected-3.jpg';
import collectedGrilledRibs from '../../assets/start-foods/collected-31.jpg';
import collectedJokbal from '../../assets/start-foods/collected-65.jpg';
import collectedBulgogiHotpot from '../../assets/start-foods/collected-36.jpg';
import collectedTomatoTteokbokki from '../../assets/start-foods/collected-425.png';
import tteokbokkiPhoto from '../../assets/start-foods/KakaoTalk_20261120_192626260.jpg';
import representativeBibimNoodles from '../../assets/start-foods/representative-27-1751829a90e050d5.jpg';
import representativeLaGalbi from '../../assets/start-foods/representative-51-98a9eee6c4364cfd.jpg';
import representativePorkBulgogi from '../../assets/start-foods/representative-73-0df05960e2de55d4.jpg';
import yukgaejangPhoto from '../../assets/start-foods/source-6421-07ceeb6904780bb9.png';
import ramenPhoto from '../../assets/start-foods/source-6464-2cda8b9920904647.jpg';

const knownFoodPhotos = {
  1: collectedBibimbap,
  2: tteokbokkiPhoto,
  62: tteokbokkiPhoto,
  74: collectedGrilledRibs,
  362: collectedTomatoTteokbokki,
  19: yukgaejangPhoto,
  27: representativeBibimNoodles,
  30: ramenPhoto,
  47: collectedJokbal,
  51: representativeLaGalbi,
  53: collectedBraisedRibs,
  73: representativePorkBulgogi,
  76: collectedBulgogiHotpot,
  141: collectedGopchang,
  182: collectedBraisedChicken,
  237: collectedKimchi,
};

const sessionKey = 'kfoodApiSession';
const sessionListeners = new Set();
let sessionVersion = 0;
let sessionLifetime = new AbortController();
let refreshing;

export const getSessionVersion = () => sessionVersion;

export function subscribeSession(listener) {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

export function assertSessionVersion(expectedVersion) {
  if (expectedVersion !== sessionVersion) {
    throw new DOMException('로그인 세션이 변경됐어요.', 'AbortError');
  }
}

export function hasSession() {
  return Boolean(readSession()?.access_token);
}

export function getSessionUserId() {
  const id = readSession()?.user?.user_id;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function readSession() {
  try {
    const currentSession = JSON.parse(sessionStorage.getItem(sessionKey));
    if (currentSession?.access_token) return currentSession;

    const legacySession = JSON.parse(sessionStorage.getItem('kfoodAuthSession'));
    if (!legacySession?.access_token) return currentSession;

    sessionStorage.setItem(sessionKey, JSON.stringify(legacySession));
    sessionStorage.removeItem('kfoodAuthSession');
    return legacySession;
  }
  catch { return null; }
}

export function storeSession(session) {
  if (session) sessionStorage.setItem(sessionKey, JSON.stringify(session));
  else {
    sessionStorage.removeItem(sessionKey);
    sessionStorage.removeItem('kfoodLoggedIn');
  }
  sessionStorage.removeItem('kfoodAuthSession');
  const previous = sessionLifetime;
  sessionLifetime = new AbortController();
  sessionVersion += 1;
  refreshing = null;
  previous.abort();
  sessionListeners.forEach(listener => listener());
}

export async function api(path, { json, body, headers, auth = false, raw = false, sessionGuard = false, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set('Accept-Language', readLanguage());
  const session = auth ? readSession() : null;
  const version = sessionVersion;
  const lifetime = sessionLifetime.signal;
  const signal = sessionGuard && auth
    ? options.signal ? AbortSignal.any([options.signal, lifetime]) : lifetime
    : options.signal;
  if (auth && !session?.access_token) throw new Error('로그인이 필요합니다.');
  if (json !== undefined) {
    requestHeaders.set('Content-Type', 'application/json');
    body = JSON.stringify(json);
  }
  if (session) requestHeaders.set('Authorization', 'Bearer ' + session.access_token);
  let response = await fetch('/api' + path, { ...options, signal, body, headers: requestHeaders });
  if (response.status === 401 && session?.refresh_token) {
    assertSessionVersion(version);
    signal?.throwIfAborted();
    const current = readSession();
    if (current?.access_token === session.access_token && !refreshing) {
      // 토큰 갱신은 같은 로그인 세션 안에서만 공유합니다.
      const pending = api('/auth/refresh', { method: 'POST', json: { token: session.refresh_token }, signal: lifetime })
        .then(result => {
          assertSessionVersion(version);
          const updated = { ...session, ...result };
          sessionStorage.setItem(sessionKey, JSON.stringify(updated));
          return updated;
        })
        .catch(error => {
          if (getSessionVersion() === version) storeSession(null);
          throw error;
        })
        .finally(() => { if (refreshing === pending) refreshing = null; });
      refreshing = pending;
    }
    const updated = await (refreshing || current);
    assertSessionVersion(version);
    signal?.throwIfAborted();
    if (!updated?.access_token) throw new Error('로그인이 필요합니다.');
    requestHeaders.set('Authorization', 'Bearer ' + updated.access_token);
    response = await fetch('/api' + path, { ...options, signal, body, headers: requestHeaders });
  }
  if (raw && response.ok) return response;
  const value = response.status === 204 ? null : await response.json().catch(() => null);
  if (sessionGuard) signal?.throwIfAborted();
  if (!response.ok) {
    const error = new Error(value?.message || '서버 요청에 실패했습니다. (' + response.status + ')');
    error.status = response.status;
    const retryAfter = Number(response.headers.get('Retry-After'));
    if (Number.isFinite(retryAfter) && retryAfter > 0) error.retryAfterMs = retryAfter * 1000;
    throw error;
  }
  return value;
}

export function english() {
  return document.documentElement.lang !== 'ko';
}

export function localized(ko, en) {
  return english() ? en || ko : ko || en;
}

export function imageUrl(photo) {
  const value = typeof photo === 'string'
    ? photo
    : [photo?.url, photo?.image_url, photo?.src, photo?.path, photo?.image, photo?.photo]
      .find(candidate => typeof candidate === 'string' && candidate.trim()) || '';
  if (!value) return '';
  const normalized = value.trim();
  if (normalized.startsWith('//')) return normalized;
  if (/^(?:https?:|data:|blob:)/i.test(normalized)) return normalized;
  return '/' + normalized.replace(/^\/+/, '');
}

export function foodPhotoFallback(foodId) {
  return knownFoodPhotos[foodId] || '';
}

let regionFoodPhotoIndexPromise;

function loadRegionFoodPhotoIndex() {
  if (!regionFoodPhotoIndexPromise) {
    regionFoodPhotoIndexPromise = (async () => {
      const regions = await api('/regions');
      const index = new Map();
      for (const region of regions || []) {
        for (const food of region.foods || []) {
          const photos = [food.photo, ...(food.photos || [])].map(imageUrl).filter(Boolean);
          if (!food.food_id || !photos.length) continue;
          const id = Number(food.food_id);
          index.set(id, [...new Set([...(index.get(id) || []), ...photos])]);
        }
      }
      return index;
    })().catch(() => {
      regionFoodPhotoIndexPromise = null;
      return new Map();
    });
  }
  return regionFoodPhotoIndexPromise;
}

let catalogFoodPhotoIndexPromise;

export function loadFoodPhotoIndex() {
  if (!catalogFoodPhotoIndexPromise) {
    catalogFoodPhotoIndexPromise = (async () => {
      const firstPage = await api('/foods?size=100&page=1');
      const pageCount = Math.ceil((firstPage.total || firstPage.items?.length || 0) / 100);
      const pages = await Promise.all(Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
        api('/foods?size=100&page=' + (index + 2))));
      const index = new Map();
      for (const food of [...(firstPage.items || []), ...pages.flatMap(page => page.items || [])]) {
        const photos = [...(food.photos || []).map(imageUrl).filter(Boolean), knownFoodPhotos[food.food_id]]
          .filter(Boolean);
        if (food.food_id && photos.length) index.set(Number(food.food_id), photos);
      }
      return index;
    })().catch(() => {
      catalogFoodPhotoIndexPromise = null;
      return new Map();
    });
  }
  return catalogFoodPhotoIndexPromise;
}

function addRegionFoodPhoto(row, index) {
  if (!row) return row;
  const mapped = index.get(Number(row.food_id)) || [];
  const existing = [row.photo, ...(Array.isArray(row.photos) ? row.photos : [])]
    .map(imageUrl).filter(Boolean);
  const photos = [...new Set([...mapped, ...existing])];
  if (!photos.length) return row;
  return { ...row, photos: photos.map(url => ({ url })) };
}

function addRelatedRegionFoodPhotos(row, index) {
  const result = addRegionFoodPhoto(row, index);
  return result?.related_foods
    ? { ...result, related_foods: result.related_foods.map(item => addRegionFoodPhoto(item, index)) }
    : result;
}

async function addFoodPhotosToSearch(result) {
  if (!Array.isArray(result?.candidates) || !result.candidates.length) return result;
  const [regionIndex, catalogIndex] = await Promise.all([
    loadRegionFoodPhotoIndex(),
    loadFoodPhotoIndex()
  ]);
  const addCandidatePhotos = item => {
    const catalogPhotos = catalogIndex.get(Number(item.food_id)) || [];
    const withCatalogPhotos = catalogPhotos.length
      ? { ...item, photos: [...(item.photos || []), ...catalogPhotos.map(url => ({ url }))] }
      : item;
    return addRelatedRegionFoodPhotos(withCatalogPhotos, regionIndex);
  };
  return { ...result, candidates: result.candidates.map(item => ({
    ...addCandidatePhotos(item),
    related_foods: (item.related_foods || []).map(addCandidatePhotos)
  })) };
}

function foodPhoto(row) {
  const photo = (Array.isArray(row?.photos) ? row.photos : []).map(imageUrl).find(Boolean)
    || imageUrl(row?.photo)
    || imageUrl(row?.image)
    || imageUrl(row?.image_url)
    || imageUrl(row?.photo_url)
    || imageUrl(row?.thumbnail);
  const fallback = knownFoodPhotos[row?.food_id ?? row?.id ?? row?.foodId] || '';
  return { image: photo || fallback, imageFallback: photo ? fallback : '' };
}

const categoryNames = { stew: 'soups', grill: 'meat', street: 'snacks', other: 'sides' };

export function asFood(row) {
  const name = localized(row.name_ko, row.name_en);
  const description = localized(row.description_ko, row.description_en);
  let category = categoryNames[row.category] || row.category;
  if (row.category === 'other' || row.category === 'street') {
    if (/^(식혜|수정과|막걸리|오미자차|유자차|대추차|전통차|미숫가루)/.test(row.name_ko)) category = 'drinks';
    else if (/^(약과|송편|인절미|백설기|호떡|팥빙수|한과|화전|호두과자|붕어빵|찰떡|찹쌀떡|꿀떡|경단|다식)/.test(row.name_ko)) category = 'desserts';
    else if (/(전|부침개|튀김)$/.test(row.name_ko)) category = 'jeon';
  }
  const ingredients = row.ingredients?.map(item => localized(item.name_ko, item.name_en))
    || localized(row.ingredient_summary_ko, row.ingredient_summary_en) || [];
  const { image, imageFallback } = foodPhoto(row);
  return {
    id: row.food_id ?? row.id, name, nameKo: row.name_ko, nameEn: row.name_en, category,
    image, imageFallback,
    photos: Array.isArray(row.photos) ? row.photos : [],
    introduction: description, description, descriptionKo: row.description_ko || '',
    descriptionEn: row.description_en || '', shortDescription: description,
    shortDescriptionKo: row.short_description_ko || row.description_ko || '',
    ingredients: [...new Set(ingredients.filter(Boolean))].map(item => ['·', item]),
    relatedFoods: (row.related_foods || []).map(item => ({
      id: item.food_id, name: localized(item.name_ko, item.name_en),
      nameKo: item.name_ko, descriptionKo: item.description_ko || '',
      descriptionEn: item.description_en || '',
      description: localized(item.description_ko, item.description_en),
      photos: Array.isArray(item.photos) ? item.photos : [],
      ...foodPhoto(item),
    })),
    howToEat: localized(row.eating_guide_ko, row.eating_guide_en),
    howToEatKo: row.eating_guide_ko || '', howToEatEn: row.eating_guide_en || '',
    steps: localized(row.recipe?.steps_ko, row.recipe?.steps_en) || [],
    stepsKo: row.recipe?.steps_ko || [],
    stepsEn: row.recipe?.steps_en || []
  };
}

const catalogPages = new Map();

export function loadCatalogPage(category, page, name = '', size = 12, { signal, includeCatalogCutouts = false } = {}) {
  const query = new URLSearchParams({ size: String(size), page: String(page) });
  if (category) query.set('category', category);
  if (name) query.set('q', name);
  if (includeCatalogCutouts) query.set('include_catalog_cutouts', 'true');
  const key = query.toString();
  const loadPage = () => Promise.all([api('/foods?' + key, { signal }), loadRegionFoodPhotoIndex()]).then(([result, index]) => ({
    ...result,
    items: (result.items || []).map(item => addRelatedRegionFoodPhotos(item, index))
  }));
  if (signal && !catalogPages.has(key)) {
    return loadPage().then(result => {
      if (!signal.aborted && !catalogPages.has(key)) catalogPages.set(key, Promise.resolve(result));
      return result;
    });
  }
  if (!catalogPages.has(key)) {
    const request = loadPage().catch(error => {
      catalogPages.delete(key);
      throw error;
    });
    catalogPages.set(key, request);
  }
  return catalogPages.get(key);
}

export function loadFood(id) {
  return Promise.all([api('/foods/' + id), loadRegionFoodPhotoIndex()])
    .then(([row, index]) => asFood(addRelatedRegionFoodPhotos(row, index)));
}

async function suggestFoodCrop(image) {
  const body = new FormData();
  body.append('image_file', image, 'food-search-image');
  try {
    const result = await api('/searches/suggest-crop', { method: 'POST', body });
    const crop = result?.crop;
    if (!Array.isArray(crop) || crop.length !== 4 || crop.some(value => !Number.isFinite(value))) return null;
    const [left, top, right, bottom] = crop;
    if (left < 0 || top < 0 || right > 1 || bottom > 1 || right - left < 0.1 || bottom - top < 0.1) return null;
    return crop;
  } catch {
    // Cropping is an optional enhancement; the regular image search must still work.
    return null;
  }
}

export async function startFoodSearch(photo, description = '', { autoCrop = false } = {}) {
  const body = new FormData();
  let image = null;
  if (photo) {
    image = await fetch(photo).then(response => response.blob());
    body.append('image_file', image, 'search-image');
  }
  if (description.trim()) body.append('description', description.trim());
  body.append('language', readLanguage());
  if (autoCrop && image) {
    const crop = await suggestFoodCrop(image);
    if (crop) {
      body.append('crop', JSON.stringify(crop));
      body.append('crop_mode', 'auto');
    }
  }
  return addFoodPhotosToSearch(await api('/searches', { method: 'POST', body }));
}

export async function foodSearchAction(search, path, json, method = 'POST') {
  const request = { method, headers: { 'X-Search-Token': search.search_token } };
  if (json !== undefined) request.json = json;
  const result = await api('/searches/' + search.search_id + path, request);
  return { ...await addFoodPhotosToSearch(result), search_token: search.search_token };
}

export function scanMenuImage(file, language = 'en', { signal } = {}) {
  const body = new FormData();
  body.append('image_file', file, file.name || 'menu-photo');
  body.append('language', language);
  return api('/menu/scan', { method: 'POST', body, signal });
}

export function translateMenuText(text, language = 'en', { signal } = {}) {
  return api('/menu/translate', { method: 'POST', json: { text: String(text || '').trim(), language }, signal });
}

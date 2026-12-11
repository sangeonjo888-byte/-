import { readLanguage } from '../../REACT/공통/i18n/language.js';
import { persistNativeSession } from './nativeApp.js';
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
const legacySessionKey = 'kfoodAuthSession';
const sessionListeners = new Set();
let sessionLifetime = new AbortController();
let sessionVersion = 0;
let privateViewVersion = 0;
let refreshing;

export const getSessionVersion = () => sessionVersion;
export const getPrivateViewVersion = () => privateViewVersion;
export function subscribeSession(listener) {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

export function getSessionUserId() {
  const id = readSession()?.user?.user_id;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export const sessionUserId = getSessionUserId;

export function hasSession() {
  return Boolean(readSession()?.access_token);
}

function readSession() {
  try {
    const currentSession = JSON.parse(sessionStorage.getItem(sessionKey));
    if (currentSession?.access_token) return currentSession;

    const legacySession = JSON.parse(sessionStorage.getItem(legacySessionKey));
    if (!legacySession?.access_token) return currentSession;

    sessionStorage.setItem(sessionKey, JSON.stringify(legacySession));
    sessionStorage.removeItem(legacySessionKey);
    return legacySession;
  }
  catch { return null; }
}

export function storeSession(session) {
  persistNativeSession(session);
  const hadSession = hasSession();
  if (session) sessionStorage.setItem(sessionKey, JSON.stringify(session));
  else {
    sessionStorage.removeItem(sessionKey);
    sessionStorage.removeItem('kfoodLoggedIn');
  }
  sessionStorage.removeItem(legacySessionKey);
  // 토큰 갱신과 달리 로그인·로그아웃은 요청과 화면 상태의 수명을 끝냅니다.
  const previous = sessionLifetime;
  sessionLifetime = new AbortController();
  refreshing = undefined;
  sessionVersion += 1;
  if (hadSession) privateViewVersion += 1;
  previous.abort();
  sessionListeners.forEach(listener => listener());
}

export function logoutSession() {
  const accessToken = readSession()?.access_token;
  // 서버의 기존 세션 폐기 요청은 로컬 로그아웃으로 취소하지 않습니다.
  const pending = accessToken
    ? api('/auth/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + accessToken } })
    : Promise.resolve();
  storeSession(null);
  return pending;
}

async function getRetrySession(session, lifetime) {
  lifetime.signal.throwIfAborted();
  const current = readSession();
  if (current?.access_token && current.access_token !== session.access_token) {
    if (current.user?.user_id !== session.user?.user_id) throw new Error('로그인이 변경되었습니다.');
    return current;
  }
  if (!refreshing) {
    const pending = api('/auth/refresh', {
      method: 'POST', json: { token: session.refresh_token }, signal: lifetime.signal,
    }).then(result => {
      lifetime.signal.throwIfAborted();
      const updated = { ...session, ...result };
      sessionStorage.setItem(sessionKey, JSON.stringify(updated));
      persistNativeSession(updated);
      return updated;
    }).catch(error => {
      if (!lifetime.signal.aborted && (error.status === 401 || error.status === 403)) storeSession(null);
      throw error;
    }).finally(() => {
      if (refreshing === pending) refreshing = undefined;
    });
    refreshing = pending;
  }
  return refreshing;
}

export async function api(path, { json, body, headers, auth = false, raw = false, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set('Accept-Language', readLanguage());
  const session = auth ? readSession() : null;
  const lifetime = auth ? sessionLifetime : null;
  const signal = lifetime && options.signal
    ? AbortSignal.any([lifetime.signal, options.signal])
    : lifetime?.signal || options.signal;
  if (auth && !session?.access_token) throw new Error('로그인이 필요합니다.');
  if (json !== undefined) {
    requestHeaders.set('Content-Type', 'application/json');
    body = JSON.stringify(json);
  }
  if (session) requestHeaders.set('Authorization', 'Bearer ' + session.access_token);
  const send = () => fetch('/api' + path, { ...options, body, headers: requestHeaders, signal });
  let response = await send();
  signal?.throwIfAborted();
  if (response.status === 401 && session?.refresh_token) {
    const updated = await getRetrySession(session, lifetime);
    signal?.throwIfAborted();
    if (!updated?.access_token) throw new Error('로그인이 필요합니다.');
    requestHeaders.set('Authorization', 'Bearer ' + updated.access_token);
    response = await send();
    signal?.throwIfAborted();
  }
  if (raw && response.ok) return response;
  const value = response.status === 204 ? null : await response.json().catch(() => null);
  signal?.throwIfAborted();
  if (!response.ok) {
    const error = new Error(value?.message || '서버 요청에 실패했습니다. (' + response.status + ')');
    error.status = response.status;
    error.code = value?.error_code;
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

export function mergeFoodPhotos(...groups) {
  const byUrl = new Map();
  for (const group of groups) {
    for (const photo of Array.isArray(group) ? group : []) {
      const url = imageUrl(photo);
      if (!url) continue;
      const metadata = typeof photo === 'object' ? photo : {};
      // 같은 URL은 기존 노출 순서를 유지하고, 뒤에 나타난 원본 정보도 보존합니다.
      byUrl.set(url, { ...metadata, ...byUrl.get(url), url });
    }
  }
  return [...byUrl.values()];
}

let regionsRequest;

export function loadRegions() {
  regionsRequest ??= api('/regions').finally(() => { regionsRequest = undefined; });
  return regionsRequest;
}

export async function loadSearchCandidatePhotos(candidate, lookups) {
  const regionIndex = await loadRegionFoodPhotoIndex();
  async function addCandidatePhotos(item) {
    const withRegional = addRegionFoodPhoto(item, regionIndex);
    const foodId = Number(item.food_id);
    if (withRegional.photos?.length || !Number.isSafeInteger(foodId) || foodId < 1) return withRegional;
    if (!lookups.has(foodId)) {
      lookups.set(foodId, loadFood(foodId).then(food => food.photos).catch(() => {
        lookups.delete(foodId);
        return [];
      }));
    }
    const photos = await lookups.get(foodId);
    return photos.length ? { ...withRegional, photos } : withRegional;
  }
  const [food, relatedFoods] = await Promise.all([
    addCandidatePhotos(candidate),
    Promise.all((candidate.related_foods || []).map(addCandidatePhotos)),
  ]);
  return candidate.related_foods ? { ...food, related_foods: relatedFoods } : food;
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

export function loadCatalogPage(category, page, name = '', size = 12, { signal } = {}) {
  const query = new URLSearchParams({ size: String(size), page: String(page) });
  if (category) query.set('category', category);
  if (name) query.set('q', name);
  const key = query.toString();
  if (catalogPages.has(key)) return catalogPages.get(key);
  const request = Promise.all([api('/foods?' + key, { signal }), loadRegionFoodPhotoIndex()])
    .then(([result, index]) => ({
      ...result,
      items: (result.items || []).map(item => addRelatedRegionFoodPhotos(item, index))
    }));
  // 취소 가능한 요청은 진행 중에 공유하지 않고, 완료된 결과만 재사용합니다.
  if (signal) {
    return request.then(result => {
      if (!signal.aborted) catalogPages.set(key, Promise.resolve(result));
      return result;
    });
  }
  const cachedRequest = request.catch(error => {
    if (catalogPages.get(key) === cachedRequest) catalogPages.delete(key);
    throw error;
  });
  catalogPages.set(key, cachedRequest);
  return cachedRequest;
}

export function loadFood(id) {
  return Promise.all([api('/foods/' + id), loadRegionFoodPhotoIndex()])
    .then(([row, index]) => asFood(addRelatedRegionFoodPhotos(row, index)));
}

export async function startFoodSearch(photo, description = '', { autoCrop = false } = {}) {
  const body = new FormData();
  if (photo) {
    const image = await fetch(photo).then(response => response.blob());
    body.append('image_file', image, 'search-image');
    if (autoCrop) body.append('crop_mode', 'auto');
  }
  if (description.trim()) body.append('description', description.trim());
  body.append('language', readLanguage());
  return addFoodPhotosToSearch(await api('/searches', { method: 'POST', body }));
}

export async function foodSearchAction(search, path, json, method = 'POST') {
  const request = { method, headers: { 'X-Search-Token': search.search_token } };
  if (json !== undefined) request.json = json;
  const result = await api('/searches/' + search.search_id + path, request);
  return { ...await addFoodPhotosToSearch(result), search_token: search.search_token };
}

export function scanMenuImage(file, language = readLanguage()) {
  const body = new FormData();
  body.append('image_file', file, file.name || 'menu-photo');
  body.append('language', language);
  return api('/menu/scan', { method: 'POST', body });
}

export function translateMenuText(text, language = readLanguage()) {
  return api('/menu/translate', { method: 'POST', json: { text: String(text || '').trim(), language } });
}

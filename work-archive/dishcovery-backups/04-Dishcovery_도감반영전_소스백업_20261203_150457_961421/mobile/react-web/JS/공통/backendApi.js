import { readLanguage } from '../../REACT/공통/i18n/language.js';

const sessionKey = 'kfoodApiSession';
const refreshing = new Map();
let sessionVersion = 0;

export function hasSession() {
  return Boolean(readSession()?.access_token);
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
  sessionVersion += 1;
  if (session) sessionStorage.setItem(sessionKey, JSON.stringify(session));
  else {
    sessionStorage.removeItem(sessionKey);
    sessionStorage.removeItem('kfoodAuthSession');
    sessionStorage.removeItem('kfoodLoggedIn');
  }
}

export async function api(path, { json, body, headers, auth = false, raw = false, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set('Accept-Language', readLanguage());
  const session = auth ? readSession() : null;
  const version = sessionVersion;
  if (auth && !session?.access_token) throw new Error('로그인이 필요합니다.');
  if (json !== undefined) {
    requestHeaders.set('Content-Type', 'application/json');
    body = JSON.stringify(json);
  }
  if (session) requestHeaders.set('Authorization', 'Bearer ' + session.access_token);
  let response = await fetch('/api' + path, { ...options, body, headers: requestHeaders });
  if (response.status === 401 && session?.refresh_token) {
    const key = session.refresh_token;
    let updated = readSession();
    if (version !== sessionVersion || !updated?.access_token) throw new Error('로그인 상태가 변경됐어요. 다시 시도해 주세요.');
    if (updated.refresh_token === key) {
      if (!refreshing.has(key)) {
        const pending = api('/auth/refresh', { method: 'POST', json: { token: key } })
          .then(result => {
            if (version !== sessionVersion || readSession()?.refresh_token !== key) return null;
            const rotated = { ...session, ...result };
            sessionStorage.setItem(sessionKey, JSON.stringify(rotated));
            return rotated;
          })
          .catch(error => {
            const expired = error.status === 401 || ([400, 403].includes(error.status)
              && ['SESSION_EXPIRED', 'LOGIN_REQUIRED', 'INVALID_TOKEN'].includes(error.code));
            if (expired && version === sessionVersion && readSession()?.refresh_token === key) storeSession(null);
            throw error;
          })
          .finally(() => { refreshing.delete(key); });
        refreshing.set(key, pending);
      }
      updated = await refreshing.get(key);
    }
    if (version !== sessionVersion || !updated?.access_token) throw new Error('로그인이 필요합니다.');
    requestHeaders.set('Authorization', 'Bearer ' + updated.access_token);
    response = await fetch('/api' + path, { ...options, body, headers: requestHeaders });
  }
  if (raw && response.ok) return response;
  const value = response.status === 204 ? null : await response.json().catch(() => null);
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
    : photo?.url || photo?.image_url || photo?.src || '';
  if (!value) return '';
  if (value.startsWith('//')) return value;
  if (/^(?:https?:|data:|blob:)/i.test(value)) return value;
  return '/' + value.replace(/^\/+/, '');
}

export function foodPhotoUrl(photo) {
  try {
    const url = new URL(imageUrl(photo) || '/', window.location.origin);
    return url.origin === window.location.origin && url.pathname.startsWith('/media/food/') ? url.pathname + url.search : '';
  } catch {
    return '';
  }
}

let regionFoodPhotoIndexPromise;

function loadRegionFoodPhotoIndex() {
  if (!regionFoodPhotoIndexPromise) {
    regionFoodPhotoIndexPromise = api('/regions').then(regions => {
      const index = new Map();
      for (const region of regions || []) {
        for (const food of region.foods || []) {
          const photo = foodPhotoUrl(food.photo) || (food.photos || []).map(foodPhotoUrl).find(Boolean);
          if (food.food_id && photo && !index.has(Number(food.food_id))) index.set(Number(food.food_id), photo);
        }
      }
      return index;
    }).catch(() => {
      regionFoodPhotoIndexPromise = null;
      return new Map();
    });
  }
  return regionFoodPhotoIndexPromise;
}

function addRegionFoodPhoto(row, index) {
  if (!row || !index.has(Number(row.food_id))) return row;
  if (Object.hasOwn(row, 'photos') || Object.hasOwn(row, 'photo')) return row;
  return { ...row, photo: { url: index.get(Number(row.food_id)) } };
}

function addRelatedRegionFoodPhotos(row, index) {
  const result = addRegionFoodPhoto(row, index);
  return result?.related_foods
    ? { ...result, related_foods: result.related_foods.map(item => addRegionFoodPhoto(item, index)) }
    : result;
}

async function addFoodPhotosToSearch(result) {
  if (!Array.isArray(result?.candidates) || !result.candidates.length) return result;
  const index = await loadRegionFoodPhotoIndex();
  return { ...result, candidates: result.candidates.map(item => addRelatedRegionFoodPhotos(item, index)) };
}

function foodPhoto(row) {
  if (Array.isArray(row?.photos)) return { image: row.photos.map(foodPhotoUrl).find(Boolean) || '' };
  return { image: foodPhotoUrl(row?.photo ?? row?.image ?? row?.image_url) };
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
  const { image } = foodPhoto(row);
  return {
    id: row.food_id, name, nameKo: row.name_ko, nameEn: row.name_en, category,
    image,
    introduction: description, description, descriptionKo: row.description_ko || '',
    descriptionEn: row.description_en || '', shortDescription: description,
    shortDescriptionKo: row.short_description_ko || row.description_ko || '',
    ingredients: [...new Set(ingredients.filter(Boolean))].map(item => ['·', item]),
    relatedFoods: (row.related_foods || []).map(item => ({
      id: item.food_id, name: localized(item.name_ko, item.name_en),
      nameKo: item.name_ko, descriptionKo: item.description_ko || '',
      descriptionEn: item.description_en || '',
      description: localized(item.description_ko, item.description_en),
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

export function loadCatalogPage(category, page, name = '', size = 12) {
  const query = new URLSearchParams({ size: String(size), page: String(page) });
  if (category) query.set('category', category);
  if (name) query.set('q', name);
  const key = query.toString();
  if (!catalogPages.has(key)) {
    const request = Promise.all([api('/foods?' + key), loadRegionFoodPhotoIndex()]).then(([result, index]) => ({
      ...result,
      items: (result.items || []).map(item => addRelatedRegionFoodPhotos(item, index))
    })).catch(error => {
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

export function scanMenuImage(file, language = readLanguage()) {
  const body = new FormData();
  body.append('image_file', file, file.name || 'menu-photo');
  body.append('language', language);
  return api('/menu/scan', { method: 'POST', body });
}

export function translateMenuText(text, language = readLanguage()) {
  return api('/menu/translate', { method: 'POST', json: { text: String(text || '').trim(), language } });
}

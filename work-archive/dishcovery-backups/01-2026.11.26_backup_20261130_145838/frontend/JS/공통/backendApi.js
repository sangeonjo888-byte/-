import { readLanguage } from '../../REACT/공통/i18n/language.js';

const sessionKey = 'kfoodApiSession';
let refreshing;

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
  if (session) sessionStorage.setItem(sessionKey, JSON.stringify(session));
  else {
    sessionStorage.removeItem(sessionKey);
    sessionStorage.removeItem('kfoodLoggedIn');
  }
}

export async function api(path, { json, body, headers, auth = false, raw = false, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set('Accept-Language', readLanguage());
  const session = auth ? readSession() : null;
  if (auth && !session?.access_token) throw new Error('로그인이 필요합니다.');
  if (json !== undefined) {
    requestHeaders.set('Content-Type', 'application/json');
    body = JSON.stringify(json);
  }
  if (session) requestHeaders.set('Authorization', 'Bearer ' + session.access_token);
  let response = await fetch('/api' + path, { ...options, body, headers: requestHeaders });
  if (response.status === 401 && session?.refresh_token) {
    refreshing ??= api('/auth/refresh', { method: 'POST', json: { token: session.refresh_token } })
      .then(result => {
        if (readSession()?.refresh_token !== session.refresh_token) return readSession();
        const updated = { ...session, ...result };
        storeSession(updated);
        return updated;
      })
      .catch(error => {
        if (readSession()?.refresh_token === session.refresh_token) storeSession(null);
        throw error;
      })
      .finally(() => { refreshing = null; });
    const updated = await refreshing;
    if (!updated?.access_token) throw new Error('로그인이 필요합니다.');
    requestHeaders.set('Authorization', 'Bearer ' + updated.access_token);
    response = await fetch('/api' + path, { ...options, body, headers: requestHeaders });
  }
  if (raw && response.ok) return response;
  const value = response.status === 204 ? null : await response.json().catch(() => null);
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
  return {
    id: row.food_id, name, nameKo: row.name_ko, nameEn: row.name_en, category,
    image: row.photos?.[0]?.url || row.photo?.url || '',
    introduction: description, description, descriptionKo: row.description_ko || '',
    descriptionEn: row.description_en || '', shortDescription: description,
    shortDescriptionKo: row.short_description_ko || row.description_ko || '',
    ingredients: [...new Set(ingredients.filter(Boolean))].map(item => ['·', item]),
    relatedFoods: (row.related_foods || []).map(item => ({
      id: item.food_id, name: localized(item.name_ko, item.name_en),
      nameKo: item.name_ko, descriptionKo: item.description_ko || '',
      descriptionEn: item.description_en || '',
      description: localized(item.description_ko, item.description_en),
      image: item.photos?.[0]?.url || '',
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
    catalogPages.set(key, api('/foods?' + key).catch(error => {
      catalogPages.delete(key);
      throw error;
    }));
  }
  return catalogPages.get(key);
}

export function loadFood(id) {
  return api('/foods/' + id).then(asFood);
}

export async function startFoodSearch(photo, description = '') {
  const body = new FormData();
  if (photo) {
    const image = await fetch(photo).then(response => response.blob());
    body.append('image_file', image, 'search-image');
  }
  if (description.trim()) body.append('description', description.trim());
  body.append('language', readLanguage());
  return api('/searches', { method: 'POST', body });
}

export async function foodSearchAction(search, path, json) {
  const result = await api('/searches/' + search.search_id + path, {
    method: 'POST', headers: { 'X-Search-Token': search.search_token }, json
  });
  return { ...result, search_token: search.search_token };
}

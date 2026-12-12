import { useSyncExternalStore } from 'react';
import { getSessionUserId, getSessionVersion, subscribeSession } from './backendApi.js';

const storagePrefix = 'dishcovery.recentCombinations.';
const changeEvent = 'dishcovery:recent-combinations';
const recentLimit = 12;
const defaults = { visible: true, ids: [] };

function readState(raw) {
  try {
    const value = JSON.parse(raw);
    return {
      visible: value?.visible !== false,
      ids: Array.isArray(value?.ids) ? value.ids.filter(id => typeof id === 'string').slice(0, recentLimit) : []
    };
  } catch {
    return defaults;
  }
}

// 비로그인은 브라우저 공용 기록을, 로그인은 기존 계정별 기록을 사용합니다.
function currentScopeKey() {
  return String(getSessionUserId() ?? 'guest');
}

function readStorage(scopeKey) {
  try {
    return localStorage.getItem(storagePrefix + scopeKey);
  } catch {
    return null;
  }
}

function updateState(scopeKey, update) {
  if (scopeKey !== currentScopeKey()) return;
  const current = readState(readStorage(scopeKey));
  const next = update(current);
  if (next === current) return;
  try {
    localStorage.setItem(storagePrefix + scopeKey, JSON.stringify(next));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(changeEvent));
}

function subscribeRecent(listener) {
  window.addEventListener(changeEvent, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(changeEvent, listener);
    window.removeEventListener('storage', listener);
  };
}

export function recordRecentCombination(combinationId) {
  const id = String(combinationId);
  updateState(currentScopeKey(), state => state.ids[0] === id ? state : {
    ...state,
    ids: [id, ...state.ids.filter(savedId => savedId !== id)].slice(0, recentLimit)
  });
}

export function useRecentCombinations() {
  useSyncExternalStore(subscribeSession, getSessionVersion, () => 0);
  const userId = getSessionUserId();
  const scopeKey = currentScopeKey();
  const raw = useSyncExternalStore(subscribeRecent, () => readStorage(scopeKey), () => null);
  return {
    userId,
    scopeKey,
    ...readState(raw),
    setVisible: visible => updateState(scopeKey, state => ({ ...state, visible }))
  };
}

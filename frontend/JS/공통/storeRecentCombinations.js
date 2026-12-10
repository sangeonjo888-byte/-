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

function readStorage(userId) {
  if (!userId) return null;
  try {
    return localStorage.getItem(storagePrefix + userId);
  } catch {
    return null;
  }
}

function updateState(userId, update) {
  if (!userId || userId !== getSessionUserId()) return;
  const current = readState(readStorage(userId));
  const next = update(current);
  if (next === current) return;
  try {
    localStorage.setItem(storagePrefix + userId, JSON.stringify(next));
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
  updateState(getSessionUserId(), state => state.ids[0] === id ? state : {
    ...state,
    ids: [id, ...state.ids.filter(savedId => savedId !== id)].slice(0, recentLimit)
  });
}

export function useRecentCombinations() {
  useSyncExternalStore(subscribeSession, getSessionVersion, () => 0);
  const userId = getSessionUserId();
  const raw = useSyncExternalStore(subscribeRecent, () => readStorage(userId), () => null);
  return {
    userId,
    ...readState(raw),
    setVisible: visible => updateState(userId, state => ({ ...state, visible }))
  };
}

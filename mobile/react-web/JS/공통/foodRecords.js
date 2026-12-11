import { api, asFood, hasSession, loadFood } from './backendApi.js';
import { getFoodCategoryName } from '../음식 도감/foodCatalog.js';

const actions = { '먹고 싶어요': 'wanted', '먹어봤어요': 'eaten' };
const queue = new Map();

function changeFoodRecord(record, value) {
  const id = Number(record.foodId);
  if (!Number.isInteger(id) || id < 1) return Promise.reject(new Error('음식 정보가 필요합니다.'));
  const key = actions[record.action];
  if (!key) return Promise.reject(new Error('기록 종류를 확인해 주세요.'));
  const operation = (queue.get(id) || Promise.resolve()).catch(() => {}).then(async () => {
    const items = await api('/users/me/foods', { auth: true });
    const current = items.find(item => item.food_id === id);
    const flags = { wanted: Boolean(current?.wanted), eaten: Boolean(current?.eaten), favorite: Boolean(current?.favorite) };
    if (value) {
      flags.wanted = key === 'wanted';
      flags.eaten = key === 'eaten';
    } else {
      flags[key] = false;
    }
    await api('/users/me/foods/' + id, { auth: true, method: 'PUT', json: flags });
  });
  queue.set(id, operation);
  return operation.finally(() => { if (queue.get(id) === operation) queue.delete(id); });
}

export async function readSavedRecords() {
  if (!hasSession()) return [];
  const items = await api('/users/me/foods', { auth: true });
  return items.flatMap(item => {
    const food = asFood(item);
    return Object.entries(actions).filter(([, flag]) => item[flag]).map(([action]) => ({
      foodId: food.id, foodName: food.name, category: getFoodCategoryName(food.category),
      image: food.image, imageFallback: food.imageFallback, photos: food.photos, action
    }));
  });
}

export function saveFoodRecord(record) {
  return changeFoodRecord(record, true);
}

export function removeFoodRecord(record) {
  return changeFoodRecord(record, false);
}

export function updateFoodRecord(record, nextAction) {
  const id = Number(record.foodId);
  const currentKey = actions[record.action];
  const nextKey = actions[nextAction];
  if (!Number.isInteger(id) || id < 1) return Promise.reject(new Error('음식 정보가 필요합니다.'));
  if (!currentKey || !nextKey) return Promise.reject(new Error('기록 종류를 확인해 주세요.'));
  const operation = (queue.get(id) || Promise.resolve()).catch(() => {}).then(async () => {
    const items = await api('/users/me/foods', { auth: true });
    const current = items.find(item => Number(item.food_id) === id);
    if (!current) throw new Error('저장된 기록을 찾을 수 없습니다.');
    const flags = { wanted: Boolean(current?.wanted), eaten: Boolean(current?.eaten), favorite: Boolean(current?.favorite) };
    flags[currentKey] = false;
    flags[nextKey] = true;
    await api('/users/me/foods/' + id, { auth: true, method: 'PUT', json: flags });
  });
  queue.set(id, operation);
  return operation.finally(() => { if (queue.get(id) === operation) queue.delete(id); });
}

export async function readSavedReviews() {
  if (!hasSession()) return [];
  const result = await api('/users/me/reviews', { auth: true });
  const reviews = Array.isArray(result) ? result : result?.items || [];
  return Promise.all(reviews.map(async row => ({
    foodId: row.food_id,
    foodName: await loadFood(row.food_id).then(food => food.name).catch(() => ''),
    review: row.memo
  })));

}

export function saveFoodReview({ foodId, review, rating }) {
  return api('/foods/' + foodId + '/review', {
    auth: true, method: 'PUT', json: { memo: review, rating: rating || null, public: true }
  });
}

import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from './i18n/language.js';
import { useTranslatedContent } from './i18n/content.js';
import { readSavedRecords, removeFoodRecord } from '../../JS/공통/foodRecords.js';
import { foodCategories, dishLists, getFoodCategoryName } from '../../JS/음식 도감/foodCatalog.js';
import FoodReviews from './FoodReviews.jsx';
import AppSelect from './AppSelect.jsx';
import '../../CSS/공통/FoodRecordActions.css';

export default function FoodRecordActions({ food, showReviews = true, onLogin }) {
  const language = useLanguage();
  const dialog = useRef(null);
  const recordsOpen = useRef(false);
  const historyEntry = useRef(false);
  const headingId = useId();
  const navigate = useNavigate();
  const [records, setRecords] = useState([]);
  const [category, setCategory] = useState('전체');
  const [action, setAction] = useState('먹고 싶어요');

  useEffect(() => {
    function closeOnBack() {
      if (!recordsOpen.current) return;
      recordsOpen.current = false;
      historyEntry.current = false;
      dialog.current?.close();
    }
    window.addEventListener('popstate', closeOnBack);
    return () => window.removeEventListener('popstate', closeOnBack);
  }, []);

  function closeRecords({ fromBack = false, preserveHistory = false } = {}) {
    recordsOpen.current = false;
    if (dialog.current?.open) dialog.current.close();
    if (!historyEntry.current) return;

    historyEntry.current = false;
    if (preserveHistory) {
      const { foodRecordDialog: _dialogMarker, ...state } = window.history.state || {};
      window.history.replaceState(state, '', window.location.href);
    } else if (!fromBack) {
      window.history.back();
    }
  }

  function closeFromOutside(event) {
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    const insideDialog = event.clientX >= left && event.clientX <= right
      && event.clientY >= top && event.clientY <= bottom;
    if (!insideDialog) closeRecords();
  }

  async function openRecords() {
    try { setRecords(await readSavedRecords()); }
    catch (error) { window.alert(error.message); return; }
    setCategory('전체');
    window.history.pushState({ ...(window.history.state || {}), foodRecordDialog: true }, '', window.location.href);
    historyEntry.current = true;
    recordsOpen.current = true;
    dialog.current?.showModal();
  }

  async function removeRecord(record) {
    try {
      await removeFoodRecord(record);
      setRecords(await readSavedRecords());
    } catch (error) {
      window.alert(error.message);
    }
  }

  function openFood(record) {
    const name = record.foodName || record.foodId;
    const dish = Object.values(dishLists).flatMap(list => list.items).find(([dishName]) => dishName === name);
    closeRecords({ preserveHistory: true });
    navigate('/food-encyclopedia', {
      state: { food: food?.name === name ? food : { id: record.foodId, name, introduction: dish?.[1] || '', category: record.category } },
    });
  }

  const categoryOptions = [...foodCategories, { name: '기타' }];
  const visibleRecords = records.filter(record => {
    const storedCategory = getFoodCategoryName(record.category) || foodCategories.find(item =>
      dishLists[item.route].items.some(([name]) => name === (record.foodName || record.foodId))
    )?.name;
    return record.action === action && (
      category === '전체' || storedCategory === category
    );
  });
  const translatedRecords = useTranslatedContent(
    visibleRecords.map(record => record.foodName || record.foodId),
    language !== 'ko'
  );

  return (
    <div className="food-record-action-area">
      <div className="food-record-links">
        <button className="button button-outline food-record-list-link" type="button" onClick={openRecords}>관심 목록</button>
      </div>
      {showReviews && <FoodReviews food={food} onLogin={onLogin || (() => navigate('/?screen=login'))} />}
      <dialog className="food-review-dialog" ref={dialog} aria-labelledby={headingId}
        onClick={closeFromOutside}
        onCancel={event => { event.preventDefault(); closeRecords(); }}>
        <header><h2 id={headingId}>관심 목록</h2></header>
        <div className="food-record-links" role="group" aria-label="기록 종류">
          {[['먹고 싶어요', '먹고 싶은 음식'], ['먹어봤어요', '먹어본 음식']].map(([value, label]) =>
            <button key={value} type="button" className={`button button-outline food-record-type-button ${value === '먹고 싶어요' ? 'is-wanted' : 'is-eaten'}`}
              aria-pressed={action === value} onClick={() => setAction(value)}>{label}</button>)}
        </div>
        <div className="interest-category-select">
          <AppSelect aria-label="카테고리" value={category} onChange={event => setCategory(event.target.value)}
            options={[{ value: '전체', label: '전체' }, ...categoryOptions.map(({ name }) => ({ value: name, label: name }))]} />
        </div>
        <div className="food-review-list">
          {translatedRecords.status && <p className="localized-content-status" role="status">{translatedRecords.status}</p>}
          {visibleRecords.map((record, index) => <article className="interest-record" key={record.foodId + record.action + record.savedAt + index}>
            <button className="button button-outline interest-record-open" type="button" onClick={() => openFood(record)}>
              <span className="interest-record-photo" aria-hidden="true">{record.image && <img width="36" height="36" src={record.image} alt="" />}</span><strong>{translatedRecords.text(record.foodName || record.foodId)}</strong>
            </button>
            <button className="button button-outline" type="button" onClick={() => removeRecord(record)}>삭제</button>
          </article>)}
          {visibleRecords.length === 0 && <p className="interest-empty" role="status">
            {category === '전체' ? '이 목록에 저장된 음식이 없어요.' : '이 분류에 저장된 음식이 없어요.'}
          </p>}
        </div>
      </dialog>
    </div>
  );
}

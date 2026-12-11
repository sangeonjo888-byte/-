import CommonDesignLayout from '../공통/CommonDesignLayout.jsx';
import { translate, useLanguage } from '../공통/i18n/language.js';
import { HanjiCard } from '../공통/HanjiControls.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import FoodImage from '../공통/FoodImage.jsx';
import PhotoImage from '../공통/PhotoImage.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import AppHeader from '../공통/AppHeader.jsx';
import AppSelect from '../공통/AppSelect.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import { ProfileAvatar } from '../공통/ProfileIcon.jsx';
import { api, imageUrl, localized } from '../../JS/공통/backendApi.js';
import { foodCategories } from '../../JS/음식 도감/foodCatalog.js';
import { readSavedRecords, removeFoodRecord, updateFoodRecord } from '../../JS/공통/foodRecords.js';
import '../../CSS/프로필/profile.css';
import { useSwipePagination } from '../공통/useSwipePagination.js';
import PageTurnArrows from '../공통/PageTurnArrows.jsx';
import LoginConfirmDialog from '../공통/LoginConfirmDialog.jsx';

const filters = [
  ['all', '관심 목록'],
  ['wanted', '먹고 싶어요'],
  ['eaten', '먹어봤어요'],
  ['combinations', '저장한 꿀조합']
];

function SavedCombinationCover({ item }) {
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const photos = [
    ...(Array.isArray(item.photos) ? item.photos : []),
    item.photo
  ].filter(Boolean);
  const photoKey = photos.map(imageUrl).filter(Boolean).join('\n');
  const hasImage = Boolean(photoKey) && !imageUnavailable;
  const name = localized(item.name, item.name_en);
  useEffect(() => setImageUnavailable(false), [photoKey]);

  return hasImage
    ? <PhotoImage className="saved-combination-cover" sources={photos} alt="" loading="lazy" onUnavailable={() => setImageUnavailable(true)} />
    : <span className="saved-combination-cover saved-combination-cover--empty">{name}</span>;
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const isLoggedIn = sessionStorage.getItem('kfoodLoggedIn') === 'true';
  const [records, setRecords] = useState([]);
  const [savedCombinations, setSavedCombinations] = useState([]);
  const [foodCategoryFilter, setFoodCategoryFilter] = useState('all');
  const [expandedFilter, setExpandedFilter] = useState(null);
  const [expandedPage, setExpandedPage] = useState(1);
  const [recordDialog, setRecordDialog] = useState(null);
  const [editAction, setEditAction] = useState('먹고 싶어요');
  const [recordBusy, setRecordBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [loginDialogOpen, setLoginDialogOpen] = useState(() => !isLoggedIn);
  const recordDialogRef = useRef(null);
  const requestedFilter = new URLSearchParams(location.search).get('filter');
  const requestedPage = Number.parseInt(new URLSearchParams(location.search).get('page') || '1', 10);
  const normalizedFilter = ({
    '찜하기': 'wanted',
    '먹고 싶어요': 'wanted',
    '먹어봤어요': 'eaten'
  })[requestedFilter] || requestedFilter;
  const activeFilter = filters.some(([value]) => value === normalizedFilter)
    ? normalizedFilter
    : 'all';
  const listFilter = activeFilter === 'all' ? expandedFilter : activeFilter;

  const counts = useMemo(() => ({
    wanted: records.filter(record => record.action === '먹고 싶어요').length,
    eaten: records.filter(record => record.action === '먹어봤어요').length,
    combinations: savedCombinations.length
  }), [records, savedCombinations]);

  const visibleItems = useMemo(() => {
    if (listFilter === 'combinations') return savedCombinations.map((record, index) => ({
      ...record,
      type: 'combination',
      key: `combination:${record.combination_id}`,
      translationIndex: index
    }));
    if (!['wanted', 'eaten'].includes(listFilter)) return [];
    const foodItems = records
      .filter(record => record.action === (listFilter === 'wanted' ? '먹고 싶어요' : '먹어봤어요'))
      .map((record, index) => ({ ...record, type: 'food', key: `food:${record.foodId}:${record.action}:${index}` }));
    return foodItems.reverse();
  }, [listFilter, records, savedCombinations]);
  const filteredItems = useMemo(() => {
    if (!['wanted', 'eaten'].includes(listFilter) || foodCategoryFilter === 'all') return visibleItems;
    const category = foodCategories.find(item => item.route === foodCategoryFilter);
    return visibleItems.filter(item => item.category === category?.name || item.category === foodCategoryFilter);
  }, [listFilter, foodCategoryFilter, visibleItems]);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const currentPage = Math.min(Math.max(1, activeFilter === 'all' ? expandedPage : Number.isFinite(requestedPage) ? requestedPage : 1), pageCount);
  const pagedItems = filteredItems.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const recordSwipeHandlers = useSwipePagination(currentPage, pageCount, selectPage);

  function toggleExpandedFilter(value) {
    setExpandedFilter(current => current === value ? null : value);
    setExpandedPage(1);
    setFoodCategoryFilter('all');
  }

  function selectFoodCategory(value) {
    setFoodCategoryFilter(value);
    if (activeFilter === 'all') {
      setExpandedPage(1);
    } else {
      navigate('/profile?filter=' + encodeURIComponent(activeFilter), { replace: true });
    }
  }

  useEffect(() => {
    if (requestedFilter === 'reviews') {
      navigate('/reviews', { replace: true });
      return;
    }
    if (!isLoggedIn) setLoginDialogOpen(true);
  }, [isLoggedIn, navigate, requestedFilter]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const dialog = recordDialogRef.current;
    if (!dialog) return;
    if (recordDialog && !dialog.open) dialog.showModal();
    if (!recordDialog && dialog.open) dialog.close();
  }, [recordDialog]);

  useEffect(() => {
    let active = true;
    function refreshRecords() {
      if (sessionStorage.getItem('kfoodLoggedIn') !== 'true') return;
      readSavedRecords().then(items => {
        if (!active) return;
        setRecords(items);
      }).catch(error => { if (active) setToast(error.message || '관심 목록을 불러오지 못했어요.'); });
      api('/users/me/combinations', { auth: true }).then(items => {
        if (active) setSavedCombinations(Array.isArray(items) ? items : []);
      }).catch(error => { if (active) setToast(error.message || '저장한 조합을 불러오지 못했어요.'); });
    }
    refreshRecords();
    window.addEventListener('focus', refreshRecords);
    window.addEventListener('storage', refreshRecords);
    return () => {
      active = false;
      window.removeEventListener('focus', refreshRecords);
      window.removeEventListener('storage', refreshRecords);
    };
  }, []);

  function selectPage(page) {
    if (activeFilter === 'all') {
      setExpandedPage(page);
      return;
    }
    const params = new URLSearchParams();
    params.set('filter', activeFilter);
    if (page > 1) params.set('page', String(page));
    navigate('/profile' + (params.size ? '?' + params.toString() : ''));
  }

  function openFoodRecord(item) {
    const foodName = item.foodName || item.foodId || translate('음식 정보', language);
    navigate('/food-encyclopedia', {
      state: {
        food: {
          id: item.foodId,
          name: foodName,
          image: item.image,
          imageFallback: item.imageFallback,
          photos: item.photos,
          category: item.category
        },
        returnTo: location.pathname + location.search
      }
    });
  }

  function openRecordEdit(item) {
    setEditAction(item.action);
    setRecordDialog({ kind: 'edit', item });
  }

  function openRecordDelete(item) {
    setRecordDialog({ kind: 'delete', item });
  }

  function closeRecordDialog() {
    if (!recordBusy) setRecordDialog(null);
  }

  async function reloadSavedItems() {
    const foodItems = await readSavedRecords();
    setRecords(foodItems);
  }

  async function removeSavedCombination(combinationId) {
    try {
      await api(`/users/me/combinations/${combinationId}`, { auth: true, method: 'DELETE' });
      setSavedCombinations(items => items.filter(item => String(item.combination_id) !== String(combinationId)));
      setToast(translate('조합 저장을 해제했어요.', language));
    } catch (error) {
      setToast(error.message || translate('조합을 삭제하지 못했어요.', language));
    }
  }

  async function saveRecordEdit() {
    if (!recordDialog || recordBusy) return;
    if (editAction === recordDialog.item.action) { setRecordDialog(null); return; }
    setRecordBusy(true);
    try {
      await updateFoodRecord(recordDialog.item, editAction);
      await reloadSavedItems();
      setRecordDialog(null);
      setToast(translate('기록 종류를 수정했어요.', language));
    } catch (error) {
      setToast(error.message || translate('기록을 수정하지 못했어요.', language));
    } finally {
      setRecordBusy(false);
    }
  }

  async function confirmRecordDelete() {
    if (!recordDialog || recordBusy) return;
    setRecordBusy(true);
    try {
      await removeFoodRecord(recordDialog.item);
      await reloadSavedItems();
      setRecordDialog(null);
      setToast(translate('기록을 삭제했어요.', language));
    } catch (error) {
      setToast(error.message || translate('기록을 삭제하지 못했어요.', language));
    } finally {
      setRecordBusy(false);
    }
  }

  function goBackToPreviousPage() {
    const historyIndex = Number(window.history.state?.idx);
    if (Number.isInteger(historyIndex) && historyIndex > 0) {
      navigate(-1);
    } else {
      navigate('/?return=home', { replace: true });
    }
  }

  if (!isLoggedIn) {
    return <CommonDesignLayout className="app-shell profile-shell profile-login-gate">
      <AppHeader />
      <BottomNavigation />
      <LoginConfirmDialog open={loginDialogOpen} onAuthenticated={() => setLoginDialogOpen(false)} onCancel={goBackToPreviousPage} />
    </CommonDesignLayout>;
  }

  const recordListPanel = listFilter ? (
    <section className={'profile-records panel' + (activeFilter === 'all' ? ' profile-records-inline' : '')}
      aria-label={translate(filters.find(([value]) => value === listFilter)?.[1], language)} {...recordSwipeHandlers}>
      {['wanted', 'eaten'].includes(listFilter) && <AppSelect
        className="profile-food-category-select"
        aria-label={translate('음식 분류', language)}
        value={foodCategoryFilter}
        onChange={event => selectFoodCategory(event.target.value)}
        options={[
          { value: 'all', label: translate('전체', language) },
          ...foodCategories.map(category => ({ value: category.route, label: translate(category.name, language) }))
        ]}
      />}
      {filteredItems.length > 0 ? (
        <div className={`record-list record-list--${listFilter}`} aria-live="polite" aria-label={translate('관심 목록', language)}>
          {pagedItems.map(item => item.type === 'combination' ? (
            <button className="saved-combination-card" key={item.key} type="button"
              aria-label={`${localized(item.name, item.name_en)} ${translate('상세 결과 보기', language)}`}
              onClick={() => navigate('/store-combos', { state: {
                openCombinationId: item.combination_id,
                returnTo: location.pathname + location.search
              } })}>
              <SavedCombinationCover item={item} />
              <strong>{localized(item.name, item.name_en)}</strong>
            </button>
          ) : (
            <button className="food-record-card food-record-card--food" key={item.key} type="button"
              aria-label={`${item.foodName || item.foodId || translate('음식 정보', language)} ${translate('상세 결과 보기', language)}`}
              onClick={() => openFoodRecord(item)}>
              {item.foodId
                ? <FoodImage
                  food={{ ...item, id: item.foodId }}
                  fallbackLabel={item.foodName || item.name || translate('음식 정보', language)}
                  alt=""
                  loading="lazy"
                />
                : <span className="food-record-photo-empty" aria-hidden="true" />}
              <strong>{item.foodName || item.foodId || translate('음식 정보', language)}</strong>
            </button>
          ))}
        </div>
      ) : (
        <div className="record-empty" role="status">
          <strong>{translate(listFilter === 'combinations' ? '저장한 조합이 없어요.' : '기록이 없어요', language)}</strong>
          <Link className="button button-red" to={listFilter === 'combinations' ? '/store-combos' : '/?openSearch=1'}>
            {translate(listFilter === 'combinations' ? '조합 둘러보기' : '음식 찾아보기', language)}
          </Link>
        </div>
      )}
      {pageCount > 1 && <nav className="record-pagination" aria-label={translate('관심 목록 페이지', language)}>
        <PageTurnArrows direction="previous" page={currentPage} pageCount={pageCount} onChange={selectPage} />
        <span aria-current="page">{currentPage} / {pageCount}</span>
        <PageTurnArrows direction="next" page={currentPage} pageCount={pageCount} onChange={selectPage} />
      </nav>}
    </section>
  ) : null;

  return (
    <CommonDesignLayout className="app-shell profile-shell">
      <AppHeader onBack={goBackToPreviousPage} />

      <main className="profile-main">
        <HanjiCard className="profile-page-sheet">
          <header className="profile-welcome">
            <ProfileAvatar className="profile-avatar-large" />
            <div>
              <h1>
                {activeFilter !== 'all' ? (
                  <button className="profile-filter-title-button" type="button"
                    aria-label={`${translate(filters.find(([value]) => value === activeFilter)?.[1], language)} ${translate('뒤로', language)}`}
                    onClick={goBackToPreviousPage}>
                    {translate(filters.find(([value]) => value === activeFilter)?.[1], language)}
                  </button>
                ) : translate(filters.find(([value]) => value === activeFilter)?.[1], language)}
              </h1>
            </div>
          </header>
          {activeFilter === 'all' && (
            <section className="profile-summary profile-summary-list" aria-label={translate('음식 기록 분류', language)}>
              {[...filters.filter(([value]) => value === 'wanted' || value === 'eaten'), ['combinations', '저장한 꿀조합']].map(([value, label]) => (
                <div className="profile-summary-item" key={value}>
                  <button
                    className={`summary-card panel profile-summary-row profile-summary-row--${value}`}
                    type="button"
                    aria-expanded={expandedFilter === value}
                    onClick={() => toggleExpandedFilter(value)}
                  >
                    <span className="profile-summary-icon" aria-hidden="true">
                      {value === 'wanted' ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20.8 8.7c0 5.2-8.8 10.3-8.8 10.3S3.2 13.9 3.2 8.7A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.5Z"/></svg>
                      ) : value === 'eaten' ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16.5 9"/></svg>
                      ) : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4Z"/></svg>
                      )}
                    </span>
                    <span className="profile-summary-label">{translate(label, language)}</span>
                    <strong>{counts[value]}</strong>
                  </button>
                  {expandedFilter === value && recordListPanel}
                </div>
              ))}
            </section>
          )}

          {activeFilter !== 'all' && recordListPanel}
        </HanjiCard>
      </main>

      <BottomNavigation className="profile-nav" />

      <FloatingScrollButton />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)} isOpen={sidebarOpen} isLoggedIn={isLoggedIn} onClose={() => setSidebarOpen(false)} onMessage={setToast} />
      {toast && <div className="toast show" role="status">{toast}</div>}
      <dialog className="food-record-management-dialog" ref={recordDialogRef}
        onCancel={event => { event.preventDefault(); closeRecordDialog(); }}
        onClick={event => { if (event.target === event.currentTarget) closeRecordDialog(); }}>
        {recordDialog?.kind === 'edit' ? (
          <form onSubmit={event => { event.preventDefault(); saveRecordEdit(); }}>
            <h2>{translate('기록 종류 수정', language)}</h2>
            <p>{recordDialog.item.foodName || recordDialog.item.foodId}</p>
            <label>{translate('기록 종류', language)}
              <AppSelect aria-label={translate('기록 종류', language)} value={editAction} onChange={event => setEditAction(event.target.value)} options={[
                { value: '먹고 싶어요', label: translate('먹고 싶어요', language) },
                { value: '먹어봤어요', label: translate('먹어봤어요', language) }
              ]} />
            </label>
            <div className="food-record-dialog-actions">
              <button type="button" onClick={closeRecordDialog} disabled={recordBusy}>{translate('취소', language)}</button>
              <button className="is-primary" type="submit" disabled={recordBusy}>{translate(recordBusy ? '저장 중…' : '수정', language)}</button>
            </div>
          </form>
        ) : recordDialog?.kind === 'delete' ? (
          <div className="food-record-delete-confirm">
            <p>{translate('이 기록을 삭제할까요?', language)}</p>
            <div className="food-record-dialog-actions">
              <button type="button" onClick={closeRecordDialog} disabled={recordBusy}>{translate('취소', language)}</button>
              <button className="is-primary" type="button" onClick={confirmRecordDelete} disabled={recordBusy}>{translate(recordBusy ? '삭제 중…' : '삭제', language)}</button>
            </div>
          </div>
        ) : null}
      </dialog>
      <LoginConfirmDialog open={loginDialogOpen} onAuthenticated={() => setLoginDialogOpen(false)}
        onCancel={() => { setLoginDialogOpen(false); goBackToPreviousPage(); }} />
    </CommonDesignLayout>
  );
}


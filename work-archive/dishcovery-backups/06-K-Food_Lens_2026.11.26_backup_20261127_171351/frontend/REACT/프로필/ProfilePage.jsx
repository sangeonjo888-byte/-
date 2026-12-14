import { translate, useLanguage } from '../공통/i18n/language.js';
import { HanjiCard } from '../공통/HanjiControls.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import AppHeader from '../공통/AppHeader.jsx';
import AppSelect from '../공통/AppSelect.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import { ProfileAvatar } from '../공통/ProfileIcon.jsx';
import { readSavedRecords, removeFoodRecord, updateFoodRecord } from '../../JS/공통/foodRecords.js';
import '../../CSS/프로필/profile.css';
import { useSwipePagination } from '../공통/useSwipePagination.js';

const filters = [
  ['all', '관심 목록'],
  ['wanted', '먹고 싶어요'],
  ['eaten', '먹어봤어요']
];

export default function ProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const [records, setRecords] = useState([]);
  const [recordDialog, setRecordDialog] = useState(null);
  const [editAction, setEditAction] = useState('먹고 싶어요');
  const [recordBusy, setRecordBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [recordsExpanded, setRecordsExpanded] = useState(true);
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

  useEffect(() => {
    if (activeFilter !== 'all') setRecordsExpanded(true);
  }, [activeFilter]);

  const counts = useMemo(() => ({
    wanted: records.filter(record => record.action === '먹고 싶어요').length,
    eaten: records.filter(record => record.action === '먹어봤어요').length
  }), [records]);

  const visibleItems = useMemo(() => {
    const foodItems = activeFilter === 'all' ? [] : records
      .filter(record => record.action === (activeFilter === 'wanted' ? '먹고 싶어요' : '먹어봤어요'))
      .map((record, index) => ({ ...record, type: 'food', key: `food:${record.foodId}:${record.action}:${index}` }));
    return foodItems.reverse();
  }, [activeFilter, records]);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(visibleItems.length / pageSize));
  const currentPage = Math.min(Math.max(1, Number.isFinite(requestedPage) ? requestedPage : 1), pageCount);
  const pagedItems = visibleItems.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const recordSwipeHandlers = useSwipePagination(currentPage, pageCount, selectPage);

  function selectFilter(value) {
    const nextUrl = value === 'all' ? '/profile' : '/profile?filter=' + encodeURIComponent(value);
    navigate(nextUrl);
  }

  useEffect(() => {
    if (requestedFilter === 'reviews') {
      navigate('/reviews', { replace: true });
      return;
    }
    if (sessionStorage.getItem('kfoodLoggedIn') === 'true') return;
    sessionStorage.setItem('kfoodReturnToProfile', 'true');
    navigate('/?screen=login', { replace: true });
  }, [navigate, requestedFilter]);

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
      readSavedRecords().then(items => {
        if (!active) return;
        setRecords(items);
      }).catch(error => { if (active) setToast(error.message || '관심 목록을 불러오지 못했어요.'); });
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
    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) {
      navigate(-1);
      return;
    }

    navigate('/?return=home', { replace: true });
  }

  const isLoggedIn = sessionStorage.getItem('kfoodLoggedIn') === 'true';

  if (!isLoggedIn) {
    return <div className="app-shell profile-shell" aria-live="polite">로그인 화면으로 이동하고 있어요.</div>;
  }

  return (
    <div className="app-shell profile-shell">
      <AppHeader onBack={goBackToPreviousPage} onProfileClick={() => setSidebarOpen(open => !open)} />

      <main className="profile-main">
        <HanjiCard className="profile-page-sheet">
          <header className="profile-welcome">
            <ProfileAvatar className="profile-avatar-large" />
            <div>
              <h1>
                {activeFilter !== 'all' ? (
                  <button className="profile-filter-toggle" type="button" aria-expanded={recordsExpanded}
                    onClick={() => setRecordsExpanded(expanded => !expanded)}>
                    {translate(filters.find(([value]) => value === activeFilter)?.[1], language)}
                  </button>
                ) : translate(filters.find(([value]) => value === activeFilter)?.[1], language)}
                {activeFilter !== 'all' && <span className="profile-welcome-count">{translate(`${visibleItems.length}개`, language)}</span>}
              </h1>
            </div>
          </header>

          {activeFilter === 'all' && (
            <section className="profile-summary" aria-label={translate('음식 기록 분류', language)}>
              {filters.filter(([value]) => value === 'wanted' || value === 'eaten').map(([value, label]) => (
                <button
                  className="summary-card panel"
                  key={value}
                  type="button"
                  onClick={() => selectFilter(value)}
                >
                  <span>{translate(label, language)}</span>
                  <strong>{counts[value]}</strong>
                </button>
              ))}
            </section>
          )}

          {activeFilter !== 'all' && recordsExpanded && <section className="profile-records panel" aria-label={translate(filters.find(([value]) => value === activeFilter)?.[1], language)} {...recordSwipeHandlers}>
            <div className="records-heading-row">
            </div>

            {visibleItems.length > 0 ? (
              <div className="record-list" aria-live="polite" aria-label={translate('관심 목록', language)}>
                {pagedItems.map(item => (
                  <article className="food-record-card food-record-card--food" key={item.key}>
                    <button className="food-record-detail" type="button"
                      aria-label={`${item.foodName || item.foodId || translate('음식 정보', language)} ${translate('상세 결과 보기', language)}`}
                      onClick={() => openFoodRecord(item)}>
                      {item.image ? <img src={item.image} alt="" loading="lazy" /> : <span className="food-record-photo-empty" aria-hidden="true" />}
                      <strong>{item.foodName || item.foodId || translate('음식 정보', language)}</strong>
                    </button>
                    <div className="food-record-management-actions">
                      <button type="button" aria-label={`${translate('기록 종류 수정', language)}: ${item.foodName || item.foodId}`}
                        title={translate('기록 종류 수정', language)} onClick={() => openRecordEdit(item)}>
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>
                      </button>
                      <button type="button" aria-label={`${translate('기록 삭제', language)}: ${item.foodName || item.foodId}`}
                        title={translate('기록 삭제', language)} onClick={() => openRecordDelete(item)}>
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="record-empty" role="status">
                <strong>{translate('기록이 없어요', language)}</strong>
                <Link className="button button-red" to="/food-finder">{translate('음식 찾아보기', language)}</Link>
              </div>
            )}
            {pageCount > 1 && <nav className="record-pagination" aria-label={translate('관심 목록 페이지', language)}>
              <button type="button" disabled={currentPage === 1} onClick={() => selectPage(currentPage - 1)}>{translate('이전', language)}</button>
              <span aria-current="page">{currentPage} / {pageCount}</span>
              <button type="button" disabled={currentPage === pageCount} onClick={() => selectPage(currentPage + 1)}>{translate('다음', language)}</button>
            </nav>}
          </section>}
        </HanjiCard>
      </main>

      <BottomNavigation className="profile-nav" />

      <FloatingScrollButton />
      <ProfileSidebar isOpen={sidebarOpen} isLoggedIn onClose={() => setSidebarOpen(false)} onMessage={setToast} />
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
    </div>
  );
}


import CommonDesignLayout from '../공통/CommonDesignLayout.jsx';
import AppHeader from '../공통/AppHeader.jsx';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useBlocker, useSearchParams } from 'react-router-dom';
import { api, asFood, getSessionUserId, getSessionVersion, hasSession, loadCatalogPage, subscribeSession } from '../../JS/공통/backendApi.js';
import { deleteJournalEntry, readJournal, saveJournalEntry } from '../../JS/공통/foodJournal.js';
import { SharedNavigationSlot } from '../공통/BottomNavigation.jsx';
import LoginConfirmDialog from '../공통/LoginConfirmDialog.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import { ReviewRatingInput } from '../공통/ReviewRating.jsx';
import ReviewPhotoOptions from '../공통/ReviewPhotoOptions.jsx';
import { LanguageScope, translate, useLanguage } from '../공통/i18n/language.js';
import '../../CSS/음식기록/food-journal.css';

const marketFoods = [
  { name: '대구 납작만두', aliases: ['납작만두', '대구납작만두', 'napjakmandu'] },
  { name: '떡볶이', aliases: ['떡볶이', 'tteokbokki'] },
  { name: '어묵', aliases: ['어묵', '어묵꼬치', 'eomuk'] },
];
const photoTypes = 'image/jpeg,image/png,image/webp';

function useCopy() {
  const language = useLanguage();
  return text => translate(text, language);
}

function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function formatDate(date, language) {
  return new Intl.DateTimeFormat(language, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
}

function journalDate(value) {
  const limit = today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '') || value < '0001-01-01' || value > limit) return limit;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? limit : value;
}

function normalize(name) {
  return (name || '').toLowerCase().replace(/\s+/g, '');
}

function JournalPhoto({ photo, src, alt = '', className = '' }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!photo) return;
    const objectUrl = URL.createObjectURL(photo);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photo]);
  const source = photo ? url : src;
  return source ? <img className={className} src={source} alt={alt} translate="no" /> : null;
}

function RecordList({ rows, onOpen }) {
  const language = useLanguage();
  return <ul className="journal-entries">{rows.map(row => (
    <li key={row.id}>
      <button className="journal-entry" type="button" onClick={() => onOpen(row.id)}>
        <JournalPhoto photo={row.photo} className="journal-thumbnail" />
        <span><strong translate="no">{row.catalogName || row.name}</strong><small>{formatDate(row.date, language)}</small></span>
        <span className="journal-chevron" aria-hidden="true">›</span>
      </button>
    </li>
  ))}</ul>;
}

function JournalCalendar({ rows, selectedDate, onSelect }) {
  const t = useCopy();
  const language = useLanguage();
  const limit = today();
  const month = selectedDate.slice(0, 7);
  const first = new Date(month + '-01T00:00:00Z');
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const monthFormat = new Intl.DateTimeFormat(language, { year: 'numeric', month: 'long', timeZone: 'UTC' });
  const weekdayFormat = new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' });
  const numberFormat = new Intl.NumberFormat(language);
  const counts = new Map();
  let total = 0;
  for (const row of rows || []) {
    if (!row.date.startsWith(month + '-')) continue;
    counts.set(row.date, (counts.get(row.date) || 0) + 1);
    total += 1;
  }

  function changeMonth(offset) {
    const next = new Date(first);
    next.setUTCMonth(next.getUTCMonth() + offset);
    onSelect(next.toISOString().slice(0, 10));
  }

  return <section className="journal-card journal-calendar" aria-labelledby="journal-calendar-month">
    <header className="journal-calendar-header">
      <button type="button" className="journal-calendar-arrow" onClick={() => changeMonth(-1)} disabled={month === '0001-01'} aria-label={t('이전 달')}>‹</button>
      <div aria-live="polite" className="journal-calendar-month">
        <h2 id="journal-calendar-month" translate="no">{monthFormat.format(first)}</h2>
        {rows && <span>{t('월간 기록')} <strong translate="no">{numberFormat.format(total)}</strong></span>}
      </div>
      <button type="button" className="journal-calendar-arrow" onClick={() => changeMonth(1)} disabled={month >= limit.slice(0, 7)} aria-label={t('다음 달')}>›</button>
    </header>
    <div className="journal-calendar-days">
      {Array.from({ length: 7 }, (_, index) => (
        <span className="journal-calendar-weekday" key={index} translate="no">{weekdayFormat.format(Date.UTC(2024, 0, index + 7))}</span>
      ))}
      {Array.from({ length: first.getUTCDay() }, (_, index) => <span key={'blank-' + index} aria-hidden="true" />)}
      {Array.from({ length: last.getUTCDate() }, (_, index) => {
        const day = index + 1;
        const date = month + '-' + String(day).padStart(2, '0');
        const count = counts.get(date) || 0;
        const label = formatDate(date, language) + (rows && date <= limit ? ' · ' + t('기록') + ' ' + numberFormat.format(count) : '');
        return <button key={date} type="button" className="journal-calendar-day" aria-label={label}
          aria-pressed={date === selectedDate} aria-current={date === limit ? 'date' : undefined}
          disabled={date > limit} onClick={() => onSelect(date)}>
          <span translate="no">{numberFormat.format(day)}</span>
          {count > 0 && <small aria-hidden="true" translate="no">{numberFormat.format(count)}</small>}
        </button>;
      })}
    </div>
  </section>;
}

function FoodPicker({ initialName, onChoose, onBack }) {
  const t = useCopy();
  const [query, setQuery] = useState(initialName);
  const [matches, setMatches] = useState(null);
  const [failed, setFailed] = useState(false);
  const name = query.trim();

  useEffect(() => {
    setMatches(null);
    setFailed(false);
    if (!name) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      loadCatalogPage(null, 1, name, 8, { signal: controller.signal }).then(result => {
        if (!controller.signal.aborted) setMatches((result.items || []).map(asFood));
      }).catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    }, 220);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [name]);

  return <>
    <JournalHeading title={t('음식 선택')} onBack={onBack} />
    <input className="journal-field" type="search" aria-label={t('음식 검색')} placeholder={t('음식 검색 또는 직접 입력')} maxLength={100} value={query} onChange={event => setQuery(event.target.value)} autoFocus />
    {name && !matches && !failed && <p role="status">{t('음식을 검색하는 중이에요.')}</p>}
    {failed && <p role="status">{t('도감을 불러오지 못했어요. 이름을 직접 입력할 수 있어요.')}</p>}
    {matches?.length === 0 && <p role="status">{t('도감에서 일치하는 음식을 찾지 못했어요.')}</p>}
    {matches?.map(food => <button key={food.id} className="journal-entry journal-card" type="button" onClick={() => onChoose({ foodId: food.id, name: food.nameKo || food.name, catalogName: food.nameKo })}>
      <JournalPhoto src={food.image} className="journal-thumbnail" />
      <strong>{food.nameKo || food.name}</strong><span className="journal-chevron" aria-hidden="true">›</span>
    </button>)}
    {name && <button className="journal-entry journal-card" type="button" onClick={() => onChoose({ foodId: null, name, catalogName: '' })}>
      <strong>{t('입력한 이름으로 기록')}</strong><span className="journal-chevron" aria-hidden="true">›</span>
    </button>}
  </>;
}

function JournalHeading({ title, onBack }) {
  const t = useCopy();
  return <header className="journal-heading">
    {onBack && <button className="journal-back" type="button" onClick={onBack} aria-label={t('뒤로 가기')}>←</button>}
    <h1 translate="no">{title}</h1>
  </header>;
}

function JournalForm({ entry, preset, presetDate, onSave, onBack }) {
  const t = useCopy();
  const [initialDraft] = useState(() => entry || { name: preset, foodId: null, catalogName: '', date: presetDate, memo: '', photo: null });
  const [draft, setDraft] = useState(initialDraft);
  const [picker, setPicker] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const fileInput = useRef(null);
  const cameraInput = useRef(null);
  const cameraPhoto = useRef(null);
  const leaveDialog = useRef(null);
  const saved = useRef(false);
  const recordChanged = ['name', 'foodId', 'catalogName', 'date', 'memo']
    .some(field => draft[field] !== initialDraft[field]);
  // 촬영만 한 경우에는 기록 작성을 시작한 것으로 보지 않습니다.
  const recordPhotoChanged = draft.photo !== initialDraft.photo
    && (!draft.photo || draft.photo !== cameraPhoto.current);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    !saved.current && (recordChanged || recordPhotoChanged) && (
      currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search
    ));
  const blocked = blocker.state === 'blocked';

  useEffect(() => {
    const dialog = leaveDialog.current;
    if (blocked && !dialog.open) dialog.showModal();
    if (!blocked && dialog.open) dialog.close();
  }, [blocked]);

  const leavePrompt = <dialog className="journal-leave-dialog journal-card" ref={leaveDialog}
    aria-labelledby="journal-leave-title" aria-describedby="journal-leave-description"
    onCancel={event => { event.preventDefault(); blocker.reset?.(); }}>
    <strong id="journal-leave-title">{t('작성 중인 기록이 있어요.')}</strong>
    <p id="journal-leave-description">{t('지금 나가면 저장하지 않은 내용이 사라져요.')}</p>
    <div className="journal-leave-actions">
      <button type="button" className="journal-primary" onClick={() => blocker.reset?.()}>{t('계속 작성')}</button>
      <button type="button" className="journal-secondary" disabled={saving} onClick={() => blocker.proceed?.()}>{t('나가기')}</button>
    </div>
  </dialog>;

  async function acceptPhoto(file, fromCamera = false) {
    if (!file) return;
    if (!photoTypes.split(',').includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError(t('10MB 이하의 JPG, PNG 또는 WebP 사진을 선택해 주세요.'));
      return;
    }
    setPreparingPhoto(true);
    try {
      const image = await createImageBitmap(file);
      try {
        if (image.width * image.height > 20_000_000) throw new Error();
        const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        const photo = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
        if (!photo) throw new Error();
        if (fromCamera) cameraPhoto.current = photo;
        setDraft(current => ({ ...current, photo }));
        setError('');
      } finally {
        image.close();
      }
    } catch {
      setError(t('사진을 열 수 없어요. 다른 사진을 선택해 주세요.'));
    } finally {
      setPreparingPhoto(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (saving || preparingPhoto || !draft.name.trim() || !draft.date || draft.date > today()) return;
    setSaving(true);
    setError('');
    try {
      await onSave({
        ...draft, name: draft.name.trim(), memo: draft.memo.trim(),
        id: entry?.id || globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2),
        createdAt: entry?.createdAt || Date.now(),
      }, () => { saved.current = true; });
    } catch {
      setError(t('기록을 저장하지 못했어요. 브라우저의 저장 공간을 확인해 주세요.'));
      setSaving(false);
    }
  }

  if (picker) return <><FoodPicker initialName={draft.catalogName || draft.name} onBack={() => setPicker(false)} onChoose={food => {
    setDraft(current => ({ ...current, ...food }));
    setPicker(false);
  }} />{leavePrompt}</>;

  return <>
    <JournalHeading title={t(entry ? '기록 수정' : '음식 기록하기')} onBack={onBack} />
    <form className="journal-form" onSubmit={submit}>
      <div className="journal-control">
        <label htmlFor="journal-food">{t('음식 이름')}</label>
        <button id="journal-food" type="button" className={'journal-field journal-field-button' + (draft.name ? '' : ' journal-placeholder')} onClick={() => setPicker(true)}>
          <span translate="no">{draft.catalogName || draft.name || t('음식 검색 또는 직접 입력')}</span> <span aria-hidden="true">›</span>
        </button>
      </div>
      <label className="journal-control">{t('먹은 날짜')}
        <input className="journal-field" type="date" required max={today()} value={draft.date} onChange={event => setDraft(current => ({ ...current, date: event.target.value }))} />
      </label>
      <fieldset className="journal-control">
        <legend>{t('사진')} <small>{t('선택')}</small></legend>
        <input hidden ref={fileInput} type="file" accept={photoTypes} onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          acceptPhoto(file);
        }} />
        <input hidden ref={cameraInput} type="file" accept="image/*" capture="environment" onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          acceptPhoto(file, true);
        }} />
        <div className="journal-photo-actions">
          {draft.photo && <JournalPhoto photo={draft.photo} className="journal-preview" alt={t('선택한 음식 사진')} />}
          <button type="button" className="journal-secondary" disabled={preparingPhoto} onClick={() => cameraInput.current?.click()}>{t('직접 촬영')}</button>
          <button type="button" className="journal-secondary" disabled={preparingPhoto} onClick={() => fileInput.current?.click()}>{t('갤러리에서 선택')}</button>
          {draft.photo && <button type="button" className="journal-plain" disabled={preparingPhoto} onClick={() => setDraft(current => ({ ...current, photo: null }))}>{t('사진 삭제')}</button>}
        </div>
      </fieldset>
      <label className="journal-control"><span>{t('메모')} <small>{t('선택')}</small></span>
        <textarea className="journal-field" rows="3" maxLength="500" value={draft.memo} placeholder={t('맛이나 기억을 남겨보세요.')} onChange={event => setDraft(current => ({ ...current, memo: event.target.value }))} />
      </label>
      {error && <p role="alert" className="journal-error">{error}</p>}
      <button className="journal-primary journal-form-submit" type="submit" disabled={!draft.name.trim() || !draft.date || saving || preparingPhoto}>{t(saving ? '저장 중…' : entry ? '변경사항 저장' : '기록 저장')}</button>
    </form>
    {leavePrompt}
  </>;
}

function JournalReview({ entry, onBack, onSuccess }) {
  const t = useCopy();
  const [existing, setExisting] = useState(undefined);
  const [memo, setMemo] = useState('');
  const [rating, setRating] = useState(0);
  const [includePhoto, setIncludePhoto] = useState(false);
  const [photoAction, setPhotoAction] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const photoChoicePending = existing?.photo_url && !existing.public && !photoAction;

  useEffect(() => {
    const controller = new AbortController();
    api('/foods/' + entry.foodId + '/review', { auth: true, signal: controller.signal }).then(review => {
      if (controller.signal.aborted) return;
      setExisting(review);
      setMemo(review?.memo || '');
      setRating(review?.rating || 0);
    }).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [entry.foodId]);

  async function publish(event) {
    event.preventDefault();
    if (busy || photoChoicePending || (!memo.trim() && !rating)) return;
    setBusy(true);
    setError('');
    let reviewSaved = false;
    try {
      const review = await api('/foods/' + entry.foodId + '/review', {
        method: 'PUT', auth: true, json: { public: true, memo: memo.trim(), rating: rating || null, photo_action: photoAction || null },
      });
      reviewSaved = true;
      setExisting(review);
      if (includePhoto && entry.photo) {
        const body = new FormData();
        body.append('image_file', entry.photo, 'food-record.jpg');
        await api('/reviews/' + review.review_id + '/photo', { method: 'POST', auth: true, body });
      }
      onSuccess();
    } catch (error) {
      setError(reviewSaved ? t('리뷰는 게시됐지만 사진을 첨부하지 못했어요. 다시 저장하면 사진을 첨부할 수 있어요.') : error.message);
      setBusy(false);
    }
  }

  return <>
    <JournalHeading title={t(existing ? '내 리뷰 수정' : '리뷰 쓰기')} onBack={onBack} />
    {error && <p role="alert" className="journal-error">{error}</p>}
    {existing === undefined && !error && <p role="status">{t('리뷰를 불러오는 중이에요.')}</p>}
    {existing !== undefined && <form className="journal-form" onSubmit={publish}>
      <div className="journal-control"><strong>{t('음식 이름')}</strong><p className="journal-field" translate="no">{entry.catalogName || entry.name}</p></div>
      <ReviewPhotoOptions review={existing} value={photoAction} onChange={setPhotoAction} disabled={busy} />
      {entry.photo && <label className="journal-photo-consent journal-card">
        <JournalPhoto photo={entry.photo} className="journal-thumbnail" alt={t('기록 사진')} />
        <input type="checkbox" checked={includePhoto} disabled={busy} onChange={event => setIncludePhoto(event.target.checked)} />
        <span>{t('이 사진을 공개 리뷰에 첨부')}</span>
      </label>}
      <ReviewRatingInput value={rating} onChange={setRating} disabled={busy} />
      <label className="journal-control">{t('리뷰 내용')}
        <textarea className="journal-field" rows="4" value={memo} maxLength="200" onChange={event => setMemo(event.target.value)} />
      </label>
      <button type="submit" className="journal-primary journal-form-submit" disabled={busy || photoChoicePending || (!memo.trim() && !rating)}>{t(busy ? '저장 중…' : '공개 리뷰 게시')}</button>
    </form>}
  </>;
}

function Journal({ sidebarLanguage }) {
  const t = useCopy();
  const language = useLanguage();
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const userId = getSessionUserId();
  const scope = userId ? 'user:' + userId : 'device';
  const [params, setParams] = useSearchParams();
  const view = params.get('view') || 'home';
  const id = params.get('id');
  const [collection, setCollection] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(today);
  const [pendingReview, setPendingReview] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [reviewExists, setReviewExists] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deleteDialogRef = useRef(null);
  const rows = collection?.scope === scope ? collection.rows : null;
  const entry = rows?.find(row => row.id === id);
  const showDeleteDialog = deleteOpen && view === 'detail' && Boolean(entry);
  const sorted = [...(rows || [])].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const selectedRows = sorted.filter(row => row.date === selectedDate);
  const searchTerm = normalize(query);
  const searchResults = view === 'list' ? sorted.filter(row =>
    normalize(row.name).includes(searchTerm) || normalize(row.catalogName).includes(searchTerm)) : [];
  const theme = marketFoods.map(food => ({ ...food, done: sorted.some(row => food.aliases.includes(normalize(row.catalogName || row.name))) }));
  const themeCount = theme.filter(food => food.done).length;

  useEffect(() => {
    let active = true;
    setError('');
    readJournal(scope).then(rows => {
      if (active) setCollection({ scope, rows });
    }).catch(() => {
      if (active) setError('음식 기록을 불러오지 못했어요.');
    });
    return () => { active = false; };
  }, [scope]);

  useEffect(() => {
    setReviewExists(null);
    if (view !== 'detail' || !entry?.foodId || !userId) return;
    const controller = new AbortController();
    api('/foods/' + entry.foodId + '/review', { auth: true, signal: controller.signal }).then(review => {
      if (!controller.signal.aborted) setReviewExists({ id: entry.id, exists: Boolean(review) });
    }).catch(() => {});
    return () => controller.abort();
  }, [view, entry?.id, entry?.foodId, sessionVersion, userId]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 2200);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (showDeleteDialog && !dialog.open) dialog.showModal();
    if (!showDeleteDialog && dialog.open) dialog.close();
  }, [showDeleteDialog]);

  function closeDeleteDialog() {
    if (deleting) return;
    setDeleteOpen(false);
    setError('');
  }

  function open(next, values = {}, replace = false) {
    setError('');
    setDeleteOpen(false);
    setParams(next === 'home' ? {} : { view: next, ...values }, { replace });
  }

  function returnToDetail() {
    open('detail', { id, from: params.get('from') || 'home' }, true);
  }

  async function save(entry, onStored) {
    await saveJournalEntry(scope, entry);
    setCollection({ scope, rows: await readJournal(scope) });
    setSelectedDate(entry.date);
    onStored();
    open('detail', { id: entry.id, from: params.get('from') || 'home' }, true);
    setNotice('기록을 저장했어요.');
  }

  async function remove() {
    if (!entry || deleting) return;
    setDeleting(true);
    setError('');
    try {
      await deleteJournalEntry(scope, entry.id);
      if (sessionVersion !== getSessionVersion()) return;
      setCollection(current => current?.scope === scope
        ? { ...current, rows: current.rows.filter(row => row.id !== entry.id) }
        : current);
      open(params.get('from') === 'calendar' ? 'home' : 'list', {}, true);
      setNotice('기록을 삭제했어요.');
    } catch {
      if (sessionVersion === getSessionVersion()) setError('기록을 삭제하지 못했어요.');
    } finally {
      setDeleting(false);
    }
  }

  function openReview() {
    if (userId) open('review', { id, from: params.get('from') || 'home' });
    else setPendingReview(entry);
  }

  async function continueReviewAfterLogin() {
    const loggedInId = getSessionUserId();
    if (!loggedInId || !pendingReview) return;
    const nextScope = 'user:' + loggedInId;
    try {
      await saveJournalEntry(nextScope, pendingReview);
      setCollection({ scope: nextScope, rows: await readJournal(nextScope) });
      open('review', { id: pendingReview.id, from: 'home' });
    } catch {
      setError('기록을 로그인한 계정으로 불러오지 못했어요.');
    } finally {
      setPendingReview(null);
    }
  }

  return <CommonDesignLayout lang={language} className={'app-shell journal-shell' + (view === 'home' ? ' journal-home' : '')}>
    <AppHeader />
    <main className="journal-content" key={view + (id || '')}>
      {notice && <p className="journal-status" role="status">{t(notice)}</p>}
      {error && !showDeleteDialog && <p role="alert" className="journal-error">{t(error)}</p>}
      {view === 'home' ? <>
        <header className="journal-heading journal-section-heading">
          <h1 translate="no">{t('음식 기록')}</h1>
          <button type="button" className="journal-plain journal-all-records" onClick={() => open('list')}>{t('전체 기록')} <span aria-hidden="true">→</span></button>
        </header>
        <JournalCalendar rows={rows} selectedDate={selectedDate} onSelect={setSelectedDate} />
        <section className="journal-card journal-recent">
          <header className="journal-section-heading">
            <h2 aria-live="polite"><time dateTime={selectedDate} translate="no">{formatDate(selectedDate, language)}</time></h2>
            <button type="button" className="journal-primary journal-add-record" onClick={() => open('new', { date: selectedDate, from: 'calendar' })}>
              <span aria-hidden="true">＋</span> {t('기록하기')}
            </button>
          </header>
          {selectedRows.length ? <RecordList rows={selectedRows} onOpen={id => open('detail', { id, from: 'calendar' })} />
            : <p>{t(rows ? '이날은 기록이 없어요.' : '기록을 불러오는 중이에요.')}</p>}
        </section>
        <section>
          <h2>{t('진행 중인 테마')}</h2>
          <button type="button" className="journal-entry journal-card journal-theme" onClick={() => open('theme')}>
            <span><strong>{t('시장 간식 3종')}</strong><small>{themeCount}/3{t('종 기록')}</small></span>
            <span className="journal-chevron" aria-hidden="true">›</span>
          </button>
        </section>
      </> : view === 'new' || (view === 'edit' && entry) ?
        <JournalForm entry={view === 'edit' ? entry : null} preset={params.get('name') || ''} presetDate={journalDate(params.get('date'))} onSave={save}
          onBack={() => view === 'edit' ? returnToDetail() : open(params.get('from') === 'theme' ? 'theme' : 'home')} />
        : view === 'list' ? <>
          <JournalHeading title={t('내 음식 기록')} onBack={() => open('home')} />
          <input type="search" className="journal-field" aria-label={t('음식 이름으로 찾기')} placeholder={t('음식 이름으로 찾기')} value={query} onChange={event => setQuery(event.target.value)} />
          {searchResults.length
            ? <RecordList rows={searchResults} onOpen={id => open('detail', { id, from: 'list' })} />
            : <p>{t(rows ? query ? '일치하는 기록이 없어요.' : '아직 기록이 없어요.' : '기록을 불러오는 중이에요.')}</p>}
        </> : view === 'detail' && entry ? <>
          <JournalHeading title={entry.catalogName || entry.name} onBack={() => {
            const origin = params.get('from');
            open(origin === 'list' || origin === 'theme' ? origin : 'home');
          }} />
          <div className="journal-detail-meta">
            <time dateTime={entry.date}>{formatDate(entry.date, language)}</time>
            <button type="button" className="journal-plain" onClick={() => open('edit', { id, from: params.get('from') || 'home' })}>{t('수정')}</button>
            <button type="button" className="journal-plain" onClick={() => setDeleteOpen(true)}>{t('삭제')}</button>
          </div>
          <JournalPhoto photo={entry.photo} className="journal-detail-photo" alt={entry.catalogName || entry.name} />
          {entry.memo && <section className="journal-card journal-note"><h2>{t('내 메모')}</h2><p translate="no">{entry.memo}</p></section>}
          {entry.foodId && <button type="button" className="journal-secondary" onClick={openReview}>{t(reviewExists?.id === id && reviewExists.exists ? '내 리뷰 수정' : '리뷰 쓰기')}</button>}
        </> : view === 'review' && entry?.foodId && userId ? <JournalReview entry={entry} onBack={returnToDetail} onSuccess={() => {
          returnToDetail();
          setNotice('리뷰를 게시했어요.');
        }} /> : view === 'theme' ? <>
          <JournalHeading title={t('시장 간식 3종')} onBack={() => open('home')} />
          <section className="journal-card journal-note">
            <h2>{themeCount}/3{t('종 기록')}</h2>
            <progress value={themeCount} max="3" aria-label={t('테마 진행도')} />
          </section>
          <ul className="journal-entries">{theme.map(food => <li key={food.name}>
            <button className="journal-entry journal-card" type="button" onClick={() => open('new', { name: food.name, from: 'theme' })}>
              <strong>{t(food.name)}</strong><span className="journal-chevron" aria-hidden="true">{food.done ? '✓' : '›'}</span>
            </button>
          </li>)}</ul>
          <Link className="journal-plain" to="?view=new&from=theme">{t('음식 기록하기')}</Link>
        </> : <>
          <JournalHeading title={t('내 음식 기록')} onBack={() => open('home')} />
          <p role="status">{t(rows ? '이 기록을 찾을 수 없어요.' : '기록을 불러오는 중이에요.')}</p>
        </>}
    </main>
    <SharedNavigationSlot />
    <LanguageScope language={sidebarLanguage}>
      <ProfileSidebar isOpen={sidebarOpen} isLoggedIn={hasSession()}
        onOpen={() => setSidebarOpen(true)} onClose={() => setSidebarOpen(false)} />
    </LanguageScope>
    <dialog className="journal-delete-dialog journal-card" ref={deleteDialogRef} aria-labelledby="journal-delete-title"
      onCancel={event => { event.preventDefault(); closeDeleteDialog(); }}>
      <strong id="journal-delete-title">{t('이 기록을 삭제할까요?')}</strong>
      {showDeleteDialog && error && <p role="alert" className="journal-error">{t(error)}</p>}
      <div className="journal-delete-actions">
        <button type="button" className="journal-secondary" disabled={deleting} onClick={closeDeleteDialog}>{t('취소')}</button>
        <button type="button" className="journal-primary" disabled={deleting} onClick={remove}>{t(deleting ? '삭제 중…' : '기록 삭제')}</button>
      </div>
    </dialog>
    <LoginConfirmDialog open={Boolean(pendingReview)} onCancel={() => setPendingReview(null)} onAuthenticated={continueReviewAfterLogin} showCancel />
  </CommonDesignLayout>;
}

export default function FoodJournalPage() {
  const sidebarLanguage = useLanguage();
  return <LanguageScope language="ko"><Journal sidebarLanguage={sidebarLanguage} /></LanguageScope>;
}

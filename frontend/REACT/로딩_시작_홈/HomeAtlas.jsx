import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { api, asFood, getSessionUserId, getSessionVersion, hasSession, imageUrl, subscribeSession } from '../../JS/공통/backendApi.js';
import { readJournal } from '../../JS/공통/foodJournal.js';
import { translate, useLanguage } from '../공통/i18n/language.js';
import { useTranslatedContent } from '../공통/i18n/content.js';
import atlasBook from '../../assets/home-atlas/food-atlas.svg';
import brandIcon from '../../assets/home-atlas/brand-icon.svg';
import stampFrame from '../../assets/home-atlas/stamp-frame.svg';
import postmark from '../../assets/home-atlas/brand-postmark.svg';
import skyline from '../../assets/home-atlas/korea-skyline.svg';

const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
});
const cycle = (index, size) => (index + size) % size;
const primaryPhoto = food => imageUrl(food?.photos?.[0]);

export function useHomeAtlas(visible) {
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const [day, setDay] = useState(() => dateFormat.format(new Date()));
  const [foods, setFoods] = useState(null);
  const [total, setTotal] = useState(null);
  const [progress, setProgress] = useState(null);

  useEffect(() => {
    if (!visible) return;
    const updateDay = () => setDay(dateFormat.format(new Date()));
    updateDay();
    const timer = setInterval(updateDay, 60000);
    return () => clearInterval(timer);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const request = new AbortController();
    const { signal } = request;
    // 공개 도감 수와 사진이 있는 추천 후보를 별개로 조회합니다.
    api('/foods?size=1', { signal }).then(data => setTotal(data.total)).catch(() => {});
    api('/foods?randomize=true&size=100', { signal }).then(data => {
      const available = data.items.filter(primaryPhoto).sort((a, b) => a.food_id - b.food_id);
      setFoods(available);
    }).catch(() => { if (!signal.aborted) setFoods([]); });
    return () => request.abort();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const request = new AbortController();
    const { signal } = request;

    async function loadProgress() {
      const signedIn = hasSession();
      const userId = getSessionUserId() || (signedIn ? (await api('/auth/me', { auth: true, signal })).user_id : null);
      const [records, journal] = await Promise.all([
        userId ? api('/users/me/foods', { auth: true, signal }) : [],
        readJournal(userId ? 'user:' + userId : 'device')
      ]);
      const discovered = new Set(records.filter(row => row.collected || row.eaten).map(row => Number(row.food_id)));
      const recordedIds = [...new Set(journal.map(row => Number(row.foodId)))]
        .filter(id => Number.isSafeInteger(id) && id > 0 && !discovered.has(id));
      // 비공개 또는 삭제된 음식은 전체 공개 도감 수와 동일한 기준으로 제외합니다.
      for (let offset = 0; offset < recordedIds.length; offset += 8) {
        await Promise.all(recordedIds.slice(offset, offset + 8).map(async id => {
          try {
            await api('/foods/' + id, { signal });
            discovered.add(id);
          } catch (error) {
            if (error.status !== 404) throw error;
          }
        }));
      }
      if (!signal.aborted) setProgress({ sessionVersion, count: discovered.size });
    }

    loadProgress().catch(() => { if (!signal.aborted) setProgress({ sessionVersion, count: null }); });
    return () => request.abort();
  }, [visible, sessionVersion]);

  return useMemo(() => {
    const offset = foods?.length ? Math.floor(Date.parse(day + 'T00:00:00Z') / 86400000) % foods.length : 0;
    const ranked = foods?.length ? [...foods.slice(offset), ...foods.slice(0, offset)] : [];
    const count = progress?.sessionVersion === sessionVersion ? progress.count : null;
    return { total, count, featuredFood: ranked[5] || ranked[0], recommendations: ranked.slice(0, 5), loading: foods === null };
  }, [day, foods, progress, sessionVersion, total]);
}

function AtlasPhoto({ food, className }) {
  const source = primaryPhoto(food);
  const [unavailable, setUnavailable] = useState('');
  if (!source || unavailable === source) {
    return <span className={className + ' atlas-photo-empty'} aria-hidden="true"><img src={brandIcon} alt="" /></span>;
  }
  return <img className={className} src={source} alt="" onError={() => setUnavailable(source)} />;
}

export function HomeAtlasIntro({ food }) {
  const language = useLanguage();
  return <section className="atlas-intro">
    <div className="atlas-intro-copy">
      <h1 id="homeFinderTitle">{language === 'ko'
        ? <>오늘은 어떤<br /><span>한국 음식을 <em>발견</em>할까요?</span></>
        : translate('오늘은 어떤 한국 음식을 발견할까요?', language)}</h1>
      <p>{translate('한국의 맛을 찾고, 기록하고, 나만의 도감을 완성해요.', language)}</p>
    </div>
    <div className="atlas-stamp" aria-hidden="true">
      <div className="atlas-stamp-paper">
        <img className="atlas-stamp-frame" src={stampFrame} alt="" />
        <div className="atlas-stamp-window"><AtlasPhoto food={food} className="atlas-stamp-food" /></div>
      </div>
      <img className="atlas-stamp-mark" src={postmark} alt="" />
    </div>
  </section>;
}

export function HomeAtlasProgress({ count, total }) {
  const language = useLanguage();
  const headingId = useId();
  const known = count !== null && Number.isFinite(total);
  const progress = known && total > 0 ? Math.min(1, count / total) : 0;
  const numbers = new Intl.NumberFormat(language);
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 });
  return <Link className="atlas-progress-card" to="/encyclopedia" aria-labelledby={headingId}>
    <img className="atlas-book" src={atlasBook} alt="" />
    <div className="atlas-progress-content">
      <h2 id={headingId}>{translate('나의 미식 도감', language)}</h2>
      <div className="atlas-progress-summary">
        <div className="atlas-progress-count">
          <small>{translate('지금까지 발견한 한국 음식', language)}</small>
          <div><strong>{count === null ? '—' : numbers.format(count)}</strong><span> / {Number.isFinite(total) ? numbers.format(total) : '—'}{language === 'ko' ? '종' : ''}</span></div>
        </div>
        <div className="atlas-progress-percent">
          <small>{translate('도감 완성률', language)}</small>
          <strong>{known ? percent.format(progress) : '—'}</strong>
        </div>
      </div>
      <progress max="1" value={progress} aria-label={translate('도감 완성률', language)} />
    </div>
    <Chevron />
  </Link>;
}

function Chevron({ previous = false }) {
  return <svg className={previous ? 'atlas-chevron is-previous' : 'atlas-chevron'} viewBox="0 0 16 20"
    fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 3 7 7-7 7" />
  </svg>;
}

export function HomeAtlasRecommendations({ foods, loading }) {
  const language = useLanguage();
  const headingId = useId();
  const [selection, setSelection] = useState({ index: 0, previous: false });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const pointer = useRef(null);
  const suppressClick = useRef(false);
  const index = foods.length ? selection.index % foods.length : 0;
  const food = foods[index];
  const foodName = language === 'ko' ? food?.name_ko : food?.name_en || food?.name_ko;
  const description = language === 'ko' ? food?.description_ko : food?.description_en || food?.description_ko;
  const translated = useTranslatedContent([foodName, description], !['ko', 'en'].includes(language));

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(motion.matches);
    motion.addEventListener('change', update);
    return () => motion.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (foods.length < 2 || hovered || focused || dragging || reducedMotion) return;
    const timer = setInterval(() => {
      if (!document.hidden) setSelection({ index: cycle(index + 1, foods.length), previous: false });
    }, 4000);
    return () => clearInterval(timer);
  }, [foods.length, index, hovered, focused, dragging, reducedMotion]);

  function shift(delta) {
    if (foods.length > 1) setSelection({ index: cycle(index + delta, foods.length), previous: delta < 0 });
  }

  function startSwipe(event) {
    suppressClick.current = false;
    if (event.pointerType === 'mouse' || !event.isPrimary || foods.length < 2) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    setDragging(true);
  }

  function finishSwipe(event) {
    const start = pointer.current;
    pointer.current = null;
    setDragging(false);
    if (!start || event.pointerId !== start.id || event.type === 'pointercancel') return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) >= 34 && Math.abs(dx) > 1.25 * Math.abs(event.clientY - start.y)) {
      suppressClick.current = true;
      shift(dx < 0 ? 1 : -1);
    }
  }

  return <section className="atlas-recommendations" aria-labelledby={headingId}
    onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true); }}
    onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(false); }}
    onFocus={() => setFocused(true)}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <div className="atlas-rec-heading">
      <h2 id={headingId}>{translate('오늘의 추천 음식', language)}</h2>
      {food && <div className="atlas-rec-controls">
        <button type="button" disabled={foods.length < 2} onClick={() => shift(-1)}
          aria-label={translate('이전 음식', language)}><Chevron previous /></button>
        <span>{index + 1} / {foods.length}</span>
        <button type="button" disabled={foods.length < 2} onClick={() => shift(1)}
          aria-label={translate('다음 음식', language)}><Chevron /></button>
      </div>}
    </div>
    {food ? <>
      <div className="atlas-rec-viewport" data-swipe-back="off" onPointerDown={startSwipe} onPointerUp={finishSwipe} onPointerCancel={finishSwipe}>
        <Link key={food.food_id} className={'atlas-rec-card' + (selection.previous ? ' is-previous' : '')}
          to="/food-encyclopedia"
          state={{ food: asFood(food), catalogPhoto: primaryPhoto(food), returnTo: '/?return=home' }}
          onClick={event => { if (suppressClick.current && event.detail > 0) { event.preventDefault(); suppressClick.current = false; } }}>
          <AtlasPhoto className="atlas-rec-image" food={food} />
          <div className="atlas-rec-copy">
            <span className="atlas-rec-badge">{translate('오늘의 PICK', language)}</span>
            <b>{translated.text(foodName)}</b>
            {description && <p>{translated.text(description)}</p>}
          </div>
          <Chevron />
        </Link>
      </div>
      {foods.length > 1 && <div className="atlas-rec-dots" aria-label={translate('추천 음식 페이지', language)}>
        {foods.map((item, i) => <button key={item.food_id} type="button" aria-current={i === index ? 'true' : undefined}
          aria-label={i + 1 + ' / ' + foods.length}
          onClick={() => setSelection({ index: i, previous: i < index })} />)}
      </div>}
    </> : <p className="atlas-rec-empty" role="status">{translate(loading ? '추천 음식을 불러오는 중이에요.' : '지금은 추천 음식을 불러올 수 없어요.', language)}</p>}
  </section>;
}

export function HomeAtlasLandscape() {
  return <img className="atlas-landscape" src={skyline} alt="" aria-hidden="true" />;
}

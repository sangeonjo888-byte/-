import CommonDesignLayout from '../공통/CommonDesignLayout.jsx';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, asFood, getSessionVersion, hasSession, imageUrl, loadCatalogPage, loadFood, localized, subscribeSession } from '../../JS/공통/backendApi.js';
import { foodCategories } from '../../JS/음식 도감/foodCatalog.js';
import { translate, useLanguage } from '../공통/i18n/language.js';
import { useTranslatedContent } from '../공통/i18n/content.js';
import { HanjiCard } from '../공통/HanjiControls.jsx';
import AppHeader from '../공통/AppHeader.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import ProfileSidebar, { SidebarIcon } from '../공통/ProfileSidebar.jsx';
import LoginConfirmDialog from '../공통/LoginConfirmDialog.jsx';
import { ReviewRatingDisplay } from '../공통/ReviewRating.jsx';
import ReviewDate from '../공통/ReviewDate.jsx';
import PublicReviewOverview, { loadPublicReviewRows, matchesReviewRating } from '../공통/PublicReviewOverview.jsx';
import FoodReviews from '../공통/FoodReviews.jsx';
import FoodReviewReport from '../공통/FoodReviewReport.jsx';
import '../../CSS/프로필/profile.css';
import '../../CSS/프로필/reviews-page.css';
import '../../CSS/프로필/review-trash.css';
import { useSwipePagination } from '../공통/useSwipePagination.js';
import PageTurnArrows from '../공통/PageTurnArrows.jsx';
import { ProfileAvatar, useProfileIcon } from '../공통/ProfileIcon.jsx';
import FoodImage from '../공통/FoodImage.jsx';
import PhotoImage from '../공통/PhotoImage.jsx';
import { CombinationReviews } from '../편의점 꿀조합/StoreComboPage.jsx';
import AppSelect from '../공통/AppSelect.jsx';

function ReviewPagination({ page, pageCount, onChange, className, label }) {
  const [pageInput, setPageInput] = useState(String(page));

  useEffect(() => {
    setPageInput(String(page));
  }, [page, pageCount]);

  function applyPage() {
    const raw = pageInput.trim();
    const nextPage = raw && Number.isFinite(Number(raw))
      ? Math.min(pageCount, Math.max(1, Math.trunc(Number(raw))))
      : page;
    setPageInput(String(nextPage));
    if (nextPage !== page) onChange(nextPage);
  }

  return <nav className={className} aria-label={label}>
    <PageTurnArrows direction="previous" page={page} pageCount={pageCount} onChange={onChange} />
    <form className="review-page-jump" onSubmit={event => {
      event.preventDefault();
      applyPage();
    }}>
      <input type="text" inputMode="numeric" enterKeyHint="go"
        aria-label={label} value={pageInput}
        onChange={event => setPageInput(event.target.value.replace(/[^0-9]/g, ''))}
        onBlur={event => {
          if (!event.currentTarget.closest('nav')?.contains(event.relatedTarget)) applyPage();
        }} />
      <span aria-live="polite">/ {pageCount}</span>
    </form>
    <PageTurnArrows direction="next" page={page} pageCount={pageCount} onChange={onChange} />
  </nav>;
}

const categorySources = {
  rice: ['rice'],
  noodles: ['noodles'],
  soups: ['stew'],
  meat: ['grill'],
  snacks: ['street'],
  sides: ['other'],
  jeon: ['other', 'street'],
  desserts: ['other', 'street'],
  drinks: ['other', 'street'],
};
const comboReviewCategories = [
  ['meals', '식사'],
  ['snacks', '간식'],
  ['drinks', '음료'],
];

function ReviewFoodPhotoCard({ food, name, onClick }) {
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const image = typeof food.image === 'string' ? food.image.trim() : '';
  const hasImage = image && !imageUnavailable;

  return (
    <button className="review-food-card review-catalog-card" type="button" aria-label={name} onClick={onClick}>
      {hasImage && <FoodImage food={food} src={image} alt="" loading="lazy" onUnavailable={() => setImageUnavailable(true)} />}
      <span translate="no" className={hasImage ? 'review-catalog-card-name' : 'review-catalog-name-fallback'}>{name}</span>
    </button>
  );
}

function combinationReviewPhotos(combo) {
  return [...(Array.isArray(combo.photos) ? combo.photos : []), combo.photo].filter(Boolean);
}

function ReviewCombinationPhotoCard({ name, photos, onClick }) {
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const photoKey = (photos || []).map(imageUrl).filter(Boolean).join('\n');
  const hasImage = Boolean(photoKey) && !imageUnavailable;
  useEffect(() => setImageUnavailable(false), [photoKey]);

  return (
    <button className="review-combo-card review-catalog-card" type="button" aria-label={name} onClick={onClick}>
      {hasImage && <PhotoImage sources={photos} alt="" loading="lazy" onUnavailable={() => setImageUnavailable(true)} />}
      <span translate="no" className={hasImage ? 'review-catalog-card-name' : 'review-catalog-name-fallback'}>{name}</span>
    </button>
  );
}
const initialReviewCategory = foodCategories.find(category => category.route === 'rice') || foodCategories[0];

async function loadFoodsForCategory(category) {
  const sources = categorySources[category] || [];
  const firstPages = await Promise.all(sources.map(source => loadCatalogPage(source, 1, '', 100)));
  const remainingPages = await Promise.all(firstPages.flatMap((first, sourceIndex) =>
    Array.from({ length: Math.max(0, Math.ceil(first.total / 100) - 1) }, (_, index) =>
      loadCatalogPage(sources[sourceIndex], index + 2, '', 100)
    )
  ));
  const rows = [...firstPages, ...remainingPages].flatMap(page => page.items.map(asFood));
  return [...new Map(rows.filter(food => food.category === category).map(food => [food.id, food])).values()]
    .sort((a, b) => (a.nameKo || a.name).localeCompare(b.nameKo || b.name, 'ko'));
}

const myReviewPageSizes = [5, 10, 20];
const myReviewSortOptions = [
  ['recent', '최신순'],
  ['rating-high', '별점 높은 순'],
  ['rating-low', '별점 낮은 순'],
];
const myReviewTabLabels = {
  ko: ['음식', '편의점'],
  en: ['Food', 'Store'],
  ja: ['料理', 'コンビニ'],
  'zh-CN': ['美食', '便利店'],
  'zh-TW': ['美食', '便利商店'],
  vi: ['Món ăn', 'Cửa hàng'],
  th: ['อาหาร', 'ร้านค้า'],
  id: ['Makanan', 'Toko'],
};

async function loadMyReviewPage(page, size, signal, sort = 'recent') {
  const path = '/users/me/reviews?page=' + page + '&size=' + size;
  const result = await api(sort === 'recent' ? path : path + '&sort=' + sort, { auth: true, signal });
  const rows = Array.isArray(result) ? result : result?.items || [];
  const total = Array.isArray(result) ? rows.length : Number(result?.total) || rows.length;
  const pageRows = Array.isArray(result) ? rows.slice((page - 1) * size, page * size) : rows;
  const foods = new Map();
  await Promise.all(pageRows.map(async review => {
    if (!review.food_id || foods.has(review.food_id)) return;
    try { foods.set(review.food_id, await loadFood(review.food_id)); }
    catch { foods.set(review.food_id, null); }
  }));
  const items = pageRows.map(review => {
    const food = foods.get(review.food_id);
    return {
      ...review,
      food_name_ko: review.food_name_ko || food?.nameKo || '',
      food_name_en: review.food_name_en || food?.nameEn || '',
      foodInfo: food || (review.food_id ? {
        id: review.food_id,
        name: review.food_name_en || review.food_name_ko || '',
        nameKo: review.food_name_ko || '',
        nameEn: review.food_name_en || '',
      } : null),
    };
  });
  return { items, total };
}

async function loadMyCombinationReviews(combinations, signal) {
  const reviews = [];
  let incomplete = false;
  for (let index = 0; index < combinations.length; index += 8) {
    signal.throwIfAborted();
    const batch = await Promise.allSettled(combinations.slice(index, index + 8).map(async combination => {
      const review = await api(`/combinations/${combination.combination_id}/reviews/mine`, { auth: true, signal });
      return review ? { ...review, combination_id: combination.combination_id,
        combination_name: combination.name, combination_name_en: combination.name_en } : null;
    }));
    signal.throwIfAborted();
    for (const result of batch) {
      if (result.status === 'rejected') incomplete = true;
      else if (result.value) reviews.push(result.value);
    }
  }
  reviews.sort((a, b) => String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || '')));
  return { reviews, incomplete };
}

export default function ReviewsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const profileIcon = useProfileIcon();
  const myReviewsLabel = language === 'ko' ? '내 리뷰' : translate('나의 리뷰', language);
  const [foodTabLabel, storeTabLabel] = myReviewTabLabels[language] ?? myReviewTabLabels.en;
  const [selectedCategory, setSelectedCategory] = useState(() => location.state?.returnState?.selectedCategory || initialReviewCategory);
  const [reviewArea, setReviewArea] = useState(() => {
    const restoredArea = location.state?.returnState?.reviewArea;
    return restoredArea === 'food' || restoredArea === 'combinations' ? restoredArea : null;
  });
  const [combinations, setCombinations] = useState([]);
  const [combinationsLoading, setCombinationsLoading] = useState(false);
  const [combinationsError, setCombinationsError] = useState('');
  const [selectedCombination, setSelectedCombination] = useState(() => location.state?.returnState?.selectedCombination || null);
  const [combinationPage, setCombinationPage] = useState(1);
  const [openingCombinationFood, setOpeningCombinationFood] = useState(false);
  const [comboReviewCategory, setComboReviewCategory] = useState('meals');
  const [foods, setFoods] = useState([]);
  const [foodPage, setFoodPage] = useState(1);
  const [foodLoading, setFoodLoading] = useState(false);
  const [selectedFood, setSelectedFood] = useState(() => location.state?.returnState?.selectedFood || null);
  const composingFood = reviewArea === 'food' ? selectedFood : null;
  const composingCombination = reviewArea === 'combinations' ? selectedCombination : null;
  const composerKey = composingFood ? 'food:' + composingFood.id
    : composingCombination ? 'combination:' + composingCombination.combination_id : null;
  const reviewComposerOpen = Boolean(composerKey && location.state?.reviewComposerKey === composerKey);
  const activeReviewComposer = useRef(null);
  const [combinationComposerMount, setCombinationComposerMount] = useState(null);
  const reviewComposerTrigger = useRef(null);
  const reviewComposerHeading = useRef(null);
  const previousReviewComposerOpen = useRef(false);
  const [hasOwnFoodReview, setHasOwnFoodReview] = useState(false);
  activeReviewComposer.current = reviewComposerOpen ? composerKey : null;
  const [reviews, setReviews] = useState([]);
  const [reviewPage, setReviewPage] = useState(1);
  const [publicRating, setPublicRating] = useState(0);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [publicReviewRevision, setPublicReviewRevision] = useState(0);
  const [myReviews, setMyReviews] = useState([]);
  const [myReviewCount, setMyReviewCount] = useState(null);
  const [myPageSize, setMyPageSize] = useState(myReviewPageSizes[0]);
  const [myReviewSort, setMyReviewSort] = useState(myReviewSortOptions[0][0]);
  const [myReviewPage, setMyReviewPage] = useState(1);
  const [myReviewsLoading, setMyReviewsLoading] = useState(false);
  const [myReviewsError, setMyReviewsError] = useState('');
  const [myReviewKind, setMyReviewKind] = useState(() => location.state?.returnState?.myReviewKind || 'food');
  const [myCombinationReviews, setMyCombinationReviews] = useState([]);
  const [myCombinationReviewsLoading, setMyCombinationReviewsLoading] = useState(false);
  const [myCombinationReviewsError, setMyCombinationReviewsError] = useState('');
  const [myCombinationReviewsIncomplete, setMyCombinationReviewsIncomplete] = useState(false);
  const [myCombinationReviewsReady, setMyCombinationReviewsReady] = useState(false);
  const combinationsRequest = useRef(null);
  const [myCombinationReviewPage, setMyCombinationReviewPage] = useState(1);
  const [reviewToDelete, setReviewToDelete] = useState(null);
  const reviewDeleteDialog = useRef(null);
  const reviewDeleteClose = useRef(null);
  const pendingHold = useRef(null);
  const suppressReviewClick = useRef(null);
  const [reviewActionError, setReviewActionError] = useState('');
  const [reviewActionBusy, setReviewActionBusy] = useState(false);
  const [undoIds, setUndoIds] = useState(null);
  const [myFoodReviewRevision, setMyFoodReviewRevision] = useState(0);
  const refreshMyFoodReviewsSilently = useRef(false);
  const [myCombinationReviewRevision, setMyCombinationReviewRevision] = useState(0);
  const refreshMyCombinationReviewsSilently = useRef(false);
  const [myReviewRevision, setMyReviewRevision] = useState(0);
  const reviewAction = useRef(false);
  const [myLoginDialogOpen, setMyLoginDialogOpen] = useState(false);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const apiSession = hasSession();
  const [reviewAccount, setReviewAccount] = useState(null);
  const reviewNickname = reviewAccount?.version === sessionVersion ? reviewAccount.nickname : '';

  useEffect(() => {
    const wasOpen = previousReviewComposerOpen.current;
    previousReviewComposerOpen.current = reviewComposerOpen;
    if (!reviewComposerOpen && !wasOpen) return undefined;
    const frame = requestAnimationFrame(() => {
      const target = reviewComposerOpen ? reviewComposerHeading.current : reviewComposerTrigger.current;
      target?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [reviewComposerOpen]);

  useEffect(() => () => { activeReviewComposer.current = null; }, []);

  useEffect(() => {
    if (!apiSession) return undefined;
    const controller = new AbortController();
    api('/auth/me', { auth: true, signal: controller.signal })
      .then(user => {
        if (!controller.signal.aborted && sessionVersion === getSessionVersion()) {
          setReviewAccount({ version: sessionVersion, nickname: user.nickname_configured === false ? '' : user.nickname });
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [apiSession, sessionVersion]);

  function loadCombinations() {
    if (!combinationsRequest.current) {
      combinationsRequest.current = api('/combinations')
        .then(rows => Array.isArray(rows) ? rows : rows?.items || [])
        .catch(error => { combinationsRequest.current = null; throw error; });
    }
    return combinationsRequest.current;
  }

  useEffect(() => {
    if (reviewArea !== 'combinations' || combinations.length) return undefined;
    const controller = new AbortController();
    setCombinationsLoading(true);
    setCombinationsError('');
    loadCombinations()
      .then(rows => { if (!controller.signal.aborted) setCombinations(rows); })
      .catch(loadError => { if (!controller.signal.aborted) setCombinationsError(loadError.message || translate('목록을 불러오지 못했어요.', language)); })
      .finally(() => { if (!controller.signal.aborted) setCombinationsLoading(false); });
    return () => controller.abort();
  }, [reviewArea, combinations.length, language]);

  useEffect(() => {
    if (reviewArea !== 'food' || !selectedCategory) return undefined;
    let active = true;
    setFoods([]);
    setFoodLoading(true);
    setError('');
    loadFoodsForCategory(selectedCategory.route)
      .then(items => { if (active) setFoods(items); })
      .catch(loadError => { if (active) setError(loadError.message || '음식 목록을 불러오지 못했어요.'); })
      .finally(() => { if (active) setFoodLoading(false); });
    return () => { active = false; };
  }, [reviewArea, selectedCategory]);

  useEffect(() => {
    if (!selectedFood?.id) return undefined;
    let active = true;
    setReviews([]);
    setPublicRating(0);
    setReviewPage(1);
    const controller = new AbortController();
    setHasOwnFoodReview(false);
    setReviewLoading(true);
    setError('');
    Promise.all([
      loadPublicReviewRows('/foods/' + selectedFood.id + '/reviews', controller.signal, apiSession),
      apiSession ? api('/foods/' + selectedFood.id + '/review', { auth: true }).catch(() => null) : Promise.resolve(null),
    ])
      .then(([items, mine]) => {
        if (!active) return;
        setHasOwnFoodReview(Boolean(mine));
        setReviews(items.map(review => ({
          ...review,
          isMine: String(review.review_id) === String(mine?.review_id),
        })));
      })
      .catch(loadError => { if (active) setError(loadError.message || '리뷰를 불러오지 못했어요.'); })
      .finally(() => { if (active) setReviewLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [selectedFood?.id, apiSession, publicReviewRevision]);

  useEffect(() => {
    if (!apiSession) {
      setMyReviews([]);
      setMyReviewCount(null);
      return undefined;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const silent = refreshMyFoodReviewsSilently.current;
    refreshMyFoodReviewsSilently.current = false;
    if (!silent) {
      setMyReviewsLoading(true);
      setMyReviewsError('');
    }
    loadMyReviewPage(myReviewPage, myPageSize, signal, myReviewSort)
      .then(({ items, total }) => {
        if (signal.aborted || getSessionVersion() !== sessionVersion) return;
        setMyReviewsError('');
        setMyReviewCount(total);
        if (myReviewPage > 1 && items.length === 0) {
          setMyReviewPage(Math.max(1, Math.ceil(total / myPageSize)));
          return;
        }
        setMyReviews(items);
      })
      .catch(loadError => {
        if (!silent && !signal.aborted && getSessionVersion() === sessionVersion) {
          setMyReviewsError(loadError.message || '나의 리뷰를 불러오지 못했어요.');
        }
      })
      .finally(() => {
        if (!signal.aborted && getSessionVersion() === sessionVersion) setMyReviewsLoading(false);
      });
    return () => controller.abort();
  }, [apiSession, sessionVersion, myReviewPage, myPageSize, myReviewSort, myReviewRevision, myFoodReviewRevision]);

  useEffect(() => {
    if (!apiSession) {
      setMyCombinationReviews([]);
      setMyCombinationReviewsReady(false);
      return undefined;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const silent = refreshMyCombinationReviewsSilently.current;
    refreshMyCombinationReviewsSilently.current = false;
    if (!silent) {
      setMyCombinationReviewsLoading(true);
      setMyCombinationReviewsError('');
      setMyCombinationReviewsIncomplete(false);
      setMyCombinationReviewsReady(false);
    }
    api('/users/me/combination-reviews', { auth: true, signal })
      .then(reviews => ({ reviews, incomplete: false }))
      .catch(loadError => {
        if (loadError.status !== 404 || signal.aborted) throw loadError;
        return loadCombinations().then(rows => loadMyCombinationReviews(rows, signal));
      })
      .then(({ reviews, incomplete }) => {
        if (signal.aborted || getSessionVersion() !== sessionVersion) return;
        setMyCombinationReviewsError('');
        setMyCombinationReviews(reviews);
        setMyCombinationReviewsIncomplete(incomplete);
        setMyCombinationReviewsReady(!incomplete);
      })
      .catch(loadError => {
        if (!silent && !signal.aborted && loadError.name !== 'AbortError') {
          setMyCombinationReviewsError(loadError.message || '나의 리뷰를 불러오지 못했어요.');
        }
      })
      .finally(() => { if (!signal.aborted) setMyCombinationReviewsLoading(false); });
    return () => controller.abort();
  }, [apiSession, sessionVersion, myReviewRevision, myCombinationReviewRevision]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    setReviewToDelete(null);
    setUndoIds(null);
    setReviewActionError('');
    setReviewActionBusy(false);
    reviewAction.current = false;
  }, [sessionVersion]);

  useEffect(() => {
    setReviewToDelete(null);
    setReviewActionError('');
    suppressReviewClick.current = null;
    return () => {
      window.clearTimeout(pendingHold.current?.timer);
      pendingHold.current = null;
    };
  }, [sessionVersion, myReviewKind, myReviewPage, myCombinationReviewPage, myPageSize, myReviewSort]);

  useEffect(() => {
    const dialog = reviewDeleteDialog.current;
    if (reviewToDelete && !dialog.open) {
      dialog.showModal();
      reviewDeleteClose.current?.focus();
    } else if (!reviewToDelete && dialog.open) {
      dialog.close();
    }
  }, [reviewToDelete]);

  useEffect(() => {
    if (!undoIds) return undefined;
    const timer = window.setTimeout(() => setUndoIds(null), 10000);
    return () => window.clearTimeout(timer);
  }, [undoIds]);

  const foodPageCount = Math.max(1, Math.ceil(foods.length / 10));
  const visibleFoods = foods.slice((foodPage - 1) * 10, foodPage * 10);
  const visibleFoodNames = visibleFoods.map(food => language === 'ko'
    ? food.nameKo || food.name
    : food.nameEn || food.nameKo || food.name);
  const selectedFoodName = language === 'ko'
    ? selectedFood?.nameKo || selectedFood?.name
    : selectedFood?.nameEn || selectedFood?.name;
  const translatedFoodNames = useTranslatedContent([...visibleFoodNames, selectedFoodName || ''], language !== 'ko' && language !== 'en');
  const filteredCombinations = combinations.filter(combo => combo.category === comboReviewCategory);
  const combinationPageCount = Math.max(1, Math.ceil(filteredCombinations.length / 10));
  const visibleCombinations = filteredCombinations.slice((combinationPage - 1) * 10, combinationPage * 10);
  const visibleCombinationNames = visibleCombinations.map(combo => language === 'ko'
    ? combo.name || combo.name_en
    : combo.name_en || combo.name);
  const selectedCombinationName = language === 'ko'
    ? selectedCombination?.name || selectedCombination?.name_en
    : selectedCombination?.name_en || selectedCombination?.name;
  const translatedCombinationNames = useTranslatedContent([...visibleCombinationNames, selectedCombinationName || ''], language !== 'ko' && language !== 'en');
  const combinationSwipeHandlers = useSwipePagination(combinationPage, combinationPageCount, setCombinationPage);
  const filteredPublicReviews = reviews.filter(review => matchesReviewRating(review, publicRating));
  const reviewPageCount = Math.max(1, Math.ceil(filteredPublicReviews.length / 15));
  const visibleReviews = filteredPublicReviews.slice((reviewPage - 1) * 15, reviewPage * 15);
  const myReviewPageCount = Math.max(1, Math.ceil(myReviewCount / myPageSize));
  const myCombinationReviewPageCount = Math.max(1, Math.ceil(myCombinationReviews.length / myPageSize));
  const activeCombinationPage = Math.min(myCombinationReviewPage, myCombinationReviewPageCount);
  const sortedMyCombinationReviews = useMemo(() => {
    if (myReviewSort === 'recent') return myCombinationReviews;
    const direction = myReviewSort === 'rating-high' ? -1 : 1;
    return [...myCombinationReviews].sort((left, right) => direction * (left.rating - right.rating));
  }, [myCombinationReviews, myReviewSort]);
  const visibleMyCombinationReviews = sortedMyCombinationReviews.slice((activeCombinationPage - 1) * myPageSize, activeCombinationPage * myPageSize);
  const combinationReviewCount = myCombinationReviewsReady ? myCombinationReviews.length : null;
  const totalMyReviewCount = myReviewCount !== null && combinationReviewCount !== null
    ? myReviewCount + combinationReviewCount : null;
  const formatCount = count => count === null ? '—' : `${new Intl.NumberFormat(language).format(count)}${language === 'ko' ? '개' : ''}`;
  const visibleMyReviews = myReviewKind === 'food' ? myReviews : visibleMyCombinationReviews;
  const visibleMyReviewsLoading = myReviewKind === 'food' ? myReviewsLoading : myCombinationReviewsLoading;
  const visibleMyReviewsError = myReviewKind === 'food' ? myReviewsError : myCombinationReviewsError;
  const incompleteCombinationReviews = myReviewKind === 'combinations' && myCombinationReviewsIncomplete;
  const visibleMyReviewPage = myReviewKind === 'food' ? myReviewPage : activeCombinationPage;
  const visibleMyReviewPageCount = myReviewKind === 'food' ? myReviewPageCount : myCombinationReviewPageCount;
  const foodSwipeHandlers = useSwipePagination(foodPage, foodPageCount, setFoodPage);
  const publicReviewSwipeHandlers = useSwipePagination(reviewPage, reviewPageCount, setReviewPage);
  const myReviewSwipeHandlers = useSwipePagination(visibleMyReviewPage, visibleMyReviewPageCount,
    myReviewKind === 'food' ? setMyReviewPage : setMyCombinationReviewPage);
  const translatedMyReviewNames = useTranslatedContent(
    myReviews.map(review => review.food_name_en || review.food_name_ko || ''),
    language !== 'ko' && language !== 'en'
  );
  const translatedPublicReviewMemos = useTranslatedContent(visibleReviews.map(review => review.memo || ''), language !== 'ko');
  const translatedMyReviewMemos = useTranslatedContent(myReviews.map(review => review.memo || ''), language !== 'ko');
  const translatedMyCombinationMemos = useTranslatedContent(myCombinationReviews.map(review => review.memo || ''), language !== 'ko');
  function endReviewHold(event) {
    const hold = pendingHold.current;
    if (hold?.pointerId !== event.pointerId) return;
    window.clearTimeout(hold.timer);
    pendingHold.current = null;
  }

  function showReviewDelete(review) {
    if (reviewAction.current) return;
    setReviewActionError('');
    setReviewToDelete(review);
  }

  function startReviewHold(event, review) {
    if (!event.isPrimary || event.button !== 0 || reviewAction.current) return;
    suppressReviewClick.current = null;
    if (event.target.closest('.my-review-more')) return;

    window.clearTimeout(pendingHold.current?.timer);
    const hold = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    hold.timer = window.setTimeout(() => {
      suppressReviewClick.current = review.id;
      showReviewDelete(review);
    }, 550);
    pendingHold.current = hold;
  }

  function trackReviewHold(event) {
    const hold = pendingHold.current;
    if (hold?.pointerId === event.pointerId && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 12) {
      endReviewHold(event);
    }
  }

  async function runReviewAction(action) {
    if (reviewAction.current) return;
    const version = getSessionVersion();
    const stillSignedIn = () => version === getSessionVersion();
    reviewAction.current = true;
    setReviewActionBusy(true);
    setReviewActionError('');
    try {
      await action(stillSignedIn);
    } catch (error) {
      if (!stillSignedIn()) return;
      const message = error.code === 'REVIEW_RESTORE_CONFLICT'
        ? '새 리뷰가 있어요. 휴지통에서 복원할 리뷰를 선택해 주세요.'
        : error.code === 'REVIEW_SELECTION_CHANGED' ? '리뷰 목록이 바뀌었어요. 다시 시도해 주세요.'
        : error.status === 503 || error.status === 404 ? '지금은 리뷰 휴지통을 사용할 수 없어요.'
        : '리뷰를 변경하지 못했어요.';
      if (error.code === 'REVIEW_SELECTION_CHANGED') {
        setMyReviewRevision(value => value + 1);
      }
      setReviewToDelete(null);
      setReviewActionError(message);
    } finally {
      if (stillSignedIn()) {
        reviewAction.current = false;
        setReviewActionBusy(false);
      }
    }
  }

  function openReviewComposer() {
    if (!hasSession()) {
      setMyLoginDialogOpen(true);
      return;
    }
    navigate(location.pathname + location.search, {
      state: { ...location.state, reviewComposerKey: composerKey },
    });
  }

  function closeReviewComposer(expectedKey = composerKey) {
    if (!expectedKey || activeReviewComposer.current !== expectedKey) return;
    activeReviewComposer.current = null;
    navigate(-1);
  }

  function applySavedFoodReview(saved) {
    const id = String(saved.review_id);
    const previous = reviews.find(row => String(row.review_id) === id);
    const updated = {
      ...saved,
      nickname: saved.nickname || previous?.nickname || reviewNickname || translate('내 리뷰', language),
      isMine: true,
    };
    setReviews(rows => {
      const remaining = rows.filter(row => String(row.review_id) !== id);
      return saved.public ? [updated, ...remaining] : remaining;
    });
    setPublicRating(0);
    setReviewPage(1);
    setHasOwnFoodReview(true);
    setError('');
    refreshMyFoodReviewsSilently.current = true;
    setMyFoodReviewRevision(value => value + 1);
    setNotice(translate('리뷰를 저장했어요.', language));
    closeReviewComposer('food:' + saved.food_id);
  }

  function applySavedCombinationReview(saved) {
    refreshMyCombinationReviewsSilently.current = true;
    setMyCombinationReviewRevision(value => value + 1);
    setNotice(translate('리뷰를 저장했어요.', language));
    closeReviewComposer('combination:' + saved.combination_id);
  }

  function refreshReviewLists() {
    setMyReviewRevision(value => value + 1);
    setPublicReviewRevision(value => value + 1);
  }

  function confirmReviewDelete() {
    if (reviewToDelete === null) return;
    return runReviewAction(async stillSignedIn => {
      const { ids } = await api('/users/me/review-trash', {
        auth: true, method: 'POST', json: { kind: myReviewKind, ids: [reviewToDelete.id] },
      });
      if (!stillSignedIn()) return;
      setReviewToDelete(null);
      setUndoIds(ids);
      refreshReviewLists();
    });
  }

  function undoReviewDelete() {
    return runReviewAction(async stillSignedIn => {
      await api('/users/me/review-trash/restore', { auth: true, method: 'POST', json: { ids: undoIds } });
      if (!stillSignedIn()) return;
      setUndoIds(null);
      setNotice(translate('리뷰를 복원했어요.', language));
      refreshReviewLists();
    });
  }

  function handleBack() {
    if (reviewComposerOpen) {
      closeReviewComposer();
      return;
    }
    if (reviewToDelete !== null) {
      if (!reviewAction.current) setReviewToDelete(null);
      return;
    }
    if (selectedCombination) {
      setSelectedCombination(null);
      return;
    }
    if (reviewArea === 'combinations') {
      setReviewArea(null);
      return;
    }
    if (selectedFood) {
      setSelectedFood(null);
      setReviews([]);
      setPublicRating(0);
      setReviewPage(1);
      setError('');
      return;
    }
    if (reviewArea === 'food') {
      if (selectedCategory?.route !== initialReviewCategory.route) {
        setSelectedCategory(initialReviewCategory);
        setFoods([]);
        setFoodPage(1);
        setError('');
      } else {
        setReviewArea(null);
      }
      return;
    }
    navigate('/reviews', { replace: true });
  }

  function openCategory(category) {
    setSelectedCategory(category);
    setSelectedFood(null);
    setFoodPage(1);
    setReviewPage(1);
  }

  async function openCombinationFood(combination) {
    if (openingCombinationFood) return;
    setOpeningCombinationFood(true);
    try {
      const id = combination.food_id ?? combination.food?.food_id ?? combination.food?.id;
      let food = id ? await loadFood(id) : null;
      if (!food) {
        const foodName = combination.name_ko || combination.name || combination.name_en || '';
        if (!foodName.trim()) {
          setNotice(translate('음식 정보를 찾을 수 없어요.', language));
          return;
        }
        const result = await loadCatalogPage('', 1, foodName, 100);
        const candidates = (result.items || []).map(asFood);
        const normalize = value => String(value || '').toLocaleLowerCase().replace(/[\s·ㆍ_-]+/gu, '');
        const expected = normalize(foodName);
        food = candidates.find(candidate => [candidate.nameKo, candidate.nameEn, candidate.name]
          .some(name => normalize(name) === expected))
          || candidates.find(candidate => [candidate.nameKo, candidate.nameEn, candidate.name]
            .some(name => normalize(name).includes(expected) || expected.includes(normalize(name))));
      }
      if (!food?.id) {
        setNotice(translate('음식 정보를 찾을 수 없어요.', language));
        return;
      }
      navigate('/food-encyclopedia', {
        state: {
          food,
          returnTo: '/reviews',
          returnState: { reviewArea: 'combinations', selectedCombination: combination },
        },
      });
    } catch (openError) {
      setNotice(openError.message || translate('음식 정보를 불러오지 못했어요.', language));
    } finally {
      setOpeningCombinationFood(false);
    }
  }

  const isLoggedIn = sessionStorage.getItem('kfoodLoggedIn') === 'true';

  return (
    <CommonDesignLayout className={'app-shell profile-shell reviews-page-shell store-combo-screen' +
      (reviewComposerOpen ? ' is-review-composing' : '')}>
      <AppHeader onBack={handleBack} />
      <main className="profile-main reviews-main" inert={reviewComposerOpen}>
        <HanjiCard className="profile-page-sheet reviews-sheet">
          <header className="profile-welcome reviews-welcome">
            <span className="reviews-welcome-list-icon"><SidebarIcon name="review" /></span>
            <h1>{translate('리뷰', language)}</h1>
          </header>

          <section className="review-my-section" {...myReviewSwipeHandlers}>
          <div className="review-my-heading">
            <div className="review-my-heading-main">
              <h2>{myReviewsLabel}</h2>
              {apiSession && <span aria-live="polite">{formatCount(totalMyReviewCount)}</span>}
            </div>
            {apiSession && <AppSelect className="my-review-sort" menuWidth={152} placement="auto"
              aria-label={translate('리뷰 정렬', language)} disabled={reviewActionBusy}
              value={myReviewSort} options={myReviewSortOptions.map(([value, label]) => ({ value, label: translate(label, language) }))}
              onChange={event => {
                if (event.target.value === myReviewSort) return;
                setMyReviewPage(1);
                setMyCombinationReviewPage(1);
                setMyReviewSort(event.target.value);
              }} />}
          </div>
          <div className="my-review-tools">
            <nav className="my-review-source-tabs" aria-label={translate('나의 리뷰 종류', language)}>
              <button type="button" className={myReviewKind === 'food' ? 'is-active' : ''}
                aria-label={`${translate('음식 리뷰', language)}${apiSession ? ' ' + formatCount(myReviewCount) : ''}`}
                disabled={reviewActionBusy} aria-pressed={myReviewKind === 'food'} aria-expanded={myReviewKind === 'food'} onClick={() => {
                  if (myReviewKind === 'food') return;
                  setMyReviewKind('food');
                }}>
                {foodTabLabel} {apiSession && <b>{formatCount(myReviewCount)}</b>}
              </button>
              <button type="button" className={myReviewKind === 'combinations' ? 'is-active' : ''}
                aria-label={`${translate('편의점 리뷰', language)}${apiSession ? ' ' + formatCount(combinationReviewCount) : ''}`}
                disabled={reviewActionBusy} aria-pressed={myReviewKind === 'combinations'} aria-expanded={myReviewKind === 'combinations'} onClick={() => {
                  if (myReviewKind === 'combinations') return;
                  setMyReviewKind('combinations');
                }}>
                {storeTabLabel} {apiSession && <b>{formatCount(combinationReviewCount)}</b>}
              </button>
            </nav>
            {apiSession &&
              <AppSelect className="my-review-page-size" menuWidth={144} aria-label={translate('리뷰 표시 개수', language)}
                value={String(myPageSize)} disabled={reviewActionBusy}
                options={myReviewPageSizes.map(size => ({
                  value: String(size),
                  label: translate('{count}개씩', language).replace('{count}', new Intl.NumberFormat(language).format(size)),
                }))}
                onChange={event => {
                  const size = Number(event.target.value);
                  if (size === myPageSize) return;
                  setMyReviewPage(1);
                  setMyCombinationReviewPage(1);
                  setMyPageSize(size);
                }} />
            }
          </div>
          {apiSession && (undoIds || reviewActionError) && (
            <div className="review-list-actions">
              {undoIds && <>
                <p className="review-list-action-message" role="status">{translate('리뷰를 휴지통으로 옮겼어요.', language)}</p>
                <button className="button button-outline" type="button" disabled={reviewActionBusy}
                  onClick={undoReviewDelete}>{translate('실행 취소', language)}</button>
              </>}
              {reviewActionError && <p className="review-list-action-message" role="alert">{translate(reviewActionError, language)}</p>}
            </div>
          )}
          {apiSession && incompleteCombinationReviews && (
            <p className="review-browser-state is-error" role="alert">{translate('일부 리뷰를 불러오지 못했어요.', language)}</p>
          )}
          {myReviewKind && (!apiSession ? (
            <div className="review-my-empty">
              <button className="review-login-text" type="button" onClick={() => setMyLoginDialogOpen(true)}>{translate('로그인하기', language)}</button>
            </div>
          ) : visibleMyReviewsLoading ? (
            <p className="review-browser-state" role="status">{translate('나의 리뷰를 불러오는 중이에요.', language)}</p>
          ) : visibleMyReviewsError ? (
            <p className="review-browser-state is-error" role="alert">{translate(visibleMyReviewsError, language)}</p>
          ) : visibleMyReviews.length ? (
            <div className="review-result-list" aria-label={myReviewsLabel}>
              {myReviewKind === 'food' && translatedMyReviewNames.status && <p className="localized-content-status" role="status">{translatedMyReviewNames.status}</p>}
              {myReviewKind === 'food' && translatedMyReviewMemos.status && <p className="localized-content-status" role="status">{translatedMyReviewMemos.status}</p>}
              {myReviewKind === 'combinations' && translatedMyCombinationMemos.status && <p className="localized-content-status" role="status">{translatedMyCombinationMemos.status}</p>}
              {visibleMyReviews.map(review => {
                const name = language === 'en'
                  ? review.combination_id ? localized(review.combination_name, review.combination_name_en) : review.food_name_en || review.food_name_ko || review.foodInfo?.name
                  : language === 'ko'
                    ? review.combination_id ? review.combination_name : review.food_name_ko || review.foodInfo?.nameKo || review.foodInfo?.name
                    : review.combination_id ? localized(review.combination_name, review.combination_name_en) : translatedMyReviewNames.text(review.food_name_en || review.food_name_ko || review.foodInfo?.name || '');
                const displayName = name || `#${review.combination_id || review.food_id}`;
                const deleteTarget = { id: review.review_id, name: displayName };
                const memo = review.memo
                  ? (review.combination_id ? translatedMyCombinationMemos : translatedMyReviewMemos).text(review.memo).trimStart()
                  : '';
                return <article key={review.review_id}
                  className="review-result-card my-review-card"
                  tabIndex={0}
                  aria-label={displayName}
                  aria-keyshortcuts="Delete"
                  onPointerDown={event => startReviewHold(event, deleteTarget)}
                  onPointerMove={trackReviewHold}
                  onPointerUp={endReviewHold}
                  onPointerCancel={endReviewHold}
                  onPointerLeave={endReviewHold}
                  onContextMenu={event => event.preventDefault()}
                  onClickCapture={event => {
                    if (suppressReviewClick.current !== review.review_id || event.detail === 0) return;
                    suppressReviewClick.current = null;
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onKeyDown={event => {
                    if (event.key === 'Delete' && event.target === event.currentTarget) {
                      event.preventDefault();
                      showReviewDelete(deleteTarget);
                    }
                  }}
                >
                  <div className="my-review-card-heading">
                    <ProfileAvatar className="my-review-profile-avatar" icon={profileIcon} />
                    <div className="review-author-name-date">
                      <strong translate="no">{reviewNickname || translate('내 리뷰', language)}</strong>
                      <ReviewDate createdAt={review.created_at} language={language} />
                    </div>
                    <button type="button" className="my-review-more"
                      aria-label={displayName + ' · ' + translate('리뷰 더보기', language)}
                      aria-haspopup="dialog" aria-controls="review-delete-dialog"
                      disabled={reviewActionBusy} onClick={() => showReviewDelete(deleteTarget)}>
                      <span aria-hidden="true">⋯</span>
                    </button>
                  </div>
                  <div className="my-review-card-content">
                    <div className="my-review-card-summary">
                      {review.combination_id ? <button type="button" className="my-review-food-link" onClick={() => {
                        navigate('/store-combos', { state: { openCombinationId: review.combination_id, returnTo: '/reviews',
                          returnState: { myReviewKind: 'combinations' } } });
                      }}>{displayName}</button> : <Link className="my-review-food-link"
                        to="/food-encyclopedia"
                        state={{ food: review.foodInfo || { id: review.food_id, name: review.food_name_en || review.food_name_ko || displayName,
                          nameKo: review.food_name_ko, nameEn: review.food_name_en }, returnTo: '/reviews' }}
                        aria-label={`${displayName} ${translate('음식 정보', language)}`}>{displayName}</Link>}
                      <ReviewRatingDisplay value={review.rating} />
                    </div>
                    {memo && <p>{memo}</p>}
                  </div>
                </article>;
              })}
            </div>
          ) : incompleteCombinationReviews ? null : (
            <div className="review-my-empty"><p>{translate('등록된 리뷰가 없어요', language)}</p></div>
          ))}
          {myReviewKind && apiSession && !visibleMyReviewsLoading && !visibleMyReviewsError && visibleMyReviewPageCount > 1 && <ReviewPagination
            className="review-page-controls" label={translate('나의 리뷰 페이지 이동', language)}
            page={visibleMyReviewPage} pageCount={visibleMyReviewPageCount}
            onChange={myReviewKind === 'food' ? setMyReviewPage : setMyCombinationReviewPage} />}
          </section>

          <section className="review-all-section" aria-labelledby="all-reviews-heading">
          <header className="review-all-heading"><h2 id="all-reviews-heading">{translate('전체 리뷰', language)}</h2></header>
          <nav className="review-area-tabs" aria-label={translate('리뷰 종류', language)}>
            <button type="button" className={reviewArea === 'food' ? 'is-active' : ''} aria-expanded={reviewArea === 'food'}
              onClick={() => {
                if (reviewArea === 'food') {
                  setReviewArea(null);
                  return;
                }
                setReviewArea('food');
                setSelectedCategory(initialReviewCategory);
                setSelectedFood(null);
                setFoods([]);
                setFoodPage(1);
                setReviewPage(1);
                setError('');
              }}>
              {translate('음식 도감', language)}
              <span className="review-area-chevron" aria-hidden="true" />
            </button>
            <button type="button" className={reviewArea === 'combinations' ? 'is-active' : ''} aria-expanded={reviewArea === 'combinations'}
              onClick={() => {
                if (reviewArea === 'combinations') {
                  setReviewArea(null);
                  return;
                }
                setReviewArea('combinations');
                setSelectedCombination(null);
                setComboReviewCategory('meals');
                setCombinationPage(1);
              }}>
              {translate('편의점 꿀조합', language)}
              <span className="review-area-chevron" aria-hidden="true" />
            </button>
          </nav>

          {reviewArea === 'food' && (!selectedFood ? (
            <section className="review-browser-section" {...foodSwipeHandlers}>
              <div className="review-browser-heading">
                <AppSelect
                  className="review-category-select"
                  aria-label={translate('음식 분류', language)}
                  value={selectedCategory.route}
                  onChange={event => {
                    const nextCategory = foodCategories.find(category => category.route === event.target.value);
                    if (nextCategory) openCategory(nextCategory);
                  }}
                  options={foodCategories.map(category => ({ value: category.route, label: translate(category.name, language) }))}
                />
              </div>
              {foodLoading ? <p className="review-browser-state" role="status">{translate('음식 목록을 불러오는 중이에요.', language)}</p>
                : error ? <p className="review-browser-state is-error" role="alert">{error}</p>
                  : foods.length ? <div className="review-food-list">
                    {visibleFoods.map((food, index) => (
                      <ReviewFoodPhotoCard key={food.id} food={food} name={translatedFoodNames.text(visibleFoodNames[index])}
                        onClick={() => { setReviewPage(1); setSelectedFood(food); }} />
                    ))}
                  </div> : <p className="review-browser-state">{translate('이 분류에 등록된 음식이 없어요.', language)}</p>}
              {!foodLoading && foodPageCount > 1 && <nav className="review-food-pagination" aria-label={translate('음식 목록 페이지', language)}>
                <PageTurnArrows direction="previous" page={foodPage} pageCount={foodPageCount} onChange={setFoodPage} />
                <span><strong>{foodPage}</strong> / {foodPageCount}</span>
                <PageTurnArrows direction="next" page={foodPage} pageCount={foodPageCount} onChange={setFoodPage} />
              </nav>}
            </section>
          ) : (
            <section className="review-browser-section" {...publicReviewSwipeHandlers}>
              <h2 className="review-subject-heading">
                <Link className="review-subject-link" to="/food-encyclopedia"
                  state={{
                    food: selectedFood,
                    returnTo: '/reviews',
                    returnState: { reviewArea: 'food', selectedCategory, selectedFood },
                  }}>
                  <FoodImage key={selectedFood.id} food={selectedFood} className="review-subject-photo"
                    fallbackLabel="" alt="" />
                  <span translate="no">{translatedFoodNames.text(selectedFoodName || '')}</span>
                </Link>
              </h2>
              {!reviewLoading && !error && <PublicReviewOverview key={selectedFood.id} reviews={reviews}
                rating={publicRating} onRatingChange={rating => { setPublicRating(rating); setReviewPage(1); }} />}
              {reviewLoading ? <p className="review-browser-state" role="status">{translate('리뷰를 불러오는 중이에요.', language)}</p>
                : error ? <p className="review-browser-state is-error" role="alert">{error}</p>
                  : visibleReviews.length ? <div className="review-result-list" aria-live="polite">
                    {translatedPublicReviewMemos.status && <p className="localized-content-status" role="status">{translatedPublicReviewMemos.status}</p>}
                    {visibleReviews.map(review => (
                      <article className="review-result-card panel" key={review.review_id}>
                        <div className="review-author-line">
                          <ProfileAvatar className="review-author-avatar" icon={review.isMine ? profileIcon : 'wood-1'} />
                          <div className="review-author-name-date">
                            <strong translate="no">{review.nickname || translate('익명', language)}</strong>
                            <ReviewDate createdAt={review.created_at} language={language} />
                          </div>
                        </div>
                        <ReviewRatingDisplay value={review.rating} />
                        {review.memo && <p>{translatedPublicReviewMemos.text(review.memo)}</p>}
                        {review.photo_url && <PhotoImage className="public-review-attachment"
                          src={review.photo_url} alt={translate('리뷰 사진', language)} loading="lazy" />}
                        {!review.isMine && <FoodReviewReport reviewId={review.review_id}
                          author={review.nickname || translate('익명', language)} reported={review.reported}
                          onLoginRequired={() => setMyLoginDialogOpen(true)} />}
                      </article>
                    ))}
                  </div> : <p className="review-browser-state" role="status">{translate(publicRating ? '이 별점의 리뷰가 없어요.' : '등록된 리뷰가 없어요', language)}</p>}
              {!reviewLoading && !error && reviewPageCount > 1 && <nav className="review-page-controls" aria-label={translate('리뷰 페이지 이동', language)}>
                <PageTurnArrows direction="previous" page={reviewPage} pageCount={reviewPageCount} onChange={setReviewPage} />
                <span>{reviewPage} / {reviewPageCount}</span>
                <PageTurnArrows direction="next" page={reviewPage} pageCount={reviewPageCount} onChange={setReviewPage} />
              </nav>}
              <button ref={reviewComposerTrigger} className="review-open-composer" type="button"
                disabled={reviewLoading} onClick={openReviewComposer}>
                {translate(hasOwnFoodReview ? '리뷰 수정' : '리뷰 작성', language)}
              </button>
            </section>
          ))}
          {reviewArea === 'combinations' && <section className="review-combo-browser review-browser-section" {...combinationSwipeHandlers}>
            {selectedCombination ? <>
              <h2 className="review-subject-heading">
                <button type="button" className="review-subject-link review-combo-food-link" disabled={openingCombinationFood}
                  onClick={() => openCombinationFood(selectedCombination)}>
                  <PhotoImage key={selectedCombination.combination_id} sources={combinationReviewPhotos(selectedCombination)}
                    className="review-subject-photo" alt="" />
                  <span translate="no">{translatedCombinationNames.text(selectedCombinationName || '')}</span>
                </button>
              </h2>
              <CombinationReviews combinationId={selectedCombination.combination_id} readOnly
                composerTarget={combinationComposerMount} composerButtonRef={reviewComposerTrigger}
                onOpenComposer={openReviewComposer} onReviewSaved={applySavedCombinationReview} />
            </> : <>
              <div className="review-browser-heading">
                <AppSelect
                  className="review-category-select"
                  aria-label={translate('카테고리', language)}
                  value={comboReviewCategory}
                  onChange={event => { setComboReviewCategory(event.target.value); setCombinationPage(1); }}
                  options={comboReviewCategories.map(([value, label]) => ({ value, label: translate(label, language) }))}
                />
              </div>
              {combinationsLoading ? <p className="review-browser-state" role="status">{translate('불러오는 중…', language)}</p>
                : combinationsError ? <p className="review-browser-state is-error" role="alert">{combinationsError}</p>
                  : visibleCombinations.length ? <div className="review-combo-list">
                    {visibleCombinations.map((combo, index) => {
                      const comboName = translatedCombinationNames.text(visibleCombinationNames[index]);
                      return <ReviewCombinationPhotoCard key={combo.combination_id} name={comboName}
                        photos={combinationReviewPhotos(combo)} onClick={() => setSelectedCombination(combo)} />;
                    })}
                  </div> : <p className="review-browser-state">{translate('등록된 조합이 없어요.', language)}</p>}
              {!combinationsLoading && combinationPageCount > 1 && <nav className="review-page-controls" aria-label={translate('조합 목록 페이지', language)}>
                <PageTurnArrows direction="previous" page={combinationPage} pageCount={combinationPageCount} onChange={setCombinationPage} />
                <span>{combinationPage} / {combinationPageCount}</span>
                <PageTurnArrows direction="next" page={combinationPage} pageCount={combinationPageCount} onChange={setCombinationPage} />
              </nav>}
            </>}
          </section>}
          </section>

        </HanjiCard>
      </main>
      {composerKey && <section className="common-design-content reviews-composer-screen"
        aria-labelledby="reviews-composer-title" inert={!reviewComposerOpen} data-swipe-scroll="true">
        <HanjiCard className="profile-page-sheet reviews-composer-sheet">
          <h1 id="reviews-composer-title" ref={reviewComposerHeading} tabIndex={-1}>
            {composingFood?.name || localized(composingCombination?.name, composingCombination?.name_en)}
          </h1>
          {composingFood
            ? <FoodReviews food={composingFood} composerOnly onReviewSaved={applySavedFoodReview} />
            : <div ref={setCombinationComposerMount} className="store-combination-review-body" />}
        </HanjiCard>
      </section>}
      <BottomNavigation className="profile-nav" />
      <FloatingScrollButton />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)} isOpen={sidebarOpen} isLoggedIn={isLoggedIn} onClose={() => setSidebarOpen(false)} onMessage={setNotice} />
      {notice && <div className="toast show" role="status">{notice}</div>}
      <dialog ref={reviewDeleteDialog} id="review-delete-dialog" className="my-review-delete-dialog"
        aria-labelledby="review-delete-action" aria-describedby="review-delete-target"
        onCancel={event => {
          event.preventDefault();
          if (!reviewAction.current) setReviewToDelete(null);
        }}>
        <p id="review-delete-target">{reviewToDelete?.name}</p>
        <button id="review-delete-action" className="button button-red" type="button" disabled={reviewActionBusy}
          onClick={confirmReviewDelete}>{translate(reviewActionBusy ? '삭제 중…' : '리뷰 내역 삭제', language)}</button>
        <button ref={reviewDeleteClose} className="button button-outline" type="button" disabled={reviewActionBusy}
          onClick={() => setReviewToDelete(null)}>{translate('닫기', language)}</button>
      </dialog>
      <LoginConfirmDialog open={myLoginDialogOpen} onCancel={() => setMyLoginDialogOpen(false)} />
    </CommonDesignLayout>
  );
}

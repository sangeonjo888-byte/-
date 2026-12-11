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
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import LoginConfirmDialog from '../공통/LoginConfirmDialog.jsx';
import { ReviewRatingDisplay } from '../공통/ReviewRating.jsx';
import '../../CSS/공통/hover-help.css';
import '../../CSS/프로필/profile.css';
import '../../CSS/프로필/reviews-page.css';
import { useSwipePagination } from '../공통/useSwipePagination.js';
import PageTurnArrows from '../공통/PageTurnArrows.jsx';
import { ProfileAvatar, useProfileIcon } from '../공통/ProfileIcon.jsx';
import FoodImage from '../공통/FoodImage.jsx';
import PhotoImage from '../공통/PhotoImage.jsx';
import SwipeToDelete from '../공통/SwipeToDelete.jsx';
import { CombinationReviews } from '../편의점 꿀조합/StoreComboPage.jsx';
import AppSelect from '../공통/AppSelect.jsx';
import FoodReviewReport from '../공통/FoodReviewReport.jsx';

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

function ReviewFoodPhotoCard({ food, onClick }) {
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const image = typeof food.image === 'string' ? food.image.trim() : '';
  const hasImage = image && !imageUnavailable;

  return (
    <button className="review-food-card review-catalog-card" type="button" aria-label={food.name} onClick={onClick}>
      {hasImage
        ? <FoodImage food={food} src={image} alt="" loading="lazy" onUnavailable={() => setImageUnavailable(true)} />
        : <span className="review-catalog-name-fallback">{food.name}</span>}
    </button>
  );
}

function ReviewCombinationPhotoCard({ name, photos, onClick }) {
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const photoKey = (photos || []).map(imageUrl).filter(Boolean).join('\n');
  const hasImage = Boolean(photoKey) && !imageUnavailable;
  useEffect(() => setImageUnavailable(false), [photoKey]);

  return (
    <button className="review-combo-card review-catalog-card" type="button" aria-label={name} onClick={onClick}>
      {hasImage
        ? <PhotoImage sources={photos} alt="" loading="lazy" onUnavailable={() => setImageUnavailable(true)} />
        : <span className="review-catalog-name-fallback">{name}</span>}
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

async function loadMyReviewPage(page, size = 10) {
  const result = await api('/users/me/reviews?page=' + page + '&size=' + size, { auth: true });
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
  const [reviews, setReviews] = useState([]);
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewCount, setReviewCount] = useState(0);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [publicReviewRevision, setPublicReviewRevision] = useState(0);
  const [myReviews, setMyReviews] = useState([]);
  const [myReviewCount, setMyReviewCount] = useState(0);
  const [myReviewPage, setMyReviewPage] = useState(1);
  const [myReviewsLoading, setMyReviewsLoading] = useState(false);
  const [myReviewsError, setMyReviewsError] = useState('');
  const [myReviewKind, setMyReviewKind] = useState(() => location.state?.returnState?.myReviewKind || null);
  const [myCombinationReviews, setMyCombinationReviews] = useState([]);
  const [myCombinationReviewsLoading, setMyCombinationReviewsLoading] = useState(false);
  const [myCombinationReviewsError, setMyCombinationReviewsError] = useState('');
  const [myCombinationReviewsIncomplete, setMyCombinationReviewsIncomplete] = useState(false);
  const combinationsRequest = useRef(null);
  const [myCombinationReviewPage, setMyCombinationReviewPage] = useState(1);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedReviewIds, setSelectedReviewIds] = useState(() => new Set());
  const [bulkDeleteMode, setBulkDeleteMode] = useState(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const bulkDeleteDialogRef = useRef(null);
  const [deletingSwipeReview, setDeletingSwipeReview] = useState(false);
  const [myLoginDialogOpen, setMyLoginDialogOpen] = useState(false);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const apiSession = hasSession();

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
    if (!selectedCategory || reviewArea !== 'food') return undefined;
    let active = true;
    setFoods([]);
    setFoodLoading(true);
    setError('');
    loadFoodsForCategory(selectedCategory.route)
      .then(items => { if (active) setFoods(items); })
      .catch(loadError => { if (active) setError(loadError.message || '음식 목록을 불러오지 못했어요.'); })
      .finally(() => { if (active) setFoodLoading(false); });
    return () => { active = false; };
  }, [selectedCategory, reviewArea]);

  useEffect(() => {
    if (!selectedFood?.id) return undefined;
    let active = true;
    setReviews([]);
    setReviewCount(0);
    setReviewLoading(true);
    setError('');
    api('/foods/' + selectedFood.id + '/reviews?page=' + reviewPage + '&size=15&exclude_mine=true', { auth: apiSession })
      .then(result => {
        if (!active) return;
        setReviews(result.items);
        setReviewCount(result.total);
      })
      .catch(loadError => { if (active) setError(loadError.message || '리뷰를 불러오지 못했어요.'); })
      .finally(() => { if (active) setReviewLoading(false); });
    return () => { active = false; };
  }, [selectedFood?.id, reviewPage, apiSession, sessionVersion, publicReviewRevision]);

  useEffect(() => {
    if (!apiSession) {
      setMyReviews([]);
      setMyReviewCount(0);
      return undefined;
    }
    let active = true;
    setMyReviewsLoading(true);
    setMyReviewsError('');
    loadMyReviewPage(myReviewPage)
      .then(({ items, total }) => {
        if (!active) return;
        if (myReviewPage > 1 && items.length === 0) {
          setMyReviewPage(page => Math.max(1, page - 1));
          return;
        }
        setMyReviews(items);
        setMyReviewCount(total);
      })
      .catch(loadError => { if (active) setMyReviewsError(loadError.message || '나의 리뷰를 불러오지 못했어요.'); })
      .finally(() => { if (active) setMyReviewsLoading(false); });
    return () => { active = false; };
  }, [apiSession, sessionVersion, myReviewPage]);

  useEffect(() => {
    if (!apiSession || myReviewKind !== 'combinations') return undefined;
    const controller = new AbortController();
    const { signal } = controller;
    setMyCombinationReviewsLoading(true);
    setMyCombinationReviewsError('');
    setMyCombinationReviewsIncomplete(false);
    loadCombinations().then(rows => loadMyCombinationReviews(rows, signal))
      .then(({ reviews, incomplete }) => {
        if (signal.aborted) return;
        setMyCombinationReviews(reviews);
        setMyCombinationReviewsIncomplete(incomplete);
        setMyCombinationReviewPage(page => Math.min(page, Math.max(1, Math.ceil(reviews.length / 10))));
      })
      .catch(loadError => {
        if (!signal.aborted && loadError.name !== 'AbortError') {
          setMyCombinationReviewsError(loadError.message || '나의 리뷰를 불러오지 못했어요.');
        }
      })
      .finally(() => { if (!signal.aborted) setMyCombinationReviewsLoading(false); });
    return () => controller.abort();
  }, [apiSession, sessionVersion, myReviewKind]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const dialog = bulkDeleteDialogRef.current;
    if (bulkDeleteMode && dialog && !dialog.open) dialog.showModal();
    if (!bulkDeleteMode && dialog?.open) dialog.close();
  }, [bulkDeleteMode]);

  const foodPageCount = Math.max(1, Math.ceil(foods.length / 10));
  const visibleFoods = foods.slice((foodPage - 1) * 10, foodPage * 10);
  const filteredCombinations = combinations.filter(combo => combo.category === comboReviewCategory);
  const combinationPageCount = Math.max(1, Math.ceil(filteredCombinations.length / 10));
  const visibleCombinations = filteredCombinations.slice((combinationPage - 1) * 10, combinationPage * 10);
  const combinationSwipeHandlers = useSwipePagination(combinationPage, combinationPageCount, setCombinationPage);
  const reviewPageCount = Math.max(1, Math.ceil(reviewCount / 15));
  const myReviewPageCount = Math.max(1, Math.ceil(myReviewCount / 10));
  const myCombinationReviewPageCount = Math.max(1, Math.ceil(myCombinationReviews.length / 10));
  const visibleMyCombinationReviews = myCombinationReviews.slice((myCombinationReviewPage - 1) * 10, myCombinationReviewPage * 10);
  const visibleMyReviews = myReviewKind === 'food' ? myReviews : visibleMyCombinationReviews;
  const visibleMyReviewCount = myReviewKind === 'food' ? myReviewCount : myCombinationReviews.length;
  const visibleMyReviewsLoading = myReviewKind === 'food' ? myReviewsLoading : myCombinationReviewsLoading;
  const visibleMyReviewsError = myReviewKind === 'food' ? myReviewsError : myCombinationReviewsError;
  const incompleteCombinationReviews = myReviewKind === 'combinations' && myCombinationReviewsIncomplete;
  const visibleMyReviewPage = myReviewKind === 'food' ? myReviewPage : myCombinationReviewPage;
  const visibleMyReviewPageCount = myReviewKind === 'food' ? myReviewPageCount : myCombinationReviewPageCount;
  const foodSwipeHandlers = useSwipePagination(foodPage, foodPageCount, setFoodPage);
  const publicReviewSwipeHandlers = useSwipePagination(reviewPage, reviewPageCount, setReviewPage);
  const myReviewSwipeHandlers = useSwipePagination(myReviewPage, myReviewPageCount, setMyReviewPage);
  const translatedMyReviewNames = useTranslatedContent(
    myReviews.map(review => review.food_name_en || review.food_name_ko || ''),
    language !== 'ko' && language !== 'en'
  );
  const translatedPublicReviewMemos = useTranslatedContent(reviews.map(review => review.memo || ''), language !== 'ko');
  const translatedMyReviewMemos = useTranslatedContent(myReviews.map(review => review.memo || ''), language !== 'ko');
  const translatedMyCombinationMemos = useTranslatedContent(myCombinationReviews.map(review => review.memo || ''), language !== 'ko');
  const reviewSelectionKey = review => review.combination_id
    ? `combination:${review.combination_id}`
    : `food:${review.review_id}`;

  async function refreshMyReviews(page = myReviewPage) {
    const { items, total } = await loadMyReviewPage(page);
    if (page > 1 && items.length === 0) {
      setMyReviewPage(page - 1);
      return;
    }
    setMyReviews(items);
    setMyReviewCount(total);
  }

  function togglePageReviewSelection() {
    const pageIds = visibleMyReviews.map(reviewSelectionKey);
    setSelectedReviewIds(current => {
      const pageAlreadySelected = pageIds.length > 0 && pageIds.every(id => current.has(id));
      const next = new Set(current);
      pageIds.forEach(id => pageAlreadySelected ? next.delete(id) : next.add(id));
      return next;
    });
  }

  function toggleReviewSelection(review) {
    const id = reviewSelectionKey(review);
    setSelectedReviewIds(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function deleteReviewBySwipe(reviewId) {
    if (reviewId == null || deletingSwipeReview) return false;
    setDeletingSwipeReview(true);
    try {
      await api('/reviews/' + reviewId, { auth: true, method: 'DELETE' });
      setPublicReviewRevision(revision => revision + 1);
      setSelectedReviewIds(current => {
        const next = new Set(current);
        next.delete(`food:${reviewId}`);
        return next;
      });
      await refreshMyReviews(myReviewPage);
      setNotice(translate('리뷰를 삭제했어요.', language));
      return true;
    } catch (deleteError) {
      setNotice(deleteError.message || translate('일부 리뷰를 삭제하지 못했어요.', language));
      return false;
    } finally {
      setDeletingSwipeReview(false);
    }
  }

  async function deleteOwnReview(review) {
    if (!review.combination_id) return deleteReviewBySwipe(review.review_id);
    if (deletingSwipeReview) return false;
    setDeletingSwipeReview(true);
    try {
      await api(`/combinations/${review.combination_id}/reviews/mine`, { auth: true, method: 'DELETE' });
      setMyCombinationReviews(items => items.filter(item => item.review_id !== review.review_id));
      setSelectedReviewIds(current => {
        const next = new Set(current);
        next.delete(reviewSelectionKey(review));
        return next;
      });
      setNotice(translate('리뷰를 삭제했어요.', language));
      return true;
    } catch (deleteError) {
      setNotice(deleteError.message || translate('일부 리뷰를 삭제하지 못했어요.', language));
      return false;
    } finally { setDeletingSwipeReview(false); }
  }

  function exitSelectionMode() {
    setSelectionMode(false);
    setSelectedReviewIds(new Set());
  }

  async function confirmBulkDelete() {
    if (!bulkDeleteMode || bulkDeleting) return;
    if (bulkDeleteMode === 'all' && incompleteCombinationReviews) return;
    const sessionVersion = getSessionVersion();
    setBulkDeleting(true);
    setMyReviewsError('');
    try {
      let reviewKeys;
      if (bulkDeleteMode === 'all' && myReviewKind === 'food') {
        const firstPage = await loadMyReviewPage(1, 15);
        const pageCount = Math.ceil(firstPage.total / 15);
        const rest = await Promise.all(Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
          loadMyReviewPage(index + 2, 15)
        ));
        reviewKeys = [firstPage, ...rest].flatMap(page => page.items.map(review => `food:${review.review_id}`));
      } else if (bulkDeleteMode === 'all') {
        reviewKeys = myCombinationReviews.map(reviewSelectionKey);
      } else {
        reviewKeys = [...selectedReviewIds];
      }

      if (sessionVersion !== getSessionVersion()) return;
      const results = await Promise.allSettled(reviewKeys.map(key => {
        const [type, id] = key.split(':');
        return type === 'combination'
          ? api(`/combinations/${id}/reviews/mine`, { auth: true, method: 'DELETE' })
          : api('/reviews/' + id, { auth: true, method: 'DELETE' });
      }));
      setBulkDeleteMode(null);
      exitSelectionMode();
      const succeededKeys = new Set(reviewKeys.filter((_, index) => results[index].status === 'fulfilled'));
      if (myReviewKind === 'food') {
        if (succeededKeys.size) setPublicReviewRevision(revision => revision + 1);
        const nextPage = bulkDeleteMode === 'all' ? 1 : myReviewPage;
        if (bulkDeleteMode === 'all') setMyReviewPage(1);
        await refreshMyReviews(nextPage);
      } else {
        setMyCombinationReviews(items => items.filter(review => !succeededKeys.has(reviewSelectionKey(review))));
        setMyCombinationReviewPage(page => Math.min(page, Math.max(1, Math.ceil((myCombinationReviews.length - succeededKeys.size) / 10))));
      }
      if (results.some(result => result.status === 'rejected')) {
        if (myReviewKind === 'food') setMyReviewsError(translate('일부 리뷰를 삭제하지 못했어요.', language));
        else setMyCombinationReviewsError(translate('일부 리뷰를 삭제하지 못했어요.', language));
      } else {
        setNotice(translate('리뷰를 삭제했어요.', language));
      }
    } catch (actionError) {
      setBulkDeleteMode(null);
      if (myReviewKind === 'food') setMyReviewsError(actionError.message || translate('리뷰를 삭제하지 못했어요.', language));
      else setMyCombinationReviewsError(actionError.message || translate('리뷰를 삭제하지 못했어요.', language));
    } finally {
      setBulkDeleting(false);
    }
  }

  function handleBack() {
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
      setReviewCount(0);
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
    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) navigate(-1);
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
    <div className="app-shell profile-shell reviews-page-shell store-combo-screen">
      <AppHeader onBack={handleBack} />
      <main className="profile-main reviews-main">
        <HanjiCard className="profile-page-sheet reviews-sheet">
          <header className="profile-welcome reviews-welcome">
            <ProfileAvatar className="profile-avatar-large" />
            <div>
              <div className="heading-help-row">
                <h1>{translate('리뷰', language)}</h1>
                <button type="button" className="heading-help-trigger"
                  aria-label={translate('리뷰 안내', language)} aria-describedby="reviewsIntroHelp">?</button>
                <span className="heading-help-tooltip" id="reviewsIntroHelp" role="tooltip">
                  {translate('여기는 리뷰만 볼 수 있어요.', language)}
                </span>
              </div>
            </div>
          </header>

          <section className="review-my-section" {...myReviewSwipeHandlers}>
          <div className="review-my-heading">
            <div className="review-my-heading-main">
              <h2>{translate('나의 리뷰', language)}</h2>
              <span>{translate(`${visibleMyReviewCount}개`, language)}</span>
            </div>
            {apiSession && visibleMyReviewCount > 0 && <div className="review-my-bulk-actions">
              {!selectionMode ? <button type="button" onClick={() => setSelectionMode(true)}>{translate('선택', language)}</button> : <>
                <button type="button" onClick={togglePageReviewSelection}>
                  {translate(visibleMyReviews.length > 0 && visibleMyReviews.every(review => selectedReviewIds.has(reviewSelectionKey(review))) ? '선택 해제' : '전체 선택', language)}
                </button>
                <button type="button" className="is-danger" disabled={selectedReviewIds.size === 0}
                  onClick={() => setBulkDeleteMode('selected')}>
                  {translate('선택 삭제', language)}{selectedReviewIds.size > 0 ? ` (${selectedReviewIds.size})` : ''}
                </button>
                <button type="button" className="is-danger" disabled={incompleteCombinationReviews} onClick={() => setBulkDeleteMode('all')}>{translate('전체 삭제', language)}</button>
                <button type="button" onClick={exitSelectionMode}>{translate('취소', language)}</button>
              </>}
            </div>}
          </div>
          <nav className="my-review-source-tabs" aria-label={translate('나의 리뷰 종류', language)}>
            <button type="button" className={myReviewKind === 'food' ? 'is-active' : ''}
              aria-pressed={myReviewKind === 'food'} aria-expanded={myReviewKind === 'food'} onClick={() => {
                setMyReviewKind(current => current === 'food' ? null : 'food');
                setSelectionMode(false);
                setSelectedReviewIds(new Set());
              }}>
              {translate('음식 도감', language)}
            </button>
            <button type="button" className={myReviewKind === 'combinations' ? 'is-active' : ''}
              aria-pressed={myReviewKind === 'combinations'} aria-expanded={myReviewKind === 'combinations'} onClick={() => {
                setMyReviewKind(current => current === 'combinations' ? null : 'combinations');
                setSelectionMode(false);
                setSelectedReviewIds(new Set());
              }}>
              {translate('편의점 꿀조합', language)}
            </button>
          </nav>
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
            <div className="review-result-list" aria-label={translate('나의 리뷰', language)}>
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
                const selectionKey = reviewSelectionKey(review);
                const isSelected = selectedReviewIds.has(selectionKey);
                return <SwipeToDelete key={review.review_id} enabled={!selectionMode} disabled={deletingSwipeReview}
                  label={name} actionLabel={translate('삭제', language)} onDelete={() => deleteOwnReview(review)}>
                <article
                  className={'review-result-card panel my-review-card' + (isSelected ? ' is-selected' : '') + (selectionMode ? ' is-selectable' : '')}
                  onClick={event => {
                    if (!selectionMode || event.target.closest('button, input, label')) return;
                    if (event.target.closest('a')) event.preventDefault();
                    toggleReviewSelection(review);
                  }}
                >
                  <div className="my-review-card-heading">
                    {review.combination_id ? <button type="button" className="my-review-food-link" onClick={event => {
                      if (selectionMode) { event.preventDefault(); toggleReviewSelection(review); return; }
                      navigate('/store-combos', { state: { openCombinationId: review.combination_id, returnTo: '/reviews',
                        returnState: { myReviewKind: 'combinations' } } });
                    }}>{displayName}</button> : <Link className="my-review-food-link"
                      to="/food-encyclopedia"
                      state={{ food: review.foodInfo || { id: review.food_id, name: review.food_name_en || review.food_name_ko || displayName,
                        nameKo: review.food_name_ko, nameEn: review.food_name_en }, returnTo: '/reviews' }}
                      aria-label={`${displayName} ${translate('음식 정보', language)}`}>{displayName}</Link>}
                    {selectionMode && <label className="my-review-select-control">
                      <input type="checkbox" checked={isSelected} aria-label={`${translate('리뷰 선택', language)} ${displayName}`}
                        onChange={() => toggleReviewSelection(review)} />
                    </label>}
                  </div>
                  <ReviewRatingDisplay value={review.rating} />
                  {review.memo && <p translate="no">{review.combination_id ? translatedMyCombinationMemos.text(review.memo) : translatedMyReviewMemos.text(review.memo)}</p>}
                </article>
                </SwipeToDelete>;
              })}
            </div>
          ) : incompleteCombinationReviews ? null : (
            <div className="review-my-empty"><p>{translate('등록된 리뷰가 없어요', language)}</p></div>
          ))}
          {myReviewKind && apiSession && !visibleMyReviewsLoading && !visibleMyReviewsError && visibleMyReviewCount > 10 && <nav className="review-page-controls" aria-label={translate('나의 리뷰 페이지 이동', language)}>
            <PageTurnArrows direction="previous" page={visibleMyReviewPage} pageCount={visibleMyReviewPageCount}
              onChange={myReviewKind === 'food' ? setMyReviewPage : setMyCombinationReviewPage} />
            <span>{visibleMyReviewPage} / {visibleMyReviewPageCount}</span>
            <PageTurnArrows direction="next" page={visibleMyReviewPage} pageCount={visibleMyReviewPageCount}
              onChange={myReviewKind === 'food' ? setMyReviewPage : setMyCombinationReviewPage} />
          </nav>}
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
                    {visibleFoods.map(food => (
                      <ReviewFoodPhotoCard key={food.id} food={food} onClick={() => { setReviewPage(1); setSelectedFood(food); }} />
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
              <div className="review-browser-heading">
                <h2><Link className="review-selected-food-link" to="/food-encyclopedia"
                  state={{
                    food: selectedFood,
                    returnTo: '/reviews',
                    returnState: { reviewArea: 'food', selectedCategory, selectedFood },
                  }}>{selectedFood.name}</Link></h2>
                {!reviewLoading && <span>{translate(`${reviewCount}개`, language)}</span>}
              </div>
              {reviewLoading ? <p className="review-browser-state" role="status">{translate('리뷰를 불러오는 중이에요.', language)}</p>
                : error ? <p className="review-browser-state is-error" role="alert">{error}</p>
                  : reviews.length ? <div className="review-result-list" aria-live="polite">
                    {translatedPublicReviewMemos.status && <p className="localized-content-status" role="status">{translatedPublicReviewMemos.status}</p>}
                    {reviews.map(review => (
                      <article className="review-result-card panel" key={review.review_id}>
                        <div className="review-author-line">
                          <ProfileAvatar className="review-author-avatar" icon="wood-1" />
                          <strong translate="no">{review.nickname || translate('익명', language)}</strong>
                        </div>
                        <ReviewRatingDisplay value={review.rating} />
                        {review.memo && <p>{translatedPublicReviewMemos.text(review.memo)}</p>}
                        <FoodReviewReport key={review.revision} reviewId={review.review_id}
                          author={review.nickname || translate('익명', language)} reported={review.reported}
                          onLoginRequired={() => setMyLoginDialogOpen(true)} />
                      </article>
                    ))}
                  </div> : <p className="review-browser-state">{translate('등록된 리뷰가 없어요', language)}</p>}
              {!reviewLoading && !error && reviewCount > 15 && <nav className="review-page-controls" aria-label={translate('리뷰 페이지 이동', language)}>
                <PageTurnArrows direction="previous" page={reviewPage} pageCount={reviewPageCount} onChange={setReviewPage} />
                <span>{reviewPage} / {reviewPageCount}</span>
                <PageTurnArrows direction="next" page={reviewPage} pageCount={reviewPageCount} onChange={setReviewPage} />
              </nav>}
              <button className="review-open-composer" type="button" onClick={() => navigate('/food-encyclopedia', {
                state: {
                  food: selectedFood,
                  focusReviewComposer: true,
                  returnTo: '/reviews',
                  returnState: { reviewArea: 'food', selectedCategory, selectedFood },
                },
              })}>{translate('리뷰 작성', language)}</button>
            </section>
          ))}
          {reviewArea === 'combinations' && <section className="review-combo-browser review-browser-section" {...combinationSwipeHandlers}>
            {selectedCombination ? <>
              <div className="review-browser-heading review-combination-heading">
                <h2><button type="button" className="review-combo-food-link" disabled={openingCombinationFood}
                  onClick={() => openCombinationFood(selectedCombination)}>
                  {localized(selectedCombination.name, selectedCombination.name_en)}
                </button></h2>
              </div>
              <CombinationReviews combinationId={selectedCombination.combination_id} readOnly />
              <button className="review-open-composer" type="button" onClick={() => navigate('/store-combos', {
                state: {
                  openCombinationId: selectedCombination.combination_id,
                  returnTo: '/reviews',
                  returnState: { reviewArea: 'combinations', selectedCombination, comboReviewCategory },
                },
              })}>{translate('리뷰 작성', language)}</button>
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
                    {visibleCombinations.map(combo => {
                      const comboName = localized(combo.name, combo.name_en);
                      const photos = [
                        ...(Array.isArray(combo.photos) ? combo.photos : []),
                        combo.photo
                      ].filter(Boolean);
                      return <ReviewCombinationPhotoCard key={combo.combination_id} name={comboName} photos={photos} onClick={() => setSelectedCombination(combo)} />;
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
      <BottomNavigation className="profile-nav" />
      <FloatingScrollButton />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)} isOpen={sidebarOpen} isLoggedIn={isLoggedIn} onClose={() => setSidebarOpen(false)} onMessage={setNotice} />
      {notice && <div className="toast show" role="status">{notice}</div>}
      <LoginConfirmDialog open={myLoginDialogOpen} onCancel={() => setMyLoginDialogOpen(false)} />
      <dialog className="review-bulk-delete-dialog" ref={bulkDeleteDialogRef}
        onClose={() => setBulkDeleteMode(null)} aria-labelledby="review-bulk-delete-title">
        <h2 id="review-bulk-delete-title">{translate(bulkDeleteMode === 'all' ? '모든 리뷰를 삭제할까요?' : '선택한 리뷰를 삭제할까요?', language)}</h2>
        <div className="review-bulk-delete-actions">
          <button type="button" className="button button-outline" disabled={bulkDeleting}
            onClick={() => setBulkDeleteMode(null)}>{translate('취소', language)}</button>
          <button type="button" className="button button-red" disabled={bulkDeleting}
            onClick={confirmBulkDelete}>{translate(bulkDeleting ? '삭제 중…' : '삭제', language)}</button>
        </div>
      </dialog>
    </div>
  );
}

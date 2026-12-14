import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, asFood, hasSession, loadCatalogPage } from '../../JS/공통/backendApi.js';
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
import { ProfileAvatar } from '../공통/ProfileIcon.jsx';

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
  const items = Array.isArray(result) ? result : result?.items || [];
  return { items, total: Array.isArray(result) ? items.length : Number(result?.total) || 0 };
}

export default function ReviewsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [foods, setFoods] = useState([]);
  const [foodPage, setFoodPage] = useState(1);
  const [foodLoading, setFoodLoading] = useState(false);
  const [selectedFood, setSelectedFood] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewCount, setReviewCount] = useState(0);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [myReviews, setMyReviews] = useState([]);
  const [myReviewCount, setMyReviewCount] = useState(0);
  const [myReviewPage, setMyReviewPage] = useState(1);
  const [myReviewsLoading, setMyReviewsLoading] = useState(false);
  const [myReviewsError, setMyReviewsError] = useState('');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedReviewIds, setSelectedReviewIds] = useState(() => new Set());
  const [bulkDeleteMode, setBulkDeleteMode] = useState(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const bulkDeleteDialogRef = useRef(null);
  const [myLoginDialogOpen, setMyLoginDialogOpen] = useState(false);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const apiSession = hasSession();

  useEffect(() => {
    if (!selectedCategory) return undefined;
    let active = true;
    setFoods([]);
    setFoodLoading(true);
    setError('');
    loadFoodsForCategory(selectedCategory.route)
      .then(items => { if (active) setFoods(items); })
      .catch(loadError => { if (active) setError(loadError.message || '음식 목록을 불러오지 못했어요.'); })
      .finally(() => { if (active) setFoodLoading(false); });
    return () => { active = false; };
  }, [selectedCategory]);

  useEffect(() => {
    if (!selectedFood?.id) return undefined;
    let active = true;
    setReviews([]);
    setReviewCount(0);
    setReviewLoading(true);
    setError('');
    api('/foods/' + selectedFood.id + '/reviews?page=' + reviewPage)
      .then(result => {
        if (!active) return;
        const items = Array.isArray(result) ? result : result?.items || [];
        setReviews(items);
        setReviewCount(Array.isArray(result) ? items.length : Number(result?.total) || 0);
      })
      .catch(loadError => { if (active) setError(loadError.message || '리뷰를 불러오지 못했어요.'); })
      .finally(() => { if (active) setReviewLoading(false); });
    return () => { active = false; };
  }, [selectedFood?.id, reviewPage]);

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
  }, [apiSession, myReviewPage]);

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

  const selectedCategoryName = useMemo(() => selectedCategory
    ? translate(selectedCategory.name, language)
    : '', [language, selectedCategory]);
  const foodPageCount = Math.max(1, Math.ceil(foods.length / 10));
  const visibleFoods = foods.slice((foodPage - 1) * 10, foodPage * 10);
  const reviewPageCount = Math.max(1, Math.ceil(reviewCount / 15));
  const myReviewPageCount = Math.max(1, Math.ceil(myReviewCount / 10));
  const foodSwipeHandlers = useSwipePagination(foodPage, foodPageCount, setFoodPage);
  const publicReviewSwipeHandlers = useSwipePagination(reviewPage, reviewPageCount, setReviewPage);
  const myReviewSwipeHandlers = useSwipePagination(myReviewPage, myReviewPageCount, setMyReviewPage);
  const translatedMyReviewNames = useTranslatedContent(
    myReviews.map(review => review.food_name_en || review.food_name_ko || ''),
    language !== 'ko' && language !== 'en'
  );
  const translatedPublicReviewMemos = useTranslatedContent(reviews.map(review => review.memo || ''), language !== 'ko');
  const translatedMyReviewMemos = useTranslatedContent(myReviews.map(review => review.memo || ''), language !== 'ko');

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
    const pageIds = myReviews.map(review => review.review_id);
    const pageAlreadySelected = pageIds.length > 0 && pageIds.every(id => selectedReviewIds.has(id));
    setSelectedReviewIds(current => {
      const next = new Set(current);
      pageIds.forEach(id => pageAlreadySelected ? next.delete(id) : next.add(id));
      return next;
    });
  }

  function exitSelectionMode() {
    setSelectionMode(false);
    setSelectedReviewIds(new Set());
  }

  async function confirmBulkDelete() {
    if (!bulkDeleteMode || bulkDeleting) return;
    setBulkDeleting(true);
    setMyReviewsError('');
    try {
      let reviewIds;
      if (bulkDeleteMode === 'all') {
        const firstPage = await loadMyReviewPage(1, 15);
        const pageCount = Math.ceil(firstPage.total / 15);
        const rest = await Promise.all(Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
          loadMyReviewPage(index + 2, 15)
        ));
        reviewIds = [firstPage, ...rest].flatMap(page => page.items.map(review => review.review_id));
      } else {
        reviewIds = [...selectedReviewIds];
      }

      const results = await Promise.allSettled(reviewIds.map(reviewId =>
        api('/reviews/' + reviewId, { auth: true, method: 'DELETE' })
      ));
      setBulkDeleteMode(null);
      exitSelectionMode();
      const nextPage = bulkDeleteMode === 'all' ? 1 : myReviewPage;
      if (bulkDeleteMode === 'all') setMyReviewPage(1);
      await refreshMyReviews(nextPage);
      if (results.some(result => result.status === 'rejected')) {
        setMyReviewsError(translate('일부 리뷰를 삭제하지 못했어요.', language));
      } else {
        setNotice(translate('리뷰를 삭제했어요.', language));
      }
    } catch (actionError) {
      setBulkDeleteMode(null);
      setMyReviewsError(actionError.message || translate('리뷰를 삭제하지 못했어요.', language));
    } finally {
      setBulkDeleting(false);
    }
  }

  function handleBack() {
    if (selectedFood) {
      setSelectedFood(null);
      setReviews([]);
      setReviewCount(0);
      setReviewPage(1);
      setError('');
      return;
    }
    if (selectedCategory) {
      setSelectedCategory(null);
      setFoods([]);
      setFoodPage(1);
      setError('');
      return;
    }
    location.key !== 'default' && Number(window.history.state?.idx) > 0
      ? navigate(-1)
      : navigate('/', { replace: true });
  }

  function openCategory(category) {
    setSelectedCategory(category);
    setSelectedFood(null);
    setFoodPage(1);
    setReviewPage(1);
  }

  const isLoggedIn = sessionStorage.getItem('kfoodLoggedIn') === 'true';

  return (
    <div className="app-shell profile-shell reviews-page-shell">
      <AppHeader onBack={handleBack} onProfileClick={() => setSidebarOpen(open => !open)} />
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
                  {translate('분류와 음식을 선택하면 해당 음식의 리뷰만 표시돼요.', language)}
                </span>
              </div>
            </div>
          </header>

          {!selectedCategory ? (
            <section className="review-category-grid" aria-label={translate('음식 분류', language)}>
              {foodCategories.map(category => (
                <button className="review-category-card panel" key={category.route} type="button" onClick={() => openCategory(category)}>
                  <span aria-hidden="true">{category.icon}</span>
                  <strong>{translate(category.name, language)}</strong>
                </button>
              ))}
            </section>
          ) : !selectedFood ? (
            <section className="review-browser-section" {...foodSwipeHandlers}>
              <div className="review-browser-heading">
                <h2>{selectedCategoryName}</h2>
              </div>
              {foodLoading ? <p className="review-browser-state" role="status">{translate('음식 목록을 불러오는 중이에요.', language)}</p>
                : error ? <p className="review-browser-state is-error" role="alert">{error}</p>
                  : foods.length ? <div className="review-food-list">
                    {visibleFoods.map(food => (
                      <button className="review-food-card panel" key={food.id} type="button" onClick={() => { setReviewPage(1); setSelectedFood(food); }}>
                        {food.image ? <img src={food.image} alt="" loading="lazy" /> : <span className="review-food-image-empty" aria-hidden="true">{foodCategories.find(item => item.route === selectedCategory.route)?.icon}</span>}
                        <strong>{food.name}</strong>
                        <span aria-hidden="true">›</span>
                      </button>
                    ))}
                  </div> : <p className="review-browser-state">{translate('이 분류에 등록된 음식이 없어요.', language)}</p>}
              {!foodLoading && foodPageCount > 1 && <nav className="review-food-pagination" aria-label={translate('음식 목록 페이지', language)}>
                <button type="button" aria-label={translate('이전', language)} disabled={foodPage === 1} onClick={() => setFoodPage(page => Math.max(1, page - 1))}>‹</button>
                <span><strong>{foodPage}</strong> / {foodPageCount}</span>
                <button type="button" aria-label={translate('다음', language)} disabled={foodPage === foodPageCount} onClick={() => setFoodPage(page => Math.min(foodPageCount, page + 1))}>›</button>
              </nav>}
            </section>
          ) : (
            <section className="review-browser-section" {...publicReviewSwipeHandlers}>
              <div className="review-browser-heading">
                <h2><Link className="review-selected-food-link" to="/food-encyclopedia"
                  state={{ food: selectedFood }}>{selectedFood.name}</Link></h2>
                {!reviewLoading && <span>{translate(`${reviewCount}개`, language)}</span>}
              </div>
              {reviewLoading ? <p className="review-browser-state" role="status">{translate('리뷰를 불러오는 중이에요.', language)}</p>
                : error ? <p className="review-browser-state is-error" role="alert">{error}</p>
                  : reviews.length ? <div className="review-result-list" aria-live="polite">
                    {translatedPublicReviewMemos.status && <p className="localized-content-status" role="status">{translatedPublicReviewMemos.status}</p>}
                    {reviews.map(review => (
                      <article className="review-result-card panel" key={review.review_id}>
                        <strong translate="no">{review.nickname || translate('익명', language)}</strong>
                        <ReviewRatingDisplay value={review.rating} />
                        {review.memo && <p>{translatedPublicReviewMemos.text(review.memo)}</p>}
                      </article>
                    ))}
                  </div> : <p className="review-browser-state">{translate('이 음식에 등록된 리뷰가 없어요.', language)}</p>}
              {!reviewLoading && !error && reviewCount > 15 && <nav className="review-page-controls" aria-label={translate('리뷰 페이지 이동', language)}>
                <button type="button" aria-label={translate('이전', language)} disabled={reviewPage === 1} onClick={() => setReviewPage(page => Math.max(1, page - 1))}>‹</button>
                <span>{reviewPage} / {reviewPageCount}</span>
                <button type="button" aria-label={translate('다음', language)} disabled={reviewPage === reviewPageCount} onClick={() => setReviewPage(page => Math.min(reviewPageCount, page + 1))}>›</button>
              </nav>}
            </section>
          )}
          <section className="review-my-section" {...myReviewSwipeHandlers}>
          <div className="review-my-heading">
            <div className="review-my-heading-main">
              <h2>{translate('나의 리뷰', language)}</h2>
              <span>{translate(`${myReviewCount}개`, language)}</span>
            </div>
            {apiSession && myReviewCount > 0 && <div className="review-my-bulk-actions">
              {!selectionMode ? <button type="button" onClick={() => setSelectionMode(true)}>{translate('선택', language)}</button> : <>
                <button type="button" onClick={togglePageReviewSelection}>
                  {translate(myReviews.length > 0 && myReviews.every(review => selectedReviewIds.has(review.review_id)) ? '선택 해제' : '전체 선택', language)}
                </button>
                <button type="button" className="is-danger" disabled={selectedReviewIds.size === 0}
                  onClick={() => setBulkDeleteMode('selected')}>
                  {translate('선택 삭제', language)}{selectedReviewIds.size > 0 ? ` (${selectedReviewIds.size})` : ''}
                </button>
                <button type="button" className="is-danger" onClick={() => setBulkDeleteMode('all')}>{translate('전체 삭제', language)}</button>
                <button type="button" onClick={exitSelectionMode}>{translate('취소', language)}</button>
              </>}
            </div>}
          </div>
          {!apiSession ? (
            <div className="review-my-empty">
              <p>{translate('로그인하면 내가 작성한 리뷰를 볼 수 있어요.', language)}</p>
              <button className="button button-red" type="button" onClick={() => setMyLoginDialogOpen(true)}>{translate('로그인하기', language)}</button>
            </div>
          ) : myReviewsLoading ? (
            <p className="review-browser-state" role="status">{translate('나의 리뷰를 불러오는 중이에요.', language)}</p>
          ) : myReviewsError ? (
            <p className="review-browser-state is-error" role="alert">{myReviewsError}</p>
          ) : myReviews.length ? (
            <div className="review-result-list" aria-label={translate('나의 리뷰', language)}>
              {translatedMyReviewNames.status && <p className="localized-content-status" role="status">{translatedMyReviewNames.status}</p>}
              {translatedMyReviewMemos.status && <p className="localized-content-status" role="status">{translatedMyReviewMemos.status}</p>}
              {myReviews.map((review, index) => {
                const name = language === 'en'
                  ? review.food_name_en || review.food_name_ko
                  : language === 'ko'
                    ? review.food_name_ko
                    : translatedMyReviewNames.text(review.food_name_en || review.food_name_ko || '');
                const isSelected = selectedReviewIds.has(review.review_id);
                return <article className={'review-result-card panel my-review-card' + (isSelected ? ' is-selected' : '')} key={review.review_id}>
                  <div className="my-review-card-heading">
                    <Link className="my-review-food-link"
                      to="/food-encyclopedia"
                      state={{ food: {
                        id: review.food_id,
                        name: review.food_name_en || review.food_name_ko || name,
                        nameKo: review.food_name_ko,
                        nameEn: review.food_name_en,
                      } }}
                      aria-label={`${name || translate('음식 정보', language)} ${translate('음식 정보', language)}`}
                    >
                      {name || translate('음식 정보', language)}
                    </Link>
                    {selectionMode && <label className="my-review-select-control">
                      <input type="checkbox" checked={isSelected} aria-label={`${translate('리뷰 선택', language)} ${name}`}
                        onChange={event => setSelectedReviewIds(current => {
                          const next = new Set(current);
                          if (event.target.checked) next.add(review.review_id);
                          else next.delete(review.review_id);
                          return next;
                        })} />
                    </label>}
                  </div>
                  <ReviewRatingDisplay value={review.rating} />
                  {review.memo && <p>{translatedMyReviewMemos.text(review.memo)}</p>}
                </article>;
              })}
            </div>
          ) : (
            <div className="review-my-empty"><p>{translate('아직 작성한 리뷰가 없어요.', language)}</p></div>
          )}
          {apiSession && !myReviewsLoading && !myReviewsError && myReviewCount > 10 && <nav className="review-page-controls" aria-label={translate('나의 리뷰 페이지 이동', language)}>
            <button type="button" aria-label={translate('이전', language)} disabled={myReviewPage === 1} onClick={() => setMyReviewPage(page => Math.max(1, page - 1))}>‹</button>
            <span>{myReviewPage} / {myReviewPageCount}</span>
            <button type="button" aria-label={translate('다음', language)} disabled={myReviewPage === myReviewPageCount} onClick={() => setMyReviewPage(page => Math.min(myReviewPageCount, page + 1))}>›</button>
          </nav>}
          </section>
        </HanjiCard>
      </main>
      <BottomNavigation className="profile-nav" />
      <button type="button" className="reviews-floating-back"
        aria-label={translate('뒤로 가기', language)} onClick={handleBack}>←</button>
      <FloatingScrollButton />
      <ProfileSidebar isOpen={sidebarOpen} isLoggedIn={isLoggedIn} onClose={() => setSidebarOpen(false)} onMessage={setNotice} />
      {notice && <div className="toast show" role="status">{notice}</div>}
      <LoginConfirmDialog open={myLoginDialogOpen} onCancel={() => setMyLoginDialogOpen(false)} onConfirm={() => { setMyLoginDialogOpen(false); navigate('/?screen=login'); }} />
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

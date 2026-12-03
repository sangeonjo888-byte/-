import { recipeUnitLabel } from '../공통/i18n/recipeUnits.js';
import { useTranslatedContent } from '../공통/i18n/content.js';
import { useLanguage, translate } from '../공통/i18n/language.js';
import { api, hasSession, imageUrl, localized } from '../../JS/공통/backendApi.js';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import { useEffect, useRef, useState } from 'react';
import { useSwipePagination } from '../공통/useSwipePagination.js';
import PageTurnArrows from '../공통/PageTurnArrows.jsx';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import AppHeader from '../공통/AppHeader.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import LoginConfirmDialog from '../공통/LoginConfirmDialog.jsx';
import LiveCameraCapture from '../공통/LiveCameraCapture.jsx';
import { ReviewRatingDisplay, ReviewRatingInput } from '../공통/ReviewRating.jsx';
import SwipeToDelete from '../공통/SwipeToDelete.jsx';
import '../../CSS/공통/hover-help.css';
import '../../CSS/편의점/store-combo.css';

const recipeCategories = [
  ['meals', '식사'],
  ['snacks', '간식'],
  ['drinks', '음료']
];
const RECIPE_PAGE_SIZE = 5;
const COMBINATION_REVIEW_LIMIT = 150;

function getRecipePageCount(total) {
  const count = Math.ceil(total / RECIPE_PAGE_SIZE);
  return total > 1 && total % RECIPE_PAGE_SIZE === 1 ? count - 1 : count;
}

function hasSingleFinalRecipe(total) {
  return total > 1 && total % RECIPE_PAGE_SIZE === 1;
}

function normalizedRecipeText(value) {
  return String(value || '').toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
}

function recipeProductPhoto(item) {
  return (item?.photos || []).map(imageUrl).find(Boolean) || imageUrl(item?.photo);
}

function productsForStep(step, stepText, items, index) {
  const ids = new Set([...(Array.isArray(step?.product_ids) ? step.product_ids : []), step?.product_id]
    .filter(value => value != null).map(String));
  const byId = ids.size ? items.filter(item => ids.has(String(item.product_id))) : [];
  if (byId.length) return byId;

  const text = normalizedRecipeText(stepText);
  const byName = items.filter(item => [item.name, item.name_en].some(name => {
    const normalizedName = normalizedRecipeText(name);
    if (normalizedName.length >= 2 && text.includes(normalizedName)) return true;
    return String(name || '').split(/[\s/(),·]+/u)
      .map(normalizedRecipeText).some(token => token.length >= 2 && text.includes(token));
  }));
  if (byName.length) return byName;
  return items[index] ? [items[index]] : items.slice(0, 1);
}

export function CombinationReviews({ combinationId, onLogin, readOnly = false }) {
  const language = useLanguage();
  const expanded = true;
  const [reviews, setReviews] = useState([]);
  const [mine, setMine] = useState(null);
  const [rating, setRating] = useState(0);
  const [memo, setMemo] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [message, setMessage] = useState('');
  const translatedReviews = useTranslatedContent(reviews.map(review => review.memo || ''), true);

  useEffect(() => {
    if (!expanded) return undefined;
    let active = true;
    setLoading(true);
    Promise.all([
      api(`/combinations/${combinationId}/reviews`),
      hasSession() ? api(`/combinations/${combinationId}/reviews/mine`, { auth: true }).catch(() => null) : Promise.resolve(null)
    ]).then(([publicRows, ownReview]) => {
      if (!active) return;
      const rows = Array.isArray(publicRows) ? publicRows : [];
      setMine(ownReview);
      setRating(ownReview?.rating || 0);
      setMemo(ownReview?.memo || '');
      setReviews(readOnly
        ? rows.filter(review => String(review.review_id) !== String(ownReview?.review_id))
        : ownReview && !rows.some(review => review.review_id === ownReview.review_id)
          ? [ownReview, ...rows]
          : rows);
      setMessage('');
    }).catch(error => { if (active) setMessage(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [combinationId, expanded]);

  async function refreshReviews() {
    const [publicRows, ownReview] = await Promise.all([
      api(`/combinations/${combinationId}/reviews`),
      hasSession() ? api(`/combinations/${combinationId}/reviews/mine`, { auth: true }).catch(() => null) : Promise.resolve(null)
    ]);
    const rows = Array.isArray(publicRows) ? publicRows : [];
    setMine(ownReview);
    setReviews(readOnly
      ? rows.filter(review => String(review.review_id) !== String(ownReview?.review_id))
      : ownReview && !rows.some(review => review.review_id === ownReview.review_id)
        ? [ownReview, ...rows]
        : rows);
  }

  async function submitReview(event) {
    event.preventDefault();
    if (!hasSession()) { setLoginOpen(true); return; }
    if ((!rating && !memo.trim()) || saving) return;
    setSaving(true);
    setMessage('');
    try {
      await api(`/combinations/${combinationId}/reviews/mine`, {
        auth: true, method: 'PUT', json: { rating: rating || null, memo: memo.trim(), public: true }
      });
      await refreshReviews();
      setMessage(translate('리뷰를 저장했어요.', language));
    } catch (error) {
      setMessage(error.message || translate('리뷰를 저장하지 못했어요.', language));
    } finally { setSaving(false); }
  }

  async function deleteReview() {
    if (!mine || saving) return;
    setSaving(true);
    setMessage('');
    try {
      await api(`/combinations/${combinationId}/reviews/mine`, { auth: true, method: 'DELETE' });
      setMine(null);
      setRating(0);
      setMemo('');
      await refreshReviews();
      setMessage(translate('리뷰를 삭제했어요.', language));
      return true;
    } catch (error) {
      setMessage(error.message || translate('리뷰를 삭제하지 못했어요.', language));
      return false;
    } finally { setSaving(false); }
  }

  return (
    <section className="store-combination-reviews">
      {expanded && <div className="store-combination-review-body">
        {loading ? <p role="status">{translate('불러오는 중…', language)}</p> : <>
          {!readOnly && <form onSubmit={submitReview}>
            <ReviewRatingInput value={rating} onChange={setRating} disabled={saving} />
            <textarea aria-label={translate('조합의 맛과 먹어본 느낌을 적어주세요.', language)}
              value={memo} onChange={event => setMemo(Array.from(event.target.value).slice(0, COMBINATION_REVIEW_LIMIT).join(''))} maxLength={COMBINATION_REVIEW_LIMIT * 2}
              placeholder={translate('조합의 맛과 먹어본 느낌을 적어주세요.', language)} />
            <div className="store-combination-review-actions">
              <span>{Array.from(memo).length} / {COMBINATION_REVIEW_LIMIT}</span>
              <button type="submit" disabled={saving || (hasSession() && !rating && !memo.trim())}>
                {translate(saving ? '저장 중…' : mine ? '리뷰 수정' : '리뷰 저장', language)}
              </button>
            </div>
          </form>}
          <div className="store-combination-review-list" aria-live="polite">
            <h3>{translate('등록된 리뷰', language)} <span>{reviews.length}</span></h3>
            {translatedReviews.status && <p role="status">{translatedReviews.status}</p>}
            {reviews.length ? reviews.map((review, index) => {
              const isMine = review.review_id === mine?.review_id;
              const reviewCard = <article key={review.review_id}>
                <strong translate="no">{review.nickname || translate('익명', language)}{isMine ? ` · ${translate('내 리뷰', language)}` : ''}</strong>
                <ReviewRatingDisplay value={review.rating} />
                <p>{translatedReviews.text(reviews[index]?.memo || '')}</p>
              </article>;

              return isMine && !readOnly
                ? <SwipeToDelete key={review.review_id} enabled={!saving} disabled={saving}
                  actionLabel={translate('삭제', language)} onDelete={deleteReview}>{reviewCard}</SwipeToDelete>
                : reviewCard;
            }) : <p>{translate('아직 조합 리뷰가 없습니다.', language)}</p>}
          </div>
        </>}
        {message && <p className="store-combination-review-message" role="status">{message}</p>}
      </div>}
      {!readOnly && <LoginConfirmDialog open={loginOpen} onCancel={() => setLoginOpen(false)}
        onConfirm={() => { setLoginOpen(false); onLogin(); }} />}
    </section>
  );
}

function ComboRecipe({ recipe, saved = false, saving = false, onToggleSave, onLogin, initiallyOpen = false, detailedResults = false }) {
  const language = useLanguage();
  const [open, setOpen] = useState(initiallyOpen);
  const [activeResultSection, setActiveResultSection] = useState('products');
  const name = localized(recipe.name, recipe.name_en);
  const description = localized(recipe.description, recipe.description_en);
  const steps = localized(recipe.steps, recipe.steps_en) || [];
  const caution = localized(recipe.caution, recipe.caution_en);
  const ingredients = recipe.items.map(item => localized(item.name, item.name_en));
  const recipePhoto = (recipe.photos || []).map(imageUrl).find(Boolean) || imageUrl(recipe.photo);
  const stepTexts = steps.map(step => typeof step === 'object' ? (step.text || step.description || '') : step);
  const translated = useTranslatedContent([name, ...(open ? [description, ...ingredients, ...stepTexts, caution] : [])]);
  return <details className="panel challenge-card-main store-combo-recipe" open={open}
    data-combination-id={recipe.combination_id} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{translated.text(name)}</summary>
    {recipePhoto && <div className="store-combo-photo"><img src={recipePhoto} alt={translated.text(name)} loading="lazy" /></div>}
    {translated.status && <p role="status">{translated.status}</p>}
    <p>{translated.text(description)}</p>
    <div className="store-combo-card-actions">
      <button className={saved ? 'is-saved' : ''} type="button" aria-pressed={saved}
        disabled={saving} onClick={() => onToggleSave?.(recipe.combination_id)}>
        {translate(saving ? '저장 중…' : saved ? '저장 해제' : '조합 저장', language)}
      </button>
    </div>
    {steps.length > 0 && <div className="store-recipe-tabs" role="group" aria-label={translate('조합 정보', language)}>
      <button type="button" aria-pressed={activeResultSection === 'products'}
        onClick={() => setActiveResultSection('products')}>
        {translate('필요한 상품', language)}
      </button>
      <button type="button" aria-pressed={activeResultSection === 'steps'}
        onClick={() => setActiveResultSection('steps')}>
        {translate('만드는 순서', language)}
      </button>
    </div>}
    {detailedResults ? <>
      {activeResultSection === 'products' && <section className="store-recipe-section store-needed-products">
        <ul className="store-ingredient-list">{recipe.items.map((item, index) => {
          const itemPhoto = (item.photos || []).map(imageUrl).find(Boolean) || imageUrl(item.photo);
          const quantity = [item.quantity, recipeUnitLabel(item.quantity_unit, item.quantity, language)].filter(Boolean).join(' ');
          return <li className="store-ingredient-item" key={item.product_id + ':' + index}>
            <span className="store-ingredient-photo" aria-hidden="true">
              {itemPhoto ? <img src={itemPhoto} alt="" loading="lazy" /> : <span>▧</span>}
            </span>
            <span className="store-ingredient-copy">
              <b>{translated.text(ingredients[index])}</b>
              {quantity && <small>{quantity}</small>}
            </span>
          </li>;
        })}</ul>
      </section>}
      {steps.length > 0 && activeResultSection === 'steps' && <section className="store-recipe-section store-making-steps">
        <ol className="store-step-list">{steps.map((step, index) => {
          const stepText = typeof step === 'object' ? (step.text || step.description || '') : step;
          return <li className="store-step-item" key={index}>
            <span className="store-step-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <span className="store-step-copy">{translated.text(stepText)}</span>
          </li>;
        })}</ol>
      </section>}
    </> : <>
      {activeResultSection === 'products' && <section className="store-recipe-section store-needed-products">
        <ul className="store-ingredient-list">{recipe.items.map((item, index) => {
          const itemPhoto = recipeProductPhoto(item);
          return <li className="store-ingredient-item" key={item.product_id + ':' + index}>
            <span className="store-ingredient-photo" aria-hidden="true">
              {itemPhoto ? <img src={itemPhoto} alt="" loading="lazy" /> : <span aria-hidden="true">▧</span>}
            </span>
            <span className="store-ingredient-copy">
              <b>
                {item.brand && <span className="store-ingredient-brand">{item.brand}</span>}
                {translated.text(ingredients[index])}
              </b>
            </span>
          </li>;
        })}</ul>
      </section>}
      {steps.length > 0 && activeResultSection === 'steps' && <section className="store-recipe-section store-making-steps">
        <ol className="store-step-list">{steps.map((step, index) => {
          const stepText = typeof step === 'object' ? (step.text || step.description || '') : step;
          const stepPhoto = typeof step === 'object' ? imageUrl(step.image || step.photo || step.image_url || '') : '';
          const stepProducts = productsForStep(step, stepText, recipe.items, index);
          const stepImages = stepPhoto
            ? [{ key: 'step-image', name: '', photo: stepPhoto }]
            : stepProducts.map(item => ({
              key: item.product_id,
              name: localized(item.name, item.name_en),
              photo: recipeProductPhoto(item)
            })).filter(image => image.photo).slice(0, 2);
          return <li className="store-step-item" key={index}>
            <article className="store-step-card">
              <div className="store-step-card-heading"><span className="store-step-number">{translate('단계', language)} {String(index + 1).padStart(2, '0')}</span></div>
              <div className="store-step-card-body">
                <div className={'store-step-images' + (stepImages.length > 1 ? ' has-multiple-images' : '')}>
                  {stepImages.length ? stepImages.map(image => <span className="store-step-photo" key={image.key}>
                    <img src={image.photo} alt={image.name} loading="lazy" />
                  </span>) : <span className="store-step-photo store-step-photo-empty">{translate('상품 사진', language)}</span>}
                </div>
                <p className="store-step-copy">{translated.text(stepText)}</p>
              </div>
            </article>
          </li>;
        })}</ol>
      </section>}
    </>}
    {caution && <p>{translated.text(caution)}</p>}
    <CombinationReviews combinationId={recipe.combination_id} onLogin={onLogin} />
  </details>;
}

function ComboRecipes({ recipes, empty, savedIds, savingId, onToggleSave, onLogin, initiallyOpenReviewId = '', detailedResults = false }) {
  if (!recipes.length) return <div className="panel store-empty-state challenge-card-main" role="status"><span aria-hidden="true">▤</span><p>{empty}</p></div>;
  return recipes.map(recipe => {
    const initiallyOpen = String(recipe.combination_id) === String(initiallyOpenReviewId);
    return <ComboRecipe key={recipe.combination_id} recipe={recipe} initiallyOpen={initiallyOpen}
    detailedResults={detailedResults}
    saved={savedIds?.has(String(recipe.combination_id))} saving={savingId === String(recipe.combination_id)}
    onToggleSave={onToggleSave} onLogin={onLogin} />;
  });
}

export default function StoreComboPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const [params, setParams] = useSearchParams();
  const [photo, setPhoto] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [photoUrl, setPhotoUrl] = useState('');
  const [catalog, setCatalog] = useState([]);
  const [reviewTargetCombinationId, setReviewTargetCombinationId] = useState(() => String(location.state?.openCombinationId || ''));
  const [category, setCategory] = useState('');
  const [showTodayRecommendation, setShowTodayRecommendation] = useState(true);
  const [showAllCombinations, setShowAllCombinations] = useState(false);
  const [recipePage, setRecipePage] = useState(1);
  const [recipePageInput, setRecipePageInput] = useState('1');
  const [candidates, setCandidates] = useState([]);
  const [product, setProduct] = useState('');
  const [recipes, setRecipes] = useState([]);
  const [savedCombinations, setSavedCombinations] = useState([]);
  const [savingCombinationId, setSavingCombinationId] = useState('');
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const [recipesLoading, setRecipesLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const comboResultsRef = useRef(null);
  const comboScrollFrameRef = useRef(0);
  const savedCombinationIds = new Set(savedCombinations.map(item => String(item.combination_id)));
  const isPhotoStep = params.get('step') === 'photo';
  const selectedProduct = candidates.find(item => String(item.product_id) === product);
  const productTranslations = useTranslatedContent([
    ...candidates.map(item => localized(item.name, item.name_en))
  ], isPhotoStep);
  const featuredRecipes = recipeCategories.flatMap(([type]) => {
    const recipe = catalog.find(item => item.category === type);
    return recipe ? [recipe] : [];
  });
  const filteredRecipes = catalog.filter(item => !category || item.category === category);
  const recipePageCount = Math.max(1, getRecipePageCount(filteredRecipes.length));
  const currentRecipePage = Math.min(recipePage, recipePageCount);
  const recipeSwipeHandlers = useSwipePagination(currentRecipePage, recipePageCount, page => {
    setRecipePage(page);
    setRecipePageInput(String(page));
  });
  const visibleRecipeCount = hasSingleFinalRecipe(filteredRecipes.length) && currentRecipePage === recipePageCount
    ? RECIPE_PAGE_SIZE + 1
    : RECIPE_PAGE_SIZE;
  const visibleRecipes = filteredRecipes.slice((currentRecipePage - 1) * RECIPE_PAGE_SIZE, (currentRecipePage - 1) * RECIPE_PAGE_SIZE + visibleRecipeCount);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [params]);

  useEffect(() => {
    if (!photo) {
      setPhotoUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    const controller = new AbortController();
    api('/combinations', { signal: controller.signal }).then(rows => {
      if (controller.signal.aborted) return;
      const items = Array.isArray(rows) ? rows : [];
      setCatalog(items);
      const targetId = location.state?.openCombinationId;
      if (targetId == null) return;
      const { openCombinationId: _consumedOpenId, ...remainingState } = location.state || {};
      const clearOpenedItemFromHistory = () => navigate(location.pathname + location.search, {
        replace: true,
        state: Object.keys(remainingState).length ? remainingState : null
      });
      const target = items.find(item => String(item.combination_id) === String(targetId));
      if (!target) {
        clearOpenedItemFromHistory();
        return;
      }
      setReviewTargetCombinationId(String(target.combination_id));
      setShowAllCombinations(true);
      setCategory(target.category || '');
      const filtered = items.filter(item => !target.category || item.category === target.category);
      const targetIndex = filtered.findIndex(item => String(item.combination_id) === String(targetId));
      const page = Math.min(getRecipePageCount(filtered.length), Math.floor(Math.max(0, targetIndex) / RECIPE_PAGE_SIZE) + 1);
      setRecipePage(Math.max(1, page));
      setRecipePageInput(String(Math.max(1, page)));
      clearOpenedItemFromHistory();
    }).catch(error => {
      if (!controller.signal.aborted) setNotice(error.message);
    });
    return () => controller.abort();
  }, [location.pathname, location.search, location.state, navigate]);

  useEffect(() => {
    if (!reviewTargetCombinationId || isPhotoStep) return;
    const frame = window.requestAnimationFrame(() => {
      const target = [...document.querySelectorAll('[data-combination-id]')]
        .find(element => element.dataset.combinationId === reviewTargetCombinationId);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [reviewTargetCombinationId, isPhotoStep, showAllCombinations, category, currentRecipePage]);

  useEffect(() => {
    let active = true;
    function loadSavedCombinations() {
      if (!hasSession()) { setSavedCombinations([]); return; }
      api('/users/me/combinations', { auth: true }).then(items => {
        if (active) setSavedCombinations(Array.isArray(items) ? items : []);
      }).catch(error => { if (active && error.status !== 401) setNotice(error.message); });
    }
    loadSavedCombinations();
    window.addEventListener('focus', loadSavedCombinations);
    window.addEventListener('storage', loadSavedCombinations);
    return () => {
      active = false;
      window.removeEventListener('focus', loadSavedCombinations);
      window.removeEventListener('storage', loadSavedCombinations);
    };
  }, []);

  useEffect(() => {
    if (!photo || !isPhotoStep) return;
    let active = true;
    const body = new FormData();
    body.append('image_file', photo);
    body.append('brand', 'all');
    body.append('source', 'database');
    setBusy(true);
    api('/convenience/search', { method: 'POST', body }).then(result => {
      if (active) { setCandidates(result.candidates); setNotice(result.notice); }
    }).catch(error => { if (active) setNotice(error.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [photo, isPhotoStep]);

  useEffect(() => {
    setRecipes([]);
    setRecipesLoading(Boolean(product));
    if (!product) return;
    let active = true;
    api('/combinations?product_id=' + product).then(items => {
      if (active) setRecipes(items);
    }).catch(error => { if (active) setNotice(error.message); })
      .finally(() => { if (active) setRecipesLoading(false); });
    return () => { active = false; };
  }, [product]);

  function selectPhoto(event) {
    const file = event instanceof File ? event : event.target.files?.[0];
    if (!file) return;
    if (!(event instanceof File)) event.target.value = '';
    if (!file.type.startsWith('image/')) {
      setNotice('이미지 파일을 선택해 주세요.');
      return;
    }
    setNotice('');
    setCandidates([]);
    setProduct('');
    setPhoto(file);
  }

  async function toggleSavedCombination(combinationId) {
    if (!hasSession()) { setLoginDialogOpen(true); return; }
    if (savingCombinationId) return;
    const id = String(combinationId);
    setSavingCombinationId(id);
    setNotice('');
    try {
      if (savedCombinationIds.has(id)) {
        await api(`/users/me/combinations/${id}`, { auth: true, method: 'DELETE' });
        setSavedCombinations(items => items.filter(item => String(item.combination_id) !== id));
        setNotice(translate('조합 저장을 해제했어요.', language));
      } else {
        await api(`/users/me/combinations/${id}`, { auth: true, method: 'PUT' });
        const items = await api('/users/me/combinations', { auth: true });
        setSavedCombinations(Array.isArray(items) ? items : []);
        setNotice(translate('조합을 저장했어요.', language));
      }
    } catch (error) {
      setNotice(error.message || translate('조합을 저장하지 못했어요.', language));
    } finally { setSavingCombinationId(''); }
  }

  function requestLogin() {
    setLoginDialogOpen(false);
    navigate('/?screen=login');
  }

  function selectProduct(productId) {
    setProduct(String(productId));
    const results = comboResultsRef.current;
    const scrollContainer = results?.closest('.store-photo-main, .store-detail-main');
    if (!results || !scrollContainer) return;

    window.cancelAnimationFrame(comboScrollFrameRef.current);
    const topInset = Number.parseFloat(window.getComputedStyle(results).scrollMarginTop) || 0;
    const start = scrollContainer.scrollTop;
    const end = Math.max(0, Math.min(
      scrollContainer.scrollHeight - scrollContainer.clientHeight,
      start + results.getBoundingClientRect().top - scrollContainer.getBoundingClientRect().top - topInset
    ));

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || Math.abs(end - start) < 2) {
      scrollContainer.scrollTop = end;
      return;
    }

    const startedAt = window.performance.now();
    const duration = 460;
    const animate = now => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;
      scrollContainer.scrollTop = start + (end - start) * eased;
      if (progress < 1) comboScrollFrameRef.current = window.requestAnimationFrame(animate);
    };
    comboScrollFrameRef.current = window.requestAnimationFrame(animate);
  }

  function openPhotoStep() {
    setPhoto(null);
    setCandidates([]);
    setProduct('');
    setBusy(false);
    setNotice('');
    setParams({ step: 'photo' }, { state: { fromStoreOverview: true } });
  }

  function goBack() {
    if (location.state?.returnTo) {
      navigate(location.state.returnTo, { state: location.state.returnState, replace: true });
    } else if (!isPhotoStep) {
      navigate('/?return=home');
    } else if (location.state?.fromStoreOverview) {
      navigate(-1);
    } else {
      setParams({}, { replace: true });
    }
  }

  return (
    <div className="app-shell challenge-page store-combo-screen store-combo-detail">
      <AppHeader
        onBack={goBack}
        onProfileClick={() => setSidebarOpen(open => !open)}
        brandLabel="K-Food Lens"
        showCategoryMenu={false}
      />

      <main className={isPhotoStep ? 'store-photo-main challenge-capture' : 'store-detail-main challenge-empty'}>
        {isPhotoStep ? (
          <section className="store-photo-step">
            <h1>사진으로 제품 확인하기</h1>
            <div className="store-combo-panel store-photo-frame">
              <div className="store-combo-photo">
                {photoUrl ? <img src={photoUrl} alt="선택한 상품 사진" /> : (
                  <div className="store-photo-placeholder">
                    <span>상품명과 포장명을<br />선명하게 촬영해 주세요.</span>
                  </div>
                )}
              </div>
            </div>
            <div className="store-photo-actions">
              <label className="store-combo-action store-photo-upload">
                <span><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="15" cy="8" r="1"/><path d="m3 16 5-5 10 10"/></svg> {translate('갤러리', language)}</span>
                <input type="file" accept="image/*" onChange={selectPhoto} />
              </label>
              <button type="button" className="store-combo-action store-photo-capture" onClick={() => setCameraOpen(true)}>
                <span><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M3 7h5l2-3h4l2 3h5v13H3z"/><circle cx="12" cy="13" r="3"/></svg> {translate('촬영', language)}</span>
              </button>
            </div>
            {busy && <p role="status">사진을 확인하고 있어요.</p>}
            {candidates.length > 0 && <div className="store-product-matches" role="group" aria-label={translate('사진 검색 결과', language)}>
              {candidates.map(item => {
                const itemPhoto = (item.photos || []).map(imageUrl).find(Boolean) || imageUrl(item.photo);
                const itemName = productTranslations.text(localized(item.name, item.name_en));
                return <button className="store-product-option store-product-match" key={item.product_id} type="button"
                  aria-pressed={String(item.product_id) === product} onClick={() => selectProduct(item.product_id)}>
                  <span className="store-product-option-photo" aria-hidden="true">
                    {itemPhoto ? <img src={itemPhoto} alt="" loading="lazy" /> : <span>▧</span>}
                  </span>
                  <span className="store-product-option-name">{itemName}</span>
                </button>;
              })}
            </div>}
            <section ref={comboResultsRef} className="store-selected-product-results" aria-label={translate('선택한 상품의 조합', language)}>
              <h2>{productTranslations.text('조합 결과')}</h2>
              <div className="store-product-combo-results" aria-live="polite" aria-busy={recipesLoading}>
                {selectedProduct && (recipesLoading
                  ? <p role="status">{translate('조합을 불러오는 중이에요.', language)}</p>
                  : <ComboRecipes recipes={recipes} empty="이 상품의 등록된 꿀조합이 없습니다."
                      savedIds={savedCombinationIds} savingId={savingCombinationId}
                      onToggleSave={toggleSavedCombination} onLogin={requestLogin} detailedResults />)}
              </div>
            </section>
            {notice && <p role="status">{notice}</p>}
          </section>
        ) : (
          <div className="store-overview challenge-overview-sheet">
            <header className="store-page-heading challenge-intro">
              <div className="heading-help-row store-combo-heading-help">
                <h1>편의점 꿀조합</h1>
                <button type="button" className="heading-help-trigger store-combo-warning-trigger"
                  aria-label={translate('이용 시 유의사항', language)} aria-describedby="storeComboIntroHelp">!!</button>
                <span className="heading-help-tooltip store-combo-warning-tooltip" id="storeComboIntroHelp" role="tooltip">
                  {translate('조리 전 상품 포장에 표시된 조리 방법과 알레르기 정보를 확인해 주세요.', language)}
                </span>
              </div>
            </header>
            <button className="store-overview-feature-card" type="button" onClick={openPhotoStep}>
              <span className="store-overview-feature-icon store-overview-feature-icon--product" aria-hidden="true">
                <svg viewBox="0 0 48 48" focusable="false">
                  <path d="m10 16 13-7 13 7v16l-13 7-13-7z" />
                  <path d="m10 16 13 7 13-7M23 23v16M16.5 12.5l13 7" />
                  <circle cx="33" cy="32" r="6" />
                  <path d="m37.5 36.5 4 4" />
                </svg>
              </span>
              <span className="store-overview-feature-copy">
                <strong>{translate('상품으로 찾기', language)}</strong>
              </span>
              <span className="store-overview-feature-arrow" aria-hidden="true">›</span>
            </button>
            <section className="store-overview-recommendation-section">
              <button className="store-overview-feature-card" type="button"
                aria-expanded={showTodayRecommendation}
                onClick={() => setShowTodayRecommendation(open => !open)}>
                <span className="store-overview-feature-icon store-overview-feature-icon--recommendation" aria-hidden="true">
                  <svg viewBox="0 0 48 48" focusable="false">
                    <path d="m24 5 5.9 12.1 13.1 1.9-9.5 9.2 2.2 13-11.7-6.2-11.7 6.2 2.2-13L5 19l13.1-1.9z" />
                  </svg>
                </span>
                <span className="store-overview-feature-copy">
                  <strong>{translate('오늘의 추천', language)}</strong>
                </span>
                <span className="store-overview-feature-arrow" aria-hidden="true">{showTodayRecommendation ? '⌄' : '›'}</span>
              </button>
              {showTodayRecommendation && <div className="store-recommendations store-home-recommendations" aria-label={translate('오늘의 추천', language)}>
                <ComboRecipes key="today-recommendations" recipes={featuredRecipes}
                  empty="등록된 꿀조합 정보가 없습니다." savedIds={savedCombinationIds}
                  savingId={savingCombinationId} onToggleSave={toggleSavedCombination} onLogin={requestLogin}
                  />
              </div>}
              <button className="store-overview-feature-card" type="button"
                aria-expanded={showAllCombinations}
                onClick={() => {
                  setShowAllCombinations(open => !open);
                  setCategory('');
                  setRecipePage(1);
                  setRecipePageInput('1');
                }}>
                <span className="store-overview-feature-icon store-overview-feature-icon--all" aria-hidden="true">
                  <svg viewBox="0 0 48 48" focusable="false">
                    <circle cx="10" cy="13" r="2" />
                    <circle cx="10" cy="24" r="2" />
                    <circle cx="10" cy="35" r="2" />
                    <path d="M18 13h21M18 24h21M18 35h21" />
                  </svg>
                </span>
                <span className="store-overview-feature-copy">
                  <strong>{translate('전체 꿀조합', language)}</strong>
                </span>
                <span className="store-overview-feature-arrow" aria-hidden="true">{showAllCombinations ? '⌄' : '›'}</span>
              </button>
              {showAllCombinations && <div className="store-recommendations store-home-recommendations" aria-label={translate('전체 꿀조합', language)} {...recipeSwipeHandlers}>
                <div className="store-category-chips" role="group" aria-label={translate('카테고리', language)}>
                  {[[ '', '전체' ], ['meals', '식사'], ['drinks', '음료'], ['snacks', '간식']].map(([value, label]) => (
                    <button key={value || 'all'} type="button" className={category === value ? 'is-active' : ''}
                      aria-pressed={category === value}
                      onClick={() => { setCategory(value); setRecipePage(1); setRecipePageInput('1'); }}>
                      {translate(label, language)}
                    </button>
                  ))}
                </div>
                <ComboRecipes key={`${category}:${recipePage}`} recipes={visibleRecipes}
                  empty="등록된 꿀조합 정보가 없습니다." savedIds={savedCombinationIds}
                  savingId={savingCombinationId} onToggleSave={toggleSavedCombination} onLogin={requestLogin}
                initiallyOpenReviewId={reviewTargetCombinationId} />
                {recipePageCount > 1 && <nav className="store-recipe-pagination" aria-label={translate('레시피 페이지', language)}>
                  <PageTurnArrows direction="previous" page={currentRecipePage} pageCount={recipePageCount}
                    previousLabel="이전 조합 페이지" nextLabel="다음 조합 페이지"
                    onChange={page => { setRecipePage(page); setRecipePageInput(String(page)); }} />
                  <form onSubmit={event => {
                    event.preventDefault();
                    const next = Number(recipePageInput);
                    if (Number.isInteger(next) && next >= 1 && next <= recipePageCount) {
                      setRecipePage(next);
                      setRecipePageInput(String(next));
                    }
                  }}>
                    <input type="number" min="1" max={recipePageCount} step="1" inputMode="numeric"
                      aria-label={`${translate('이동할 레시피 페이지', language)}, ${recipePageCount}`}
                      value={recipePageInput} onChange={event => setRecipePageInput(event.target.value)} />
                    <span>/ {recipePageCount}</span>
                  </form>
                  <PageTurnArrows direction="next" page={currentRecipePage} pageCount={recipePageCount}
                    previousLabel="이전 조합 페이지" nextLabel="다음 조합 페이지"
                    onChange={page => { setRecipePage(page); setRecipePageInput(String(page)); }} />
                </nav>}
              </div>}
            </section>
          </div>
        )}
      </main>

      <BottomNavigation />
      <FloatingScrollButton />

      <ProfileSidebar
          isOpen={sidebarOpen}
          isLoggedIn={sessionStorage.getItem('kfoodLoggedIn') === 'true'}
          onClose={() => setSidebarOpen(false)}
          onMessage={setNotice}
        />
      <LiveCameraCapture
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={selectPhoto}
      />
      {notice && !isPhotoStep && <div className="toast show" role="status">{notice}</div>}
      <LoginConfirmDialog open={loginDialogOpen} onCancel={() => setLoginDialogOpen(false)} onConfirm={requestLogin} />
    </div>
  );
}

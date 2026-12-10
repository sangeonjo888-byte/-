import CommonDesignLayout from '../공통/CommonDesignLayout.jsx';
import { recipeUnitLabel } from '../공통/i18n/recipeUnits.js';
import { useTranslatedContent } from '../공통/i18n/content.js';
import { useLanguage, translate } from '../공통/i18n/language.js';
import { api, getSessionVersion, hasSession, imageUrl, localized } from '../../JS/공통/backendApi.js';
import { recordRecentCombination, useRecentCombinations } from '../../JS/공통/storeRecentCombinations.js';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSwipePagination } from '../공통/useSwipePagination.js';
import PageTurnArrows from '../공통/PageTurnArrows.jsx';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import AppHeader from '../공통/AppHeader.jsx';
import { SharedNavigationSlot } from '../공통/BottomNavigation.jsx';
import LoginConfirmDialog from '../공통/LoginConfirmDialog.jsx';
import { ReviewLoginButton } from '../공통/FoodReviews.jsx';
import DeviceCameraInput from '../공통/DeviceCameraInput.jsx';
import PhotoImage from '../공통/PhotoImage.jsx';
import { ReviewRatingDisplay, ReviewRatingInput } from '../공통/ReviewRating.jsx';
import ReviewDate from '../공통/ReviewDate.jsx';
import ReviewPhotoOptions from '../공통/ReviewPhotoOptions.jsx';
import PublicReviewOverview, { loadPublicReviewRows, matchesReviewRating } from '../공통/PublicReviewOverview.jsx';
import { ProfileAvatar } from '../공통/ProfileIcon.jsx';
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

function recipeProductPhotos(item) {
  return [...(Array.isArray(item?.photos) ? item.photos : []), item?.photo].filter(Boolean);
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

export function CombinationReviews({
  combinationId, readOnly = false, composerTarget, composerButtonRef, onOpenComposer, onReviewSaved,
}) {
  const language = useLanguage();
  const expanded = true;
  const externalComposer = Boolean(onOpenComposer);
  const [reviews, setReviews] = useState([]);
  const [publicRating, setPublicRating] = useState(0);
  const [mine, setMine] = useState(null);
  const [rating, setRating] = useState(0);
  const [memo, setMemo] = useState('');
  const [reviewPhoto, setReviewPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoAction, setPhotoAction] = useState('');
  const photoInput = useRef(null);
  const [loading, setLoading] = useState(true);
  const [reviewLoadFailed, setReviewLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [message, setMessage] = useState('');
  const visibleReviews = externalComposer ? reviews.filter(review => matchesReviewRating(review, publicRating)) : reviews;
  const translatedReviews = useTranslatedContent(visibleReviews.map(review => review.memo || ''), true);
  const reviewMemo = memo.trim();
  const photoChoicePending = !reviewPhoto && mine?.photo_url && !mine.public && !photoAction;
  const canSubmit = !saving && !photoChoicePending && Number.isInteger(rating) && rating >= 1 && rating <= 5 && Boolean(reviewMemo);

  useEffect(() => {
    if (!reviewPhoto) {
      setPhotoPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(reviewPhoto);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [reviewPhoto]);

  function resetPhotoDraft() {
    setReviewPhoto(null);
    setPhotoAction('');
    if (photoInput.current) photoInput.current.value = '';
  }

  useEffect(() => {
    if (!expanded) return undefined;
    let active = true;
    setLoading(true);
    setReviewLoadFailed(false);
    setPublicRating(0);
    resetPhotoDraft();
    const controller = new AbortController();
    const path = `/combinations/${combinationId}/reviews`;
    Promise.all([
      externalComposer ? loadPublicReviewRows(path, controller.signal) : api(path, { signal: controller.signal }),
      hasSession() ? api(`/combinations/${combinationId}/reviews/mine`, { auth: true }).catch(() => null) : Promise.resolve(null)
    ]).then(([publicRows, ownReview]) => {
      if (!active) return;
      const rows = Array.isArray(publicRows) ? publicRows : [];
      setMine(ownReview);
      setRating(ownReview?.rating || 0);
      setMemo(ownReview?.memo || '');
      setReviews(readOnly
        ? rows
        : ownReview && !rows.some(review => review.review_id === ownReview.review_id)
          ? [ownReview, ...rows]
          : rows);
      setMessage('');
    }).catch(() => { if (active) setReviewLoadFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [combinationId, expanded, externalComposer, readOnly]);

  async function refreshReviews() {
    const [publicRows, ownReview] = await Promise.all([
      api(`/combinations/${combinationId}/reviews`),
      hasSession() ? api(`/combinations/${combinationId}/reviews/mine`, { auth: true }).catch(() => null) : Promise.resolve(null)
    ]);
    const rows = Array.isArray(publicRows) ? publicRows : [];
    setReviewLoadFailed(false);
    setMine(ownReview);
    setReviews(readOnly
      ? rows
      : ownReview && !rows.some(review => review.review_id === ownReview.review_id)
        ? [ownReview, ...rows]
        : rows);
  }

  async function submitReview(event) {
    event.preventDefault();
    if (!hasSession()) { setLoginOpen(true); return; }
    if (!canSubmit) return;
    const version = getSessionVersion();
    setSaving(true);
    setMessage('');
    try {
      const path = `/combinations/${combinationId}/reviews/mine`;
      let saved;
      if (reviewPhoto) {
        const body = new FormData();
        body.append('image_file', reviewPhoto);
        body.append('rating', String(rating));
        body.append('memo', reviewMemo);
        saved = await api(path + '/photo', { auth: true, method: 'PUT', body });
      } else {
        saved = await api(path, {
          auth: true, method: 'PUT', json: { rating, memo: reviewMemo, public: true, photo_action: photoAction || null }
        });
      }
      if (version !== getSessionVersion()) return;
      resetPhotoDraft();
      if (externalComposer) {
        setMine(saved);
        setPublicRating(0);
        setReviews(rows => [saved, ...rows.filter(row => row.review_id !== saved.review_id)]);
        setMemo(saved.memo || '');
        setReviewLoadFailed(false);
        onReviewSaved?.(saved);
      } else {
        await refreshReviews();
        setMessage(translate('리뷰를 저장했어요.', language));
      }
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
      resetPhotoDraft();
      await refreshReviews();
      setMessage(translate('리뷰를 삭제했어요.', language));
      return true;
    } catch (error) {
      setMessage(error.message || translate('리뷰를 삭제하지 못했어요.', language));
      return false;
    } finally { setSaving(false); }
  }

  const reviewForm = (
    <form onSubmit={submitReview}>
            {externalComposer && <h2>{translate(mine ? '리뷰 수정' : '리뷰 작성', language)}</h2>}
            <ReviewRatingInput value={rating} onChange={setRating} disabled={saving} required />
            <label>
              {translate('리뷰 내용 (필수)', language)}
              <textarea required disabled={saving}
                value={memo} onChange={event => setMemo(Array.from(event.target.value).slice(0, COMBINATION_REVIEW_LIMIT).join(''))} maxLength={COMBINATION_REVIEW_LIMIT * 2}
                placeholder={translate('조합의 맛과 먹어본 느낌을 적어주세요.', language)} />
            </label>
            <div className="store-review-photo-field">
              <label>
                {translate('리뷰 사진 선택', language)}
                <input ref={photoInput} type="file" accept="image/*" disabled={saving}
                  onChange={event => {
                    const file = event.target.files?.[0];
                    if (file) {
                      setReviewPhoto(file);
                      setPhotoAction('');
                    }
                  }} />
              </label>
              {photoPreview && reviewPhoto ? <>
                <img src={photoPreview} alt={translate('선택한 리뷰 사진', language)} />
                <button type="button" disabled={saving} onClick={resetPhotoDraft}>
                  {translate('사진 제거', language)}
                </button>
              </> : <>
                {mine?.public && mine.photo_url && photoAction !== 'remove' && <PhotoImage
                  src={mine.photo_url} alt={translate('리뷰 사진', language)} />}
                <ReviewPhotoOptions review={mine} value={photoAction} onChange={setPhotoAction} disabled={saving} />
              </>}
            </div>
            {externalComposer && message && <p className="store-combination-review-message" role="alert">{message}</p>}
            <div className="store-combination-review-actions">
              <span>{Array.from(memo).length} / {COMBINATION_REVIEW_LIMIT}</span>
              <button type="submit" disabled={!canSubmit}>
                {translate(saving ? '저장 중…' : mine ? '리뷰 수정' : '리뷰 저장', language)}
              </button>
            </div>
          </form>
  );

  return (
    <section className="store-combination-reviews">
      {expanded && <div className="store-combination-review-body">
        {loading ? <p role="status">{translate('불러오는 중…', language)}</p> : <>
          {!readOnly && !hasSession() && <>
            <h3 className="store-combination-review-title">{translate('리뷰 작성', language)}</h3>
            <div className="store-combination-review-login">
              <ReviewLoginButton onClick={() => setLoginOpen(true)} />
              <span>{translate('후 이용할 수 있어요.', language)}</span>
            </div>
          </>}
          {!readOnly && hasSession() && reviewForm}
          {externalComposer && !reviewLoadFailed && <PublicReviewOverview key={combinationId} reviews={reviews}
            rating={publicRating} onRatingChange={setPublicRating} />}
          <div className="store-combination-review-list" aria-live="polite">
            {!externalComposer && <h3>{translate('등록된 리뷰', language)} {hasSession() && <span>{reviews.length}</span>}</h3>}
            {translatedReviews.status && <p role="status">{translatedReviews.status}</p>}
            {reviewLoadFailed ? <p role="alert">{translate('리뷰를 불러오지 못했어요.', language)}</p>
              : visibleReviews.length ? visibleReviews.map(review => {
              const isMine = review.review_id === mine?.review_id;
              const reviewCard = <article key={review.review_id}>
                <div className="store-combination-review-author">
                  <ProfileAvatar className="store-combination-review-avatar" icon={isMine ? undefined : 'wood-1'} />
                  <div className="review-author-name-date">
                    <strong translate="no">{review.nickname || translate('익명', language)}{isMine ? ` · ${translate('내 리뷰', language)}` : ''}</strong>
                    <ReviewDate createdAt={review.created_at} language={language} />
                  </div>
                  {!isMine && <button className="store-combination-review-report" type="button"
                    onClick={() => {
                      if (!hasSession()) { setLoginOpen(true); return; }
                      setMessage(translate('편의점 조합 리뷰 신고는 아직 지원하지 않아요.', language));
                    }}>{translate('신고', language)}</button>}
                </div>
                <ReviewRatingDisplay value={review.rating} />
                <p>{translatedReviews.text(review.memo || '')}</p>
                {review.photo_url && <PhotoImage className="public-review-attachment"
                  src={review.photo_url} alt={translate('리뷰 사진', language)} loading="lazy" />}
              </article>;

              return isMine && !readOnly
                ? <SwipeToDelete key={review.review_id} enabled={!saving} disabled={saving}
                  actionLabel={translate('삭제', language)} onDelete={deleteReview}>{reviewCard}</SwipeToDelete>
                : reviewCard;
            }) : <p>{translate(externalComposer && publicRating ? '이 별점의 리뷰가 없어요.' : '등록된 리뷰가 없어요', language)}</p>}
          </div>
        </>}
        {!externalComposer && message && <p className="store-combination-review-message" role="status">{message}</p>}
      </div>}
      {externalComposer && (
        <button ref={composerButtonRef} className="review-open-composer" type="button" disabled={loading}
          onClick={onOpenComposer}>{translate(mine ? '리뷰 수정' : '리뷰 작성', language)}</button>
      )}
      {externalComposer && composerTarget && hasSession() && createPortal(reviewForm, composerTarget)}
      {!readOnly && <LoginConfirmDialog open={loginOpen} onCancel={() => setLoginOpen(false)}
        onAuthenticated={() => {
          setLoginOpen(false);
          refreshReviews().catch(error => setMessage(error.message));
        }} />}
    </section>
  );
}

function ComboRecipe({ recipe, saved = false, saving = false, onToggleSave, initiallyOpen = false, detailedResults = false, controlledOpen, onOpenChange }) {
  const language = useLanguage();
  const [localOpen, setLocalOpen] = useState(initiallyOpen);
  const open = typeof controlledOpen === 'boolean' ? controlledOpen : localOpen;
  useEffect(() => {
    if (open) recordRecentCombination(recipe.combination_id);
  }, [open, recipe.combination_id]);
  const [activeResultSection, setActiveResultSection] = useState('products');
  const name = localized(recipe.name, recipe.name_en);
  const description = localized(recipe.description, recipe.description_en);
  const steps = localized(recipe.steps, recipe.steps_en) || [];
  const caution = localized(recipe.caution, recipe.caution_en);
  const ingredients = recipe.items.map(item => localized(item.name, item.name_en));
  // Show the combination's own photo; use its name when no usable image exists.
  const recipePhotoSources = [
    ...(Array.isArray(recipe.photos) ? recipe.photos : []),
    recipe.photo
  ].filter(Boolean);
  const recipePhotoKey = recipePhotoSources.map(imageUrl).filter(Boolean).join('\n');
  const hasRecipePhoto = recipePhotoSources.some(photo => imageUrl(photo));
  const [recipePhotoUnavailable, setRecipePhotoUnavailable] = useState(false);
  useEffect(() => setRecipePhotoUnavailable(false), [recipePhotoKey]);
  const stepTexts = steps.map(step => typeof step === 'object' ? (step.text || step.description || '') : step);
  const translated = useTranslatedContent([name, ...(open ? [description, ...ingredients, ...stepTexts, caution] : [])]);
  return <details className="panel challenge-card-main store-combo-recipe" open={open}
    data-combination-id={recipe.combination_id}
    onToggle={onOpenChange ? undefined : event => setLocalOpen(event.currentTarget.open)}>
    <summary onClick={onOpenChange ? event => {
      event.preventDefault();
      onOpenChange(open ? '' : String(recipe.combination_id), open ? null : {
        element: event.currentTarget,
        container: event.currentTarget.closest('main'),
        top: event.currentTarget.getBoundingClientRect().top
      });
    } : undefined}>{translated.text(name)}</summary>
    <div className="store-combo-photo">
      {hasRecipePhoto && !recipePhotoUnavailable
        ? <PhotoImage sources={recipePhotoSources} alt={translated.text(name)} loading="lazy" onUnavailable={() => setRecipePhotoUnavailable(true)} />
        : <span className="store-combo-photo-name-fallback">{translated.text(name)}</span>}
    </div>
    {!steps.length && translated.status && <p role="status">{translated.status}</p>}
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
    {steps.length > 0 && translated.status && <p className="store-recipe-translation-status" role="status">{translated.status}</p>}
    {detailedResults ? <>
      {activeResultSection === 'products' && <section className="store-recipe-section store-needed-products">
        <ul className="store-ingredient-list" data-swipe-scroll={!detailedResults ? 'true' : undefined}>{recipe.items.map((item, index) => {
          const itemPhotoSources = recipeProductPhotos(item);
          const hasItemPhoto = itemPhotoSources.some(photo => imageUrl(photo));
          const quantity = [item.quantity, recipeUnitLabel(item.quantity_unit, item.quantity, language)].filter(Boolean).join(' ');
          return <li className="store-ingredient-item" key={item.product_id + ':' + index}>
            <span className="store-ingredient-photo" aria-hidden="true">
              {hasItemPhoto ? <PhotoImage sources={itemPhotoSources} alt="" fallbackLabel={translated.text(ingredients[index])} loading="lazy" /> : <span>{translated.text(ingredients[index])}</span>}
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
        <ul className="store-ingredient-list" data-swipe-scroll="true">{recipe.items.map((item, index) => {
          const itemPhotoSources = recipeProductPhotos(item);
          const hasItemPhoto = itemPhotoSources.some(photo => imageUrl(photo));
          return <li className="store-ingredient-item" key={item.product_id + ':' + index}>
            <span className="store-ingredient-photo" aria-hidden="true">
              {hasItemPhoto ? <PhotoImage sources={itemPhotoSources} alt="" fallbackLabel={translated.text(ingredients[index])} loading="lazy" /> : <span>{translated.text(ingredients[index])}</span>}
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
          const stepPhotoSources = typeof step === 'object'
            ? [step.image, step.image_url, step.photo, ...(Array.isArray(step.photos) ? step.photos : [])].filter(Boolean)
            : [];
          const hasStepPhoto = stepPhotoSources.some(photo => imageUrl(photo));
          const stepProducts = productsForStep(step, stepText, recipe.items, index);
          const stepImages = hasStepPhoto
            ? [{ key: 'step-image', name: '', photos: stepPhotoSources }]
            : stepProducts.map(item => ({
              key: item.product_id,
              name: localized(item.name, item.name_en),
              photos: recipeProductPhotos(item)
            })).filter(image => image.photos.some(photo => imageUrl(photo))).slice(0, 2);
          return <li className="store-step-item" key={index}>
            <article className="store-step-card">
              <div className="store-step-card-heading"><span className="store-step-number">{translate('단계', language)} {String(index + 1).padStart(2, '0')}</span></div>
              <div className="store-step-card-body">
                <div className={'store-step-images' + (stepImages.length > 1 ? ' has-multiple-images' : '')}>
                  {stepImages.length ? stepImages.map(image => <span className="store-step-photo" key={image.key}>
                    <PhotoImage sources={image.photos} alt={image.name || translated.text(name)} fallbackLabel={translated.text(image.name || name)} loading="lazy" />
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
    <CombinationReviews combinationId={recipe.combination_id} />
  </details>;
}

function ComboRecipes({ recipes, empty, savedIds, savingId, onToggleSave, initiallyOpenReviewId = '', detailedResults = false, singleOpen = false }) {
  const [openRecipeId, setOpenRecipeId] = useState(() => String(initiallyOpenReviewId || ''));
  const initialReviewTargetHandled = useRef(!initiallyOpenReviewId);
  const pendingOpenAnchorRef = useRef(null);
  useLayoutEffect(() => {
    const anchor = pendingOpenAnchorRef.current;
    pendingOpenAnchorRef.current = null;
    if (!anchor?.element?.isConnected || !anchor.container?.isConnected) return;
    const shift = anchor.element.getBoundingClientRect().top - anchor.top;
    if (Math.abs(shift) > 1) anchor.container.scrollTop += shift;
  }, [openRecipeId]);
  useEffect(() => {
    if (!singleOpen || initialReviewTargetHandled.current || !initiallyOpenReviewId) return;
    if (recipes.some(recipe => String(recipe.combination_id) === String(initiallyOpenReviewId))) {
      setOpenRecipeId(String(initiallyOpenReviewId));
      initialReviewTargetHandled.current = true;
    }
  }, [singleOpen, initiallyOpenReviewId, recipes]);
  const changeOpenRecipe = (nextId, anchor) => {
    pendingOpenAnchorRef.current = nextId ? anchor : null;
    setOpenRecipeId(nextId);
  };
  if (!recipes.length) return <div className="panel store-empty-state challenge-card-main" role="status"><span aria-hidden="true">▤</span><p>{empty}</p></div>;
  return recipes.map(recipe => {
    const initiallyOpen = String(recipe.combination_id) === String(initiallyOpenReviewId);
    return <ComboRecipe key={recipe.combination_id} recipe={recipe} initiallyOpen={initiallyOpen}
    detailedResults={detailedResults}
    controlledOpen={singleOpen ? openRecipeId === String(recipe.combination_id) : undefined}
    onOpenChange={singleOpen ? changeOpenRecipe : undefined}
    saved={savedIds?.has(String(recipe.combination_id))} saving={savingId === String(recipe.combination_id)}
    onToggleSave={onToggleSave} />;
  });
}

function RecentCombinationStrip({ recipes, onSelect }) {
  const language = useLanguage();
  const trackRef = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const names = useTranslatedContent(recipes.map(recipe => localized(recipe.name, recipe.name_en)));
  const firstRecipeId = recipes[0]?.combination_id;

  useLayoutEffect(() => {
    trackRef.current.scrollLeft = 0;
  }, [firstRecipeId]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    function updateEdges() {
      const start = track.scrollLeft <= 2;
      const end = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
      setEdges(previous => previous.start === start && previous.end === end ? previous : { start, end });
    }
    const resize = new ResizeObserver(updateEdges);
    resize.observe(track);
    track.addEventListener('scroll', updateEdges, { passive: true });
    updateEdges();
    return () => {
      resize.disconnect();
      track.removeEventListener('scroll', updateEdges);
    };
  }, [recipes.length]);

  function move(direction) {
    const track = trackRef.current;
    const step = track.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap);
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    track.scrollBy({ left: step * direction, behavior });
  }

  return <section className="store-recent" aria-labelledby="store-recent-heading">
    <div className="store-recent-heading">
      <h2 id="store-recent-heading">{translate('최근 본 꿀조합', language)}</h2>
      {!(edges.start && edges.end) && <div className="store-recent-arrows">
        <button type="button" aria-label={translate('이전 조합 보기', language)} aria-controls="store-recent-track"
          disabled={edges.start} onClick={() => move(-1)}>‹</button>
        <button type="button" aria-label={translate('다음 조합 보기', language)} aria-controls="store-recent-track"
          disabled={edges.end} onClick={() => move(1)}>›</button>
      </div>}
    </div>
    <div id="store-recent-track" className="store-recent-track" ref={trackRef}
      data-swipe-scroll="true" data-swipe-back="off">
      {recipes.map(recipe => {
        const name = names.text(localized(recipe.name, recipe.name_en));
        const sources = [...(Array.isArray(recipe.photos) ? recipe.photos : []), recipe.photo].filter(Boolean);
        return <button type="button" className="store-recent-card" key={recipe.combination_id}
          onClick={() => onSelect(recipe.combination_id)}>
          <span className="store-recent-photo" aria-hidden="true">
            <PhotoImage sources={sources} alt="" fallbackLabel="◇" loading="lazy" />
          </span>
          <span>{name}</span>
        </button>;
      })}
    </div>
  </section>;
}

export default function StoreComboPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const [params, setParams] = useSearchParams();
  const [photo, setPhoto] = useState(null);
  const cameraInput = useRef(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [catalog, setCatalog] = useState([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [reviewTargetCombinationId, setReviewTargetCombinationId] = useState(() => String(location.state?.openCombinationId || ''));
  const [category, setCategory] = useState('');
  const [recipeSearch, setRecipeSearch] = useState('');
  const [recipeSearchOpen, setRecipeSearchOpen] = useState(false);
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
  const [photoNotRecognized, setPhotoNotRecognized] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const recent = useRecentCombinations();
  const [recentSelection, setRecentSelection] = useState(null);
  const [recentOrder, setRecentOrder] = useState(null);
  const recentDialogRef = useRef(null);
  const allCombinationsRef = useRef(null);
  const pendingBrowseAnchor = useRef(false);
  const comboResultsRef = useRef(null);
  const comboScrollFrameRef = useRef(0);
  const recipeSearchToggleRef = useRef(null);
  const categoryTabsRef = useRef(null);
  const pendingCategoryTabsAnchor = useRef(null);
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
  const recipeNames = useTranslatedContent(catalog.map(item => localized(item.name, item.name_en)), showAllCombinations);
  const order = recentOrder?.userId === recent.userId ? recentOrder.ids : [];
  const recentRecipes = recent.userId && recent.visible
    ? [...new Set([...recent.ids.filter(id => !order.includes(id)), ...order.filter(id => recent.ids.includes(id))])]
      .map(id => catalog.find(recipe => String(recipe.combination_id) === id)).filter(Boolean)
    : [];
  const recentRecipe = recent.visible && recent.userId && recentSelection?.userId === recent.userId
    ? catalog.find(recipe => String(recipe.combination_id) === recentSelection.id) : null;
  const recentRecipeName = recentRecipe ? localized(recentRecipe.name, recentRecipe.name_en) : '';
  const recentTitle = useTranslatedContent([recentRecipeName], Boolean(recentRecipe));
  const normalizedRecipeSearch = normalizedRecipeText(recipeSearch);
  const filteredRecipes = catalog.filter(item => {
    if (category && item.category !== category) return false;
    if (!normalizedRecipeSearch) return true;
    const sourceName = localized(item.name, item.name_en);
    const searchableName = [sourceName, recipeNames.text(sourceName), item.name, item.name_en]
      .filter(Boolean).join(' ');
    return normalizedRecipeText(searchableName).includes(normalizedRecipeSearch);
  });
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

  useLayoutEffect(() => {
    if (isPhotoStep || !showAllCombinations || !pendingBrowseAnchor.current) return;
    const target = allCombinationsRef.current;
    const main = target?.closest('main');
    if (!main) return;
    pendingBrowseAnchor.current = false;
    const anchor = main.querySelector('.store-recent') ?? target;
    main.scrollTop += anchor.getBoundingClientRect().top - main.getBoundingClientRect().top - 8;
  }, [isPhotoStep, showAllCombinations]);

  useLayoutEffect(() => {
    const dialog = recentDialogRef.current;
    if (recentRecipe && !dialog.open) dialog.showModal();
    if (!recentRecipe && dialog.open) dialog.close();
  }, [recentRecipe]);

  useLayoutEffect(() => {
    const anchor = pendingCategoryTabsAnchor.current;
    pendingCategoryTabsAnchor.current = null;
    if (!anchor?.tabs.isConnected) return;
    anchor.container.scrollTop += anchor.tabs.getBoundingClientRect().top - anchor.top;
  }, [catalog]);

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
      const tabs = categoryTabsRef.current;
      const container = tabs?.closest('main');
      if (container?.scrollTop > 0) {
        const tabBounds = tabs.getBoundingClientRect();
        const mainBounds = container.getBoundingClientRect();
        if (tabBounds.top < mainBounds.bottom && tabBounds.bottom > mainBounds.top) {
          pendingCategoryTabsAnchor.current = { tabs, container, top: tabBounds.top };
        }
      }
      setCatalog(items);
      if (Array.isArray(rows)) setCatalogLoaded(true);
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
    window.addEventListener('kfood:auth-state-change', loadSavedCombinations);
    return () => {
      active = false;
      window.removeEventListener('focus', loadSavedCombinations);
      window.removeEventListener('storage', loadSavedCombinations);
      window.removeEventListener('kfood:auth-state-change', loadSavedCombinations);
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
      if (!active) return;
      const matches = result.candidates || [];
      setCandidates(matches);
      setPhotoNotRecognized(matches.length === 0);
      setNotice(matches.length ? result.notice : '');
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
    if (!(event instanceof File)) {
      event.target.value = '';
      if (cameraInput.current) cameraInput.current.value = '';
    }
    if (!file.type.startsWith('image/')) {
      setNotice('이미지 파일을 선택해 주세요.');
      return;
    }
    setNotice('');
    setPhotoNotRecognized(false);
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
    setPhotoNotRecognized(false);
    setParams({ step: 'photo' }, { state: { fromStoreOverview: true } });
  }

  function showAllFromPhoto() {
    pendingBrowseAnchor.current = true;
    setNotice('');
    setShowTodayRecommendation(false);
    setShowAllCombinations(true);
    resetRecipeFilters();
    setParams({}, { replace: true });
  }

  function resetRecipeFilters() {
    setCategory('');
    setRecipeSearch('');
    setRecipeSearchOpen(false);
    setRecipePage(1);
    setRecipePageInput('1');
  }

  function openRecentRecipe(id) {
    setRecentOrder({ userId: recent.userId, ids: recentRecipes.map(recipe => String(recipe.combination_id)) });
    setRecentSelection({ userId: recent.userId, id: String(id) });
  }

  function goBack() {
    if (location.state?.returnTo) {
      navigate(location.state.returnTo, { state: location.state.returnState, replace: true });
    } else {
      navigate('/store-combos', { replace: true });
    }
  }

  return (
    <CommonDesignLayout className="app-shell is-light-menu challenge-page store-combo-screen store-combo-detail">
      <AppHeader
        onBack={goBack}
        showBack={isPhotoStep}
        
        brandLabel="Dishcovery"
        showCategoryMenu={false}
      />

      <main className={isPhotoStep ? 'store-photo-main challenge-capture' : 'store-detail-main challenge-empty'}>
        {isPhotoStep ? (
          <section className="store-photo-step">
            <h1>{translate('사진으로 제품 확인하기', language)}</h1>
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
              <DeviceCameraInput inputRef={cameraInput} onPhoto={selectPhoto} />
              <button type="button" className="store-combo-action store-photo-capture" onClick={() => cameraInput.current?.click()}>
                <span><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M3 7h5l2-3h4l2 3h5v13H3z"/><circle cx="12" cy="13" r="3"/></svg> {translate('촬영', language)}</span>
              </button>
            </div>
            {busy && <p role="status">{translate('사진을 확인하고 있어요.', language)}</p>}
            {candidates.length > 0 && <div className="store-product-matches" role="group" aria-label={translate('사진 검색 결과', language)}>
              {candidates.map(item => {
                const itemPhotoSources = recipeProductPhotos(item);
                const hasItemPhoto = itemPhotoSources.some(photo => imageUrl(photo));
                const itemName = productTranslations.text(localized(item.name, item.name_en));
                return <button className="store-product-option store-product-match" key={item.product_id} type="button"
                  aria-pressed={String(item.product_id) === product} onClick={() => selectProduct(item.product_id)}>
                  <span className="store-product-option-photo" aria-hidden="true">
                    {hasItemPhoto ? <PhotoImage sources={itemPhotoSources} alt="" fallbackLabel={itemName} loading="lazy" /> : <span>{itemName}</span>}
                  </span>
                  <span className="store-product-option-name">{itemName}</span>
                </button>;
              })}
            </div>}
            <section ref={comboResultsRef} className="store-selected-product-results" aria-label={translate('선택한 상품의 조합', language)}>
              <div className="store-combo-results-heading">
                <h2>{productTranslations.text('조합 결과')}</h2>
                {photo && <button type="button" className="store-browse-all" onClick={showAllFromPhoto}>
                  {translate('전체 꿀조합 보기', language)} <span aria-hidden="true">›</span>
                </button>}
              </div>
              <div className="store-product-combo-results" aria-live="polite" aria-busy={recipesLoading}>
                {photoNotRecognized && <p className="store-photo-no-match" role="status">
                  {translate('사진 속 상품을 확인하지 못했어요. 갤러리에서 다른 사진을 올리거나 전체 꿀조합을 둘러보세요.', language)}
                </p>}
                {selectedProduct && (recipesLoading
                  ? <p role="status">{translate('조합을 불러오는 중이에요.', language)}</p>
                  : <ComboRecipes recipes={recipes} empty="이 상품의 등록된 꿀조합이 없습니다."
                      savedIds={savedCombinationIds} savingId={savingCombinationId}
                      onToggleSave={toggleSavedCombination} detailedResults />)}
              </div>
            </section>
            {notice && <p role="status">{notice}</p>}
          </section>
        ) : (
          <div className="store-overview challenge-overview-sheet">
            <header className="store-page-heading challenge-intro">
              <div className="heading-help-row store-combo-heading-help">
                <h1>{translate('편의점 꿀조합', language)}</h1>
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
            {recentRecipes.length > 0 && <RecentCombinationStrip key={recent.userId} recipes={recentRecipes} onSelect={openRecentRecipe} />}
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
                  savingId={savingCombinationId} onToggleSave={toggleSavedCombination}
                  />
              </div>}
              <button className="store-overview-feature-card" type="button" ref={allCombinationsRef}
                aria-expanded={showAllCombinations}
                onClick={() => {
                  setShowAllCombinations(open => !open);
                  resetRecipeFilters();
                }}>
                <span className="store-overview-feature-icon store-overview-feature-icon--all" aria-hidden="true">
                  <svg viewBox="0 0 48 48" focusable="false">
                    <circle cx="10" cy="13" r="2" />
                    <circle cx="10" cy="24" r="2" />
                    <circle cx="10" cy="35" r="2" />
                    <path d="M18 13h21M18 24h21M18 35h21" />
                  </svg>
                </span>
                <span className="store-overview-feature-copy store-overview-all-copy">
                  <strong>{translate('전체 꿀조합', language)}</strong>
                  {catalogLoaded && <span className="store-overview-combination-count">
                    {translate('총 {count}개', language).replace('{count}', new Intl.NumberFormat(language).format(catalog.length))}
                  </span>}
                </span>
                <span className="store-overview-feature-arrow" aria-hidden="true">{showAllCombinations ? '⌄' : '›'}</span>
              </button>
              {showAllCombinations && <div className="store-recommendations store-home-recommendations" aria-label={translate('전체 꿀조합', language)} {...recipeSwipeHandlers}>
                <div className="store-category-chips" ref={categoryTabsRef} role="group" aria-label={translate('카테고리', language)}>
                  {[[ '', '전체' ], ['meals', '식사'], ['drinks', '음료'], ['snacks', '간식']].map(([value, label]) => (
                    <button key={value || 'all'} type="button" className={category === value ? 'is-active' : ''}
                      aria-pressed={category === value}
                      onClick={() => {
                        if (category === value) return;
                        setCategory(value);
                        setRecipePage(1);
                        setRecipePageInput('1');
                      }}>
                      {translate(label, language)}
                    </button>
                  ))}
                  <button ref={recipeSearchToggleRef} className="store-recipe-search-toggle" type="button"
                    aria-label={translate(recipeSearchOpen ? '검색 닫기' : '조합 검색', language)}
                    aria-expanded={recipeSearchOpen}
                    onClick={() => {
                      const nextOpen = !recipeSearchOpen;
                      setRecipeSearchOpen(nextOpen);
                      if (!nextOpen) {
                        setRecipeSearch('');
                        setRecipePage(1);
                        setRecipePageInput('1');
                      }
                    }}>
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <circle cx="10.8" cy="10.8" r="6.3" />
                      <path d="m15.5 15.5 4.2 4.2" />
                    </svg>
                  </button>
                </div>
                {recipeSearchOpen && <form className="store-recipe-searchbox" role="search" data-swipe-scroll="true"
                  onSubmit={event => {
                    event.preventDefault();
                    setRecipeSearch(value => value.trim());
                    setRecipePage(1);
                    setRecipePageInput('1');
                    event.currentTarget.querySelector('input')?.blur();
                  }}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <circle cx="10.8" cy="10.8" r="6.3" />
                    <path d="m15.5 15.5 4.2 4.2" />
                  </svg>
                  <input type="search" value={recipeSearch} enterKeyHint="search"
                    placeholder={translate('조합 이름 검색', language)}
                    aria-label={translate('조합 이름 검색', language)}
                    autoFocus
                    onChange={event => {
                      setRecipeSearch(event.target.value);
                      setRecipePage(1);
                      setRecipePageInput('1');
                    }}
                    onKeyDown={event => {
                      if (event.key !== 'Escape') return;
                      setRecipeSearch('');
                      setRecipeSearchOpen(false);
                      setRecipePage(1);
                      setRecipePageInput('1');
                      recipeSearchToggleRef.current?.focus();
                    }} />
                  {recipeSearch && <button type="button" className="store-recipe-search-clear"
                    aria-label={translate('검색어 지우기', language)}
                    onClick={() => {
                      setRecipeSearch('');
                      setRecipePage(1);
                      setRecipePageInput('1');
                    }}>
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path d="m6 6 12 12M18 6 6 18" />
                    </svg>
                  </button>}
                  <button type="submit" className="store-recipe-search-submit"
                    aria-label={translate('검색', language)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <circle cx="10.8" cy="10.8" r="6.3" />
                      <path d="m15.5 15.5 4.2 4.2" />
                    </svg>
                  </button>
                </form>}
                <ComboRecipes key={`${category}:${recipeSearch}:${recipePage}`} recipes={visibleRecipes}
                  empty={normalizedRecipeSearch ? translate('검색 결과가 없습니다.', language) : '등록된 꿀조합 정보가 없습니다.'} savedIds={savedCombinationIds}
                  savingId={savingCombinationId} onToggleSave={toggleSavedCombination}
                  singleOpen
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

      <SharedNavigationSlot />
      <FloatingScrollButton />

      <ProfileSidebar onOpen={() => setSidebarOpen(true)}
          isOpen={sidebarOpen}
          isLoggedIn={hasSession()}
          onClose={() => setSidebarOpen(false)}
          onMessage={setNotice}
        />
      <dialog className="store-recent-dialog" ref={recentDialogRef} aria-labelledby="store-recent-dialog-title"
        onClose={() => setRecentSelection(null)}>
        {recentRecipe && <>
          <header className="store-recent-dialog-heading">
            <h2 id="store-recent-dialog-title">{recentTitle.text(recentRecipeName)}</h2>
            <button type="button" onClick={() => recentDialogRef.current.close()} aria-label={translate('닫기', language)}>×</button>
          </header>
          <div className="store-home-recommendations">
            <ComboRecipe key={recentRecipe.combination_id} recipe={recentRecipe} controlledOpen
              saved={savedCombinationIds.has(String(recentRecipe.combination_id))}
              saving={savingCombinationId === String(recentRecipe.combination_id)} onToggleSave={toggleSavedCombination} />
          </div>
        </>}
      </dialog>
      {notice && !isPhotoStep && <div className="toast show" role="status">{notice}</div>}
      <LoginConfirmDialog open={loginDialogOpen} onCancel={() => setLoginDialogOpen(false)} />
    </CommonDesignLayout>
  );
}


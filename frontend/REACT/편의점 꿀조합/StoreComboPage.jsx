import CommonDesignLayout from '../공통/CommonDesignLayout.jsx';
import { recipeUnitLabel } from '../공통/i18n/recipeUnits.js';
import { useTranslatedContent } from '../공통/i18n/content.js';
import { useLanguage, translate } from '../공통/i18n/language.js';
import { api, getSessionVersion, hasSession, imageUrl, localized, subscribeSession } from '../../JS/공통/backendApi.js';
import { recordRecentCombination, useRecentCombinations } from '../../JS/공통/storeRecentCombinations.js';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useSwipePagination } from '../공통/useSwipePagination.js';
import PageTurnArrows from '../공통/PageTurnArrows.jsx';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import AppHeader, { AppBackButton } from '../공통/AppHeader.jsx';
import { SharedNavigationSlot } from '../공통/BottomNavigation.jsx';
import LoginConfirmDialog from '../공통/LoginConfirmDialog.jsx';
import { ReviewLoginButton } from '../공통/FoodReviews.jsx';
import DeviceCameraInput from '../공통/DeviceCameraInput.jsx';
import PhotoImage from '../공통/PhotoImage.jsx';
import { ReviewRatingDisplay, ReviewRatingInput } from '../공통/ReviewRating.jsx';
import ReviewDate from '../공통/ReviewDate.jsx';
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
const RECIPE_PAGE_SIZE = 3;
const TODAY_RECOMMENDATION_INTERVAL = 4000;
const COMBINATION_REVIEW_LIMIT = 150;
const GENERIC_COMBINATION_NOTICES = [
  '제품 표시 조리법을 우선 확인하는 조합 아이디어입니다. 실제 조리 조건은 제품과 기기에 따라 달라집니다.',
  'A preparation idea. Follow each product package; cooking conditions vary by product and appliance.'
];

function withoutGenericCombinationNotice(value) {
  return GENERIC_COMBINATION_NOTICES.reduce(
    (text, notice) => text.replaceAll(notice, ' '),
    String(value || '')
  ).replace(/\s+/g, ' ').trim();
}

function getRecipePageCount(total) {
  return Math.ceil(total / RECIPE_PAGE_SIZE);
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
  combinationId, readOnly = false, composerTarget, composerButtonRef, onOpenComposer, onReviewSaved, groupedLayout = false, sheetDetail = false,
}) {
  const language = useLanguage();
  const expanded = true;
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const reviewSessionVersion = sheetDetail ? sessionVersion : 0;
  const [rejectedSessionVersion, setRejectedSessionVersion] = useState(null);
  const loggedIn = hasSession() && (!sheetDetail || rejectedSessionVersion !== sessionVersion);
  const externalComposer = Boolean(onOpenComposer);
  const [reviews, setReviews] = useState([]);
  const [publicRating, setPublicRating] = useState(0);
  const [mine, setMine] = useState(null);
  const [rating, setRating] = useState(0);
  const [memo, setMemo] = useState('');
  const [loading, setLoading] = useState(true);
  const [reviewLoadFailed, setReviewLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [message, setMessage] = useState('');
  const visibleReviews = externalComposer ? reviews.filter(review => matchesReviewRating(review, publicRating)) : reviews;
  const translatedReviews = useTranslatedContent(visibleReviews.map(review => review.memo || ''), true);
  const reviewMemo = memo.trim();
  const canSubmit = !saving && Number.isInteger(rating) && rating >= 1 && rating <= 5 && Boolean(reviewMemo);

  useEffect(() => {
    if (!expanded) return undefined;
    let active = true;
    setLoading(true);
    setReviewLoadFailed(false);
    setPublicRating(0);
    const controller = new AbortController();
    const path = `/combinations/${combinationId}/reviews`;
    Promise.all([
      externalComposer ? loadPublicReviewRows(path, controller.signal) : api(path, { signal: controller.signal }),
      hasSession() ? api(`/combinations/${combinationId}/reviews/mine`, { auth: true, signal: controller.signal }).catch(error => {
        if (active && sheetDetail && error.status === 401) setRejectedSessionVersion(reviewSessionVersion);
        return null;
      }) : Promise.resolve(null)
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
  }, [combinationId, expanded, externalComposer, readOnly, reviewSessionVersion, sheetDetail]);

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
      // 리뷰 사진 선택 UI는 제공하지 않습니다. 기존 비공개 사진이 있는 리뷰는
      // 수정 시 공개 상태를 임의로 바꾸지 않고 그대로 유지합니다.
      const keepPrivatePhoto = Boolean(mine?.photo_url && !mine.public);
      saved = await api(path, {
        auth: true, method: 'PUT', json: { rating, memo: reviewMemo, public: !keepPrivatePhoto }
      });
      if (version !== getSessionVersion()) return;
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
      await refreshReviews();
      setMessage(translate('리뷰를 삭제했어요.', language));
      return true;
    } catch (error) {
      setMessage(error.message || translate('리뷰를 삭제하지 못했어요.', language));
      return false;
    } finally { setSaving(false); }
  }

  const reviewCount = (
    <span>{Array.from(memo).length}{groupedLayout || sheetDetail ? '/' : ' / '}{COMBINATION_REVIEW_LIMIT}</span>
  );
  const reviewInput = (
    <textarea required disabled={saving}
      value={memo} onChange={event => setMemo(Array.from(event.target.value).slice(0, COMBINATION_REVIEW_LIMIT).join(''))} maxLength={COMBINATION_REVIEW_LIMIT * 2}
      placeholder={translate('조합의 맛과 먹어본 느낌을 적어주세요.', language)} />
  );
  const reviewTextField = (
    <label>
      {sheetDetail
        ? <span className="store-sheet-review-label">{translate('리뷰 내용', language)}</span>
        : translate('리뷰 내용 (필수)', language)}
      {sheetDetail ? <span className="store-sheet-review-input">
        {reviewInput}
        {reviewCount}
      </span> : reviewInput}
    </label>
  );
  const reviewForm = (
    <form className={sheetDetail ? "store-sheet-review-editor" : undefined} onSubmit={submitReview}>
            {externalComposer && <h2>{translate(mine ? '리뷰 수정' : '리뷰 작성', language)}</h2>}
            <ReviewRatingInput value={rating} onChange={setRating} disabled={saving} required showRequirement={!sheetDetail} />
            {groupedLayout ? <div className="store-grouped-review-content">
              {reviewTextField}
              {!sheetDetail && reviewCount}
            </div> : reviewTextField}
            {externalComposer && message && <p className="store-combination-review-message" role="alert">{message}</p>}
            <div className="store-combination-review-actions">
              {!groupedLayout && !sheetDetail && reviewCount}
              <button type="submit" disabled={!canSubmit}>
                {translate(saving ? '저장 중…' : mine ? '리뷰 수정' : '리뷰 저장', language)}
              </button>
            </div>
          </form>
  );

  const reviewLogin = <>
    <h3 className="store-combination-review-title">{translate('리뷰 작성', language)}</h3>
    <div className="store-combination-review-login">
      <ReviewLoginButton onClick={() => setLoginOpen(true)} />
      <span>{translate('후 이용할 수 있어요.', language)}</span>
    </div>
  </>;

  return (
    <section className="store-combination-reviews">
      {expanded && <div className="store-combination-review-body">
        {!readOnly && !loggedIn && (!loading || sheetDetail) &&
          (sheetDetail ? <div className="store-sheet-review-editor">{reviewLogin}</div> : reviewLogin)}
        {loading ? (sheetDetail ? null : <p role="status">{translate('불러오는 중…', language)}</p>) : <>
          {!readOnly && loggedIn && reviewForm}
          {externalComposer && !reviewLoadFailed && <PublicReviewOverview key={combinationId} reviews={reviews}
            rating={publicRating} onRatingChange={setPublicRating} />}
          {sheetDetail && reviewLoadFailed && <p role="alert">{translate('리뷰를 불러오지 못했어요.', language)}</p>}
          {(!sheetDetail || (!reviewLoadFailed && reviews.length > 0)) && <div className="store-combination-review-list" aria-live="polite">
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
          </div>}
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
          if (!sheetDetail) refreshReviews().catch(error => setMessage(error.message));
        }} />}
    </section>
  );
}

function ComboRecipe({ recipe, saved = false, saving = false, onToggleSave, initiallyOpen = false, detailedResults = false, controlledOpen, onOpenChange, groupedLayout = false, todayDetail = false, sheetDetail = todayDetail, sheetTitleId }) {
  const language = useLanguage();
  const [localOpen, setLocalOpen] = useState(initiallyOpen);
  const open = typeof controlledOpen === 'boolean' ? controlledOpen : localOpen;
  useEffect(() => {
    if (open) recordRecentCombination(recipe.combination_id);
  }, [open, recipe.combination_id]);
  const [activeResultSection, setActiveResultSection] = useState('products');
  const productSizeRef = useRef(null);
  const [productSize, setProductSize] = useState(null);
  // 상품의 자연 크기를 측정해 이미지·번역·화면 너비 변화도 순서 영역에 반영합니다.
  useLayoutEffect(() => {
    const section = productSizeRef.current;
    if (!sheetDetail || detailedResults || !open || !section) return;
    function measure() {
      const size = { width: section.offsetWidth, height: section.offsetHeight,
        top: section.offsetTop, left: section.offsetLeft };
      if (!size.width || !size.height) return;
      setProductSize(previous => previous && Object.keys(size).every(key => previous[key] === size[key]) ? previous : size);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    return () => observer.disconnect();
  }, [sheetDetail, detailedResults, open, language, recipe.combination_id, activeResultSection]);
  const name = localized(recipe.name, recipe.name_en);
  const description = localized(recipe.description, recipe.description_en);
  const steps = localized(recipe.steps, recipe.steps_en) || [];
  const caution = localized(
    withoutGenericCombinationNotice(recipe.caution),
    withoutGenericCombinationNotice(recipe.caution_en)
  );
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
  const recipeIntro = <>
      <div className="store-combo-photo">
        {hasRecipePhoto && !recipePhotoUnavailable
          ? <PhotoImage sources={recipePhotoSources} alt={translated.text(name)} loading="lazy" onUnavailable={() => setRecipePhotoUnavailable(true)} />
          : <span className="store-combo-photo-name-fallback">{translated.text(name)}</span>}
      </div>
      {!steps.length && translated.status && <p role="status">{translated.status}</p>}
      <p>{translated.text(description)}</p>
  </>;
  return <details className="panel challenge-card-main store-combo-recipe" open={open}
    data-combination-id={recipe.combination_id}
    onToggle={onOpenChange ? undefined : event => setLocalOpen(event.currentTarget.open)}>
    <summary onClick={onOpenChange ? event => {
      event.preventDefault();
      onOpenChange(String(recipe.combination_id));
    } : undefined}>{sheetTitleId
      ? <span id={sheetTitleId} className="store-sheet-recipe-name">{translated.text(name)}</span>
      : translated.text(name)}</summary>
    <button className={'store-combo-title-save' + (saved ? ' is-saved' : '')} type="button" aria-pressed={saved}
      disabled={saving} onClick={() => onToggleSave?.(recipe.combination_id)}>
      {translate(saving ? '저장 중…' : saved ? '저장 해제' : '조합 저장', language)}
    </button>
    {sheetDetail ? <div className="store-sheet-recipe-intro">{recipeIntro}</div> : recipeIntro}
    {(steps.length > 0 || (sheetDetail && !todayDetail)) && <div className="store-recipe-tabs" role="group" aria-label={translate('조합 정보', language)}>
      <button type="button" aria-pressed={activeResultSection === 'products'}
        onClick={() => setActiveResultSection('products')}>
        <span>{translate('필요한 상품', language)}</span>
        {sheetDetail && <span className="store-sheet-product-count">
          {new Intl.NumberFormat(language).format(recipe.items.length)}
        </span>}
      </button>
      {steps.length > 0 && <button type="button" aria-pressed={activeResultSection === 'steps'}
        onClick={() => setActiveResultSection('steps')}>
        {translate('만드는 순서', language)}
      </button>}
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
    </> : <div className={sheetDetail ? 'store-tab-frame' : undefined} style={!sheetDetail ? { display: 'contents' } : undefined}>
      {(activeResultSection === 'products' || sheetDetail) && <section ref={productSizeRef}
        data-reference-hidden={sheetDetail && activeResultSection !== 'products' || undefined}
        aria-hidden={sheetDetail && activeResultSection !== 'products' || undefined}
        inert={sheetDetail && activeResultSection !== 'products' ? true : undefined}
        className="store-recipe-section store-needed-products">
        <ul className="store-ingredient-list" data-swipe-scroll="true"
          tabIndex={sheetDetail && recipe.items.length > 2 ? 0 : undefined}
          aria-label={sheetDetail ? translate('필요한 상품', language) : undefined}
          data-swipe-back={sheetDetail ? 'off' : undefined}>{recipe.items.map((item, index) => {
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
      {steps.length > 0 && activeResultSection === 'steps' && <section className="store-recipe-section store-making-steps"
        data-product-size={sheetDetail && Boolean(productSize) || undefined}
        style={sheetDetail && productSize ? { position: 'absolute', boxSizing: 'border-box',
          width: productSize.width, height: productSize.height,
          top: productSize.top, left: productSize.left, margin: 0 } : undefined}>
        <ol className="store-step-list" tabIndex={sheetDetail ? 0 : undefined}
          aria-label={sheetDetail ? translate('만드는 순서', language) : undefined}
          data-swipe-back={sheetDetail ? 'off' : undefined}>{steps.map((step, index) => {
          const stepText = typeof step === 'object' ? (step.text || step.description || '') : step;
          const stepPhotoSources = typeof step === 'object'
            ? [step.image, step.image_url, step.photo, ...(Array.isArray(step.photos) ? step.photos : [])].filter(Boolean)
            : [];
          const hasStepPhoto = stepPhotoSources.some(photo => imageUrl(photo));
          const instruction = translated.text(stepText);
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
              <div className="store-step-card-heading">
                <span className="store-step-number">{sheetDetail
                  ? `${index + 1} / ${steps.length}`
                  : `${translate('단계', language)} ${String(index + 1).padStart(2, '0')}`}</span>
              </div>
              <div className="store-step-card-body">
                <div className={'store-step-images' + (stepImages.length > 1 ? ' has-multiple-images' : '')}>
                  {stepImages.length ? stepImages.map(image => <span className="store-step-photo" key={image.key}>
                    <PhotoImage sources={image.photos} alt={image.name || translated.text(name)} fallbackLabel={translated.text(image.name || name)} loading="lazy" />
                  </span>) : <span className="store-step-photo store-step-photo-empty">{translate('상품 사진', language)}</span>}
                </div>
                <p className="store-step-copy">{instruction}</p>
              </div>
            </article>
          </li>;
        })}</ol>
        {sheetDetail && steps.length > 1 && <small className="store-sheet-step-hint">
          <span aria-hidden="true">← </span>{translate('왼쪽으로 밀어 다음 단계', language)}
        </small>}
      </section>}
    </div>}
    {caution && <p>{translated.text(caution)}</p>}
    <CombinationReviews combinationId={recipe.combination_id} groupedLayout={groupedLayout} sheetDetail={sheetDetail} />
  </details>;
}

// 바텀시트가 열린 목록의 순서대로 이동하며 첫 항목과 마지막 항목에서는 방향 버튼을 비활성화합니다.
function SheetRecipeNavigation({ recipes, recipe, disabled, onMove }) {
  const language = useLanguage();
  const index = recipes.findIndex(item => String(item.combination_id) === String(recipe.combination_id));
  if (recipes.length < 2 || index < 0) return null;
  return <nav className="store-sheet-recipe-navigation" aria-label={translate('조합 정보', language)}>
    <button type="button" disabled={disabled || index === 0}
      aria-label={translate('이전 조합 보기', language)} onClick={() => onMove(recipes[index - 1])}>
      <span aria-hidden="true">‹</span>
    </button>
    <span className="store-sheet-recipe-position" aria-live="polite">
      {new Intl.NumberFormat(language).format(index + 1)} / {new Intl.NumberFormat(language).format(recipes.length)}
    </span>
    <button type="button" disabled={disabled || index === recipes.length - 1}
      aria-label={translate('다음 조합 보기', language)} onClick={() => onMove(recipes[index + 1])}>
      <span aria-hidden="true">›</span>
    </button>
  </nav>;
}

// 전체 꿀조합은 카드 컨테이너 없이 썸네일 목록으로 표시하고 상세 정보는 기존 바텀시트에서 엽니다.
function CatalogRecipeList({ recipes, empty, names, onSelect }) {
  if (!recipes.length) return <p className="store-catalog-empty" role="status">{empty}</p>;
  return <ul className="store-catalog-list">
    {recipes.map(recipe => {
      const name = names.text(localized(recipe.name, recipe.name_en));
      const photos = [...(Array.isArray(recipe.photos) ? recipe.photos : []), recipe.photo].filter(Boolean);
      return <li key={recipe.combination_id} data-combination-id={recipe.combination_id}>
        <button type="button" className="store-catalog-row" aria-haspopup="dialog"
          onClick={() => onSelect(String(recipe.combination_id))}>
          <span className="store-catalog-thumbnail" aria-hidden="true">
            <PhotoImage sources={photos} alt="" fallbackLabel={name} loading="lazy" />
          </span>
          <span className="store-catalog-row-name">{name}</span>
          <span className="store-catalog-row-chevron" aria-hidden="true">›</span>
        </button>
      </li>;
    })}
  </ul>;
}

function ComboRecipes({ recipes, empty, savedIds, savingId, onToggleSave, onSelect, detailedResults = false, groupedLayout = false }) {
  if (!recipes.length) return detailedResults
    ? <p className="store-combo-result-message" role="status">{empty}</p>
    : <div className="panel store-empty-state challenge-card-main" role="status"><span aria-hidden="true">▤</span><p>{empty}</p></div>;
  return recipes.map(recipe => <ComboRecipe key={recipe.combination_id} recipe={recipe}
    detailedResults={detailedResults} groupedLayout={groupedLayout}
    controlledOpen={onSelect ? false : undefined}
    onOpenChange={onSelect}
    saved={savedIds?.has(String(recipe.combination_id))} saving={savingId === String(recipe.combination_id)}
    onToggleSave={onToggleSave} />);
}

function TodayRecommendationBanner({ recipes, dialogOpen, onSelect }) {
  const language = useLanguage();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const activeIndex = Math.min(index, recipes.length - 1);
  const names = useTranslatedContent(recipes.map(recipe => localized(recipe.name, recipe.name_en)));

  useEffect(() => {
    if (dialogOpen || paused || recipes.length < 2) return undefined;
    const timer = window.setTimeout(() => {
      setIndex((activeIndex + 1) % recipes.length);
    }, TODAY_RECOMMENDATION_INTERVAL);
    return () => window.clearTimeout(timer);
  }, [activeIndex, dialogOpen, paused, recipes.length]);

  if (!recipes.length) {
    return <div className="panel store-empty-state challenge-card-main" role="status">
      <p>{translate('등록된 꿀조합 정보가 없습니다.', language)}</p>
    </div>;
  }

  return <div className="store-today-banner" aria-label={translate('오늘의 추천', language)}
    onPointerEnter={event => { if (event.pointerType === 'mouse') setPaused(true); }}
    onPointerLeave={() => setPaused(false)}>
    <div className="store-today-banner-stage">
      <div className="store-today-banner-track" style={{ transform: 'translateX(' + (-100 * activeIndex) + '%)' }}>
        {recipes.map((recipe, slideIndex) => {
          const name = names.text(localized(recipe.name, recipe.name_en));
          const photos = [...(Array.isArray(recipe.photos) ? recipe.photos : []), recipe.photo].filter(Boolean);
          return <button key={recipe.combination_id} type="button" className="store-today-banner-slide"
            inert={slideIndex !== activeIndex} onClick={() => onSelect(recipe.combination_id)}>
            <PhotoImage sources={photos} alt="" fallbackLabel="" />
            <span>{name}</span>
          </button>;
        })}
      </div>
    </div>
    {recipes.length > 1 && <div className="store-today-banner-controls">
      <button type="button" className="store-today-banner-arrow is-previous"
        aria-label={translate('이전 조합 보기', language)}
        onClick={() => setIndex((activeIndex + recipes.length - 1) % recipes.length)}><span aria-hidden="true">‹</span></button>
      <div className="store-today-banner-dots">
        {recipes.map((recipe, slideIndex) => <button key={recipe.combination_id} type="button"
          aria-label={names.text(localized(recipe.name, recipe.name_en))}
          aria-pressed={slideIndex === activeIndex} onClick={() => setIndex(slideIndex)} />)}
      </div>
      <button type="button" className="store-today-banner-arrow is-next"
        aria-label={translate('다음 조합 보기', language)}
        onClick={() => setIndex((activeIndex + 1) % recipes.length)}><span aria-hidden="true">›</span></button>
    </div>}
  </div>;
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
    <div className="store-carousel-heading">
      <h2 id="store-recent-heading">{translate('최근 본 꿀조합', language)}</h2>
    </div>
    <div className="store-recent-carousel">
      {!(edges.start && edges.end) && <button type="button" aria-label={translate('이전 조합 보기', language)} aria-controls="store-recent-track"
          disabled={edges.start} onClick={() => move(-1)}>‹</button>}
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
      {!(edges.start && edges.end) && <button type="button" aria-label={translate('다음 조합 보기', language)} aria-controls="store-recent-track"
          disabled={edges.end} onClick={() => move(1)}>›</button>}
    </div>
  </section>;
}

export default function StoreComboPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const [params, setParams] = useSearchParams();
  const [photo, setPhoto] = useState(null);
  const [photoExiting, setPhotoExiting] = useState(false);
  const cameraInput = useRef(null);
  const photoReturnRef = useRef(null);
  const recognizedPhotoRef = useRef(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [catalog, setCatalog] = useState([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [reviewTargetCombinationId, setReviewTargetCombinationId] = useState(() => String(location.state?.openCombinationId || ''));
  const [category, setCategory] = useState('');
  const [recipeSearch, setRecipeSearch] = useState('');
  const showAllCombinations = params.get('step') === 'catalog' || params.has('combination');
  const [catalogViewRetained, setCatalogViewRetained] = useState(showAllCombinations);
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
  const catalogDialogRef = useRef(null);
  const [retainedCatalogRecipeId, setRetainedCatalogRecipeId] = useState(null);
  const todayDialogRef = useRef(null);
  const [retainedTodayRecipeId, setRetainedTodayRecipeId] = useState(null);
  const allCombinationsRef = useRef(null);
  const comboResultsRef = useRef(null);
  const comboScrollFrameRef = useRef(0);
  const categoryTabsRef = useRef(null);
  const pendingCategoryTabsAnchor = useRef(null);
  const savedCombinationIds = new Set(savedCombinations.map(item => String(item.combination_id)));
  const isPhotoStep = params.get('step') === 'photo';
  const isPhotoReturning = isPhotoStep && photoExiting;
  const selectedProduct = candidates.find(item => String(item.product_id) === product);
  const productTranslations = useTranslatedContent([
    ...candidates.map(item => localized(item.name, item.name_en))
  ], isPhotoStep);
  const categoryPicks = recipeCategories.map(([type]) => catalog.find(recipe => recipe.category === type)).filter(Boolean);
  const featuredRecipes = [...new Set([...categoryPicks, ...catalog])].slice(0, 3);
  const requestedTodayRecipeId = isPhotoStep ? null : params.get('recommendation');
  const todayRecipe = !isPhotoStep && featuredRecipes.find(recipe =>
    String(recipe.combination_id) === (requestedTodayRecipeId ?? retainedTodayRecipeId));
  const todayClosing = Boolean(todayRecipe && requestedTodayRecipeId === null);
  const recipeNames = useTranslatedContent(catalog.map(item => localized(item.name, item.name_en)), showAllCombinations);
  const order = recentOrder?.scopeKey === recent.scopeKey ? recentOrder.ids : [];
  const recentRecipes = recent.scopeKey && recent.visible
    ? [...new Set([...recent.ids.filter(id => !order.includes(id)), ...order.filter(id => recent.ids.includes(id))])]
      .map(id => catalog.find(recipe => String(recipe.combination_id) === id)).filter(Boolean)
    : [];
  const requestedRecentRecipeId = !isPhotoStep && location.state?.recentCombinationScope === recent.scopeKey
    ? params.get('recentCombination') : null;
  const recentRecipe = !isPhotoStep && recent.visible && recent.scopeKey && (requestedRecentRecipeId !== null || recentSelection?.scopeKey === recent.scopeKey)
    ? catalog.find(recipe => String(recipe.combination_id) === (requestedRecentRecipeId ?? recentSelection.id)) : null;
  const recentClosing = Boolean(recentRecipe && requestedRecentRecipeId === null);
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
  const firstRecipeIndex = (currentRecipePage - 1) * RECIPE_PAGE_SIZE;
  const visibleRecipes = filteredRecipes.slice(firstRecipeIndex, firstRecipeIndex + RECIPE_PAGE_SIZE);
  const requestedCatalogRecipeId = isPhotoStep ? null : params.get('combination');
  const catalogRecipe = !isPhotoStep && showAllCombinations && catalog.find(recipe =>
    String(recipe.combination_id) === (requestedCatalogRecipeId ?? retainedCatalogRecipeId));
  const catalogClosing = Boolean(catalogRecipe && requestedCatalogRecipeId === null);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [params]);

  useLayoutEffect(() => {
    if (!isPhotoStep) setPhotoExiting(false);
  }, [isPhotoStep]);

  // 전체 목록에서 돌아오면 업로드와 선택 결과를 유지한 채 이전 스크롤 위치를 복원합니다.
  useLayoutEffect(() => {
    if (!isPhotoStep || !photoReturnRef.current) return;
    const scrollTop = photoReturnRef.current.scrollTop;
    const frame = window.requestAnimationFrame(() => {
      const main = document.querySelector('.store-photo-main');
      if (main) main.scrollTop = scrollTop;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isPhotoStep]);

  // URL이 닫힌 뒤에도 퇴장 애니메이션 동안 목록 화면을 유지합니다.
  useLayoutEffect(() => {
    if (showAllCombinations && !isPhotoStep) {
      setCatalogViewRetained(true);
      return;
    }
    if (!catalogViewRetained) return;
    const timer = window.setTimeout(() => setCatalogViewRetained(false),
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180);
    return () => window.clearTimeout(timer);
  }, [showAllCombinations, isPhotoStep, catalogViewRetained]);

  useLayoutEffect(() => {
    const dialog = catalogDialogRef.current;
    if (catalogRecipe && !dialog.open) dialog.showModal();
    if (!catalogRecipe && dialog.open) dialog.close();
    if (requestedCatalogRecipeId && catalogRecipe) setRetainedCatalogRecipeId(requestedCatalogRecipeId);
    if (isPhotoStep || !showAllCombinations) setRetainedCatalogRecipeId(null);
  }, [catalogRecipe, isPhotoStep, requestedCatalogRecipeId, showAllCombinations]);

  useEffect(() => {
    if (!catalogClosing) return;
    // 닫기 애니메이션이 취소되거나 실행되지 않아도 상세 상태를 정리합니다.
    const fallback = window.setTimeout(() => setRetainedCatalogRecipeId(null), 300);
    return () => window.clearTimeout(fallback);
  }, [catalogClosing]);

  useLayoutEffect(() => {
    const dialog = recentDialogRef.current;
    if (recentRecipe && !dialog.open) dialog.showModal();
    if (!recentRecipe && dialog.open) dialog.close();
    if (requestedRecentRecipeId && recentRecipe && recentSelection?.id !== requestedRecentRecipeId) {
      setRecentSelection({ scopeKey: recent.scopeKey, id: requestedRecentRecipeId });
    }
  }, [recent.scopeKey, recentRecipe, recentSelection, requestedRecentRecipeId]);

  useLayoutEffect(() => {
    const dialog = todayDialogRef.current;
    if (todayRecipe && !dialog.open) dialog.showModal();
    if (!todayRecipe && dialog.open) dialog.close();
    if (requestedTodayRecipeId !== null && todayRecipe) {
      setRetainedTodayRecipeId(requestedTodayRecipeId);
    }
    if (isPhotoStep) setRetainedTodayRecipeId(null);
  }, [isPhotoStep, requestedTodayRecipeId, todayRecipe]);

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
    }).catch(error => {
      if (!controller.signal.aborted) setNotice(error.message);
    });
    return () => controller.abort();
  }, [location.pathname]);

  useEffect(() => {
    if (!catalogLoaded) return;
    const targetId = location.state?.openCombinationId;
    if (targetId == null) return;
    const { openCombinationId: _consumedOpenId, ...remainingState } = location.state || {};
    const clearOpenedItemFromHistory = (openCatalog = false) => {
      const next = new URLSearchParams(location.search);
      if (openCatalog) next.set('step', 'catalog');
      navigate({ pathname: location.pathname, search: next.toString() }, {
        replace: true,
        state: Object.keys(remainingState).length ? remainingState : null
      });
    };
    const target = catalog.find(item => String(item.combination_id) === String(targetId));
    if (!target) {
      clearOpenedItemFromHistory();
      return;
    }
    setReviewTargetCombinationId(String(target.combination_id));
    setCategory(target.category || '');
    const filtered = catalog.filter(item => !target.category || item.category === target.category);
    const targetIndex = filtered.findIndex(item => String(item.combination_id) === String(targetId));
    const page = Math.min(getRecipePageCount(filtered.length), Math.floor(Math.max(0, targetIndex) / RECIPE_PAGE_SIZE) + 1);
    setRecipePage(Math.max(1, page));
    setRecipePageInput(String(Math.max(1, page)));
    clearOpenedItemFromHistory(true);
  }, [catalog, catalogLoaded, location.pathname, location.search, location.state, navigate]);

  useEffect(() => {
    if (!reviewTargetCombinationId || isPhotoStep || location.state?.openCombinationId != null) return;
    const target = [...(allCombinationsRef.current?.closest('main')?.querySelectorAll('.store-all-combinations [data-combination-id]') ?? [])]
      .find(element => element.dataset.combinationId === reviewTargetCombinationId);
    if (!target) return;
    target.scrollIntoView({ behavior: 'instant', block: 'center' });
    setReviewTargetCombinationId('');
    const next = new URLSearchParams(params);
    next.set('combination', reviewTargetCombinationId);
    setParams(next, { state: location.state, preventScrollReset: true });
  }, [reviewTargetCombinationId, isPhotoStep, visibleRecipes, location.state, params, setParams]);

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
    if (!photo || !isPhotoStep || recognizedPhotoRef.current === photo) return;
    let active = true;
    const body = new FormData();
    body.append('image_file', photo);
    body.append('brand', 'all');
    body.append('source', 'database');
    setBusy(true);
    api('/convenience/search', { method: 'POST', body }).then(result => {
      if (!active) return;
      const matches = result.candidates || [];
      recognizedPhotoRef.current = photo;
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
    photoReturnRef.current = null;
    setPhoto(null);
    setCandidates([]);
    setProduct('');
    setBusy(false);
    setNotice('');
    setPhotoNotRecognized(false);
    setParams({ step: 'photo' }, { state: { fromStoreOverview: true } });
  }

  function showAllFromPhoto() {
    window.cancelAnimationFrame(comboScrollFrameRef.current);
    photoReturnRef.current = {
      search: new URLSearchParams(params),
      state: location.state,
      historyIndex: window.history.state?.idx,
      scrollTop: document.querySelector('.store-photo-main')?.scrollTop || 0
    };
    resetRecipeFilters();
    setParams({ step: 'catalog' }, { state: { ...location.state, fromPhotoResults: true } });
  }

  function openCatalogView() {
    resetRecipeFilters();
    setNotice('');
    setParams({ step: 'catalog' }, { state: location.state });
  }

  function closeCatalogView() {
    if (!showAllCombinations) return;
    const photoReturn = photoReturnRef.current;
    if (location.state?.fromPhotoResults && photoReturn) {
      const currentIndex = window.history.state?.idx;
      // 상세 바텀시트를 여러 번 방문해도 원래 사진 화면의 기록으로 돌아갑니다.
      if (Number.isInteger(currentIndex) && Number.isInteger(photoReturn.historyIndex) && currentIndex > photoReturn.historyIndex) {
        navigate(photoReturn.historyIndex - currentIndex);
      } else {
        setParams(photoReturn.search, { replace: true, state: photoReturn.state, preventScrollReset: true });
      }
      return;
    }
    const next = new URLSearchParams(params);
    next.delete('step');
    next.delete('combination');
    // 상세 화면 방문 횟수와 관계없이 목록을 닫으면 편의점 메인으로 돌아갑니다.
    setParams(next, { replace: true, state: location.state, preventScrollReset: true });
    window.requestAnimationFrame(() => document.querySelector('.store-overview-all-button')?.focus({ preventScroll: true }));
  }

  function resetRecipeFilters() {
    setCategory('');
    setRecipeSearch('');
    setRecipePage(1);
    setRecipePageInput('1');
  }

  function openTodayRecipe(id) {
    const next = new URLSearchParams(params);
    next.set('recommendation', String(id));
    setParams(next, { state: { ...location.state, fromTodayBanner: true }, preventScrollReset: true });
  }

  // 조합 이동은 같은 기록을 교체해 뒤로가기가 이전 조합들을 반복하지 않도록 합니다.
  function moveSheetRecipe(parameter, recipe, dialogRef) {
    if (!recipe) return;
    const next = new URLSearchParams(params);
    next.set(parameter, String(recipe.combination_id));
    setParams(next, { replace: true, state: location.state, preventScrollReset: true });
    const content = dialogRef.current?.querySelector('.store-home-recommendations');
    if (content) content.scrollTop = 0;
  }

  function closeTodayRecipe() {
    if (todayClosing) return;
    if (location.state?.fromTodayBanner) {
      navigate(-1);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete('recommendation');
    setParams(next, { replace: true, state: location.state, preventScrollReset: true });
  }

  function openCatalogRecipe(id) {
    const next = new URLSearchParams(params);
    next.set('combination', id);
    setParams(next, { state: location.state, preventScrollReset: true });
  }

  function closeCatalogRecipe() {
    if (catalogClosing) return;
    const next = new URLSearchParams(params);
    next.delete('combination');
    const { fromCatalogCombination: _previousCatalogFlag, ...remainingState } = location.state || {};
    setParams(next, { replace: true, state: remainingState, preventScrollReset: true });
  }

  function openRecentRecipe(id) {
    setRecentOrder({ scopeKey: recent.scopeKey, ids: recentRecipes.map(recipe => String(recipe.combination_id)) });
    const next = new URLSearchParams(params);
    next.set('recentCombination', String(id));
    setParams(next, { state: { ...location.state, recentCombinationScope: recent.scopeKey }, preventScrollReset: true });
  }

  function closeRecentRecipe() {
    if (recentClosing) return;
    if (location.state?.recentCombinationScope === recent.scopeKey) {
      navigate(-1);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete('recentCombination');
    setParams(next, { replace: true, state: location.state, preventScrollReset: true });
  }

  function returnFromPhoto() {
    if (location.state?.fromStoreOverview) {
      navigate(-1);
    } else {
      goBack();
    }
  }

  function closePhotoStep() {
    if (photoExiting) return;
    if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      setPhotoExiting(true);
    } else {
      returnFromPhoto();
    }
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
        showBack={false}
        
        brandLabel="Dishcovery"
        showCategoryMenu={false}
      />

      {isPhotoStep && <main className="store-photo-main challenge-capture"
        data-transition={isPhotoReturning ? 'exit' : location.state?.fromStoreOverview && !photoReturnRef.current ? 'enter' : undefined}
        onAnimationEnd={event => {
          if (event.target === event.currentTarget && event.animationName === 'store-photo-slide-out' && isPhotoReturning) {
            returnFromPhoto();
          }
        }}>
          <section className="store-photo-step">
            <AppBackButton onBack={closePhotoStep} />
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
                {notice && <p className="store-combo-result-message" role="status">{notice}</p>}
              </div>
            </section>
          </section>
      </main>}
      <main className="store-detail-main challenge-empty"
        inert={isPhotoStep || showAllCombinations || catalogViewRetained}
        data-photo-covered={isPhotoStep || showAllCombinations || catalogViewRetained ? true : undefined}>
          <div className="store-overview challenge-overview-sheet">
            <header className="store-page-heading challenge-intro">
              <div className="heading-help-row store-combo-heading-help">
                <h1>{translate('편의점 꿀조합', language)}</h1>
              </div>
            </header>
            <button className="store-overview-feature-card" type="button" onClick={openPhotoStep}>
              <span className="store-overview-feature-icon store-overview-feature-icon--product" aria-hidden="true">
                <svg viewBox="0 0 48 48" focusable="false">
                  <path d="M7 20h34l-5 17H12L7 20Z" />
                  <path d="m13 20 7-11m15 11L28 9M17 26l1 5m6-5v5m7-5-1 5" />
                </svg>
              </span>
              <span className="store-overview-feature-copy">
                <strong>{translate('상품으로 찾기', language)}</strong>
              </span>
            </button>
            <section className="store-overview-recommendation-section">
              <button className="store-overview-feature-card store-overview-all-button" type="button"
                aria-expanded={showAllCombinations} aria-controls="store-catalog-view"
                onClick={openCatalogView}>
                <span className="store-overview-feature-icon store-overview-feature-icon--all" aria-hidden="true">
                  <svg viewBox="0 0 48 48" focusable="false">
                    <path d="M9 32a15 15 0 0 1 30 0Z" />
                    <path d="M5 37h38" />
                    <circle cx="24" cy="13" r="2" />
                  </svg>
                </span>
                <span className="store-overview-feature-copy store-overview-all-copy">
                  <strong>{translate('전체 꿀조합', language)}</strong>
                  {catalogLoaded && <span className="store-overview-combination-count">
                    {translate('총 {count}개', language).replace('{count}', new Intl.NumberFormat(language).format(catalog.length))}
                  </span>}
                </span>
              </button>

              {recentRecipes.length > 0 && <RecentCombinationStrip key={recent.scopeKey} recipes={recentRecipes} onSelect={openRecentRecipe} />}
              <div className="store-carousel-heading">
                <h2 id="store-today-heading">{translate('오늘의 추천', language)}</h2>
              </div>
              <TodayRecommendationBanner recipes={featuredRecipes}
                dialogOpen={Boolean(todayRecipe)} onSelect={openTodayRecipe} />
            </section>
          </div>
      </main>

      {(showAllCombinations || catalogViewRetained) && <main
        id="store-catalog-view" ref={allCombinationsRef}
        className="store-detail-main store-catalog-main challenge-empty"
        data-transition={showAllCombinations ? 'enter' : 'exit'}
        inert={!showAllCombinations} aria-hidden={!showAllCombinations || undefined}>
        <section className="store-catalog-page challenge-overview-sheet">
          <header className="store-catalog-heading">
            <AppBackButton onBack={closeCatalogView} />
            <h1>{translate('전체 꿀조합', language)}</h1>
          </header>
              <div className="store-recommendations store-all-combinations" aria-label={translate('전체 꿀조합', language)} {...recipeSwipeHandlers}>
                <form className="store-recipe-searchbox" role="search" data-swipe-scroll="true"
                  onSubmit={event => {
                    event.preventDefault();
                    setRecipeSearch(value => value.trim());
                    setRecipePage(1);
                    setRecipePageInput('1');
                    event.currentTarget.querySelector('input')?.blur();
                  }}>
                  <input type="search" value={recipeSearch} enterKeyHint="search"
                    placeholder={translate('조합 이름 검색', language)}
                    aria-label={translate('조합 이름 검색', language)}
                    onChange={event => {
                      setRecipeSearch(event.target.value);
                      setRecipePage(1);
                      setRecipePageInput('1');
                    }}
                    onKeyDown={event => {
                      if (event.key !== 'Escape') return;
                      setRecipeSearch('');
                                        setRecipePage(1);
                      setRecipePageInput('1');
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
                </form>
                <div className="store-category-chips" ref={categoryTabsRef} role="group" aria-label={translate('카테고리', language)}>
                  {[[ '', '전체' ], ['meals', '식사'], ['drinks', '음료'], ['snacks', '간식']].map(([value, label]) => (
                    <button key={value || 'all'} type="button"
                      aria-pressed={category === value}
                      onClick={() => {
                        if (category === value) return;
                        setCategory(value);
                        setRecipePage(1);
                        setRecipePageInput('1');
                      }}>
                      <span className="store-category-label">{translate(label, language)}</span>
                    </button>
                  ))}
                </div>

                <CatalogRecipeList recipes={visibleRecipes} names={recipeNames}
                  empty={translate(normalizedRecipeSearch ? '검색 결과가 없습니다.' : '등록된 꿀조합 정보가 없습니다.', language)}
                  onSelect={openCatalogRecipe} />
                {recipePageCount > 1 && <nav className="store-recipe-pagination" aria-label={translate('레시피 페이지', language)}>
                  <PageTurnArrows direction="previous" page={currentRecipePage} pageCount={recipePageCount}
                    previousLabel="이전 조합 페이지" nextLabel="다음 조합 페이지"
                    onChange={page => { setRecipePage(page); setRecipePageInput(String(page)); }} />
                  <form onSubmit={event => {
                    event.preventDefault();
                    const parsedPage = Number(recipePageInput);
                    const next = recipePageInput.trim() && Number.isFinite(parsedPage)
                      ? Math.min(recipePageCount, Math.max(1, Math.trunc(parsedPage)))
                      : currentRecipePage;
                    setRecipePage(next);
                    setRecipePageInput(String(next));
                  }}>
                    <input type="text" inputMode="numeric" pattern="[0-9]*" enterKeyHint="go"
                      aria-label={`${translate('이동할 레시피 페이지', language)}, ${recipePageCount}`}
                      value={recipePageInput} onChange={event => setRecipePageInput(event.target.value.replace(/[^0-9]/g, ''))} />
                    <span>/ {recipePageCount}</span>
                  </form>
                  <PageTurnArrows direction="next" page={currentRecipePage} pageCount={recipePageCount}
                    previousLabel="이전 조합 페이지" nextLabel="다음 조합 페이지"
                    onChange={page => { setRecipePage(page); setRecipePageInput(String(page)); }} />
                </nav>}
              </div>
        </section>
      </main>}

      <SharedNavigationSlot />

      <ProfileSidebar onOpen={() => setSidebarOpen(true)}
          isOpen={sidebarOpen}
          isLoggedIn={hasSession()}
          onClose={() => setSidebarOpen(false)}
          onMessage={setNotice}
        />
      <dialog className="store-recent-dialog store-recent-sheet" ref={catalogDialogRef} aria-labelledby="store-catalog-dialog-title"
        data-closing={catalogClosing || undefined}
        onCancel={event => { if (event.target === event.currentTarget) { event.preventDefault(); closeCatalogRecipe(); } }}
        onAnimationEnd={event => {
          if (event.target === event.currentTarget && event.animationName === 'store-today-sheet-exit' && catalogClosing) {
            setRetainedCatalogRecipeId(null);
          }
        }}>
        {catalogRecipe && <>
          <header className="store-recent-dialog-heading">
            <button type="button" onClick={closeCatalogRecipe}>
              <span aria-hidden="true">‹</span> {translate('뒤로가기', language)}
            </button>
          </header>
          <div className="store-home-recommendations store-recommendations-grouped">
            <ComboRecipe key={catalogRecipe.combination_id} recipe={catalogRecipe} sheetTitleId="store-catalog-dialog-title" controlledOpen groupedLayout sheetDetail
              saved={savedCombinationIds.has(String(catalogRecipe.combination_id))}
              saving={savingCombinationId === String(catalogRecipe.combination_id)} onToggleSave={toggleSavedCombination} />
          </div>
          <SheetRecipeNavigation recipes={filteredRecipes} recipe={catalogRecipe} disabled={catalogClosing}
            onMove={recipe => moveSheetRecipe('combination', recipe, catalogDialogRef)} />
        </>}
      </dialog>
      <dialog className="store-recent-dialog store-recent-sheet" ref={recentDialogRef} aria-labelledby="store-recent-dialog-title"
        data-closing={recentClosing || undefined}
        onCancel={event => { if (event.target === event.currentTarget) { event.preventDefault(); closeRecentRecipe(); } }}
        onAnimationEnd={event => {
          if (event.target === event.currentTarget && event.animationName === 'store-today-sheet-exit' && recentClosing) {
            setRecentSelection(null);
          }
        }}>
        {recentRecipe && <>
          <header className="store-recent-dialog-heading">
            <button type="button" onClick={closeRecentRecipe}>
              <span aria-hidden="true">‹</span> {translate('뒤로가기', language)}
            </button>
          </header>
          <div className="store-home-recommendations">
            <ComboRecipe key={recentRecipe.combination_id} recipe={recentRecipe} sheetTitleId="store-recent-dialog-title" controlledOpen sheetDetail
              saved={savedCombinationIds.has(String(recentRecipe.combination_id))}
              saving={savingCombinationId === String(recentRecipe.combination_id)} onToggleSave={toggleSavedCombination} />
          </div>
          <SheetRecipeNavigation recipes={recentRecipes} recipe={recentRecipe} disabled={recentClosing}
            onMove={recipe => moveSheetRecipe('recentCombination', recipe, recentDialogRef)} />
        </>}
      </dialog>
      <dialog className="store-recent-dialog store-today-dialog" ref={todayDialogRef} aria-labelledby="store-today-dialog-title"
        data-closing={todayClosing || undefined}
        onCancel={event => { if (event.target === event.currentTarget) { event.preventDefault(); closeTodayRecipe(); } }}
        onAnimationEnd={event => {
          if (event.target === event.currentTarget && event.animationName === 'store-today-sheet-exit' && todayClosing) {
            setRetainedTodayRecipeId(null);
          }
        }}>
        {todayRecipe && <>
          <header className="store-recent-dialog-heading">
            <button type="button" onClick={closeTodayRecipe}>
              <span aria-hidden="true">‹</span> {translate('뒤로가기', language)}
            </button>
          </header>
          <div className="store-home-recommendations store-recommendations-grouped">
            <ComboRecipe key={todayRecipe.combination_id} recipe={todayRecipe} sheetTitleId="store-today-dialog-title" controlledOpen groupedLayout todayDetail
              saved={savedCombinationIds.has(String(todayRecipe.combination_id))}
              saving={savingCombinationId === String(todayRecipe.combination_id)} onToggleSave={toggleSavedCombination} />
          </div>
          <SheetRecipeNavigation recipes={featuredRecipes} recipe={todayRecipe} disabled={todayClosing}
            onMove={recipe => moveSheetRecipe('recommendation', recipe, todayDialogRef)} />
        </>}
      </dialog>
      {notice && !isPhotoStep && <div className="toast show" role="status">{notice}</div>}
      <LoginConfirmDialog open={loginDialogOpen} onCancel={() => setLoginDialogOpen(false)} />
    </CommonDesignLayout>
  );
}


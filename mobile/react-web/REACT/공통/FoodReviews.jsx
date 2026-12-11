import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { api, getSessionVersion, hasSession, subscribeSession } from '../../JS/공통/backendApi.js';
import { saveFoodReview } from '../../JS/공통/foodRecords.js';
import { useTranslatedContent } from './i18n/content.js';
import { translate, useLanguage } from './i18n/language.js';
import LoginConfirmDialog from './LoginConfirmDialog.jsx';
import { ReviewRatingDisplay, ReviewRatingInput } from './ReviewRating.jsx';
import { ProfileAvatar, useProfileIcon } from './ProfileIcon.jsx';
import SwipeToDelete from './SwipeToDelete.jsx';
import '../../CSS/공통/FoodReviews.css';
import { useSwipePagination } from './useSwipePagination.js';
import PageTurnArrows from './PageTurnArrows.jsx';
import FoodReviewReport from './FoodReviewReport.jsx';

export function ReviewLoginButton({ onClick }) {
  const language = useLanguage();
  return <button type="button" className="review-login-button" onClick={onClick}>{translate('로그인', language)}</button>;
}

const reviewPageSize = 15;

export default function FoodReviews({ food, onLogin, initialDraft = '', onDraftChange, focusComposer = false, readOnly = false, hideGuestComposer = false }) {
  const headingId = useId();
  const formRef = useRef(null);
  const textareaRef = useRef(null);
  const [toast, setToast] = useState('');
  const [deletingReviewId, setDeletingReviewId] = useState(null);
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewList, setReviewList] = useState(null);
  const [reviewPage, setReviewPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const language = useLanguage();
  const profileIcon = useProfileIcon();
  const currentFoodId = useRef(food?.id);
  const reviewRequest = useRef(0);
  currentFoodId.current = food?.id;
  const currentReviewList = reviewList?.foodId === food?.id && reviewList.sessionVersion === sessionVersion ? reviewList : null;
  const reviewCount = currentReviewList?.total || 0;
  const totalPages = Math.max(1, Math.ceil(reviewCount / reviewPageSize));
  const reviews = currentReviewList?.rows || [];
  const translatedReviews = useTranslatedContent(reviews.map(review => review.text || ''), true);

  useEffect(() => {
    setReviewText(initialDraft || '');
    setReviewRating(0);
    setReviewPage(1);
  }, [food?.id, sessionVersion]);

  useEffect(() => {
    if (readOnly || !focusComposer || !food?.id) return undefined;
    const frame = requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      textareaRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusComposer, food?.id, readOnly]);

  useEffect(() => {
    if (!toast) return undefined;
    const duration = toast === '리뷰를 저장했어요.' ? 1200 : 2200;
    const timer = window.setTimeout(() => setToast(''), duration);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function readReviews(foodId, page, signal) {
    const [publicRows, mine] = await Promise.all([
      api('/foods/' + foodId + '/reviews?page=' + page + '&size=' + reviewPageSize, { auth: hasSession(), signal }),
      hasSession() ? api('/foods/' + foodId + '/review', { auth: true, signal }).catch(() => null) : null,
    ]);
    const items = Array.isArray(publicRows) ? publicRows : publicRows?.items || [];
    const total = Array.isArray(publicRows) ? items.length : publicRows?.total ?? items.length;
    return { mine, total, rows: items.map(row => ({
      id: row.review_id,
      name: row.nickname || '익명',
      text: row.memo,
      rating: row.rating,
      own: row.own || row.review_id === mine?.review_id,
      reported: row.reported,
      revision: row.revision,
    })) };
  }

  useEffect(() => {
    const foodId = food?.id;
    if (!foodId) return undefined;
    const controller = new AbortController();
    const request = ++reviewRequest.current;
    readReviews(foodId, reviewPage, controller.signal).then(({ rows, mine, total }) => {
      if (controller.signal.aborted || request !== reviewRequest.current) return;
      setReviewList({ foodId, sessionVersion, rows, total });
      if (mine) {
        setReviewText(current => current || mine.memo || '');
        setReviewRating(mine.rating || 0);
      }
    }).catch(error => {
      if (!controller.signal.aborted && request === reviewRequest.current && error.name !== 'AbortError') {
        setReviewList({ foodId, sessionVersion, failed: true });
      }
    });
    return () => controller.abort();
  }, [food?.id, sessionVersion, reviewPage]);

  async function refreshReviews(page = reviewPage) {
    const foodId = food?.id;
    if (!foodId) return;
    const request = ++reviewRequest.current;
    const { rows, total } = await readReviews(foodId, page);
    if (currentFoodId.current !== foodId || request !== reviewRequest.current || sessionVersion !== getSessionVersion()) return;
    const lastPage = Math.max(1, Math.ceil(total / reviewPageSize));
    if (page > lastPage) {
      setReviewPage(lastPage);
      return;
    }
    setReviewList({ foodId, sessionVersion, rows, total });
  }

  const reviewSwipeHandlers = useSwipePagination(reviewPage, totalPages, setReviewPage);

  async function deleteReview(review) {
    if (!review || deletingReviewId !== null) return false;
    setDeletingReviewId(review.id);
    try {
      await api('/reviews/' + review.id, { auth: true, method: 'DELETE' });
      if (review.own) {
        setReviewText('');
        setReviewRating(0);
      }
      await refreshReviews();
      setToast('리뷰를 삭제했어요.');
      return true;
    } catch (error) {
      setToast(error.message);
      return false;
    } finally {
      setDeletingReviewId(null);
    }
  }

  async function saveReview(event) {
    event.preventDefault();
    if (!food?.id || saving) return;
    if (!hasSession()) { setLoginDialogOpen(true); return; }
    const text = reviewText.trim();
    if (!text && !reviewRating) { setToast('별점이나 리뷰 내용을 입력해 주세요.'); return; }
    setSaving(true);
    try {
      await saveFoodReview({ foodId: food.id, review: text, rating: reviewRating });
      setReviewPage(1);
      await refreshReviews(1);
      setReviewText('');
      setReviewRating(0);
      onDraftChange?.('');
      setToast('리뷰를 저장했어요.');
    } catch (error) {
      setToast(error.message);
    } finally { setSaving(false); }
  }

  return (
    <section className="food-reviews-inline" {...reviewSwipeHandlers}>
      {readOnly || (hideGuestComposer && !hasSession()) ? (
        <div className="food-review-form">
          <h3 className="food-review-guest-title">{translate('리뷰 작성', language)}</h3>
          {!hasSession() && <div className="food-review-login-prompt">
            <ReviewLoginButton onClick={() => setLoginDialogOpen(true)} />
            <span className="food-review-login-note">{language === 'ko' ? '후 이용할 수 있어요' : translate('로그인 후 이용할 수 있어요', language)}</span>
          </div>}
        </div>
      ) : <form ref={formRef} className="food-review-form" onSubmit={saveReview}>
        <label id={headingId} htmlFor={`${headingId}-text`}>{translate('리뷰 작성', language)}</label>
        {!hasSession() && <div className="food-review-login-prompt">
          <ReviewLoginButton onClick={() => setLoginDialogOpen(true)} />
          <span className="food-review-login-note">{language === 'ko' ? '후 이용할 수 있어요' : translate('로그인 후 이용할 수 있어요', language)}</span>
        </div>}
        <ReviewRatingInput value={reviewRating} onChange={setReviewRating} disabled={saving} />
        <textarea
          ref={textareaRef}
          id={`${headingId}-text`}
          name="text"
          value={reviewText}
          onChange={event => {
            setReviewText(event.target.value);
            onDraftChange?.(event.target.value);
          }}
          maxLength={200}
          placeholder={translate('맛, 식감, 다시 먹고 싶은지 등을 적어보세요.', language)}
        />
        <div className="food-review-form-actions">
          <span aria-live="polite">{reviewText.length} / 200</span>
          <button className="button button-red" type="submit" disabled={saving}>{saving ? translate('저장 중…', language) : translate('리뷰 저장', language)}</button>
        </div>
      </form>}

      {!food?.id ? <p className="food-reviews-inline-status" role="status">{translate('등록된 리뷰가 없어요', language)}</p>
        : !currentReviewList ? <p className="food-reviews-inline-status" role="status">{translate('리뷰를 불러오는 중이에요.', language)}</p>
        : currentReviewList.failed ? <p className="food-reviews-inline-status" role="alert">{translate('리뷰를 불러오지 못했어요.', language)}</p>
        : reviews.length === 0 ? <p className="food-reviews-inline-status" role="status">{translate('등록된 리뷰가 없어요', language)}</p>
        : <>
        <header className="food-reviews-inline-heading" aria-label={`${translate('음식 리뷰', language)} ${reviewCount}${translate('개', language)}`}>
          <h3>{translate('음식 리뷰', language)}</h3><span>{reviewCount}{translate('개', language)}</span>
        </header>
        <div className="food-review-list">
          {translatedReviews.status && <p className="localized-content-status" role="status">{translatedReviews.status}</p>}
          {reviews.map(({ id, name, text, own, rating, reported, revision }) => (
            <SwipeToDelete key={id} enabled={own} label={name} actionLabel={translate('삭제', language)}
              disabled={deletingReviewId !== null} onDelete={() => deleteReview({ id, own })}>
            <article className="food-review-row">
              <div className="food-review-copy">
                <div className="food-review-author">
                  <ProfileAvatar className="food-review-author-avatar" icon={own ? profileIcon : 'wood-1'} />
                  <div className="food-review-author-info">
                    <strong translate="no">{name}</strong>
                    <ReviewRatingDisplay value={rating} />
                  </div>
                </div>
                {text && <p translate="no">{translatedReviews.text(text)}</p>}
              </div>
              {!own && <FoodReviewReport key={revision} reviewId={id} author={name} reported={reported}
                onLoginRequired={() => setLoginDialogOpen(true)} />}
            </article>
            </SwipeToDelete>
          ))}
        </div>
        {totalPages > 1 && <nav className="food-review-pagination" aria-label="리뷰 페이지 이동">
          <PageTurnArrows direction="previous" page={reviewPage} pageCount={totalPages} onChange={setReviewPage} />
          <span>{reviewPage} / {totalPages}</span>
          <PageTurnArrows direction="next" page={reviewPage} pageCount={totalPages} onChange={setReviewPage} />
        </nav>}
      </>}
      {toast && <p className="food-reviews-inline-status" role="status">{toast}</p>}
      <LoginConfirmDialog open={loginDialogOpen} onConfirm={onLogin} onCancel={() => setLoginDialogOpen(false)} />
    </section>
  );
}

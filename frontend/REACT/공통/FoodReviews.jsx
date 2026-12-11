import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { api, getSessionVersion, hasSession, subscribeSession } from '../../JS/공통/backendApi.js';
import { saveFoodReview } from '../../JS/공통/foodRecords.js';
import { useTranslatedContent } from './i18n/content.js';
import { translate, useLanguage } from './i18n/language.js';
import LoginConfirmDialog from './LoginConfirmDialog.jsx';
import { ReviewRatingDisplay, ReviewRatingInput } from './ReviewRating.jsx';
import ReviewDate from './ReviewDate.jsx';
import FoodReviewReport from './FoodReviewReport.jsx';
import { loadPublicReviewRows } from './PublicReviewOverview.jsx';
import ReviewPhotoOptions from './ReviewPhotoOptions.jsx';
import { ProfileAvatar, useProfileIcon } from './ProfileIcon.jsx';
import SwipeToDelete from './SwipeToDelete.jsx';
import '../../CSS/공통/FoodReviews.css';
import { useSwipePagination } from './useSwipePagination.js';
import PageTurnArrows from './PageTurnArrows.jsx';

export function ReviewLoginButton({ onClick }) {
  const language = useLanguage();
  return <button type="button" className="review-login-button" onClick={onClick}>{translate('로그인', language)}</button>;
}

const reviewPageSize = 15;

function foodReviewRow(row, ownReviewId) {
  return {
    id: row.review_id,
    name: row.nickname || '익명',
    text: row.memo,
    rating: row.rating,
    photoUrl: row.photo_url,
    createdAt: row.created_at,
    own: row.own || row.review_id === ownReviewId,
    reported: row.reported,
  };
}

export default function FoodReviews({
  food, initialDraft = '', onDraftChange, focusComposer = false, readOnly = false,
  hideGuestComposer = false, drawerComposer = false, foodName,
  composerOnly = false, onReviewSaved, closeOnBackdrop = false,
}) {
  const headingId = useId();
  const drawerRef = useRef(null);
  const formRef = useRef(null);
  const textareaRef = useRef(null);
  const [toast, setToast] = useState('');
  const [deletingReviewId, setDeletingReviewId] = useState(null);
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(0);
  const [photoAction, setPhotoAction] = useState('');
  const [reviewList, setReviewList] = useState(null);
  const [reviewPage, setReviewPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [composerError, setComposerError] = useState('');
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const language = useLanguage();
  const profileIcon = useProfileIcon();
  const currentFoodId = useRef(food?.id);
  const reviewRequest = useRef(0);
  currentFoodId.current = food?.id;
  const currentReviewList = reviewList?.foodId === food?.id ? reviewList : null;
  const ownReview = currentReviewList?.mine;
  const photoChoicePending = ownReview?.photo_url && !ownReview.public && !photoAction;
  const standaloneComposer = drawerComposer || composerOnly;
  const composerLabel = standaloneComposer && ownReview ? '리뷰 수정' : '리뷰 작성';
  const reviewRows = currentReviewList?.rows || [];
  const reviewCount = reviewRows.length;
  const totalPages = Math.max(1, Math.ceil(reviewCount / reviewPageSize));
  const reviews = reviewRows.slice((reviewPage - 1) * reviewPageSize, reviewPage * reviewPageSize);
  const translatedReviews = useTranslatedContent(reviews.map(review => review.text || ''), true);

  useEffect(() => {
    setReviewText(initialDraft || '');
    setReviewRating(0);
    setPhotoAction('');
    setComposerError('');
    if (drawerRef.current?.open) drawerRef.current.close();
    setReviewPage(1);
  }, [food?.id, sessionVersion]);

  useEffect(() => {
    if (readOnly || !focusComposer || !food?.id) return undefined;
    const frame = requestAnimationFrame(() => {
      if (drawerComposer) {
        if (hasSession() && drawerRef.current && !drawerRef.current.open) drawerRef.current.showModal();
      } else {
        formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        textareaRef.current?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [focusComposer, food?.id, readOnly, drawerComposer]);

  useEffect(() => {
    if (!toast) return undefined;
    const duration = toast === '리뷰를 저장했어요.' ? 1200 : 2200;
    const timer = window.setTimeout(() => setToast(''), duration);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function readReviews(foodId, signal) {
    const [publicRows, mine] = await Promise.all([
      composerOnly ? [] : loadPublicReviewRows('/foods/' + foodId + '/reviews', signal, hasSession()),
      hasSession() ? api('/foods/' + foodId + '/review', { auth: true, signal }).catch(error => {
        if (error.name === 'AbortError') throw error;
        return null;
      }) : null,
    ]);
    const items = Array.isArray(publicRows) ? publicRows : publicRows?.items || [];
    return { mine, rows: items.map(row => foodReviewRow(row, mine?.review_id)) };
  }

  useEffect(() => {
    const foodId = food?.id;
    if (!foodId) return undefined;
    const controller = new AbortController();
    const request = ++reviewRequest.current;
    readReviews(foodId, controller.signal).then(({ rows, mine }) => {
      if (controller.signal.aborted || request !== reviewRequest.current) return;
      setReviewList({ foodId, rows, mine });
      if (mine) {
        setReviewText(current => current || mine.memo || '');
        setReviewRating(mine.rating || 0);
      }
    }).catch(error => {
      if (!controller.signal.aborted && request === reviewRequest.current && error.name !== 'AbortError') {
        setReviewList({ foodId, failed: true });
      }
    });
    return () => controller.abort();
  }, [food?.id, sessionVersion, composerOnly]);

  async function refreshReviews(page = reviewPage, savedRow = null) {
    const foodId = food?.id;
    if (!foodId) return;
    const version = getSessionVersion();
    const request = ++reviewRequest.current;
    const { rows, mine } = await readReviews(foodId);
    if (currentFoodId.current !== foodId || request !== reviewRequest.current || version !== getSessionVersion()) return;
    const nextRows = savedRow
      ? [{ ...(rows.find(row => row.id === savedRow.id) || savedRow), own: true }, ...rows.filter(row => row.id !== savedRow.id)]
      : rows;
    setReviewList(current => ({ foodId, rows: nextRows, mine: mine || (savedRow ? current?.mine : null) }));
    setReviewPage(Math.min(page, Math.max(1, Math.ceil(nextRows.length / reviewPageSize))));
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
        setPhotoAction('');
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

  function openReviewComposer() {
    if (readOnly || !hasSession()) {
      setLoginDialogOpen(true);
      return;
    }
    setComposerError('');
    if (drawerRef.current && !drawerRef.current.open) drawerRef.current.showModal();
  }

  async function saveReview(event) {
    event.preventDefault();
    const foodId = food?.id;
    if (!foodId || saving || photoChoicePending) return;
    if (!hasSession()) { setLoginDialogOpen(true); return; }
    const text = reviewText.trim();
    const showError = standaloneComposer ? setComposerError : setToast;
    if (!text && !reviewRating) { showError('별점이나 리뷰 내용을 입력해 주세요.'); return; }
    const version = getSessionVersion();
    setSaving(true);
    setComposerError('');
    try {
      const saved = await saveFoodReview({ foodId, review: text, rating: reviewRating, photoAction });
      if (foodId !== currentFoodId.current || version !== getSessionVersion()) return;

      if (standaloneComposer) {
        // 저장 응답으로 본인 후기를 즉시 반영하고 이전 목록 응답을 무효화합니다.
        reviewRequest.current += 1;
        const nickname = saved.nickname || reviewRows.find(row => row.id === saved.review_id)?.name ||
          ownReview?.nickname || translate('내 리뷰', language);
        const updated = foodReviewRow({ ...saved, nickname }, saved.review_id);
        setReviewList(current => ({
          foodId,
          mine: saved,
          rows: composerOnly ? [] : [updated, ...(current?.foodId === foodId ? current.rows || [] : []).filter(row => row.id !== updated.id)],
        }));
        setReviewPage(1);
        setReviewText(saved.memo || '');
        setReviewRating(saved.rating || 0);
        drawerRef.current?.close();
        if (!composerOnly) void refreshReviews(1, updated).catch(() => {});
      } else {
        setReviewPage(1);
        await refreshReviews(1);
        setReviewText('');
        setReviewRating(0);
      }
      setPhotoAction('');
      onDraftChange?.('');
      onReviewSaved?.(saved);
      if (!composerOnly) setToast('리뷰를 저장했어요.');
    } catch (error) {
      if (foodId === currentFoodId.current && version === getSessionVersion()) showError(error.message);
    } finally { setSaving(false); }
  }

  const reviewForm = (
    <form ref={formRef} className="food-review-form" onSubmit={saveReview}>
        <label id={headingId} htmlFor={`${headingId}-text`}>{translate(composerLabel, language)}</label>
        {!hasSession() && <div className="food-review-login-prompt">
          <ReviewLoginButton onClick={() => setLoginDialogOpen(true)} />
          <span className="food-review-login-note">{language === 'ko' ? '후 이용할 수 있어요' : translate('로그인 후 이용할 수 있어요', language)}</span>
        </div>}
        <ReviewRatingInput value={reviewRating} onChange={setReviewRating} disabled={saving} />
        <ReviewPhotoOptions review={ownReview} value={photoAction} onChange={setPhotoAction} disabled={saving} />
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
        {standaloneComposer && composerError && <p role="alert" className="food-review-composer-error">{translate(composerError, language)}</p>}
        <div className="food-review-form-actions">
          <span aria-live="polite">{reviewText.length} / 200</span>
          <button className="button button-red" type="submit" disabled={saving || photoChoicePending}>{saving ? translate('저장 중…', language) : translate('리뷰 저장', language)}</button>
        </div>
      </form>
  );

  const reviewComposer = (
    <>
      <button type="button" className="food-review-composer-trigger" onClick={openReviewComposer}
        aria-haspopup="dialog">{translate(composerLabel, language)}</button>
      <dialog ref={drawerRef} className="food-review-composer-drawer" aria-labelledby={headingId}
        onCancel={event => { if (saving) event.preventDefault(); }}
        onClick={event => {
          if (!closeOnBackdrop || saving) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          const outside = event.clientX < bounds.left || event.clientX > bounds.right
            || event.clientY < bounds.top || event.clientY > bounds.bottom;
          if (outside) event.currentTarget.close();
        }}>
        <header className="food-review-composer-header">
          <strong>{foodName}</strong>
          <button type="button" className="food-review-composer-close" autoFocus
            aria-label={translate('닫기', language)} disabled={saving}
            onClick={() => drawerRef.current?.close()}>×</button>
        </header>
        {!readOnly && reviewForm}
      </dialog>
    </>
  );
  const loginDialog = <LoginConfirmDialog open={loginDialogOpen} onCancel={() => setLoginDialogOpen(false)} />;

  if (composerOnly) {
    return <div className="food-reviews-inline food-review-composer-page">{!readOnly && reviewForm}{loginDialog}</div>;
  }

  return (
    <section className="food-reviews-inline" {...reviewSwipeHandlers}>
      {drawerComposer ? reviewComposer
        : readOnly || (hideGuestComposer && !hasSession()) ? (
        <div className="food-review-form">
          <h3 className="food-review-guest-title">{translate('리뷰 작성', language)}</h3>
          {!hasSession() && <div className="food-review-login-prompt">
            <ReviewLoginButton onClick={() => setLoginDialogOpen(true)} />
            <span className="food-review-login-note">{language === 'ko' ? '후 이용할 수 있어요' : translate('로그인 후 이용할 수 있어요', language)}</span>
          </div>}
        </div>
      ) : reviewForm}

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
          {reviews.map(({ id, name, text, own, rating, photoUrl, createdAt, reported }) => (
            <SwipeToDelete key={id} enabled={own} label={name} actionLabel={translate('삭제', language)}
              disabled={deletingReviewId !== null} onDelete={() => deleteReview({ id, own })}>
            <article className="food-review-row">
              <div className="food-review-copy">
                <div className="food-review-author">
                  <ProfileAvatar className="food-review-author-avatar" icon={own ? profileIcon : 'wood-1'} />
                  <div className="food-review-author-info">
                    <div className="review-author-name-date">
                      <strong translate="no">{name}</strong>
                      <ReviewDate createdAt={createdAt} language={language} />
                    </div>
                    <ReviewRatingDisplay value={rating} />
                  </div>
                </div>
                {text && <p>{translatedReviews.text(text)}</p>}
                {photoUrl && <img className="food-review-attached-photo" src={photoUrl} alt={translate('리뷰 사진', language)} loading="lazy" />}
              </div>
              {!own && <FoodReviewReport reviewId={id} author={name} reported={reported}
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
      {loginDialog}

    </section>
  );
}

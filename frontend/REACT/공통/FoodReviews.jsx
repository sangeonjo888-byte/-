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

const reviewPageSize = 15;

export default function FoodReviews({ food, onLogin, onLoginRequired, initialDraft = '', onDraftChange, focusComposer = false, requireLoginForRating = false, paginateLocally = false }) {
  const headingId = useId();
  const reportDialogTitleId = useId();
  const reportDialogRef = useRef(null);
  const formRef = useRef(null);
  const textareaRef = useRef(null);
  const [toast, setToast] = useState('');
  const [deletingReviewId, setDeletingReviewId] = useState(null);
  const [reportingReview, setReportingReview] = useState(null);
  const [reportReason, setReportReason] = useState('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportedReviewIds, setReportedReviewIds] = useState(() => new Set());
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(0);
  const [reviews, setReviews] = useState([]);
  const [reviewCount, setReviewCount] = useState(0);
  const [reviewPage, setReviewPage] = useState(1);
  const [listStatus, setListStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const language = useLanguage();
  const profileIcon = useProfileIcon();
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const foodId = food?.id;
  const currentFoodId = useRef(foodId);
  currentFoodId.current = foodId;
  const requestNumber = useRef(0);
  const isCurrent = () => currentFoodId.current === foodId
    && getSessionVersion() === sessionVersion;
  const requestLogin = onLoginRequired || (() => setLoginDialogOpen(true));
  const visibleReviews = paginateLocally
    ? reviews.slice((reviewPage - 1) * reviewPageSize, reviewPage * reviewPageSize)
    : reviews;
  const loadPage = paginateLocally ? 1 : reviewPage;
  const currentStatus = listStatus?.foodId === food?.id ? listStatus?.status : 'loading';
  const listMessage = !paginateLocally ? '' : currentStatus === 'failed'
    ? '리뷰를 불러오지 못했어요.'
    : food?.id && currentStatus === 'loading'
      ? '리뷰를 불러오는 중이에요.'
      : !visibleReviews.length ? '등록된 리뷰가 없어요.' : '';
  const translatedReviews = useTranslatedContent(listMessage ? [] : visibleReviews.map(review => review.text || ''), true);

  useEffect(() => {
    setReviewText(initialDraft || '');
    setReviewRating(0);
    setReviewPage(1);
  }, [food?.id]);

  useEffect(() => {
    setReviewText(initialDraft || '');
    setReviewRating(0);
    setReportedReviewIds(new Set());
    setReportingReview(null);
    reportDialogRef.current?.close();
    setReviews(rows => rows.map(row => row.own ? { ...row, own: false } : row));
  }, [sessionVersion]);

  useEffect(() => {
    if (!focusComposer || !food?.id) return undefined;
    const frame = requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      textareaRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusComposer, food?.id]);

  useEffect(() => {
    if (!toast) return undefined;
    const duration = toast === '리뷰를 저장했어요.' ? 1200 : 2200;
    const timer = window.setTimeout(() => setToast(''), duration);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function readReviewPage(page, signal) {
    const publicPath = '/foods/' + food.id + '/reviews';
    const [publicRows, mine] = await Promise.all([
      api(paginateLocally ? publicPath : publicPath + '?page=' + page, { signal }),
      hasSession() ? api('/foods/' + food.id + '/review', { auth: true, sessionGuard: true, signal }).catch(async error => {
        if (error.name === 'AbortError' || signal?.aborted || !isCurrent()) return null;
        try {
          const mineRows = await api('/users/me/reviews?page=1', { auth: true, sessionGuard: true, signal });
          const items = Array.isArray(mineRows) ? mineRows : mineRows?.items || [];
          return items.find(row => String(row.food_id) === String(food.id)) || null;
        } catch { return null; }
      }) : null,
    ]);
    const items = Array.isArray(publicRows) ? publicRows : publicRows.items;
    const total = Array.isArray(publicRows) ? items.length : publicRows.total;
    return { total, mine, items: items.map(row => ({
      id: row.review_id,
      name: row.nickname || '익명',
      text: row.memo,
      rating: row.rating,
      own: row.review_id === mine?.review_id,
    })) };
  }

  useEffect(() => {
    if (!food?.id) { setReviews([]); setReviewCount(0); return undefined; }
    const controller = new AbortController();
    const { signal } = controller;
    const request = ++requestNumber.current;
    if (paginateLocally) setListStatus({ foodId: food.id, status: 'loading' });
    readReviewPage(loadPage, signal).then(({ items, total, mine }) => {
      if (signal.aborted || request !== requestNumber.current || !isCurrent()) return;
      setReviews(items);
      setReviewCount(total);
      if (paginateLocally) setListStatus({ foodId: food.id, status: 'ready' });
      const ownReview = mine ? { text: mine.memo, rating: mine.rating } : items.find(item => item.own);
      if (ownReview) {
        setReviewText(current => current || ownReview.text);
        setReviewRating(ownReview.rating || 0);
      }
    }).catch(error => {
      if (signal.aborted || request !== requestNumber.current || !isCurrent() || error.name === 'AbortError') return;
      if (paginateLocally) setListStatus({ foodId: food.id, status: 'failed' });
      else setToast(error.message);
    });
    return () => controller.abort();
  }, [food?.id, loadPage, paginateLocally, sessionVersion]);

  async function refreshReviews(page = reviewPage) {
    if (!food?.id || !isCurrent()) return;
    const request = ++requestNumber.current;
    const { items, total } = await readReviewPage(paginateLocally ? 1 : page);
    if (request !== requestNumber.current || !isCurrent()) return;
    if (!paginateLocally && page > 1 && items.length === 0) {
      setReviewPage(page - 1);
      return;
    }
    setReviews(items);
    setReviewCount(total);
    if (paginateLocally) {
      setListStatus({ foodId: food.id, status: 'ready' });
      setReviewPage(current => Math.min(current, Math.max(1, Math.ceil(total / reviewPageSize))));
    }
  }

  const totalPages = Math.max(1, Math.ceil(reviewCount / reviewPageSize));
  const reviewSwipeHandlers = useSwipePagination(reviewPage, totalPages, setReviewPage);

  async function deleteReview(review) {
    if (!review || deletingReviewId !== null) return false;
    setDeletingReviewId(review.id);
    try {
      await api('/reviews/' + review.id, { auth: true, sessionGuard: true, method: 'DELETE' });
      if (!isCurrent()) return false;
      if (review.own) {
        setReviewText('');
        setReviewRating(0);
      }
      await refreshReviews();
      if (isCurrent()) setToast('리뷰를 삭제했어요.');
      return true;
    } catch (error) {
      if (isCurrent() && error.name !== 'AbortError') setToast(error.message);
      return false;
    } finally {
      setDeletingReviewId(null);
    }
  }

  function openReportDialog(review) {
    if (!hasSession()) { requestLogin(); return; }
    setReportingReview(review);
    setReportReason('spam');
    setReportDetails('');
    if (!reportDialogRef.current?.open) reportDialogRef.current?.showModal();
  }

  async function submitReviewReport(event) {
    event.preventDefault();
    if (!reportingReview || submittingReport) return;
    setSubmittingReport(true);
    try {
      await api('/reviews/' + reportingReview.id + '/reports', {
        auth: true,
        sessionGuard: true,
        method: 'POST',
        json: { reason: reportReason, details: reportDetails.trim() },
      });
      if (!isCurrent()) return;
      setReportedReviewIds(previous => new Set(previous).add(reportingReview.id));
      reportDialogRef.current?.close();
      setToast(translate('신고를 접수했어요.', language));
    } catch (error) {
      if (!isCurrent() || error.name === 'AbortError') return;
      setToast(error.status === 409 ? translate('이미 신고한 리뷰입니다.', language) : error.message);
      if (error.status === 409) {
        setReportedReviewIds(previous => new Set(previous).add(reportingReview.id));
        reportDialogRef.current?.close();
      }
    } finally {
      setSubmittingReport(false);
    }
  }

  async function saveReview(event) {
    event.preventDefault();
    if (!food?.id || saving) return;
    if (!hasSession()) { requestLogin(); return; }
    const text = reviewText.trim();
    if (!text && !reviewRating) { setToast('별점이나 리뷰 내용을 입력해 주세요.'); return; }
    setSaving(true);
    try {
      await saveFoodReview({ foodId: food.id, review: text, rating: reviewRating });
      if (!isCurrent()) return;
      setReviewPage(1);
      await refreshReviews(1);
      if (!isCurrent()) return;
      setReviewText('');
      setReviewRating(0);
      onDraftChange?.('');
      setToast('리뷰를 저장했어요.');
    } catch (error) {
      if (isCurrent() && error.name !== 'AbortError') setToast(error.message);
    } finally { setSaving(false); }
  }

  return (
    <section className="food-reviews-inline" {...reviewSwipeHandlers}>
      <form ref={formRef} className="food-review-form" onSubmit={saveReview}>
        <label id={headingId} htmlFor={`${headingId}-text`}>리뷰 작성</label>
        <p className="food-review-login-note">{paginateLocally ? translate('리뷰 저장은 로그인 후 이용할 수 있어요.', language) : '리뷰 저장은 로그인 후 이용할 수 있어요.'}</p>
        <ReviewRatingInput value={reviewRating} disabled={saving} onChange={rating => {
          if (requireLoginForRating && !hasSession()) requestLogin();
          else setReviewRating(rating);
        }} />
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
          placeholder="맛, 식감, 다시 먹고 싶은지 등을 적어보세요."
        />
        <div className="food-review-form-actions">
          <span aria-live="polite">{reviewText.length} / 200</span>
          <button className="button button-red" type="submit" disabled={saving}>{saving ? '저장 중…' : '리뷰 저장'}</button>
        </div>
      </form>

      {(paginateLocally || reviews.length > 0) && <>
        <header className="food-reviews-inline-heading">
          <h3>{paginateLocally ? translate('음식 리뷰', language) : '음식 리뷰'}</h3>
          {!listMessage && <span>{new Intl.NumberFormat(language).format(reviewCount)}{language === 'ko' || !paginateLocally ? '개' : ''}</span>}
        </header>
        {listMessage ? <p className="food-reviews-inline-status" role={currentStatus === 'failed' ? 'alert' : 'status'}>{translate(listMessage, language)}</p> : <div className="food-review-list">
          {translatedReviews.status && <p className="localized-content-status" role="status">{translatedReviews.status}</p>}
          {visibleReviews.map(({ id, name, text, own, rating }) => (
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
                {text && <p>{translatedReviews.text(text)}</p>}
              </div>
              {!own && <div className="food-review-row-actions">
                <button type="button" disabled={reportedReviewIds.has(id)} aria-label={`${name} ${translate('신고', language)}`}
                  onClick={() => openReportDialog({ id, name })}>
                  {reportedReviewIds.has(id) ? translate('신고한 리뷰', language) : translate('신고', language)}
                </button>
              </div>}
            </article>
            </SwipeToDelete>
          ))}
        </div>}
        {!listMessage && totalPages > 1 && <nav className="food-review-pagination" aria-label={paginateLocally ? translate('리뷰 페이지 이동', language) : '리뷰 페이지 이동'}>
          <PageTurnArrows direction="previous" page={reviewPage} pageCount={totalPages} onChange={setReviewPage} />
          <span>{reviewPage} / {totalPages}</span>
          <PageTurnArrows direction="next" page={reviewPage} pageCount={totalPages} onChange={setReviewPage} />
        </nav>}
      </>}
      {toast && <p className="food-reviews-inline-status" role="status">{toast}</p>}
      {!onLoginRequired && <LoginConfirmDialog open={loginDialogOpen} onConfirm={onLogin} onCancel={() => setLoginDialogOpen(false)} />}
      <dialog className="food-review-report-dialog" ref={reportDialogRef} aria-labelledby={reportDialogTitleId}
        onClose={() => setReportingReview(null)}>
        <form onSubmit={submitReviewReport}>
          <h2 id={reportDialogTitleId}>{translate('신고 사유', language)}</h2>
          {reportingReview && <p className="food-review-report-target">{reportingReview.name}</p>}
          <label htmlFor={`${headingId}-report-reason`}>{translate('신고 사유', language)}</label>
          <select id={`${headingId}-report-reason`} value={reportReason} onChange={event => setReportReason(event.target.value)}>
            <option value="spam">{translate('스팸·광고', language)}</option>
            <option value="profanity">{translate('욕설·비속어', language)}</option>
            <option value="abuse">{translate('괴롭힘·혐오 표현', language)}</option>
            <option value="privacy">{translate('개인정보 노출', language)}</option>
            <option value="false_info">{translate('사실과 다른 정보', language)}</option>
            <option value="other">{translate('기타', language)}</option>
          </select>
          <label htmlFor={`${headingId}-report-details`}>{translate('추가 설명 (선택)', language)}</label>
          <textarea id={`${headingId}-report-details`} maxLength={300} value={reportDetails}
            onChange={event => setReportDetails(event.target.value)} />
          <div className="food-review-delete-confirm-actions">
            <button type="button" className="button button-outline" disabled={submittingReport}
              onClick={() => reportDialogRef.current?.close()}>{translate('취소', language)}</button>
            <button type="submit" className="food-review-report-submit" disabled={submittingReport}>
              {submittingReport ? '…' : translate('신고 접수', language)}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}

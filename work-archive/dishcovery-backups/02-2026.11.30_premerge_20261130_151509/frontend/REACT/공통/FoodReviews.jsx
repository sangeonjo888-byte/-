import { useEffect, useId, useRef, useState } from 'react';
import { api, hasSession } from '../../JS/공통/backendApi.js';
import { saveFoodReview } from '../../JS/공통/foodRecords.js';
import { useTranslatedContent } from './i18n/content.js';
import { translate, useLanguage } from './i18n/language.js';
import LoginConfirmDialog from './LoginConfirmDialog.jsx';
import { ReviewRatingDisplay, ReviewRatingInput } from './ReviewRating.jsx';
import '../../CSS/공통/FoodReviews.css';
import { useSwipePagination } from './useSwipePagination.js';

export default function FoodReviews({ food, onLogin, initialDraft = '', onDraftChange }) {
  const headingId = useId();
  const deleteConfirmTitleId = useId();
  const reportDialogTitleId = useId();
  const deleteDialogRef = useRef(null);
  const reportDialogRef = useRef(null);
  const deleteHoldTimer = useRef(null);
  const deleteHoldTriggered = useRef(false);
  const [toast, setToast] = useState('');
  const [activeDeleteReviewId, setActiveDeleteReviewId] = useState(null);
  const [pendingDeleteReview, setPendingDeleteReview] = useState(null);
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
  const [saving, setSaving] = useState(false);
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const language = useLanguage();
  const translatedReviews = useTranslatedContent(reviews.map(review => review.text || ''), true);

  useEffect(() => () => window.clearTimeout(deleteHoldTimer.current), []);

  useEffect(() => {
    setReviewText(initialDraft || '');
    setReviewRating(0);
    setReviewPage(1);
  }, [food?.id]);

  useEffect(() => {
    if (!toast) return undefined;
    const duration = toast === '리뷰를 저장했어요.' ? 1200 : 2200;
    const timer = window.setTimeout(() => setToast(''), duration);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function readReviewPage(page) {
    const [publicRows, mine] = await Promise.all([
      api('/foods/' + food.id + '/reviews?page=' + page),
      hasSession() ? api('/foods/' + food.id + '/review', { auth: true }).catch(async () => {
        try {
          const mineRows = await api('/users/me/reviews?page=1', { auth: true });
          const items = Array.isArray(mineRows) ? mineRows : mineRows?.items || [];
          return items.find(row => String(row.food_id) === String(food.id)) || null;
        } catch { return null; }
      }) : null,
    ]);
    const items = Array.isArray(publicRows) ? publicRows : publicRows.items;
    const total = Array.isArray(publicRows) ? items.length : publicRows.total;
    return { total, items: items.map(row => ({
      id: row.review_id,
      name: row.nickname || '익명',
      text: row.memo,
      rating: row.rating,
      own: row.review_id === mine?.review_id,
    })) };
  }

  useEffect(() => {
    let active = true;
    if (!food?.id) { setReviews([]); setReviewCount(0); return undefined; }
    readReviewPage(reviewPage).then(({ items, total }) => {
      if (!active) return;
      setReviews(items);
      setReviewCount(total);
      const ownReview = items.find(item => item.own);
      if (ownReview) {
        setReviewText(current => current || ownReview.text);
        setReviewRating(ownReview.rating || 0);
      }
    }).catch(error => { if (active) setToast(error.message); });
    return () => { active = false; };
  }, [food?.id, reviewPage]);

  async function refreshReviews(page = reviewPage) {
    if (!food?.id) return;
    const { items, total } = await readReviewPage(page);
    if (page > 1 && items.length === 0) {
      setReviewPage(page - 1);
      return;
    }
    setReviews(items);
    setReviewCount(total);
  }

  const totalPages = Math.max(1, Math.ceil(reviewCount / 15));
  const reviewSwipeHandlers = useSwipePagination(reviewPage, totalPages, setReviewPage);

  function openDeleteConfirmation(review) {
    setPendingDeleteReview(review);
    if (!deleteDialogRef.current?.open) deleteDialogRef.current?.showModal();
  }

  function startDeleteHold(event, review) {
    if (!review.own || event.target.closest('button, a, textarea, input')) return;
    window.clearTimeout(deleteHoldTimer.current);
    deleteHoldTriggered.current = false;
    deleteHoldTimer.current = window.setTimeout(() => {
      setActiveDeleteReviewId(review.id);
      deleteHoldTriggered.current = true;
    }, 520);
  }

  function stopDeleteHold() {
    window.clearTimeout(deleteHoldTimer.current);
    deleteHoldTimer.current = null;
  }

  async function confirmDeleteReview() {
    if (!pendingDeleteReview || deletingReviewId !== null) return;
    const review = pendingDeleteReview;
    setDeletingReviewId(review.id);
    try {
      await api('/reviews/' + review.id, { auth: true, method: 'DELETE' });
      if (review.own) {
        setReviewText('');
        setReviewRating(0);
      }
      deleteDialogRef.current?.close();
      await refreshReviews();
      setToast('리뷰를 삭제했어요.');
    } catch (error) {
      deleteDialogRef.current?.close();
      setToast(error.message);
    } finally {
      setDeletingReviewId(null);
    }
  }

  function openReportDialog(review) {
    if (!hasSession()) { setLoginDialogOpen(true); return; }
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
        method: 'POST',
        json: { reason: reportReason, details: reportDetails.trim() },
      });
      setReportedReviewIds(previous => new Set(previous).add(reportingReview.id));
      reportDialogRef.current?.close();
      setToast(translate('신고를 접수했어요.', language));
    } catch (error) {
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
    if (!hasSession()) { setLoginDialogOpen(true); return; }
    const text = reviewText.trim();
    if (!text && !reviewRating) { setToast('별점이나 리뷰 내용을 입력해 주세요.'); return; }
    setSaving(true);
    let saved;
    try {
      saved = await saveFoodReview({ foodId: food.id, review: text, rating: reviewRating });
      setReviewPage(1);
      await refreshReviews(1);
      setReviewText('');
      setReviewRating(0);
      onDraftChange?.('');
      setToast('리뷰를 저장했어요.');
    } catch (error) {
      setToast(saved ? '리뷰는 저장됐지만 목록을 불러오지 못했습니다.' : error.message);
    } finally { setSaving(false); }
  }

  return (
    <section className="food-reviews-inline" {...reviewSwipeHandlers}>
      <form className="food-review-form" onSubmit={saveReview}>
        <label id={headingId} htmlFor={`${headingId}-text`}>리뷰 작성</label>
        <p className="food-review-login-note">리뷰 저장은 로그인 후 이용할 수 있어요.</p>
        <ReviewRatingInput value={reviewRating} onChange={setReviewRating} disabled={saving} />
        <textarea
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

      {reviews.length > 0 && <>
        <header className="food-reviews-inline-heading" aria-label={`음식 리뷰 ${reviewCount}개`}>
          <h3>음식 리뷰</h3><span>{reviewCount}개</span>
        </header>
        <div className="food-review-list">
          {translatedReviews.status && <p className="localized-content-status" role="status">{translatedReviews.status}</p>}
          {reviews.map(({ id, name, text, own, rating }) => (
            <article className="food-review-row" key={id}
              onPointerDown={event => startDeleteHold(event, { id, own })}
              onPointerUp={stopDeleteHold}
              onPointerLeave={stopDeleteHold}
              onPointerCancel={stopDeleteHold}
              onContextMenu={event => {
                if (!own) return;
                event.preventDefault();
                setActiveDeleteReviewId(id);
              }}
              onClickCapture={event => {
                if (!deleteHoldTriggered.current) return;
                deleteHoldTriggered.current = false;
                event.preventDefault();
                event.stopPropagation();
              }}>
              <div className="food-review-copy">
                <strong translate="no">{name}</strong>
                <ReviewRatingDisplay value={rating} />
                {text && <p>{translatedReviews.text(text)}</p>}
              </div>
              {own && activeDeleteReviewId === id && <div className="food-review-row-actions">
                <button type="button" onClick={() => openDeleteConfirmation({ id, own })}>{translate('삭제', language)}</button>
              </div>}
              {!own && <div className="food-review-row-actions">
                <button type="button" disabled={reportedReviewIds.has(id)} aria-label={`${name} ${translate('신고', language)}`}
                  onClick={() => openReportDialog({ id, name })}>
                  {reportedReviewIds.has(id) ? translate('신고한 리뷰', language) : translate('신고', language)}
                </button>
              </div>}
            </article>
          ))}
        </div>
        {totalPages > 1 && <nav className="food-review-pagination" aria-label="리뷰 페이지 이동">
          <button type="button" className="button button-outline" disabled={reviewPage <= 1}
            onClick={() => setReviewPage(page => Math.max(1, page - 1))}>이전</button>
          <span>{reviewPage} / {totalPages}</span>
          <button type="button" className="button button-outline" disabled={reviewPage >= totalPages}
            onClick={() => setReviewPage(page => Math.min(totalPages, page + 1))}>다음</button>
        </nav>}
      </>}
      {toast && <p className="food-reviews-inline-status" role="status">{toast}</p>}
      <LoginConfirmDialog open={loginDialogOpen} onConfirm={onLogin} onCancel={() => setLoginDialogOpen(false)} />
      <dialog className="food-review-delete-confirm" ref={deleteDialogRef} aria-labelledby={deleteConfirmTitleId}
        onClose={() => setPendingDeleteReview(null)}>
        <h2 id={deleteConfirmTitleId}>{translate('리뷰를 삭제하시겠습니까?', language)}</h2>
        <div className="food-review-delete-confirm-actions">
          <button type="button" className="button button-outline" disabled={deletingReviewId !== null}
            onClick={() => deleteDialogRef.current?.close()}>{translate('취소', language)}</button>
          <button type="button" className="button button-red" disabled={deletingReviewId !== null}
            onClick={confirmDeleteReview}>{translate('삭제', language)}</button>
        </div>
      </dialog>
      <dialog className="food-review-report-dialog" ref={reportDialogRef} aria-labelledby={reportDialogTitleId}
        onClose={() => setReportingReview(null)}>
        <form onSubmit={submitReviewReport}>
          <h2 id={reportDialogTitleId}>{translate('신고 사유', language)}</h2>
          {reportingReview && <p className="food-review-report-target">{reportingReview.name}</p>}
          <label htmlFor={`${headingId}-report-reason`}>{translate('신고 사유', language)}</label>
          <select id={`${headingId}-report-reason`} value={reportReason} onChange={event => setReportReason(event.target.value)}>
            <option value="spam">{translate('스팸·광고', language)}</option>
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

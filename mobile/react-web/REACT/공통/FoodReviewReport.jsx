import { useEffect, useId, useRef, useState } from 'react';
import { api, hasSession } from '../../JS/공통/backendApi.js';
import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/FoodReviews.css';

const reasons = [
  ['profanity', '욕설 및 비하 표현'],
  ['sexual_harassment', '성적 발언 및 성희롱'],
  ['family_insult', '가족에 대한 모욕 및 비하 (패드립)'],
  ['spam', '광고 및 스팸성 링크 게시'],
  ['malicious_off_topic', '음식과 관련 없는 악의적인 리뷰'],
  ['abuse', '괴롭힘·혐오 표현'],
  ['privacy', '개인정보 노출'],
  ['false_info', '사실과 다른 정보'],
  ['other', '기타'],
];

export default function FoodReviewReport({ reviewId, author, reported, onLoginRequired }) {
  const id = useId();
  const dialogRef = useRef(null);
  const language = useLanguage();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const completed = reported || submitted;

  useEffect(() => {
    if (open) dialogRef.current?.showModal();
  }, [open]);

  function show() {
    if (!hasSession()) {
      onLoginRequired();
      return;
    }
    setReason('');
    setDetails('');
    setError('');
    setNotice('');
    setOpen(true);
  }

  async function submit(event) {
    event.preventDefault();
    if (!reason || busy) return;
    setBusy(true);
    setError('');
    try {
      await api(`/reviews/${reviewId}/reports`, {
        auth: true, method: 'POST', json: { reason, details: details.trim() },
      });
      setSubmitted(true);
      setNotice(translate('신고를 접수했어요.', language));
      dialogRef.current?.close();
    } catch (failure) {
      if (failure.status === 409) {
        setSubmitted(true);
        setNotice(translate('이미 신고한 리뷰입니다.', language));
        dialogRef.current?.close();
      } else {
        setError(failure.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return <div className="food-review-row-actions">
    <button type="button" disabled={completed} onClick={show}
      aria-label={`${author} ${translate(completed ? '신고한 리뷰' : '신고', language)}`}>
      {translate(completed ? '신고한 리뷰' : '신고', language)}
    </button>
    {notice && <span role="status" className="food-reviews-inline-status">{notice}</span>}
    {open && <dialog ref={dialogRef} className="food-review-report-dialog" aria-labelledby={`${id}-title`}
      onClose={() => setOpen(false)} onCancel={event => { if (busy) event.preventDefault(); }}>
      <form onSubmit={submit}>
        <h2 id={`${id}-title`}>{translate('신고 사유', language)}</h2>
        <p className="food-review-report-target">{author}</p>
        <label htmlFor={`${id}-reason`}>{translate('신고 사유', language)}</label>
        <select id={`${id}-reason`} value={reason} required disabled={busy} onChange={event => setReason(event.target.value)}>
          <option value="" disabled>{translate('신고 사유를 선택해 주세요.', language)}</option>
          {reasons.map(([code, label]) => <option key={code} value={code}>{translate(label, language)}</option>)}
        </select>
        <label htmlFor={`${id}-details`}>{translate('추가 설명 (선택)', language)}</label>
        <textarea id={`${id}-details`} maxLength={300} value={details} disabled={busy}
          onChange={event => setDetails(event.target.value)} />
        {error && <p role="alert" className="food-reviews-inline-status">{error}</p>}
        <div className="food-review-delete-confirm-actions">
          <button type="button" className="button button-outline" disabled={busy}
            onClick={() => dialogRef.current?.close()}>{translate('취소', language)}</button>
          <button type="submit" className="food-review-report-submit" disabled={!reason || busy}>
            {busy ? '…' : translate('신고 접수', language)}
          </button>
        </div>
      </form>
    </dialog>}
  </div>;
}

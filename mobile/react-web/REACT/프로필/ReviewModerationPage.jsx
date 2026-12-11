import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, hasSession } from '../../JS/공통/backendApi.js';
import '../../CSS/프로필/review-moderation.css';

const reasonLabels = {
  profanity: '욕설 및 비하 표현',
  sexual_harassment: '성적 발언 및 성희롱',
  family_insult: '가족에 대한 모욕 및 비하',
  spam: '광고 및 스팸성 링크 게시',
  malicious_off_topic: '음식과 관련 없는 악의적인 리뷰',
  abuse: '괴롭힘·혐오 표현',
  privacy: '개인정보 노출',
  false_info: '사실과 다른 정보',
  other: '기타',
};
const statusLabels = { pending: '검토 대기', hidden: '숨김', dismissed: '기각', restored: '숨김 해제' };

function ReportedPhoto({ path }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    let objectUrl;
    setUrl('');
    setError('');
    api(path, { auth: true, raw: true, signal: controller.signal }).then(response => response.blob()).then(blob => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, path]);
  return <div>
    <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      {open ? '신고 당시 사진 닫기' : '신고 당시 사진 보기'}
    </button>
    {open && (error ? <p role="alert">{error}</p> : url
      ? <img className="moderation-photo" src={url} alt="신고 당시 리뷰 사진" />
      : <p role="status">사진을 불러오는 중입니다.</p>)}
  </div>;
}

function Pagination({ page, hasMore, onChange, label, disabled }) {
  if (page === 1 && !hasMore) return null;
  return <nav className="moderation-pagination" aria-label={label}>
    <button type="button" disabled={disabled || page === 1} onClick={() => onChange(page - 1)}>이전</button>
    <span>{page}쪽</span>
    <button type="button" disabled={disabled || !hasMore} onClick={() => onChange(page + 1)}>다음</button>
  </nav>;
}

export default function ReviewModerationPage() {
  const [accountPage, setAccountPage] = useState(1);
  const [reviewPage, setReviewPage] = useState(1);
  const [accounts, setAccounts] = useState(null);
  const [reviews, setReviews] = useState(null);
  const [selected, setSelected] = useState(null);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [accountError, setAccountError] = useState('');
  const [reviewError, setReviewError] = useState('');
  const selectedId = selected?.user_id;
  const signedIn = hasSession();

  useEffect(() => {
    if (!signedIn) return undefined;
    let active = true;
    setAccountError('');
    api(`/moderation/review-accounts?page=${accountPage}`, { auth: true }).then(data => {
      if (!active) return;
      setAccounts(data);
      if (!data.items.length && accountPage > 1) setAccountPage(accountPage - 1);
      setSelected(account => data.items.find(item => item.user_id === account?.user_id) || account);
    }).catch(error => { if (active) setAccountError(error.message); });
    return () => { active = false; };
  }, [accountPage, reload, signedIn]);

  useEffect(() => {
    if (!selectedId || !signedIn) return undefined;
    let active = true;
    setReviewError('');
    api(`/moderation/review-accounts/${selectedId}/reviews?page=${reviewPage}`, { auth: true }).then(data => {
      if (!active) return;
      setReviews(data);
      if (!data.items.length && reviewPage > 1) setReviewPage(reviewPage - 1);
    }).catch(error => { if (active) setReviewError(error.message); });
    return () => { active = false; };
  }, [selectedId, reviewPage, reload, signedIn]);

  async function act(path, method, json, message) {
    setBusy(true);
    setNotice('');
    try {
      const result = await api(path, { auth: true, method, json });
      if (typeof result.publication_restricted === 'boolean') {
        setSelected(account => account?.user_id === result.user_id
          ? { ...account, publication_restricted: result.publication_restricted } : account);
      }
      setNotice(message);
      setReviews(null);
      setReload(value => value + 1);
    } catch (error) {
      setNotice(error.message);
      if (error.status === 409) {
        setReviews(null);
        setReload(value => value + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  return <main className="review-moderation">
    <header className="moderation-heading">
      <h1>음식 리뷰 신고 관리</h1>
      <Link to="/profile">프로필로 돌아가기</Link>
    </header>
    {!signedIn ? <p>운영자 계정으로 <Link to="/?screen=login">로그인</Link>해 주세요.</p> : <>
      {accountError && <p role="alert">{accountError}</p>}
      {notice && <p role="status" className="moderation-notice">{notice}</p>}
      {!accountError && <div className="moderation-layout">
        <section aria-labelledby="reported-accounts">
          <h2 id="reported-accounts">신고받은 계정</h2>
          {accounts ? <>
            {accounts.items.length ? <ul className="moderation-accounts">{accounts.items.map(account =>
              <li key={account.user_id}>
                <button type="button" aria-pressed={selectedId === account.user_id} disabled={busy} onClick={() => {
                  if (selectedId === account.user_id) return;
                  setSelected(account);
                  setReviews(null);
                  setReviewPage(1);
                }}>
                  <strong>{account.nickname}</strong> <span>#{account.user_id}</span>
                  <span>신고 {account.report_count}건 · 검토 대기 리뷰 {account.pending_reviews}개 · 숨김 리뷰 {account.hidden_reviews}개</span>
                  {account.publication_restricted && <span>공개 리뷰 작성 제한 중</span>}
                </button>
              </li>)}</ul> : <p>접수된 신고가 없습니다.</p>}
            <Pagination page={accountPage} hasMore={accounts.has_more} onChange={setAccountPage}
              label="신고받은 계정 페이지" disabled={busy} />
          </> : <p role="status">신고를 불러오는 중입니다.</p>}
        </section>
        {selected && <section aria-labelledby="reported-reviews">
          <h2 id="reported-reviews">{selected.nickname}의 신고된 리뷰</h2>
          <div className="moderation-actions">
            <button type="button" disabled={busy} onClick={() => {
              const restricted = !selected.publication_restricted;
              if (restricted && !window.confirm(`${selected.nickname} 계정의 공개 음식 리뷰 작성을 제한할까요?`)) return;
              act(`/moderation/review-accounts/${selectedId}/publication`, 'PUT', { restricted },
                restricted ? '공개 리뷰 작성을 제한했습니다.' : '공개 리뷰 작성 제한을 해제했습니다.');
            }}>{selected.publication_restricted ? '공개 리뷰 제한 해제' : '공개 리뷰 작성 제한'}</button>
          </div>
          {reviewError ? <p role="alert">{reviewError}</p> : reviews ? <>
            {reviews.items.length ? reviews.items.map(review => {
              const pending = review.reports.some(report => report.status === 'pending');
              const hidden = review.hidden;
              const showCurrent = review.public && review.reports.some(report => !report.evidence
                || report.evidence.memo !== review.memo || report.evidence.rating !== review.rating);
              function decide(decision, message) {
                act(`/moderation/reviews/${review.review_id}/decision`, 'POST', { decision }, message);
              }
              return <article className="moderation-review" key={review.review_id}>
                <h3>{review.food_name}</h3>
                <p>{review.deleted ? '작성자 삭제' : hidden ? '운영자 숨김' : review.public ? '공개' : '비공개'}</p>
                {showCurrent && <details>
                  <summary>현재 공개 리뷰 보기</summary>
                  {review.rating != null && <p>별점 {review.rating}점</p>}
                  {review.memo && <p className="moderation-content">{review.memo}</p>}
                </details>}
                <ul>{review.reports.map(report => <li key={report.report_id}>
                  <strong>{reasonLabels[report.reason] || report.reason}</strong> · {statusLabels[report.status] || report.status}
                  {report.details && <p className="moderation-content">{report.details}</p>}
                  {report.evidence ? <blockquote className="moderation-evidence">
                    <strong>신고 당시 리뷰</strong>
                    {report.evidence.rating != null && <p>별점 {report.evidence.rating}점</p>}
                    {report.evidence.memo && <p className="moderation-content">{report.evidence.memo}</p>}
                    {report.evidence.photo_url && <ReportedPhoto path={report.evidence.photo_url} />}
                  </blockquote> : <p>신고 당시 리뷰 저장본이 없습니다.</p>}
                </li>)}</ul>
                <div className="moderation-actions">
                  {pending && <>
                    <button type="button" disabled={busy} onClick={() => decide('hide', '리뷰를 숨겼습니다.')}>리뷰 숨김</button>
                    <button type="button" disabled={busy} onClick={() => decide('dismiss', '대기 중인 신고를 기각했습니다.')}>신고 기각</button>
                  </>}
                  {hidden && <button type="button" disabled={busy}
                    onClick={() => decide('restore', '숨김을 해제했습니다. 작성자가 다시 공개할 수 있습니다.')}>숨김 해제</button>}
                </div>
              </article>;
            }) : <p>표시할 신고 리뷰가 없습니다.</p>}
            <Pagination page={reviewPage} hasMore={reviews.has_more} onChange={page => {
              setReviews(null);
              setReviewPage(page);
            }}
              label="신고 리뷰 페이지" disabled={busy} />
          </> : <p role="status">리뷰를 불러오는 중입니다.</p>}
        </section>}
      </div>}
    </>}
  </main>;
}

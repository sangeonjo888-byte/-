import { useRef, useState } from 'react';
import { api, imageUrl } from '../../JS/공통/backendApi.js';
import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/public-review-overview.css';

const reviewBatchSize = 100;
const minimumPhotos = 3;

export async function loadPublicReviewRows(path, signal, auth = false) {
  const loadPage = page => api(`${path}?page=${page}&size=${reviewBatchSize}`, { signal, auth });
  const first = await loadPage(1);
  // Older combination APIs return an array even when pagination is requested.
  if (Array.isArray(first)) return first;
  const rows = new Map(first.items.map(row => [row.review_id, row]));
  for (let page = 2; page <= Math.ceil(first.total / reviewBatchSize); page += 1) {
    const result = await loadPage(page);
    for (const row of result.items) rows.set(row.review_id, row);
  }
  return [...rows.values()];
}

function reviewRating(review) {
  const value = Number(review.rating);
  return Number.isInteger(value) && value >= 1 && value <= 5 ? value : null;
}

export function matchesReviewRating(review, filter) {
  return filter === 0 || reviewRating(review) === filter;
}

function ReviewPhotoStrip({ urls, label, previousLabel, nextLabel }) {
  const track = useRef(null);
  const [loaded, setLoaded] = useState(() => new Set());
  const [failed, setFailed] = useState(() => new Set());
  const ready = urls.filter(url => loaded.has(url)).length >= minimumPhotos;
  function move(direction) {
    const element = track.current;
    element.scrollBy({ left: element.clientWidth * direction });
  }

  return <div className="public-review-photos" hidden={!ready} data-swipe-scroll="true">
    <div className="public-review-photos-heading">
      <h3>{label}</h3>
      <div>
        <button type="button" onClick={() => move(-1)} aria-label={previousLabel}>‹</button>
        <button type="button" onClick={() => move(1)} aria-label={nextLabel}>›</button>
      </div>
    </div>
    <div ref={track} className="public-review-photo-track">
      {urls.filter(url => !failed.has(url)).map(url => <img key={url} src={url} alt={label}
        hidden={!loaded.has(url)} onLoad={() => setLoaded(items => new Set(items).add(url))}
        onError={() => setFailed(items => new Set(items).add(url))} />)}
    </div>
  </div>;
}

export default function PublicReviewOverview({ reviews, rating, onRatingChange }) {
  const language = useLanguage();
  const t = value => translate(value, language);
  const ratings = reviews.map(reviewRating).filter(value => value !== null);
  const average = ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : null;
  const formatAverage = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const urls = [...new Set(reviews.map(review => imageUrl(review.photo_url)).filter(Boolean))].slice(0, 12);

  return <div className="public-review-overview">
    <div className="public-review-summary">
      <div>
        <span>{t('평균 별점')}</span>
        <strong><span className="public-review-star" aria-hidden="true">★</span> {average === null ? '—' : formatAverage.format(average)}</strong>
      </div>
      <div>
        <span>{t('총 리뷰 수')}</span>
        <strong>{new Intl.NumberFormat(language).format(reviews.length)}</strong>
      </div>
    </div>
    <div className="public-review-filters" role="group" aria-label={t('별점 필터')}>
      {[0, 5, 4, 3, 2, 1].map(value => <button type="button" key={value}
        aria-pressed={rating === value} aria-label={value ? t(`${value}점`) : t('전체')}
        onClick={() => onRatingChange(value)}>
        {value ? <><span aria-hidden="true">★</span> {new Intl.NumberFormat(language).format(value)}</> : t('전체')}
      </button>)}
    </div>
    {urls.length >= minimumPhotos && <ReviewPhotoStrip urls={urls} label={t('리뷰 사진')}
      previousLabel={t('이전 사진')} nextLabel={t('다음 사진')} />}
  </div>;
}

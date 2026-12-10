import '../../CSS/공통/review-date.css';

const reviewDateFormatters = new Map();

export default function ReviewDate({ createdAt, language }) {
  if (!Number.isFinite(createdAt) || createdAt <= 0) return null;
  const date = new Date(createdAt * 1000);
  if (!Number.isFinite(date.getTime())) return null;

  if (!reviewDateFormatters.has(language)) {
    reviewDateFormatters.set(language, new Intl.DateTimeFormat(language, {
      timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric',
    }));
  }

  return <time className="review-posted-date" dateTime={date.toISOString()} translate="no">
    {reviewDateFormatters.get(language).format(date)}
  </time>;
}

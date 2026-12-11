import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/review-rating.css';

export function ReviewRatingInput({ value = 0, onChange, disabled = false, required = false, showRequirement = true }) {
  const language = useLanguage();
  const rating = Number(value) || 0;

  return (
    <fieldset className="review-rating-input" disabled={disabled}>
      <legend>{translate(showRequirement ? (required ? '별점 (필수)' : '별점 (선택)') : '별점', language)}</legend>
      <div className="review-rating-input-row">
        <div className="review-rating-choices">
          {[1, 2, 3, 4, 5].map(star => <button key={star} type="button" className={star <= rating ? 'is-filled' : ''}
            aria-label={`${translate('별점', language)} ${translate(`${star}점`, language)}`}
            aria-pressed={rating === star} title={`${translate('별점', language)} ${translate(`${star}점`, language)}`}
            onClick={() => onChange(rating === star ? 0 : star)}>
            <span aria-hidden="true">{star <= rating ? '★' : '☆'}</span>
          </button>)}
        </div>
        <output aria-live="polite">{rating ? translate(`${rating}점`, language) : ''}</output>
      </div>
    </fieldset>
  );
}

export function ReviewRatingDisplay({ value }) {
  const language = useLanguage();
  const rating = Number(value);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null;

  return (
    <div className="review-rating-display" role="img"
      aria-label={`${translate('별점', language)} ${translate(`${rating}점`, language)}`}>
      <span aria-hidden="true">{'★'.repeat(rating)}{'☆'.repeat(5 - rating)}</span>
      <span>{translate(`${rating}점`, language)}</span>
    </div>
  );
}

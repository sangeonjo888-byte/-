import { useId } from 'react';
import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/review-rating.css';

export function ReviewRatingInput({ value = 0, onChange, disabled = false }) {
  const language = useLanguage();
  const groupName = useId();
  const rating = Number(value) || 0;

  return (
    <fieldset className="review-rating-input" disabled={disabled}>
      <legend>{translate('별점 (선택)', language)}</legend>
      <div className="review-rating-input-row">
        <div className="review-rating-choices">
          {[1, 2, 3, 4, 5].map(star => (
            <label key={star}>
              <input type="radio" name={groupName} value={star} checked={rating === star}
                onChange={() => onChange(star)} />
              <span aria-hidden="true">{star <= rating ? '★' : '☆'}</span>
              <span className="review-rating-sr-only">
                {translate('별점', language)} {translate(`${star}점`, language)}
              </span>
            </label>
          ))}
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

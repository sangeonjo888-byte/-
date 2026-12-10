import { useId } from 'react';
import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/FoodReviews.css';

export default function ReviewPhotoOptions({ review, value, onChange, disabled }) {
  const group = useId();
  const language = useLanguage();
  const t = label => translate(label, language);
  if (!review?.photo_url) return null;

  return <fieldset className="review-photo-options" disabled={disabled}>
    <legend>{t('기존 리뷰 사진')}</legend>
    {review.public ? (
      <label>
        <input type="checkbox" checked={value === 'remove'}
          onChange={event => onChange(event.target.checked ? 'remove' : '')} />
        {t('기존 공개 사진 삭제')}
      </label>
    ) : (
      <>
        <label>
          <input type="radio" name={group} required checked={value === 'publish'}
            onChange={() => onChange('publish')} />
          {t('기존 비공개 사진도 공개')}
        </label>
        <label>
          <input type="radio" name={group} required checked={value === 'remove'}
            onChange={() => onChange('remove')} />
          {t('기존 비공개 사진 삭제')}
        </label>
      </>
    )}
  </fieldset>;
}

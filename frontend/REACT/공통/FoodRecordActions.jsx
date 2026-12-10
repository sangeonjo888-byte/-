import FoodReviews from './FoodReviews.jsx';
import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/FoodRecordActions.css';

export default function FoodRecordActions({ food, showReviews = true, onOpenInterestList }) {
  const language = useLanguage();
  return (
    <div className="food-record-action-area">
      <div className="food-record-links">
        <button className="food-record-list-link" type="button" onClick={onOpenInterestList}>{translate('관심 목록', language)}</button>
      </div>
      {showReviews && <FoodReviews food={food} />}
    </div>
  );
}

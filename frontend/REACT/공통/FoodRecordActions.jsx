import { useNavigate } from 'react-router-dom';
import FoodReviews from './FoodReviews.jsx';
import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/FoodRecordActions.css';

export default function FoodRecordActions({ food, showReviews = true, onLogin, onOpenInterestList }) {
  const navigate = useNavigate();
  const language = useLanguage();

  return (
    <div className="food-record-action-area">
      <div className="food-record-links">
        <button className="button button-outline food-record-list-link" type="button" onClick={onOpenInterestList || (() => navigate('/profile'))}>
          {onOpenInterestList ? translate('관심 목록', language) : '관심 목록'}
        </button>
      </div>
      {showReviews && <FoodReviews food={food} onLogin={onLogin || (() => navigate('/?screen=login'))} />}
    </div>
  );
}

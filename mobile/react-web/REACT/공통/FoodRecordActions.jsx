import { useNavigate } from 'react-router-dom';
import FoodReviews from './FoodReviews.jsx';
import '../../CSS/공통/FoodRecordActions.css';

export default function FoodRecordActions({ food, showReviews = true, onLogin }) {
  const navigate = useNavigate();

  return (
    <div className="food-record-action-area">
      <div className="food-record-links">
        <button className="button button-outline food-record-list-link" type="button" onClick={() => navigate('/profile')}>관심 목록</button>
      </div>
      {showReviews && <FoodReviews food={food} onLogin={onLogin || (() => navigate('/?screen=login'))} />}
    </div>
  );
}

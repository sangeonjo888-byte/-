import CameraIcon from '../공통/CameraIcon.jsx';
import PhotoStackIcon from '../공통/PhotoStackIcon.jsx';
import { translate } from '../공통/i18n/language.js';

export default function FoodFinderSearchGuide({ language }) {
  return (
    <div className="kf-entry__food-search-example" lang={language} translate="no">
      <p>{translate('사진이나 설명 중 하나만 입력해도 돼요.', language)}</p>
      <div className="kf-entry__food-search-actions">
        <span className="button button-outline"><PhotoStackIcon />{translate('갤러리', language)}</span>
        <span className="button button-outline"><CameraIcon />{translate('촬영', language)}</span>
      </div>
      <div className="kf-entry__food-search-description">
        <h3>{translate('음식 특징', language)}</h3>
        <p className="kf-entry__food-search-input-example">{translate('예: 빨간 국물에 두부가 들어 있어요.', language)}</p>
      </div>
      <span className="button button-red">{translate('검색', language)}</span>
    </div>
  );
}

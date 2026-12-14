import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/PageTurnArrows.css';

export default function PageTurnArrows({ page, pageCount, onChange, direction = 'previous', previousLabel = '이전 페이지', nextLabel = '다음 페이지' }) {
  const language = useLanguage();
  if (pageCount < 2) return null;

  const previous = direction === 'previous';
  return <button className="page-turn-arrow" type="button"
    aria-label={translate(previous ? previousLabel : nextLabel, language)}
    disabled={previous ? page <= 1 : page >= pageCount}
    onClick={() => onChange(previous ? Math.max(1, page - 1) : Math.min(pageCount, page + 1))}>
    <span aria-hidden="true">{previous ? '‹' : '›'}</span>
  </button>;
}

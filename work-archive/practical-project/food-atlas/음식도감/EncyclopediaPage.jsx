import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import '../../CSS/음식도감/encyclopedia.css';

const categories = [
  ['🍚', '밥류', '비빔밥 · 김밥 · 볶음밥'],
  ['🍜', '면류', '냉면 · 칼국수 · 비빔국수 · 잡채'],
  ['🍲', '국·찌개', '김치찌개 · 된장찌개 · 미역국'],
  ['🥩', '고기류', '불고기 · 갈비 · 삼겹살'],
  ['🍢', '분식', '떡볶이 · 순대 · 어묵'],
  ['🥬', '반찬', '김치 · 잡채 · 나물'],
  ['🥞', '전·튀김', '파전 · 김치전 · 튀김'],
  ['🍡', '간식·디저트', '호떡 · 약과 · 빙수'],
  ['🍵', '음료', '식혜 · 수정과 · 유자차'],
];

const riceDishes = [
  ['비빔밥', '밥 위에 여러 나물과 고추장 등을 올려 비벼 먹는 음식', new URL('../../assets/encyclopedia-bibimbap.jpg', import.meta.url).href],
  ['김밥', '밥과 여러 재료를 김으로 말아 한입 크기로 썬 음식', new URL('../../assets/encyclopedia-gimbap.jpg', import.meta.url).href],
  ['불고기덮밥', '양념한 소고기를 볶아 밥 위에 올린 음식', new URL('../../assets/encyclopedia-bulgogi-rice.jpg', import.meta.url).href],
  ['볶음밥', '밥과 여러 재료를 함께 볶아 만든 음식', new URL('../../assets/encyclopedia-fried-rice.jpg', import.meta.url).href],
];

const noodleDishes = [
  ['냉면', '차가운 육수나 매콤한 양념에 면을 곁들여 먹는 음식', new URL('../../assets/encyclopedia-naengmyeon.jpg', import.meta.url).href],
  ['칼국수', '밀가루 반죽을 칼로 썰어 국물에 끓인 면 요리', new URL('../../assets/encyclopedia-kalguksu.jpg', import.meta.url).href],
  ['비빔국수', '삶은 면을 매콤달콤한 양념에 비벼 먹는 음식', new URL('../../assets/encyclopedia-bibimguksu.jpg', import.meta.url).href],
  ['잡채', '당면과 채소, 고기 등을 함께 볶아 만든 음식', new URL('../../assets/encyclopedia-japchae.jpg', import.meta.url).href],
];

const categoryRoutes = { 밥류: 'rice', 면류: 'noodles' };
const noodleDetails = {
  냉면: ['물냉면은 시원하고 새콤하며, 비빔냉면은 매콤달콤해요.', '면은 가늘고 쫄깃해요.'],
  칼국수: ['국물은 대체로 담백하고 감칠맛이 나요.', '넓적한 면은 부드럽고 살짝 쫄깃해요.'],
  비빔국수: ['고추장 양념이 매콤달콤하고 새콤해요.', '면은 매끄럽고, 오이를 곁들이면 아삭해요.'],
  잡채: ['간장 양념이 달짝지근하고 참기름 향이 고소해요.', '당면은 탱글하고 채소는 아삭해요.'],
};

const dishLists = {
  rice: { title: '밥류', description: '한국의 다양한 밥 요리를 알아보세요.', items: riceDishes },
  noodles: { title: '면류', description: '한국의 다양한 면 요리를 알아보세요.', items: noodleDishes, details: noodleDetails },
};

function DishList({ title, description, items, details }) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState('');
  const dishes = items.filter(([name]) => name.includes(query.trim()));
  return (
    <>
      <Link className="rice-back" to="/encyclopedia">‹ 음식 도감</Link>
      <p className="encyclopedia-kicker">FOOD ENCYCLOPEDIA</p>
      <h1>{title}</h1>
      <p className="encyclopedia-description">{description}</p>
      <input
        className="rice-search"
        type="search"
        aria-label="음식 이름 검색하기"
        placeholder="음식 이름 검색하기"
        value={query}
        onChange={event => setQuery(event.target.value)}
      />
      <h2 className="rice-heading">{title} 음식 목록</h2>
      <ul className="rice-list">
        {dishes.map(([name, description, photo]) => (
          <li key={name}>
            <img src={photo} alt={name} />
            <div>
              <strong>{name}</strong>
              <p>{description}</p>
              {details?.[name] && (
                <button className="dish-details-button" type="button" aria-label={name + ' 맛과 식감'} aria-expanded={expanded === name} onClick={() => setExpanded(expanded === name ? '' : name)}>
                  {expanded === name ? '맛·식감 접기' : '맛·식감 보기'}
                </button>
              )}
            </div>
            {expanded === name && details?.[name] && (
              <dl className="dish-details">
                <dt>맛</dt><dd>{details[name][0]}</dd>
                <dt>식감</dt><dd>{details[name][1]}</dd>
              </dl>
            )}
          </li>
        ))}
      </ul>
      {dishes.length === 0 && <p role="status">검색 결과가 없어요.</p>}
    </>
  );
}

export default function EncyclopediaPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const category = params.get('category');
  const dishList = Object.hasOwn(dishLists, category) ? dishLists[category] : null;
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(true);
  const [selected, setSelected] = useState('');
  const [notice, setNotice] = useState('');
  const home = '/?return=home';
  return (
    <div className="app-shell encyclopedia-page">
      <header className="encyclopedia-top">
        <Link to={home} aria-label="홈으로 돌아가기">☰</Link>
        <strong>K-Food Lens</strong>
        <Link to="/profile" aria-label="프로필">◎</Link>
      </header>
      <main>
        {dishList ? <DishList key={category} {...dishList} /> : <>
        <p className="encyclopedia-kicker">KOREAN FOOD ENCYCLOPEDIA · PAGE 0{page + 1}</p>
        <h1>한국 음식 도감</h1>
        <p className="encyclopedia-description">한국 음식의 이름과 특징을 알아보세요.</p>
        <section className="encyclopedia-list">
          <button className="encyclopedia-toggle" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
            음식 카테고리 <span aria-hidden="true">{open ? '⌃' : '⌄'}</span>
          </button>
          {open && categories.slice(page * 5, page * 5 + 5).map(([icon, name, foods], index) => (
            <div className="encyclopedia-entry" key={name}>
              <button className="encyclopedia-row" type="button" aria-expanded={categoryRoutes[name] ? undefined : selected === name} onClick={() => {
                if (categoryRoutes[name]) navigate('/encyclopedia?category=' + categoryRoutes[name]);
                else setSelected(selected === name ? '' : name);
              }}>
                <b>{String(page * 5 + index + 1).padStart(2, '0')}</b>
                <span className="encyclopedia-icon" aria-hidden="true">{icon}</span>
                <span><strong>{name}</strong><small>{foods}</small></span>
                <span className="encyclopedia-arrow" aria-hidden="true">›</span>
              </button>
              {selected === name && <ul>{foods.split(' · ').map(food => <li key={food}>{food}</li>)}</ul>}
            </div>
          ))}
        </section>
        <div className="encyclopedia-pages">
          <button type="button" aria-label="이전 페이지" disabled={page === 0} onClick={() => { setPage(0); setSelected(''); }}>‹</button>
          <span aria-live="polite">{page + 1} / 2 페이지</span>
          <button type="button" aria-label="다음 페이지" disabled={page === 1} onClick={() => { setPage(1); setSelected(''); }}>›</button>
        </div>
        </>}
        {notice && <p role="status">{notice}</p>}
      </main>
      <nav className="bottom-nav" aria-label="주요 메뉴">
        {['음식찾기', '챌린지', '홈', '편의점', '지도'].map((label, index) => (
          <button className={label === '홈' ? 'active' : ''} key={label} type="button" onClick={() => {
            if (label === '홈') navigate(home);
            else if (label === '음식찾기') navigate('/food-finder');
            else setNotice(label + ' 화면은 연결 준비 중이에요.');
          }}>
            <span aria-hidden="true">{['⌕', '♜', '⌂', '▣', '◫'][index]}</span><small>{label}</small>
          </button>
        ))}
      </nav>
    </div>
  );
}

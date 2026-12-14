import { HanjiCard } from '../공통/HanjiControls.jsx';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import '../../CSS/음식도감/encyclopedia.css';
import { asFood, loadCatalogPage } from '../../JS/공통/backendApi.js';
import { useLanguage } from '../공통/i18n/language.js';
import { useTranslatedContent } from '../공통/i18n/content.js';
import { dishLists, foodCategories } from '../../JS/음식 도감/foodCatalog.js';
import AppHeader from '../공통/AppHeader.jsx';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import CategorySlider from './CategorySlider.jsx';
import { useSwipePagination } from '../공통/useSwipePagination.js';

const DISH_PAGE_SIZE = 5;
const CATALOG_FETCH_SIZE = 20;

function getDishPageCount(total) {
  const count = Math.ceil(total / DISH_PAGE_SIZE);
  return total > 1 && total % DISH_PAGE_SIZE === 1 ? count - 1 : count;
}

function hasSingleFinalDish(total) {
  return total > 1 && total % DISH_PAGE_SIZE === 1;
}

async function loadCatalogRows(source, query) {
  const first = await loadCatalogPage(source, 1, query, CATALOG_FETCH_SIZE);
  const count = Math.ceil(first.total / CATALOG_FETCH_SIZE);
  const rest = await Promise.all(Array.from({ length: count - 1 }, (_, index) =>
    loadCatalogPage(source, index + 2, query, CATALOG_FETCH_SIZE)
  ));
  return [first, ...rest].flatMap(result => result.items);
}

function EncyclopediaPagination({ page, pageCount, onChange }) {
  const [pageInput, setPageInput] = useState(String(page));

  useEffect(() => {
    setPageInput(String(page));
  }, [page]);

  if (pageCount < 2) return null;

  function submitPage(event) {
    event.preventDefault();
    const nextPage = Number(pageInput);
    if (Number.isInteger(nextPage) && nextPage >= 1 && nextPage <= pageCount) {
      onChange(nextPage);
      return;
    }
    setPageInput(String(page));
  }

  return (
    <nav className="encyclopedia-pagination" aria-label="음식 목록 페이지">
      <button key="previous-page" type="button" aria-label="이전 페이지" disabled={page === 1} onClick={() => onChange(page - 1)}>‹</button>
      <form key="page-input" className="encyclopedia-page-jump" onSubmit={submitPage}>
        <input
          key="page-number"
          className="encyclopedia-page-input"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          enterKeyHint="go"
          aria-label={`페이지 번호 입력, 전체 ${pageCount}페이지`}
          title="숫자를 눌러 페이지 번호를 바꿀 수 있어요"
          value={pageInput}
          onChange={event => setPageInput(event.target.value)}
        />
        <span key="page-count" className="encyclopedia-page-count" aria-live="polite">/ {pageCount}</span>
      </form>
      <button key="next-page" type="button" aria-label="다음 페이지" disabled={page === pageCount} onClick={() => onChange(page + 1)}>›</button>
    </nav>
  );
}

function DishList({ title, items, status, loading, query, onQueryChange, page, pageCount, onPageChange, language, translated, category }) {
  const navigate = useNavigate();
  const listRef = useRef(null);
  const motionTimer = useRef(null);
  const [pageMotion, setPageMotion] = useState(null);
  const changePage = nextPage => {
    if (nextPage === page || nextPage < 1 || nextPage > pageCount) return;
    setPageMotion({ category, direction: nextPage > page ? 'is-next' : 'is-previous' });
    onPageChange(nextPage);
    window.clearTimeout(motionTimer.current);
    motionTimer.current = window.setTimeout(() => setPageMotion(null), 260);
  };
  const swipeHandlers = useSwipePagination(page, pageCount, changePage);
  const previousPage = useRef(page);
  const previousCategory = useRef(category);
  const categoryChanged = previousCategory.current !== category;
  const dishes = items;

  useEffect(() => {
    if (!categoryChanged && previousPage.current !== page) {
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      listRef.current?.closest('main')?.scrollTo({ top: 0, behavior });
    }
    previousPage.current = page;
    previousCategory.current = category;
  }, [category, categoryChanged, page]);

  useEffect(() => () => window.clearTimeout(motionTimer.current), []);

  return (
    <HanjiCard className="encyclopedia-list">
      <h1 key="dish-title">{title}</h1>
      <input
        key="dish-search"
        className="rice-search"
        type="search"
        aria-label="음식 이름 검색하기"
        placeholder="음식 이름 검색하기"
        value={query}
        onChange={event => onQueryChange(event.target.value)}
      />
      <div key="dish-heading" className="rice-heading-row">
        <h2 className="rice-heading">음식 목록</h2>
      </div>
      <ul
        ref={listRef}
        className={`rice-list ${!categoryChanged && pageMotion?.category === category ? pageMotion.direction : ''}`}
        aria-busy={loading}
        {...swipeHandlers}
      >
        {loading ? Array.from({ length: DISH_PAGE_SIZE }, (_, index) => (
          <li key={`dish-loading-${index}`} className="rice-list-skeleton" aria-hidden="true" />
        )) : dishes.length ? dishes.map(food => {
          const nameSource = language === 'ko' ? (food.nameKo || food.name)
            : (food.nameEn || food.nameKo || food.name);
          const name = language === 'ko' ? nameSource
            : language === 'en' && food.nameEn ? food.nameEn
              : translated.text(nameSource);
          return <li key={food.id}>
            <button className="rice-list-link" type="button"
              onClick={() => navigate('/food-encyclopedia', { state: { food } })}>
              {food.image && <img src={food.image} alt={name} />}
              <span><strong>{name}</strong></span>
            </button>
          </li>;
        }) : (
          <li key="dish-placeholder" className="rice-list-placeholder" aria-label="음식명 카드 틀">
            <button
              className="rice-list-link"
              type="button"
              aria-label="음식 상세 화면 틀 보기"
              onClick={() => navigate('/food-encyclopedia')}
            >
              <span><strong>음식명</strong></span>
            </button>
          </li>
        )}
      </ul>
      <p className="rice-data-status" role="status">
        {translated.status || (dishes.length === 0
          ? status || (items.length ? '검색 결과가 없습니다.' : '등록된 음식 정보가 없습니다.')
          : '')}
      </p>
      <div className="encyclopedia-pagination-slot">
        {!loading && !status
          ? <EncyclopediaPagination page={page} pageCount={pageCount} onChange={changePage} />
          : <div className="encyclopedia-pagination-placeholder" aria-hidden="true" />}
      </div>
    </HanjiCard>
  );
}

export default function EncyclopediaPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { category: routeCategory } = useParams();
  const [params] = useSearchParams();
  const category = routeCategory || params.get('category');
  const isCategoryHome = !category;
  const dishList = category && Object.hasOwn(dishLists, category) ? dishLists[category] : null;
  const [catalogCache, setCatalogCache] = useState(() => new Map());
  const [status, setStatus] = useState({ key: '', message: '' });
  const [search, setSearch] = useState({ category, query: '', page: 1 });
  const query = search.category === category ? search.query : '';
  const page = search.category === category ? search.page : 1;
  const directSource = { rice: 'rice', noodles: 'noodles', soups: 'stew', meat: 'grill' }[category];
  const key = category + ':' + query.trim();
  const requestPage = directSource ? Math.max(1, page) : 1;
  const catalog = catalogCache.get(`${key}:${requestPage}`) || null;
  const language = useLanguage();
  const catalogMatches = Boolean(catalog);
  const rows = catalogMatches ? catalog.rows : [];
  const pageCount = directSource
    ? getDishPageCount(catalogMatches ? catalog.total : 0)
    : getDishPageCount(rows.length);
  const currentPage = catalogMatches ? Math.min(page, Math.max(pageCount, 1)) : Math.max(1, page);
  const catalogReady = catalogMatches && (!directSource || catalog.serverPage === requestPage);
  const displayPage = directSource && catalogMatches && !catalogReady ? catalog.serverPage : currentPage;
  const localPageStart = (currentPage - 1) * DISH_PAGE_SIZE;
  const localPageSize = hasSingleFinalDish(rows.length) && currentPage === pageCount
    ? DISH_PAGE_SIZE + 1
    : DISH_PAGE_SIZE;
  const visibleRows = directSource
    ? rows
    : rows.slice(localPageStart, localPageStart + localPageSize);
  const dishTranslationSources = language === 'ko' ? [] : visibleRows.flatMap(food => {
    return [language === 'en' && food.nameEn ? '' : (food.nameEn || food.nameKo || food.name)];
  });
  const translatedDishes = useTranslatedContent(dishTranslationSources, language !== 'ko');
  useEffect(() => {
    if (!dishList) return;
    let active = true;
    const source = { soups: 'stew', meat: 'grill', snacks: 'street', jeon: 'other',
      sides: 'other', desserts: 'other', drinks: 'other' }[category] || category;
    const sources = ['desserts', 'jeon', 'drinks'].includes(category) ? [source, 'street'] : [source];
    setStatus({ key, message: '음식 정보를 불러오는 중입니다.' });
    const timer = window.setTimeout(() => {
      const request = directSource
        ? (async () => {
          const result = await loadCatalogPage(directSource, requestPage, query.trim(), DISH_PAGE_SIZE);
          const items = [...result.items];
          const finalPage = getDishPageCount(result.total);
          if (hasSingleFinalDish(result.total) && requestPage === finalPage) {
            const remainder = await loadCatalogPage(directSource, requestPage + 1, query.trim(), DISH_PAGE_SIZE);
            items.push(...remainder.items);
          }
          return { rows: items.map(asFood), total: result.total, serverPage: requestPage };
        })()
        : Promise.all(sources.map(source => loadCatalogRows(source, query.trim()))).then(sourceRows => {
          const foods = sourceRows.flat().map(asFood);
          const uniqueFoods = [...new Map(foods.map(food => [food.id, food])).values()]
            .filter(food => food.category === category);
          return { rows: uniqueFoods, total: uniqueFoods.length, serverPage: requestPage };
        });
      request.then(result => {
        if (!active) return;
        setCatalogCache(previous => new Map(previous).set(`${key}:${requestPage}`, result));
        setStatus({ key, message: '' });
      }).catch(error => { if (active) setStatus({ key, message: error.message }); });
    }, query ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [category, directSource, dishList, key, query, requestPage]);
  const currentStatus = catalogReady ? '' : status.key === key ? status.message : '';
  const catalogLoading = !catalogReady && (!currentStatus || currentStatus === '음식 정보를 불러오는 중입니다.');
  const [notice, setNotice] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isLoggedIn = sessionStorage.getItem('kfoodLoggedIn') === 'true';

  function goBackToPreviousPage() {
    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) {
      navigate(-1);
      return;
    }

    navigate('/?return=home', { replace: true });
  }

  if (!dishList && !isCategoryHome) {
    return <Navigate to="/?return=home" replace />;
  }

  return (
    <div className={`app-shell encyclopedia-page has-sticky-header${isCategoryHome ? '' : ' has-category-slider'}`}>
      <AppHeader
        onBack={goBackToPreviousPage}
        onProfileClick={() => setSidebarOpen(open => !open)}
      />
      {!isCategoryHome && <CategorySlider activeCategory={category} />}
      <main>
        {isCategoryHome ? (
          <HanjiCard className="encyclopedia-home-card">
            <nav className="encyclopedia-home-grid" aria-label="음식 도감 카테고리">
              {foodCategories.map(({ icon, name, route }) => (
                <Link key={route} to={'/encyclopedia/' + route} aria-label={`${name} 음식 목록`}>
                  <span className="encyclopedia-home-icon" aria-hidden="true">{icon}</span>
                  <strong>{name}</strong>
                </Link>
              ))}
            </nav>
          </HanjiCard>
        ) : (
          <DishList
            {...dishList}
            category={category}
            items={visibleRows}
            status={currentStatus}
            loading={catalogLoading}
            query={query}
            onQueryChange={next => setSearch({ category, query: next, page: 1 })}
            page={displayPage}
            pageCount={pageCount}
            onPageChange={next => setSearch({ category, query, page: next })}
            language={language}
            translated={translatedDishes}
          />
        )}
        {notice && <p role="status">{notice}</p>}
      </main>
      <BottomNavigation />
      <FloatingScrollButton />
      <ProfileSidebar
          isOpen={sidebarOpen}
          isLoggedIn={isLoggedIn}
          onClose={() => setSidebarOpen(false)}
          onMessage={setNotice}
        />
    </div>
  );
}



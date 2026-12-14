import { HanjiCard } from '../공통/HanjiControls.jsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import PageTurnArrows from '../공통/PageTurnArrows.jsx';
import FoodImage, { prepareFoodPhoto } from '../공통/FoodImage.jsx';
import FoodCategoryIcon from './FoodCategoryIcon.jsx';

const DISH_PAGE_SIZE = 6;
const CATALOG_FETCH_SIZE = 20;
let lastOpenedList;

function getDishPageCount(total) {
  const count = Math.ceil(total / DISH_PAGE_SIZE);
  const remainder = total % DISH_PAGE_SIZE;
  return total > DISH_PAGE_SIZE && remainder >= 1 && remainder <= 3 ? count - 1 : count;
}

function shouldMergeFinalDishPage(total) {
  const remainder = total % DISH_PAGE_SIZE;
  return total > DISH_PAGE_SIZE && remainder >= 1 && remainder <= 3;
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
      <PageTurnArrows direction="previous" page={page} pageCount={pageCount} onChange={onChange} />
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
      <PageTurnArrows direction="next" page={page} pageCount={pageCount} onChange={onChange} />
    </nav>
  );
}

function DishPhotoCard({ food, name, onSelect }) {
  const [imageFailed, setImageFailed] = useState(false);
  const image = typeof food.image === 'string' ? food.image.trim() : '';

  return (
    <button
      className={`rice-list-link${image && !imageFailed ? ' has-photo' : ' is-name-fallback'}`}
      type="button"
      aria-label={name}
      onClick={event => {
        const photo = event.currentTarget.querySelector('img');
        onSelect(food, photo?.getAttribute('src') || '', Boolean(photo?.complete && photo.naturalWidth));
      }}
    >
      {image && !imageFailed
        ? <FoodImage food={food} src={image} alt="" loading="lazy" onUnavailable={() => setImageFailed(true)} />
        : <span><strong>{name}</strong></span>}
    </button>
  );
}

function DishList({ category, title, items, status, query, onQueryChange, page, pageCount, onPageChange, onFoodSelect, language, translated }) {
  const navigate = useNavigate();
  const swipeHandlers = useSwipePagination(page, pageCount, onPageChange);
  const previousView = useRef({ category, query, page });
  const sameList = previousView.current.category === category && previousView.current.query === query;
  const pageMotion = sameList && page !== previousView.current.page
    ? page < previousView.current.page ? 'is-previous' : 'is-next'
    : '';
  const dishes = items;

  useEffect(() => {
    previousView.current = { category, query, page };
  }, [category, query, page]);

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
        key={`dish-list-${page}`}
        className={`rice-list ${pageMotion}`}
        {...swipeHandlers}
      >
        {dishes.length ? dishes.map(food => {
          const nameSource = language === 'ko' ? (food.nameKo || food.name)
            : (food.nameEn || food.nameKo || food.name);
          const name = language === 'ko' ? nameSource
            : language === 'en' && food.nameEn ? food.nameEn
              : translated.text(nameSource);
          return <li key={food.id}>
            <DishPhotoCard
              food={food}
              name={name}
              onSelect={onFoodSelect}
            />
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
      {translated.status && <p className="localized-content-status" role="status">{translated.status}</p>}
      {dishes.length === 0 && <p key="dish-empty-status" role="status">{status || (items.length ? '검색 결과가 없습니다.' : '등록된 음식 정보가 없습니다.')}</p>}
      {!status && <EncyclopediaPagination page={page} pageCount={pageCount} onChange={onPageChange} />}
    </HanjiCard>
  );
}

export default function EncyclopediaPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { category: routeCategory } = useParams();
  const [params, setParams] = useSearchParams();
  const category = routeCategory || params.get('category');
  const isCategoryHome = !category;
  const dishList = category && Object.hasOwn(dishLists, category) ? dishLists[category] : null;
  const [restoredList] = useState(() => lastOpenedList?.locationKey === location.key ? lastOpenedList : null);
  const [catalog, setCatalog] = useState(() => restoredList?.catalog || { key: null, rows: [], total: 0, serverPage: 1 });
  const [status, setStatus] = useState('');
  const mainRef = useRef(null);
  const pendingSelection = useRef(null);
  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main || restoredList?.locationKey !== location.key) return;
    main.scrollTop = restoredList.mainScroll;
    main.parentElement.scrollTop = restoredList.shellScroll;
    document.scrollingElement.scrollTop = restoredList.documentScroll;
  }, [location.key, restoredList]);
  useLayoutEffect(() => () => { pendingSelection.current = null; }, [location.key]);
  const query = params.get('q') || '';
  const requestedPage = Number(params.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const directSource = { rice: 'rice', noodles: 'noodles', soups: 'stew', meat: 'grill' }[category];
  const key = category + ':' + query.trim();
  const language = useLanguage();
  const catalogMatches = catalog.key === key;
  const rows = catalogMatches ? catalog.rows : [];
  const pageCount = directSource
    ? getDishPageCount(catalogMatches ? catalog.total : 0)
    : getDishPageCount(rows.length);
  const currentPage = Math.min(page, Math.max(pageCount, 1));
  const requestPage = directSource ? currentPage : 1;
  const catalogReady = catalogMatches && catalog.serverPage === requestPage;
  const displayPage = directSource && catalogMatches && !catalogReady ? catalog.serverPage : currentPage;
  const localPageStart = (currentPage - 1) * DISH_PAGE_SIZE;
  const localPageSize = shouldMergeFinalDishPage(rows.length) && currentPage === pageCount
    ? DISH_PAGE_SIZE + rows.length % DISH_PAGE_SIZE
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
    if (restoredList?.catalog.key !== key || restoredList.catalog.serverPage !== requestPage) {
      setStatus('음식 정보를 불러오는 중입니다.');
    }
    const timer = window.setTimeout(() => {
      const request = directSource
        ? (async () => {
          const result = await loadCatalogPage(directSource, requestPage, query.trim(), DISH_PAGE_SIZE);
          const items = [...result.items];
          const finalPage = getDishPageCount(result.total);
          if (shouldMergeFinalDishPage(result.total) && requestPage === finalPage) {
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
        setCatalog({ key, ...result });
        setStatus('');
      }).catch(error => { if (active) setStatus(error.message); });
    }, query ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [category, directSource, dishList, key, query, requestPage, restoredList]);
  const [notice, setNotice] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isLoggedIn = sessionStorage.getItem('kfoodLoggedIn') === 'true';

  async function openFoodDetail(food, photoSrc, photoAlreadyLoaded) {
    const selection = {};
    pendingSelection.current = selection;
    const [, photoReady] = await Promise.all([
      import('../음식찾기/FoodEncyclopediaPage.jsx').catch(() => {}),
      photoAlreadyLoaded || prepareFoodPhoto(photoSrc)
    ]);
    if (pendingSelection.current !== selection || !mainRef.current) return;

    const main = mainRef.current;
    lastOpenedList = {
      locationKey: location.key,
      catalog,
      mainScroll: main.scrollTop,
      shellScroll: main.parentElement.scrollTop,
      documentScroll: document.scrollingElement.scrollTop
    };
    navigate('/food-encyclopedia', { state: { food, catalogPhoto: photoReady ? photoSrc : '' } });
  }

  function updateListLocation(nextQuery = query, nextPage = page) {
    const nextParams = new URLSearchParams(params);
    if (nextQuery.trim()) nextParams.set('q', nextQuery);
    else nextParams.delete('q');
    if (nextPage > 1) nextParams.set('page', String(nextPage));
    else nextParams.delete('page');
    setParams(nextParams, { replace: true });
  }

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
        
      />
      {!isCategoryHome && <CategorySlider activeCategory={category} />}
      <main ref={mainRef}>
        {isCategoryHome ? (
          <HanjiCard className="encyclopedia-home-card">
            <nav className="encyclopedia-home-grid" aria-label="음식 도감 카테고리">
              {foodCategories.map(({ icon, name, route }) => (
                <Link key={route} to={'/encyclopedia/' + route} aria-label={`${name} 음식 목록`}>
                  <span className="encyclopedia-home-icon"><FoodCategoryIcon icon={icon} /></span>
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
            status={status}
            query={query}
            onQueryChange={next => updateListLocation(next, 1)}
            page={displayPage}
            pageCount={pageCount}
            onPageChange={next => updateListLocation(query, next)}
            onFoodSelect={openFoodDetail}
            language={language}
            translated={translatedDishes}
          />
        )}
        {notice && <p role="status">{notice}</p>}
      </main>
      <BottomNavigation />
      <FloatingScrollButton />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)}
          isOpen={sidebarOpen}
          isLoggedIn={isLoggedIn}
          onClose={() => setSidebarOpen(false)}
          onMessage={setNotice}
        />
    </div>
  );
}



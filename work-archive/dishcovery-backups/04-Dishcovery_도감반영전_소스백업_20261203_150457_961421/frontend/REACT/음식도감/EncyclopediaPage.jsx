import { HanjiCard } from '../공통/HanjiControls.jsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import '../../CSS/음식도감/encyclopedia.css';
import { asFood, loadCatalogPage } from '../../JS/공통/backendApi.js';
import { translate, useLanguage } from '../공통/i18n/language.js';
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
import PhotoStackIcon from '../공통/PhotoStackIcon.jsx';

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

function EncyclopediaPagination({ page, pageCount, onChange, language }) {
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
    <nav className="encyclopedia-pagination" aria-label={translate('음식 목록 페이지', language)}>
      <PageTurnArrows direction="previous" page={page} pageCount={pageCount} onChange={onChange} />
      <form key="page-input" className="encyclopedia-page-jump" onSubmit={submitPage}>
        <input
          key="page-number"
          className="encyclopedia-page-input"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          enterKeyHint="go"
          aria-label={translate('페이지 번호 입력', language)}
          title={translate('숫자를 눌러 페이지 번호를 바꿀 수 있어요', language)}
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
  const [failedImage, setFailedImage] = useState(null);
  const image = typeof food.image === 'string' ? food.image.trim() : '';

  return (
    <button
      className="encyclopedia-dish-card"
      type="button"
      aria-label={name}
      onClick={event => {
        const photo = event.currentTarget.querySelector('img');
        onSelect(food, photo?.getAttribute('src') || '', Boolean(photo?.complete && photo.naturalWidth));
      }}
    >
      <span className="encyclopedia-dish-photo" aria-hidden="true">
        {image && failedImage !== image
          ? <FoodImage food={food} src={image} alt="" fallbackLabel="" loading="lazy" onUnavailable={() => setFailedImage(image)} />
          : <PhotoStackIcon />}
      </span>
      <strong>{name}</strong>
    </button>
  );
}

function DishList({ items, status, loading, page, pageCount, onPageChange, onFoodSelect, onBack, language, translated }) {
  const swipeHandlers = useSwipePagination(page, pageCount, onPageChange);

  return (
    <section className="encyclopedia-results" aria-label={translate('음식 목록', language)}>
      <div className="rice-heading-row">
        <h2 className="rice-heading">{translate('음식 목록', language)}</h2>
        <button className="encyclopedia-back-button" type="button" onClick={onBack}>
          <span aria-hidden="true">←</span>{translate('이전 화면으로 돌아가기', language)}
        </button>
      </div>
      <div className="encyclopedia-list-status" role="status">{status || translated.status}</div>
      <ul className="rice-list" aria-busy={loading} {...swipeHandlers}>
        {items.map(food => {
          const nameSource = language === 'ko' ? (food.nameKo || food.name)
            : (food.nameEn || food.nameKo || food.name);
          const name = language === 'ko' ? nameSource
            : language === 'en' && food.nameEn ? food.nameEn
              : translated.text(nameSource);
          return <li key={food.id} inert={loading}>
            <DishPhotoCard
              food={food}
              name={name}
              onSelect={onFoodSelect}
            />
          </li>;
        })}
      </ul>
      <EncyclopediaPagination page={page} pageCount={pageCount} onChange={onPageChange} language={language} />
    </section>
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
  const [failedRequest, setFailedRequest] = useState('');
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
  const showList = Boolean(category || query);
  const allCategories = isCategoryHome && Boolean(query);
  const requestedPage = Number(params.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const directSource = { rice: 'rice', noodles: 'noodles', soups: 'stew', meat: 'grill' }[category];
  const serverPaging = Boolean(directSource || allCategories);
  const key = category + ':' + query.trim();
  const language = useLanguage();
  const catalogMatches = catalog.key === key;
  const rows = catalog.rows;
  const newPageCount = getDishPageCount(serverPaging ? catalog.total : rows.length);
  const pageCount = catalogMatches ? newPageCount : 0;
  const currentPage = catalogMatches ? Math.min(page, Math.max(pageCount, 1)) : page;
  const requestPage = serverPaging ? currentPage : 1;
  const catalogReady = catalogMatches && catalog.serverPage === requestPage;
  const requestKey = JSON.stringify([key, requestPage]);
  const failed = failedRequest === requestKey;
  const loading = showList && !catalogReady && !failed;
  const displayPage = serverPaging && catalogMatches && !catalogReady ? catalog.serverPage : currentPage;
  const localPageStart = (currentPage - 1) * DISH_PAGE_SIZE;
  const localPageSize = shouldMergeFinalDishPage(rows.length) && currentPage === pageCount
    ? DISH_PAGE_SIZE + rows.length % DISH_PAGE_SIZE
    : DISH_PAGE_SIZE;
  const visibleRows = !showList || failed ? [] : !catalogMatches ? rows.slice(0, DISH_PAGE_SIZE)
    : serverPaging ? rows : rows.slice(localPageStart, localPageStart + localPageSize);
  const status = loading ? translate('음식 정보를 불러오는 중입니다.', language)
    : failed ? translate('음식 목록을 불러오지 못했어요.', language)
    : showList && !visibleRows.length ? translate(query ? '검색 결과가 없습니다.' : '등록된 음식 정보가 없습니다.', language) : '';
  const dishTranslationSources = language === 'ko' ? [] : visibleRows.flatMap(food => {
    return [language === 'en' && food.nameEn ? '' : (food.nameEn || food.nameKo || food.name)];
  });
  const translatedDishes = useTranslatedContent(dishTranslationSources, language !== 'ko');
  useEffect(() => {
    if (!dishList && !allCategories) return;
    let active = true;
    const source = { soups: 'stew', meat: 'grill', snacks: 'street', jeon: 'other',
      sides: 'other', desserts: 'other', drinks: 'other' }[category] || category;
    const sources = ['desserts', 'jeon', 'drinks'].includes(category) ? [source, 'street'] : [source];
    setFailedRequest('');
    const timer = window.setTimeout(() => {
      const request = serverPaging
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
      }).catch(() => { if (active) setFailedRequest(requestKey); });
    }, query ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [allCategories, category, directSource, dishList, key, location.key, query, requestKey, requestPage, serverPaging]);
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
    if (allCategories) {
      updateListLocation('', 1);
      return;
    }
    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) {
      navigate(-1);
      return;
    }

    navigate(category ? '/encyclopedia' : '/?return=home', { replace: true });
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
        <HanjiCard className={isCategoryHome ? 'encyclopedia-home-card' : 'encyclopedia-list'}>
          <h1 className="encyclopedia-panel-title">{translate(dishList?.title || '음식 도감', language)}</h1>
          {isCategoryHome ? (
            <form className="encyclopedia-search-form" role="search" onSubmit={event => {
              event.preventDefault();
              updateListLocation(String(new FormData(event.currentTarget).get('q') || '').trim(), 1);
            }}>
              <input key={query} className="rice-search" name="q" type="search" defaultValue={query} maxLength={100}
                aria-label={translate('음식 이름 검색하기', language)} placeholder={translate('음식 이름 검색하기', language)} />
              <button type="submit" className="encyclopedia-search-button">
                <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></svg>
                {translate('검색', language)}
              </button>
            </form>
          ) : (
            <input className="rice-search" type="search" value={query} maxLength={100}
              aria-label={translate('음식 이름 검색하기', language)} placeholder={translate('음식 이름 검색하기', language)}
              onChange={event => updateListLocation(event.target.value, 1)} />
          )}
          {!showList ? (
            <nav className="encyclopedia-home-grid" aria-label={translate('음식 도감 카테고리', language)}>
              {foodCategories.map(({ icon, name, route }) => (
                <Link key={route} to={'/encyclopedia/' + route} aria-label={translate(name, language)}>
                  <span className="encyclopedia-home-icon"><FoodCategoryIcon icon={icon} /></span>
                  <strong>{translate(name, language)}</strong>
                </Link>
              ))}
            </nav>
          ) : (
            <DishList
              items={visibleRows}
              status={status}
              loading={loading}
              page={displayPage}
              pageCount={pageCount}
              onPageChange={next => updateListLocation(query, next)}
              onFoodSelect={openFoodDetail}
              onBack={goBackToPreviousPage}
              language={language}
              translated={translatedDishes}
            />
          )}
        </HanjiCard>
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



import CommonDesignLayout from '../공통/CommonDesignLayout.jsx';
import { HanjiCard } from '../공통/HanjiControls.jsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import '../../CSS/음식도감/encyclopedia.css';
import { asFood, loadCatalogPage } from '../../JS/공통/backendApi.js';
import { translate, useLanguage } from '../공통/i18n/language.js';
import { useTranslatedContent } from '../공통/i18n/content.js';
import { dishLists, encyclopediaCategories } from '../../JS/음식 도감/foodCatalog.js';
import AppHeader from '../공통/AppHeader.jsx';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import { SharedNavigationSlot } from '../공통/BottomNavigation.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import CategorySlider from './CategorySlider.jsx';
import { useSwipePagination } from '../공통/useSwipePagination.js';
import PageTurnArrows from '../공통/PageTurnArrows.jsx';
import FoodImage, { prepareFoodPhoto } from '../공통/FoodImage.jsx';
import ricePhoto from '../../assets/food-category-photos/rice.png';
import noodlePhoto from '../../assets/food-category-photos/noodle.png';
import soupPhoto from '../../assets/food-category-photos/soup.png';
import meatPhoto from '../../assets/food-category-photos/meat.png';
import streetFoodPhoto from '../../assets/food-category-photos/street_food.png';
import sideDishPhoto from '../../assets/food-category-photos/side_dish.png';
import friedFoodPhoto from '../../assets/food-category-photos/fried_food.png';
import dessertPhoto from '../../assets/food-category-photos/dessert.png';
import drinkPhoto from '../../assets/food-category-photos/drink.png';

const DISH_PAGE_SIZE = 6;
const CATALOG_FETCH_SIZE = 20;
const foodCategoryPhotos = {
  rice: ricePhoto,
  noodles: noodlePhoto,
  soups: soupPhoto,
  meat: meatPhoto,
  snacks: streetFoodPhoto,
  sides: sideDishPhoto,
  jeon: friedFoodPhoto,
  desserts: dessertPhoto,
  drinks: drinkPhoto
};
let lastOpenedList;

function getDishPageCount(total) {
  const count = Math.ceil(total / DISH_PAGE_SIZE);
  const remainder = total % DISH_PAGE_SIZE;
  return total > DISH_PAGE_SIZE && remainder >= 1 && remainder <= 3 ? count - 1 : count;
}

function EncyclopediaCategoryCard({ name, route, language, photo = foodCategoryPhotos[route] }) {
  return (
    <Link to={'/encyclopedia/' + route} aria-label={`${translate(name, language)} ${translate('음식 목록', language)}`}>
      <img className="encyclopedia-home-photo" src={photo} alt="" aria-hidden="true" />
      <strong>{translate(name, language)}</strong>
    </Link>
  );
}

function shouldMergeFinalDishPage(total) {
  const remainder = total % DISH_PAGE_SIZE;
  return total > DISH_PAGE_SIZE && remainder >= 1 && remainder <= 3;
}

async function loadCatalogRows(source, query, signal) {
  const first = await loadCatalogPage(source, 1, query, CATALOG_FETCH_SIZE, { signal });
  const count = Math.ceil(first.total / CATALOG_FETCH_SIZE);
  const rest = await Promise.all(Array.from({ length: count - 1 }, (_, index) =>
    loadCatalogPage(source, index + 2, query, CATALOG_FETCH_SIZE, { signal })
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
    const parsedPage = Number(pageInput);
    const nextPage = pageInput.trim() && Number.isFinite(parsedPage)
      ? Math.min(pageCount, Math.max(1, Math.trunc(parsedPage)))
      : page;
    setPageInput(String(nextPage));
    if (nextPage !== page) onChange(nextPage);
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
          onChange={event => setPageInput(event.target.value.replace(/[^0-9]/g, ''))}
        />
        <span key="page-count" className="encyclopedia-page-count" aria-live="polite">/ {pageCount}</span>
        <button type="submit" className="page-jump-submit" aria-label="페이지 이동">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3.2 3.2L13 4.5" /></svg>
        </button>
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
      {image && !imageFailed && (
        <FoodImage food={food} src={image} fallbackLabel="" alt="" loading="lazy" onUnavailable={() => setImageFailed(true)} />
      )}
      <span className="rice-list-name"><strong>{name}</strong></span>
    </button>
  );
}

function EncyclopediaSearchInput({ query, onChange }) {
  const language = useLanguage();
  const [draft, setDraft] = useState(query);
  const [composing, setComposing] = useState(false);
  const commit = useRef(onChange);
  const submittedQuery = useRef(query);
  commit.current = onChange;

  useEffect(() => {
    if (submittedQuery.current === query) return;
    submittedQuery.current = query;
    setDraft(query);
  }, [query]);

  useEffect(() => {
    const next = draft.trim();
    if (composing || next === query) return;
    // 한글 조합이 끝난 뒤 검색어를 반영해 입력 중 화면 갱신을 줄입니다.
    const timer = window.setTimeout(() => {
      submittedQuery.current = next;
      commit.current(next);
    }, next ? 200 : 0);
    return () => window.clearTimeout(timer);
  }, [composing, draft, query]);

  function submitSearch(event) {
    event.preventDefault();
    const next = draft.trim();
    submittedQuery.current = next;
    commit.current(next);
    setDraft(next);
  }

  return <form className="encyclopedia-search-form" role="search" onSubmit={submitSearch}>
    <input className="rice-search" type="search" maxLength={100} spellCheck={false} autoCorrect="off" autoCapitalize="none" enterKeyHint="search"
      aria-label={translate('음식 이름 검색하기', language)} placeholder={translate('음식 이름 검색하기', language)}
      value={draft} onChange={event => setDraft(event.currentTarget.value)}
      onCompositionStart={() => setComposing(true)}
      onCompositionEnd={event => {
        setDraft(event.currentTarget.value);
        setComposing(false);
      }} />
    <button className="encyclopedia-search-submit" type="submit" aria-label={translate('검색', language)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="10.8" cy="10.8" r="6.3" />
        <path d="m15.5 15.5 4.2 4.2" />
      </svg>
    </button>
  </form>;
}

function EncyclopediaSearchHelp({ title, language }) {
  return <div className="heading-help-row encyclopedia-title-help">
    <h1>{translate(title, language)}</h1>
    <button type="button" className="heading-help-trigger"
      aria-label={translate('도감 검색 안내', language)} aria-describedby="encyclopediaSearchHelp">?</button>
    <span className="heading-help-tooltip" id="encyclopediaSearchHelp" role="tooltip">
      {translate('음식 이름을 입력하면 모든 카테고리에서 찾아요.', language)}
    </span>
  </div>;
}

function DishList({ category, title, items, status, query, onQueryChange, page, pageCount, onPageChange, onFoodSelect, language, translated, globalSearch = false }) {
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

  const Container = globalSearch ? 'section' : HanjiCard;
  return (
    <Container className={globalSearch ? 'encyclopedia-home-results' : 'encyclopedia-list'}>
      {!globalSearch && <>
        <EncyclopediaSearchHelp key="dish-title" title={title} language={language} />
      </>}
      {!globalSearch && <EncyclopediaSearchInput key={category} query={query} onChange={onQueryChange} />}
      <div key="dish-heading" className="rice-heading-row">
        <h2 className="rice-heading">{query ? '전체 검색 결과' : '음식 목록'}</h2>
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
        }) : !globalSearch && !query && !status && (
          <li key="dish-placeholder" className="rice-list-placeholder" aria-label="음식명 카드 틀">
            <button
              className="rice-list-link"
              type="button"
              aria-label="음식 상세 화면 틀 보기"
              onClick={() => onFoodSelect(null)}
            >
              <span><strong>{translate('음식명', language)}</strong></span>
            </button>
          </li>
        )}
      </ul>
      {translated.status && <p className="localized-content-status" role="status">{translated.status}</p>}
      {dishes.length === 0 && <p key="dish-empty-status" role="status">{status || (query ? '검색 결과가 없습니다.' : '등록된 음식 정보가 없습니다.')}</p>}
      {!status && <EncyclopediaPagination page={page} pageCount={pageCount} onChange={onPageChange} />}
    </Container>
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
  const query = params.get('q')?.trim() || '';
  const requestedPage = Number(params.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const directSource = query ? null : { rice: 'rice', noodles: 'noodles', soups: 'stew', meat: 'grill' }[category];
  const key = category + ':' + query;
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
    if (!dishList && !(isCategoryHome && query)) return;
    const controller = new AbortController();
    const { signal } = controller;
    const source = { soups: 'stew', meat: 'grill', snacks: 'street', jeon: 'other',
      sides: 'other', desserts: 'other', drinks: 'other' }[category] || category;
    const sources = ['desserts', 'jeon'].includes(category) ? [source, 'street'] : [source];
    if (restoredList?.catalog.key !== key || restoredList.catalog.serverPage !== requestPage) {
      setStatus('음식 정보를 불러오는 중입니다.');
    }
    const timer = window.setTimeout(() => {
      const request = query
        ? loadCatalogRows(null, query, signal).then(items => ({ rows: items.map(asFood), total: items.length, serverPage: 1 }))
        : directSource
        ? (async () => {
          const result = await loadCatalogPage(directSource, requestPage, '', DISH_PAGE_SIZE, { signal });
          const items = [...result.items];
          const finalPage = getDishPageCount(result.total);
          if (shouldMergeFinalDishPage(result.total) && requestPage === finalPage) {
            const remainder = await loadCatalogPage(directSource, requestPage + 1, '', DISH_PAGE_SIZE, { signal });
            items.push(...remainder.items);
          }
          return { rows: items.map(asFood), total: result.total, serverPage: requestPage };
        })()
        : Promise.all(sources.map(source => loadCatalogRows(source, '', signal))).then(sourceRows => {
          const foods = sourceRows.flat().map(asFood);
          const uniqueFoods = [...new Map(foods.map(food => [food.id, food])).values()]
            .filter(food => food.category === category);
          return { rows: uniqueFoods, total: uniqueFoods.length, serverPage: requestPage };
        });
      request.then(result => {
        if (signal.aborted) return;
        setCatalog({ key, ...result });
        setStatus('');
      }).catch(error => { if (!signal.aborted) setStatus(error.message); });
    }, 0);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [category, directSource, dishList, isCategoryHome, key, query, requestPage, restoredList]);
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
    navigate('/food-encyclopedia', {
      state: {
        food,
        catalogPhoto: photoReady ? photoSrc : '',
        returnTo: location.pathname + location.search,
        returnToCatalogList: true
      }
    });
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
    if (!isCategoryHome) navigate('/encyclopedia', { replace: true });
  }

  if (!dishList && !isCategoryHome) {
    return <Navigate to="/?return=home" replace />;
  }

  return (
    <CommonDesignLayout className={`app-shell is-light-menu encyclopedia-page has-sticky-header${isCategoryHome ? '' : ' has-category-slider'}`}>
      <AppHeader
        onBack={goBackToPreviousPage}
        showBack={!isCategoryHome}
        
      />
      {!isCategoryHome && <CategorySlider activeCategory={category} />}
      <main ref={mainRef}>
        {isCategoryHome ? (
          <HanjiCard className="encyclopedia-home-card">
            <EncyclopediaSearchHelp title="음식 도감" language={language} />
            <EncyclopediaSearchInput query={query} onChange={next => updateListLocation(next, 1)} />
            {query ? <DishList globalSearch category={category} items={visibleRows}
              status={status || (!catalogMatches ? '음식 정보를 불러오는 중입니다.' : '')}
              query={query} page={displayPage} pageCount={pageCount}
              onPageChange={next => updateListLocation(query, next)} onFoodSelect={openFoodDetail}
              language={language} translated={translatedDishes} /> :
            <nav className="encyclopedia-home-grid" aria-label="음식 도감 카테고리">
              {encyclopediaCategories.map(category => (
                <EncyclopediaCategoryCard key={category.route} {...category} language={language} />
              ))}
            </nav>}
          </HanjiCard>
        ) : (
          <DishList
            {...dishList}
            category={category}
            items={visibleRows}
            status={status || (!catalogMatches ? '음식 정보를 불러오는 중입니다.' : '')}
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
      <SharedNavigationSlot />
      <FloatingScrollButton />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)}
          isOpen={sidebarOpen}
          isLoggedIn={isLoggedIn}
          onClose={() => setSidebarOpen(false)}
          onMessage={setNotice}
        />
    </CommonDesignLayout>
  );
}



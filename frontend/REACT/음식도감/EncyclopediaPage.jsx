import { HanjiCard } from '../공통/HanjiControls.jsx';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import '../../CSS/음식도감/encyclopedia.css';
import { asFood, imageUrl, loadCatalogPage } from '../../JS/공통/backendApi.js';
import { translate, useLanguage } from '../공통/i18n/language.js';
import { useTranslatedContent } from '../공통/i18n/content.js';
import { dishLists, foodCategories, getFoodCategoryLabel } from '../../JS/음식 도감/foodCatalog.js';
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

function shouldMergeFinalDishPage(total) {
  const remainder = total % DISH_PAGE_SIZE;
  return total > DISH_PAGE_SIZE && remainder >= 1 && remainder <= 3;
}

function asCatalogFood(row) {
  return { ...asFood(row), catalogCutout: imageUrl(row.catalog_cutout_url) };
}

async function loadCatalogRows(source, query, signal) {
  const options = { signal, includeCatalogCutouts: true };
  const first = await loadCatalogPage(source, 1, query, CATALOG_FETCH_SIZE, options);
  signal.throwIfAborted();
  const count = Math.ceil(first.total / CATALOG_FETCH_SIZE);
  const rest = await Promise.all(Array.from({ length: count - 1 }, (_, index) =>
    loadCatalogPage(source, index + 2, query, CATALOG_FETCH_SIZE, options)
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
  const image = food.catalogCutout || food.image;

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

function DishList({ listKey, items, status, loading, page, pageCount, onPageChange, onFoodSelect, language, translated }) {
  const swipeHandlers = useSwipePagination(page, pageCount, onPageChange);
  const listRef = useRef(null);
  const [lastPage, setLastPage] = useState(null);
  const adjacentPage = lastPage?.key === listKey && Math.abs(lastPage.page - page) === 1;
  const preparingPage = adjacentPage && !loading && items.length > 0
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useLayoutEffect(() => {
    if (lastPage && lastPage.key !== listKey && (loading || !items.length)) {
      setLastPage(null);
      return;
    }
    if (loading || preparingPage || !items.length) return;
    setLastPage(previous => previous?.key === listKey && previous.page === page && previous.items === items
      ? previous : { key: listKey, page, items });
  }, [items, lastPage, listKey, loading, page, preparingPage]);

  useEffect(() => {
    if (!preparingPage) return;
    let active = true;
    // 다음 사진이 준비되는 동안 같은 목록 요소에 기존 카드를 유지합니다.
    Promise.all(items.map(food => prepareFoodPhoto(food.catalogCutout || food.image))).then(() => {
      if (!active) return;
      setLastPage({ key: listKey, page, items, offset: page > lastPage.page ? 12 : -12 });
    });
    return () => { active = false; };
  }, [items, lastPage, listKey, page, preparingPage]);

  useLayoutEffect(() => {
    if (lastPage?.key !== listKey || lastPage.page !== page || !lastPage.offset) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const slide = listRef.current?.animate?.(
      [{ transform: `translateX(${lastPage.offset}px)` }, { transform: 'translateX(0)' }],
      { duration: 200, easing: 'ease-out' }
    );
    return () => slide?.cancel();
  }, [lastPage, listKey, page]);

  return (
    <section className="encyclopedia-results" aria-label={translate('음식 목록', language)}>
      <div className="rice-heading-row">
        <h2 className="rice-heading">{translate('음식 목록', language)}</h2>
      </div>
      <div className="encyclopedia-list-status" role="status">
        {status || (preparingPage ? translate('음식 정보를 불러오는 중입니다.', language) : translated.status)}
      </div>
      <ul ref={listRef} className="rice-list" aria-busy={loading || preparingPage} {...swipeHandlers}>
        {(preparingPage ? lastPage.items : items).map(food => {
          const nameSource = language === 'ko' ? (food.nameKo || food.name)
            : (food.nameEn || food.nameKo || food.name);
          const name = language === 'ko' ? nameSource
            : language === 'en' && food.nameEn ? food.nameEn
              : translated.text(nameSource);
          return <li key={food.id} inert={loading || preparingPage}>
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
  const [categoryDraft, setCategoryDraft] = useState(() => ({ category, query, value: query }));
  const composingSearch = useRef(null);
  const categoryInput = categoryDraft.category === category && categoryDraft.query === query
    ? categoryDraft.value : query;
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
  const visibleRows = useMemo(() => {
    if (!showList || failed) return [];
    if (!catalogMatches) return rows.slice(0, DISH_PAGE_SIZE);
    return serverPaging ? rows : rows.slice(localPageStart, localPageStart + localPageSize);
  }, [catalogMatches, failed, localPageSize, localPageStart, rows, serverPaging, showList]);
  const status = loading ? translate('음식 정보를 불러오는 중입니다.', language)
    : failed ? translate('음식 목록을 불러오지 못했어요.', language)
    : showList && !visibleRows.length ? translate(query ? '검색 결과가 없습니다.' : '등록된 음식 정보가 없습니다.', language) : '';
  const dishTranslationSources = language === 'ko' ? [] : visibleRows.flatMap(food => {
    return [language === 'en' && food.nameEn ? '' : (food.nameEn || food.nameKo || food.name)];
  });
  const translatedDishes = useTranslatedContent(dishTranslationSources, language !== 'ko');
  useEffect(() => {
    if (!dishList && !allCategories) return;
    const controller = new AbortController();
    const { signal } = controller;
    const options = { signal, includeCatalogCutouts: true };
    const source = { soups: 'stew', meat: 'grill', snacks: 'street', jeon: 'other',
      sides: 'other', desserts: 'other', drinks: 'other' }[category] || category;
    const sources = ['desserts', 'jeon', 'drinks'].includes(category) ? [source, 'street'] : [source];
    setFailedRequest('');
    const timer = window.setTimeout(() => {
      const request = serverPaging
        ? (async () => {
          const result = await loadCatalogPage(directSource, requestPage, query.trim(), DISH_PAGE_SIZE, options);
          signal.throwIfAborted();
          const items = [...result.items];
          const finalPage = getDishPageCount(result.total);
          if (shouldMergeFinalDishPage(result.total) && requestPage === finalPage) {
            const remainder = await loadCatalogPage(directSource, requestPage + 1, query.trim(), DISH_PAGE_SIZE, options);
            items.push(...remainder.items);
          }
          return { rows: items.map(asCatalogFood), total: result.total, serverPage: requestPage };
        })()
        : Promise.all(sources.map(source => loadCatalogRows(source, query.trim(), signal))).then(sourceRows => {
          const foods = sourceRows.flat().map(asCatalogFood);
          const uniqueFoods = [...new Map(foods.map(food => [food.id, food])).values()]
            .filter(food => food.category === category);
          return { rows: uniqueFoods, total: uniqueFoods.length, serverPage: requestPage };
        });
      request.then(result => {
        if (signal.aborted) return;
        setCatalog({ key, ...result });
      }).catch(() => { if (!signal.aborted) setFailedRequest(requestKey); });
    }, query ? 250 : 0);
    return () => { controller.abort(); window.clearTimeout(timer); };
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
    if (nextParams.toString() === params.toString()) return;
    setParams(nextParams, { replace: true });
  }

  function finishCategoryComposition(event) {
    composingSearch.current = null;
    const value = event.currentTarget.value;
    setCategoryDraft({ category, query, value });
    updateListLocation(value, 1);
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
        backLabel={showList ? translate('뒤로 가기', language) : undefined}
      />
      {!isCategoryHome && <CategorySlider activeCategory={category} />}
      <main ref={mainRef} className={showList ? 'encyclopedia-catalog-list-main' : undefined}>
        <HanjiCard className={isCategoryHome ? 'encyclopedia-home-card' : 'encyclopedia-list'}>
          <h1 className="encyclopedia-panel-title">{dishList ? getFoodCategoryLabel(category, language) : translate('음식 도감', language)}</h1>
          {isCategoryHome ? (
            <form className="encyclopedia-search-form" role="search" onSubmit={event => {
              event.preventDefault();
              if (composingSearch.current?.category === category) return;
              updateListLocation(String(new FormData(event.currentTarget).get('q') || '').trim(), 1);
            }}>
              <input key={query} className="rice-search" name="q" type="search" defaultValue={query} maxLength={100}
                aria-label={translate('음식 이름 검색하기', language)} aria-describedby="encyclopediaSearchScope"
                placeholder={translate('음식 이름 검색하기', language)}
                onCompositionStart={() => { composingSearch.current = { category }; }}
                onCompositionEnd={() => { composingSearch.current = null; }} />
              <button type="submit" className="encyclopedia-search-button">
                <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></svg>
                {translate('검색', language)}
              </button>
            </form>
          ) : (
            <form className="encyclopedia-search-form encyclopedia-category-search" role="search" onSubmit={event => {
              event.preventDefault();
              if (composingSearch.current?.category === category) return;
              updateListLocation(categoryInput.trim(), 1);
            }}>
              <input className="rice-search" type="search" value={categoryInput} maxLength={100}
                aria-label={translate('음식 이름 검색하기', language)} aria-describedby="encyclopediaSearchScope"
                placeholder={translate('음식 이름 검색하기', language)}
                onCompositionStart={() => { composingSearch.current = { category }; }}
                onCompositionEnd={finishCategoryComposition}
                onChange={event => {
                  const value = event.currentTarget.value;
                  setCategoryDraft({ category, query, value });
                  if (composingSearch.current?.category !== category && !event.nativeEvent.isComposing) {
                    updateListLocation(value, 1);
                  }
                }} />
              <button type="submit" className="encyclopedia-search-button" aria-label={translate('검색', language)}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></svg>
              </button>
            </form>
          )}
          <p className="encyclopedia-search-scope" id="encyclopediaSearchScope">
            {translate(isCategoryHome ? '전체 음식에서 검색해요.' : '현재 카테고리에서 검색해요.', language)}
          </p>
          {!showList ? (
            <nav className="encyclopedia-home-grid" aria-label={translate('음식 도감 카테고리', language)}>
              {foodCategories.map(({ route }) => (
                <Link key={route} to={'/encyclopedia/' + route}>
                  <span className="encyclopedia-home-icon"><FoodCategoryIcon icon={foodCategoryPhotos[route]} /></span>
                  <strong>{getFoodCategoryLabel(route, language)}</strong>
                </Link>
              ))}
            </nav>
          ) : (
            <DishList
              listKey={key}
              items={visibleRows}
              status={status}
              loading={loading}
              page={displayPage}
              pageCount={pageCount}
              onPageChange={next => updateListLocation(query, next)}
              onFoodSelect={openFoodDetail}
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



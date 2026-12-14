import { recipeUnitLabel } from '../공통/i18n/recipeUnits.js';
import { useTranslatedContent } from '../공통/i18n/content.js';
import { useLanguage, translate } from '../공통/i18n/language.js';
import { api, localized } from '../../JS/공통/backendApi.js';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import { useEffect, useState } from 'react';
import { useSwipePagination } from '../공통/useSwipePagination.js';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import AppSelect from '../공통/AppSelect.jsx';
import AppHeader from '../공통/AppHeader.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import '../../CSS/편의점/store-combo.css';

const recipeCategories = [
  ['meals', '식사'],
  ['snacks', '간식'],
  ['drinks', '음료']
];
const RECIPE_PAGE_SIZE = 5;
const PRODUCT_PAGE_SIZE = 9;

function getRecipePageCount(total) {
  const count = Math.ceil(total / RECIPE_PAGE_SIZE);
  return total > 1 && total % RECIPE_PAGE_SIZE === 1 ? count - 1 : count;
}

function getProductPageCount(total) {
  const count = Math.ceil(total / PRODUCT_PAGE_SIZE);
  const remainder = total % PRODUCT_PAGE_SIZE;
  return Math.max(1, count - (count > 1 && remainder > 0 && remainder <= 2 ? 1 : 0));
}

function hasSingleFinalRecipe(total) {
  return total > 1 && total % RECIPE_PAGE_SIZE === 1;
}

function ComboRecipe({ recipe }) {
  const language = useLanguage();
  const [open, setOpen] = useState(false);
  const name = localized(recipe.name, recipe.name_en);
  const description = localized(recipe.description, recipe.description_en);
  const steps = localized(recipe.steps, recipe.steps_en) || [];
  const caution = localized(recipe.caution, recipe.caution_en);
  const ingredients = recipe.items.map(item => localized(item.name, item.name_en));
  const recipePhoto = recipe.photos?.[0]?.url || recipe.photos?.[0] || '';
  const stepTexts = steps.map(step => typeof step === 'object' ? (step.text || step.description || '') : step);
  const translated = useTranslatedContent([name, ...(open ? [description, ...ingredients, ...stepTexts, caution] : [])]);
  return <details className="panel challenge-card-main store-combo-recipe" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{translated.text(name)}</summary>
    {recipePhoto && <div className="store-combo-photo"><img src={recipePhoto} alt={translated.text(name)} loading="lazy" /></div>}
    {translated.status && <p role="status">{translated.status}</p>}
    <p>{translated.text(description)}</p>
    <ul className="store-ingredient-list">{recipe.items.map((item, index) => {
      const itemPhoto = item.photos?.[0]?.url || item.photos?.[0] || '';
      return <li className="store-ingredient-item" key={item.product_id + ':' + index}>
        <span className="store-ingredient-photo" aria-hidden="true">
          {itemPhoto ? <img src={itemPhoto} alt="" loading="lazy" /> : <span>상품 사진</span>}
        </span>
        <span className="store-ingredient-copy">
          <b>{translated.text(ingredients[index])}</b>
          <small>{item.quantity || ''} {recipeUnitLabel(item.quantity_unit, item.quantity, language)}</small>
        </span>
      </li>;
    })}</ul>
    <ol className="store-step-list">{steps.map((step, index) => {
      const stepText = typeof step === 'object' ? (step.text || step.description || '') : step;
      const stepPhoto = typeof step === 'object' ? (step.image || step.photo || step.image_url || '') : '';
      const fallbackPhoto = stepPhoto || recipe.items[index]?.photos?.[0]?.url || recipe.items[index]?.photos?.[0] || recipePhoto;
      return <li className="store-step-item" key={index}>
        <span className="store-step-photo" aria-hidden="true">
          {fallbackPhoto ? <img src={fallbackPhoto} alt="" loading="lazy" /> : <span>{String(index + 1).padStart(2, '0')}</span>}
        </span>
        <span className="store-step-copy">{translated.text(stepText)}</span>
      </li>;
    })}</ol>
    {caution && <p>{translated.text(caution)}</p>}
  </details>;
}

function ComboRecipes({ recipes, empty }) {
  if (!recipes.length) return <div className="panel store-empty-state challenge-card-main" role="status"><span aria-hidden="true">▤</span><p>{empty}</p></div>;
  return recipes.map(recipe => <ComboRecipe key={recipe.combination_id} recipe={recipe} />);
}

export default function StoreComboPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const [params, setParams] = useSearchParams();
  const [photo, setPhoto] = useState(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [catalog, setCatalog] = useState([]);
  const [category, setCategory] = useState('');
  const [showAllRecipes, setShowAllRecipes] = useState(false);
  const [recipePage, setRecipePage] = useState(1);
  const [recipePageInput, setRecipePageInput] = useState('1');
  const [products, setProducts] = useState([]);
  const [productCategory, setProductCategory] = useState('');
  const [productPage, setProductPage] = useState(1);
  const [productPageInput, setProductPageInput] = useState('1');
  const [candidates, setCandidates] = useState([]);
  const [product, setProduct] = useState('');
  const [recipes, setRecipes] = useState([]);
  const [recipesLoading, setRecipesLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isPhotoStep = params.get('step') === 'photo';
  const selectedProduct = [...products, ...candidates].find(item => String(item.product_id) === product);
  const productTranslations = useTranslatedContent([
    ...candidates.map(item => localized(item.name, item.name_en)),
    '상품을 선택하면 조합 결과가 여기에 표시됩니다.'
  ], isPhotoStep);
  const visibleProducts = products.filter(item => !productCategory
    || item.category === productCategory);
  const productPageCount = getProductPageCount(visibleProducts.length);
  const currentProductPage = Math.min(productPage, productPageCount);
  useEffect(() => {
    setProductPageInput(String(currentProductPage));
  }, [currentProductPage, productPageCount]);
  const productSwipeHandlers = useSwipePagination(currentProductPage, productPageCount, setProductPage);
  const productHasSmallFinalPage = Math.ceil(visibleProducts.length / PRODUCT_PAGE_SIZE) > productPageCount;
  const productPageEnd = productHasSmallFinalPage && currentProductPage === productPageCount
    ? visibleProducts.length
    : currentProductPage * PRODUCT_PAGE_SIZE;
  const visibleProductPage = visibleProducts.slice((currentProductPage - 1) * PRODUCT_PAGE_SIZE, productPageEnd);
  const featuredRecipes = recipeCategories.flatMap(([type]) => {
    const recipe = catalog.find(item => item.category === type);
    return recipe ? [recipe] : [];
  });
  const filteredRecipes = showAllRecipes
    ? catalog.filter(item => !category || item.category === category)
    : featuredRecipes.length ? featuredRecipes : catalog.slice(0, 3);
  const recipePageCount = Math.max(1, getRecipePageCount(filteredRecipes.length));
  const currentRecipePage = Math.min(recipePage, recipePageCount);
  const recipeSwipeHandlers = useSwipePagination(currentRecipePage, recipePageCount, page => {
    setRecipePage(page);
    setRecipePageInput(String(page));
  });
  const visibleRecipeCount = hasSingleFinalRecipe(filteredRecipes.length) && currentRecipePage === recipePageCount
    ? RECIPE_PAGE_SIZE + 1
    : RECIPE_PAGE_SIZE;
  const visibleRecipes = showAllRecipes
    ? filteredRecipes.slice((currentRecipePage - 1) * RECIPE_PAGE_SIZE, (currentRecipePage - 1) * RECIPE_PAGE_SIZE + visibleRecipeCount)
    : filteredRecipes;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [params]);

  useEffect(() => {
    if (!photo) {
      setPhotoUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    const controller = new AbortController();
    api('/combinations', { signal: controller.signal }).then(setCatalog).catch(error => {
      if (!controller.signal.aborted) setNotice(error.message);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!isPhotoStep || products.length) return;
    const controller = new AbortController();
    api('/convenience/products?brand=all', { signal: controller.signal }).then(setProducts).catch(error => {
      if (!controller.signal.aborted) setNotice(error.message);
    });
    return () => controller.abort();
  }, [isPhotoStep, products.length]);

  useEffect(() => {
    if (!photo || !isPhotoStep) return;
    let active = true;
    const body = new FormData();
    body.append('image_file', photo);
    body.append('brand', 'all');
    body.append('source', 'database');
    setBusy(true);
    api('/convenience/search', { method: 'POST', body }).then(result => {
      if (active) { setCandidates(result.candidates); setNotice(result.notice); }
    }).catch(error => { if (active) setNotice(error.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [photo, isPhotoStep]);

  useEffect(() => {
    setRecipes([]);
    setRecipesLoading(Boolean(product));
    if (!product) return;
    let active = true;
    api('/combinations?product_id=' + product).then(items => {
      if (active) setRecipes(items);
    }).catch(error => { if (active) setNotice(error.message); })
      .finally(() => { if (active) setRecipesLoading(false); });
    return () => { active = false; };
  }, [product]);

  function selectPhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice('이미지 파일을 선택해 주세요.');
      return;
    }
    setNotice('');
    setCandidates([]);
    setProduct('');
    setPhoto(file);
  }

  function openPhotoStep() {
    setPhoto(null);
    setCandidates([]);
    setProduct('');
    setBusy(false);
    setNotice('');
    setParams({ step: 'photo' }, { state: { fromStoreOverview: true } });
  }

  function goBack() {
    if (!isPhotoStep) {
      navigate('/?return=home');
    } else if (location.state?.fromStoreOverview) {
      navigate(-1);
    } else {
      setParams({}, { replace: true });
    }
  }

  return (
    <div className="app-shell challenge-page store-combo-screen store-combo-detail">
      <AppHeader
        onBack={goBack}
        onProfileClick={() => setSidebarOpen(open => !open)}
        brandLabel="K-Food Lens"
        showCategoryMenu={false}
      />

      <main className={isPhotoStep ? 'store-photo-main challenge-capture' : 'store-detail-main challenge-empty'}>
        {isPhotoStep ? (
          <section className="store-photo-step">
            <h1>사진으로 제품 확인하기</h1>
            <div className="store-combo-panel store-photo-frame">
              <div className="store-combo-photo">
                {photoUrl ? <img src={photoUrl} alt="선택한 상품 사진" /> : (
                  <div className="store-photo-placeholder">
                    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M3 17l5-5 4 4 4-4 5 5M18 2v6m-3-3h6" />
                      <circle cx="8" cy="8" r="1" />
                    </svg>
                    <span>상품명과 포장이 잘 보이도록 촬영해 주세요.</span>
                  </div>
                )}
              </div>
            </div>
            <div className="store-photo-actions">
              <label className="store-combo-action store-photo-upload">
                <span><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="15" cy="8" r="1"/><path d="m3 16 5-5 10 10"/></svg> 사진 업로드</span>
                <input type="file" accept="image/*" onChange={selectPhoto} />
              </label>
              <label className="store-combo-action store-photo-capture">
                <span><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M3 7h5l2-3h4l2 3h5v13H3z"/><circle cx="12" cy="13" r="3"/></svg> 사진 촬영</span>
                <input type="file" accept="image/*" capture="environment" onChange={selectPhoto} />
              </label>
            </div>
            {busy && <p role="status">사진을 확인하고 있어요.</p>}
            {candidates.length > 0 && <div className="store-product-matches" role="group" aria-label={translate('사진 검색 결과', language)}>
              {candidates.map(item => {
                const itemPhoto = item.photos?.[0]?.url || item.photos?.[0] || '';
                const itemName = productTranslations.text(localized(item.name, item.name_en));
                return <button className="store-product-option store-product-match" key={item.product_id} type="button"
                  aria-label={itemName} title={itemName}
                  aria-pressed={String(item.product_id) === product} onClick={() => setProduct(String(item.product_id))}>
                  {itemPhoto ? <img src={itemPhoto} alt="" loading="lazy" /> : <span aria-hidden="true">▧</span>}
                </button>;
              })}
            </div>}
            <section className="store-product-picker" aria-label={translate('상품 직접 선택', language)} {...productSwipeHandlers}>
              <h2>{translate('상품 직접 선택', language)}</h2>
              <div className="store-product-category">
                <AppSelect aria-label={translate('카테고리', language)} value={productCategory}
                  onChange={event => {
                    setProductCategory(event.target.value);
                    setProductPage(1);
                    setProduct('');
                  }}
                  options={[
                    { value: '', label: translate('전체', language) },
                    ...recipeCategories.map(([type, label]) => ({ value: type, label: translate(label, language) }))
                  ]} />
              </div>
              <div className="store-product-grid" role="group" aria-label={translate('상품 선택', language)}>
                {visibleProductPage.map(item => {
                  const itemPhoto = item.photos?.[0]?.url || item.photos?.[0] || '';
                  const itemName = localized(item.name, item.name_en);
                  const selected = String(item.product_id) === product;
                  return <button className="store-product-option" key={item.product_id} type="button"
                    aria-label={itemName} title={itemName} aria-pressed={selected}
                    onClick={() => setProduct(String(item.product_id))}>
                    {itemPhoto ? <img src={itemPhoto} alt="" loading="lazy" /> : <span aria-hidden="true">▧</span>}
                  </button>;
                })}
              </div>
              {productPageCount > 1 && <nav className="store-product-pagination" aria-label={translate('상품 사진 페이지', language)}>
                <button type="button" aria-label={translate('이전 상품 페이지', language)} disabled={currentProductPage === 1}
                  onClick={() => setProductPage(page => Math.max(1, page - 1))}>←</button>
                <form onSubmit={event => {
                  event.preventDefault();
                  const nextPage = Number(productPageInput);
                  if (Number.isInteger(nextPage) && nextPage >= 1 && nextPage <= productPageCount) {
                    setProductPage(nextPage);
                    setProductPageInput(String(nextPage));
                  } else {
                    setProductPageInput(String(currentProductPage));
                  }
                }}>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    enterKeyHint="go"
                    aria-label={`이동할 상품 페이지, 전체 ${productPageCount}페이지`}
                    value={productPageInput}
                    onChange={event => setProductPageInput(event.target.value.replace(/[^0-9]/g, ''))}
                  />
                  <span>/ {productPageCount}</span>
                </form>
                <button type="button" aria-label={translate('다음 상품 페이지', language)} disabled={currentProductPage === productPageCount}
                  onClick={() => setProductPage(page => Math.min(productPageCount, page + 1))}>→</button>
              </nav>}
            </section>
            <section className="store-selected-product-results" aria-label={translate('선택한 상품의 조합', language)}>
              <h2>{productTranslations.text('조합 결과')}</h2>
              <div className="store-product-combo-results" aria-live="polite" aria-busy={recipesLoading}>
                {!selectedProduct
                  ? <div className="panel store-empty-state challenge-card-main" role="status">
                    <p>{productTranslations.text('상품을 선택하면 조합 결과가 여기에 표시됩니다.')}</p>
                  </div>
                  : recipesLoading ? <p role="status">{translate('조합을 불러오는 중이에요.', language)}</p>
                    : <ComboRecipes recipes={recipes} empty="이 상품의 등록된 꿀조합이 없습니다." />}
              </div>
            </section>
            {notice && <p role="status">{notice}</p>}
          </section>
        ) : (
          <div className="store-overview challenge-overview-sheet">
            <header className="store-page-heading challenge-intro">
              <h1>편의점 꿀조합</h1>
            </header>
            <section className="panel store-overview-search challenge-card-main">
              <div className="store-section-heading">
                <span className="store-section-icon" aria-hidden="true">▧</span>
                <div><h2>내 상품으로 찾기</h2><p>상품 포장 사진을 등록해 확인해 보세요.</p></div>
              </div>
            </section>
            <div className="store-overview-actions">
              <button className="button button-red store-photo-open" type="button" onClick={openPhotoStep}>
                상품 사진 등록하기 <span aria-hidden="true">→</span>
              </button>
            </div>
            <section className="store-recommendations store-recommendations-all" aria-label={showAllRecipes ? '전체 레시피' : '추천 꿀조합'} {...recipeSwipeHandlers}>
              <div className="store-overview-heading">
                <button className="button button-outline store-mode-toggle" type="button"
                  aria-expanded={showAllRecipes}
                  aria-label={showAllRecipes ? '전체 레시피' : '추천 꿀조합'}
                  onClick={() => { setShowAllRecipes(open => !open); setRecipePage(1); setRecipePageInput('1'); }}>
                  {showAllRecipes ? '전체' : '추천'}
                </button>
              </div>
              {showAllRecipes && <div className="store-recipe-filter">
                <AppSelect aria-label="카테고리" value={category} onChange={event => { setCategory(event.target.value); setRecipePage(1); setRecipePageInput('1'); }} options={[
                  { value: '', label: translate('전체', language) },
                  ...recipeCategories.filter(([type]) => catalog.some(recipe => recipe.category === type))
                    .map(([type, ko]) => ({ value: type, label: translate(ko, language) }))
                ]} />
              </div>}
              <ComboRecipes key={`${showAllRecipes ? 'all' : 'featured'}:${category}:${recipePage}`} recipes={visibleRecipes} empty="등록된 꿀조합 정보가 없습니다." />
              {showAllRecipes && recipePageCount > 1 && <nav className="store-recipe-pagination" aria-label="레시피 페이지">
                <button type="button" aria-label="이전 조합 페이지" disabled={recipePage === 1} onClick={() => setRecipePage(page => { const next = page - 1; setRecipePageInput(String(next)); return next; })}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7" /></svg>
                </button>
                <form onSubmit={event => {
                  event.preventDefault();
                  const next = Number(recipePageInput);
                  if (Number.isInteger(next) && next >= 1 && next <= recipePageCount) {
                    setRecipePage(next);
                    setRecipePageInput(String(next));
                  }
                }}>
                  <input
                    type="number"
                    min="1"
                    max={recipePageCount}
                    step="1"
                    inputMode="numeric"
                    aria-label={`이동할 레시피 페이지, 전체 ${recipePageCount}페이지`}
                    value={recipePageInput}
                    onChange={event => setRecipePageInput(event.target.value)}
                  />
                  <span>/ {recipePageCount}</span>
                </form>
                <button type="button" aria-label="다음 조합 페이지" disabled={recipePage === recipePageCount} onClick={() => setRecipePage(page => { const next = page + 1; setRecipePageInput(String(next)); return next; })}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-7-7 7 7-7 7" /></svg>
                </button>
              </nav>}
            </section>
          </div>
        )}
      </main>

      <BottomNavigation />
      <FloatingScrollButton />

      <ProfileSidebar
          isOpen={sidebarOpen}
          isLoggedIn={sessionStorage.getItem('kfoodLoggedIn') === 'true'}
          onClose={() => setSidebarOpen(false)}
          onMessage={setNotice}
        />
      {notice && !isPhotoStep && <div className="toast show" role="status">{notice}</div>}
    </div>
  );
}

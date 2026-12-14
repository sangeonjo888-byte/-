import { useTranslatedContent } from '../공통/i18n/content.js';
import { useLanguage, translate } from '../공통/i18n/language.js';
import { api, localized } from '../../JS/공통/backendApi.js';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useSwipePagination } from '../공통/useSwipePagination.js';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import AppHeader from '../공통/AppHeader.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import '../../CSS/편의점/store-combo.css';

const recipeCategories = [
  ['meals', '식사'],
  ['snacks', '간식'],
  ['drinks', '음료']
];
const RECIPE_PAGE_SIZE = 5;
const RECOMMENDATION_SWITCH_MS = 280;

function getRecipePageCount(total) {
  const count = Math.ceil(total / RECIPE_PAGE_SIZE);
  return total > 1 && total % RECIPE_PAGE_SIZE === 1 ? count - 1 : count;
}

function hasSingleFinalRecipe(total) {
  return total > 1 && total % RECIPE_PAGE_SIZE === 1;
}

function normalizedRecipeText(value) {
  return String(value || '').toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
}

function productPhoto(item) {
  return item?.photos?.[0]?.url || item?.photos?.[0] || '';
}

function recipeStepAction(stepText) {
  const text = String(stepText || '').toLocaleLowerCase();
  if (/끓|데우|전자레인지|가열|boil|heat|microwave|沸|温め|加熱|煮|加热|đun|nấu|ต้ม|อุ่น|rebus|panaskan/u.test(text)) return 'heat';
  if (/붓|따르|넣|담|pour|add|เติม|注|倒|加入|加え|入れ/u.test(text)) return 'pour';
  return 'mix';
}

function RecipeProcessIllustration({ action }) {
  return <svg className="store-step-illustration" viewBox="0 0 360 200" aria-hidden="true" focusable="false">
    <rect width="360" height="200" rx="14" fill="#F2E6D2" />
    <path d="M28 160H332" stroke="#C5AD8C" strokeWidth="3" strokeLinecap="round" />
    {action === 'heat' ? <>
      <path d="M145 52c-12-15 10-18 0-34m34 34c-12-15 10-18 0-34m34 34c-12-15 10-18 0-34" fill="none" stroke="#89543B" strokeWidth="4" strokeLinecap="round" opacity=".7" />
      <rect x="97" y="74" width="166" height="69" rx="18" fill="#F8F1E5" stroke="#89543B" strokeWidth="5" />
      <path d="M97 91H76a13 13 0 0 0 0 26h21m166-26h21a13 13 0 0 1 0 26h-21" fill="none" stroke="#89543B" strokeWidth="6" strokeLinecap="round" />
      <path d="M116 107c22-18 42 18 64 0s42 18 64 0" fill="none" stroke="#D39A56" strokeWidth="8" strokeLinecap="round" />
      <path d="M125 160h110" stroke="#705943" strokeWidth="8" strokeLinecap="round" />
    </> : <>
      <path d="M81 109c8 44 44 66 99 66s91-22 99-66" fill="#F8F1E5" stroke="#89543B" strokeWidth="6" strokeLinejoin="round" />
      <ellipse cx="180" cy="109" rx="99" ry="27" fill="#E4D2B6" stroke="#89543B" strokeWidth="6" />
      <path d="M103 111c25-19 48 19 76 0s51 19 78 0" fill="none" stroke="#D39A56" strokeWidth="8" strokeLinecap="round" />
      <circle cx="139" cy="102" r="6" fill="#7F8D62" /><circle cx="206" cy="117" r="6" fill="#7F8D62" />
      {action === 'pour' ? <>
        <path d="M77 30h67v37c0 13-12 24-33 24S77 80 77 67V30Z" fill="#F8F1E5" stroke="#89543B" strokeWidth="5" />
        <path d="M144 41h16a15 15 0 0 1 0 30h-17" fill="none" stroke="#89543B" strokeWidth="5" />
        <path d="M112 92c-4 10-6 15-6 22m17-22c3 9 4 15 3 21" stroke="#D39A56" strokeWidth="5" strokeLinecap="round" />
      </> : <>
        <path d="M244 43l-50 60" stroke="#705943" strokeWidth="9" strokeLinecap="round" />
        <ellipse cx="187" cy="111" rx="14" ry="9" transform="rotate(-35 187 111)" fill="#C5AD8C" stroke="#705943" strokeWidth="4" />
        <path d="M223 84c17 14 20 31 9 44" fill="none" stroke="#89543B" strokeWidth="4" strokeLinecap="round" />
        <path d="m230 127 5 4 7-2" fill="none" stroke="#89543B" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </>}
    </>}
  </svg>;
}

function ComboRecipe({ recipe }) {
  const language = useLanguage();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('products');
  const tabBaseId = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const name = localized(recipe.name, recipe.name_en);
  const description = localized(recipe.description, recipe.description_en);
  const steps = localized(recipe.steps, recipe.steps_en) || [];
  const ingredients = recipe.items.map(item => localized(item.name, item.name_en));
  const recipePhoto = recipe.photos?.[0]?.url || recipe.photos?.[0] || '';
  const stepTexts = steps.map(step => typeof step === 'object' ? (step.text || step.description || '') : step);
  const translated = useTranslatedContent([name, ...(open
    ? [description, ...ingredients, ...stepTexts]
    : [])]);
  return <details className="panel challenge-card-main store-combo-recipe" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{translated.text(name)}</summary>
    {recipePhoto && <div className="store-combo-photo"><img src={recipePhoto} alt={translated.text(name)} loading="lazy" /></div>}
    {translated.status && <p role="status">{translated.status}</p>}
    <p>{translated.text(description)}</p>
    <div className="store-recipe-tabs" role="tablist" aria-label={name}>
      <button type="button" role="tab" id={`${tabBaseId}-products-tab`} aria-selected={activeTab === 'products'} aria-controls={`${tabBaseId}-products-panel`} onClick={() => setActiveTab('products')}>
        {translate('필요한 상품', language)}
      </button>
      <button type="button" role="tab" id={`${tabBaseId}-steps-tab`} aria-selected={activeTab === 'steps'} aria-controls={`${tabBaseId}-steps-panel`} onClick={() => setActiveTab('steps')}>
        {translate('만드는 순서', language)}
      </button>
    </div>
    <section className="store-recipe-tabpanel store-needed-products" role="tabpanel" id={`${tabBaseId}-products-panel`} aria-labelledby={`${tabBaseId}-products-tab`} hidden={activeTab !== 'products'}>
      <ul className="store-ingredient-list">{recipe.items.map((item, index) => {
        const itemPhoto = productPhoto(item);
        return <li className="store-ingredient-item" key={item.product_id + ':' + index}>
          <span className="store-ingredient-photo" aria-hidden="true">
            {itemPhoto ? <img src={itemPhoto} alt="" loading="lazy" /> : <span aria-hidden="true">▧</span>}
          </span>
          <span className="store-ingredient-copy">
            <b>
              {item.brand && <span className="store-ingredient-brand">{item.brand}</span>}
              {translated.text(ingredients[index])}
            </b>
          </span>
        </li>;
      })}</ul>
    </section>
    <section className="store-recipe-tabpanel store-making-steps" role="tabpanel" id={`${tabBaseId}-steps-panel`} aria-labelledby={`${tabBaseId}-steps-tab`} hidden={activeTab !== 'steps'}>
      <ol className="store-step-list">{steps.map((step, index) => {
      const stepText = typeof step === 'object' ? (step.text || step.description || '') : step;
      const stepPhoto = typeof step === 'object' ? (step.image || step.photo || step.image_url || '') : '';
      return <li className="store-step-item" key={index}>
        <article className="store-step-card">
          <div className="store-step-card-body">
            <div className="store-step-visual">
              {stepPhoto ? <img src={stepPhoto} alt="" loading="lazy" /> : <RecipeProcessIllustration action={recipeStepAction(stepText)} />}
              <div className="store-step-card-heading"><span className="store-step-number">{translate('단계', language)} {String(index + 1).padStart(2, '0')}</span></div>
            </div>
            <p className="store-step-copy">{translated.text(stepText)}</p>
          </div>
        </article>
        {index < steps.length - 1 && <div className="store-step-connector" aria-hidden="true"><span>↓</span></div>}
      </li>;
      })}</ol>
    </section>
  </details>;
}

function ComboRecipes({ recipes, empty }) {
  const language = useLanguage();
  if (!recipes.length) return <div className="panel store-empty-state challenge-card-main" role="status"><span aria-hidden="true">▤</span><p>{translate(empty, language)}</p></div>;
  return recipes.map(recipe => <ComboRecipe key={recipe.combination_id} recipe={recipe} />);
}

function ProductRecommendations({ recipes, loading }) {
  const language = useLanguage();
  return <section className="store-product-recommendations" aria-label={translate('선택한 상품을 활용한 추천 조합', language)}>
    <div className="store-product-recommendations-heading">
      <strong>{translate('선택한 상품을 활용한 추천 조합', language)}</strong>
      <span aria-hidden="true">↓</span>
    </div>
    <div className={'store-recipe-result-slot' + (loading ? ' is-loading' : '')} aria-busy={loading}>
      {loading && <p className="store-recipe-loading-overlay" role="status">{translate('조합을 불러오는 중이에요.', language)}</p>}
      <div className="store-recipe-result-content" aria-hidden={loading}>
        {recipes.length || !loading
          ? <ComboRecipes recipes={recipes} empty="이 상품의 등록된 꿀조합이 없습니다." />
          : null}
      </div>
    </div>
  </section>;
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
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [showHomeCaution, setShowHomeCaution] = useState(false);
  const [recipePage, setRecipePage] = useState(1);
  const [recipePageInput, setRecipePageInput] = useState('1');
  const [candidates, setCandidates] = useState([]);
  const [product, setProduct] = useState('');
  const [recipes, setRecipes] = useState([]);
  const [recipesLoading, setRecipesLoading] = useState(false);
  const [closingRecommendations, setClosingRecommendations] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const mainRef = useRef(null);
  const productSelectionScrollTopRef = useRef(null);
  const productSelectionRestoreFrameRef = useRef(0);
  const recommendationCollapseTimersRef = useRef(new Map());
  const isPhotoStep = params.get('step') === 'photo';
  const selectedProduct = candidates.find(item => String(item.product_id) === product);
  const productTranslations = useTranslatedContent(candidates.map(item => localized(item.name, item.name_en)), isPhotoStep);
  const filteredRecipes = catalog.filter(item => !category || item.category === category);
  const recipePageCount = Math.max(1, getRecipePageCount(filteredRecipes.length));
  const currentRecipePage = Math.min(recipePage, recipePageCount);
  const recipeSwipeHandlers = useSwipePagination(currentRecipePage, recipePageCount, page => {
    setRecipePage(page);
    setRecipePageInput(String(page));
  });
  const visibleRecipeCount = hasSingleFinalRecipe(filteredRecipes.length) && currentRecipePage === recipePageCount
    ? RECIPE_PAGE_SIZE + 1
    : RECIPE_PAGE_SIZE;
  const visibleRecipes = filteredRecipes.slice((currentRecipePage - 1) * RECIPE_PAGE_SIZE, (currentRecipePage - 1) * RECIPE_PAGE_SIZE + visibleRecipeCount);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [isPhotoStep]);

  useLayoutEffect(() => {
    const position = productSelectionScrollTopRef.current;
    if (position == null || !mainRef.current) return;
    cancelAnimationFrame(productSelectionRestoreFrameRef.current);
    const restoreUntil = performance.now() + 280;
    const preserveSelectedCardPosition = () => {
      const main = mainRef.current;
      if (!main || productSelectionScrollTopRef.current !== position) return;
      if (position.anchor?.isConnected) {
        const movement = position.anchor.getBoundingClientRect().top - position.anchorTop;
        if (Math.abs(movement) > 0.5) main.scrollTop += movement;
      } else {
        main.scrollTop = position.scrollTop;
      }
      if (performance.now() < restoreUntil) {
        productSelectionRestoreFrameRef.current = requestAnimationFrame(preserveSelectedCardPosition);
      } else {
        productSelectionScrollTopRef.current = null;
        productSelectionRestoreFrameRef.current = 0;
      }
    };
    preserveSelectedCardPosition();
  }, [product, recipes, recipesLoading]);

  function rememberProductSelectionPosition(anchor) {
    if (mainRef.current) {
      productSelectionScrollTopRef.current = {
        scrollTop: mainRef.current.scrollTop,
        anchor,
        anchorTop: anchor?.getBoundingClientRect().top
      };
    }
  }

  function selectCandidateProduct(productId, anchor) {
    const nextProduct = String(productId);
    if (nextProduct === product) {
      productSelectionScrollTopRef.current = null;
      return;
    }

    // Rapid selections should animate only one outgoing accordion panel at a time.
    const outgoing = product && !recipesLoading
      ? { productId: product, recipes }
      : closingRecommendations[0];
    recommendationCollapseTimersRef.current.forEach(timer => window.clearTimeout(timer));
    recommendationCollapseTimersRef.current.clear();
    setClosingRecommendations(outgoing ? [outgoing] : []);
    if (outgoing) {
      recommendationCollapseTimersRef.current.set(outgoing.productId, window.setTimeout(() => {
        setClosingRecommendations(current => current.filter(item => item.productId !== outgoing.productId));
        recommendationCollapseTimersRef.current.delete(outgoing.productId);
      }, RECOMMENDATION_SWITCH_MS));
    }

    // Refresh the anchor on every selection so rapid taps preserve the latest card position.
    rememberProductSelectionPosition(anchor);
    setRecipesLoading(true);
    setProduct(nextProduct);
  }

  useEffect(() => () => {
    recommendationCollapseTimersRef.current.forEach(timer => window.clearTimeout(timer));
    recommendationCollapseTimersRef.current.clear();
    cancelAnimationFrame(productSelectionRestoreFrameRef.current);
  }, []);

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
    if (!photo || !isPhotoStep) return;
    let active = true;
    const body = new FormData();
    body.append('image_file', photo);
    body.append('brand', 'all');
    body.append('source', 'database');
    setBusy(true);
    api('/convenience/search', { method: 'POST', body }).then(result => {
      if (active) {
        const matches = Array.isArray(result.candidates) ? result.candidates : [];
        setCandidates(matches);
        setProduct(matches[0] ? String(matches[0].product_id) : '');
        setNotice(result.notice || '');
      }
    }).catch(error => { if (active) setNotice(error.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [photo, isPhotoStep]);

  useEffect(() => {
    if (!product) {
      setRecipes([]);
      setRecipesLoading(false);
      return;
    }
    let active = true;
    setRecipesLoading(true);
    api('/combinations?product_id=' + product).then(items => {
      if (active) setRecipes(items);
    }).catch(error => {
      if (active) {
        setRecipes([]);
        setNotice(error.message);
      }
    })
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

      <main ref={mainRef} className={isPhotoStep ? 'store-photo-main challenge-capture' : 'store-detail-main challenge-empty'}>
        {isPhotoStep ? (
          <section className="store-photo-step">
            <button type="button" className="store-photo-back" aria-label="뒤로 가기" onClick={goBack}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m15 18-6-6 6-6" />
                <path d="M20 12H9" />
              </svg>
              {translate('뒤로 가기', language)}
            </button>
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
            <section className="store-selected-product-results" aria-label={translate('선택한 상품의 조합', language)}>
              <h2>{productTranslations.text('조합 결과')}</h2>
              <div className="store-product-combo-results" aria-live="polite" aria-busy={recipesLoading}>
                {!photo
                  ? <p className="store-result-placeholder" role="status">{translate('상품 사진을 등록하면 조합 결과가 여기에 표시됩니다.', language)}</p>
                  : busy ? <p role="status">{translate('사진을 확인하고 있어요.', language)}</p>
                    : !candidates.length ? <p role="status">{notice || translate('인식된 상품이 없습니다.', language)}</p>
                      : <>
                        {notice && <p className="store-result-notice" role="status">{notice}</p>}
                        {selectedProduct && <div className="store-recognized-product">
                          <span className="store-recognized-product-photo" aria-hidden="true">
                            {productPhoto(selectedProduct) ? <img src={productPhoto(selectedProduct)} alt="" /> : <span>▧</span>}
                          </span>
                          <span className="store-recognized-product-copy">
                            <small>{translate('인식된 상품', language)}</small>
                            <strong>{productTranslations.text(localized(selectedProduct.name, selectedProduct.name_en))}</strong>
                          </span>
                        </div>}
                        {candidates.length > 1 && <div className="store-recognition-options" role="group" aria-label={translate('사진 검색 결과', language)}>
                          {candidates.map(item => {
                            const itemName = productTranslations.text(localized(item.name, item.name_en));
                            const itemId = String(item.product_id);
                            const isSelected = itemId === product;
                            const closing = closingRecommendations.find(entry => entry.productId === itemId && !isSelected);
                            return <div className="store-recognition-option-group" key={item.product_id}>
                              <button className="store-recognition-option" type="button"
                                aria-pressed={isSelected}
                                onPointerDown={event => { if (!isSelected) rememberProductSelectionPosition(event.currentTarget); }}
                                onKeyDown={event => { if (!isSelected && (event.key === 'Enter' || event.key === ' ')) rememberProductSelectionPosition(event.currentTarget); }}
                                onClick={event => selectCandidateProduct(item.product_id, event.currentTarget)}>
                                <span className="store-recognized-product-photo" aria-hidden="true">
                                  {productPhoto(item) ? <img src={productPhoto(item)} alt="" /> : <span>▧</span>}
                                </span>
                                <strong>{itemName}</strong>
                              </button>
                              <div className={'store-inline-recommendations' + (isSelected ? ' is-expanded' : '')}
                                aria-hidden={!isSelected && !closing} inert={!isSelected && !closing}>
                                <div className="store-inline-recommendations-inner">
                                  {isSelected && <ProductRecommendations recipes={recipes} loading={recipesLoading} />}
                                  {closing && <ProductRecommendations recipes={closing.recipes} loading={false} />}
                                </div>
                              </div>
                            </div>;
                          })}
                        </div>}
                        {candidates.length === 1 && <ProductRecommendations recipes={recipes} loading={recipesLoading} />}
                      </>}
              </div>
            </section>
          </section>
        ) : (
          <div className="store-overview challenge-overview-sheet">
            <header className="store-page-heading challenge-intro">
              <h1>{translate('편의점 꿀조합', language)}</h1>
            </header>
            <aside className="store-home-caution">
              <button type="button" className="store-home-caution-toggle" aria-expanded={showHomeCaution}
                onClick={() => setShowHomeCaution(open => !open)}>
                <h2><span className="store-home-caution-icon" aria-hidden="true">i</span>{translate('이용 시 유의사항', language)}</h2>
                <span className="store-home-caution-arrow" aria-hidden="true">{showHomeCaution ? '⌄' : '›'}</span>
              </button>
              {showHomeCaution && <p>{translate('조리 전 상품 포장에 표시된 조리 방법과 알레르기 정보를 확인해 주세요.', language)}</p>}
            </aside>
            <button className="store-overview-feature-card" type="button" onClick={openPhotoStep}>
              <span className="store-overview-feature-icon" aria-hidden="true">▧</span>
              <span className="store-overview-feature-copy">
                <strong>{translate('내 상품으로 찾기', language)}</strong>
                <small>{translate('사진으로 상품을 찾고 관련 조합을 확인해요.', language)}</small>
              </span>
              <span className="store-overview-feature-arrow" aria-hidden="true">›</span>
            </button>
            <section className="store-overview-recommendation-section">
              <button className="store-overview-feature-card" type="button"
                aria-expanded={showRecommendations}
                onClick={() => {
                  setShowRecommendations(open => !open);
                  setCategory('');
                  setRecipePage(1);
                  setRecipePageInput('1');
                }}>
                <span className="store-overview-feature-icon" aria-hidden="true">✦</span>
                <span className="store-overview-feature-copy">
                  <strong>{translate('추천 꿀조합', language)}</strong>
                  <small>{translate('등록된 조합의 상품 구성과 먹는 방법을 확인해요.', language)}</small>
                </span>
                <span className="store-overview-feature-arrow" aria-hidden="true">{showRecommendations ? '⌄' : '›'}</span>
              </button>
              {showRecommendations && <div className="store-recommendations store-home-recommendations" aria-label={translate('추천 꿀조합', language)} {...recipeSwipeHandlers}>
                <div className="store-category-chips" role="group" aria-label={translate('카테고리', language)}>
                  {[[ '', '전체' ], ['meals', '식사'], ['drinks', '음료'], ['snacks', '간식']].map(([value, label]) => (
                    <button key={value || 'all'} type="button" className={category === value ? 'is-active' : ''}
                      aria-pressed={category === value}
                      onClick={() => { setCategory(value); setRecipePage(1); setRecipePageInput('1'); }}>
                      {translate(label, language)}
                    </button>
                  ))}
                </div>
                <ComboRecipes key={`${category}:${recipePage}`} recipes={visibleRecipes} empty="등록된 꿀조합 정보가 없습니다." />
                {recipePageCount > 1 && <nav className="store-recipe-pagination" aria-label={translate('레시피 페이지', language)}>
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
                    aria-label={`${translate('이동할 레시피 페이지', language)}, ${recipePageCount}`}
                    value={recipePageInput}
                    onChange={event => setRecipePageInput(event.target.value)}
                  />
                  <span>/ {recipePageCount}</span>
                </form>
                <button type="button" aria-label="다음 조합 페이지" disabled={recipePage === recipePageCount} onClick={() => setRecipePage(page => { const next = page + 1; setRecipePageInput(String(next)); return next; })}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-7-7 7 7-7 7" /></svg>
                </button>
              </nav>}
              </div>}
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

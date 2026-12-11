import { useTranslatedContent } from '../공통/i18n/content.js';
import { HanjiCard, HanjiButton } from '../공통/HanjiControls.jsx';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import FoodRecordActions from '../공통/FoodRecordActions.jsx';
import FoodReviews from '../공통/FoodReviews.jsx';
import RelatedFoodCard from '../공통/RelatedFoodCard.jsx';
import { readSavedRecords, removeFoodRecord, saveFoodRecord } from '../../JS/공통/foodRecords.js';
import AppHeader from '../공통/AppHeader.jsx';
import '../../CSS/음식찾기/food-finder.css';
import { asFood, foodSearchAction, loadCatalogPage, loadFood, loadSearchCandidatePhotos, startFoodSearch } from '../../JS/공통/backendApi.js';
import { useLanguage, translate } from '../공통/i18n/language.js';
import { nativeNames } from '../공통/i18n/locales.js';
import { getFoodCategoryName } from '../../JS/음식 도감/foodCatalog.js';
import LoginConfirmDialog from '../공통/LoginConfirmDialog.jsx';
import { useSwipePagination } from '../공통/useSwipePagination.js';
import PageTurnArrows from '../공통/PageTurnArrows.jsx';
import FoodImage from '../공통/FoodImage.jsx';
import PhotoCredit, { creditForSource } from '../공통/PhotoCredit.jsx';

const koreanLanguageLabels = {
  en: 'Korean', ja: '韓国語', 'zh-CN': '韩语', 'zh-TW': '韓語',
  vi: 'Tiếng Hàn', th: 'ภาษาเกาหลี', id: 'Bahasa Korea'
};

function BilingualFoodDescription({ korean, translated, language, fallback }) {
  const source = language === 'ko' ? (korean || fallback)
    : (!translated || translated === korean || translated === fallback
      ? (fallback || translated || korean)
      : translated);
  if (!source) return null;
  if (language === 'ko' || !translated || translated === korean || translated === fallback) {
    return <p className="detail-description">{source}</p>;
  }

  return (
    <div className="bilingual-food-description">
      <p translate="no"><span>{koreanLanguageLabels[language] || '한국어'}</span>{korean}</p>
      <p translate="no"><span>{nativeNames[language]}</span>{translated}</p>
    </div>
  );
}


function ResultEmptyMessage({ children }) {
  return <p className="result-empty-message" role="status">{children}</p>;
}

const catalogSearchPageSize = 6;

function CatalogSearchFallback({ description, onBack }) {
  const language = useLanguage();
  const navigate = useNavigate();
  const initialName = description.trim().slice(0, 100);
  const [name, setName] = useState(initialName);
  const [request, setRequest] = useState(() => ({ name: initialName, page: 1 }));
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!request.name) return;
    let active = true;
    loadCatalogPage(null, request.page, request.name, catalogSearchPageSize)
      .then(data => { if (active) setResult({ request, data }); })
      .catch(() => { if (active) setResult({ request, failed: true }); });
    return () => { active = false; };
  }, [request]);

  const currentResult = result?.request === request ? result : null;
  const pageCount = Math.ceil((currentResult?.data?.total ?? 0) / catalogSearchPageSize);

  function submit(event) {
    event.preventDefault();
    setRequest({ name: name.trim(), page: 1 });
  }

  return (
    <HanjiCard className="finder-stage finder-matches">
      <h2>{translate('음식 검색을 잠시 사용할 수 없어요.', language)}</h2>
      <p className="stage-description">{translate('음식 이름을 알고 있다면 도감에서 찾아볼 수 있어요.', language)}</p>
      <form className="finder-catalog-search" onSubmit={submit}>
        <label htmlFor="finder-catalog-name">{translate('음식 이름 검색하기', language)}</label>
        <input id="finder-catalog-name" type="search" maxLength={100} value={name}
          onChange={event => setName(event.target.value)} required />
        <HanjiButton variant="red" type="submit">{translate('음식 이름 검색하기', language)}</HanjiButton>
      </form>
      {request.name && !currentResult && <ResultEmptyMessage>{translate('음식 정보를 불러오는 중입니다.', language)}</ResultEmptyMessage>}
      {currentResult?.failed && <p role="alert">{translate('요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.', language)}</p>}
      {currentResult?.data?.items.length === 0 && <ResultEmptyMessage>{translate('검색 결과가 없습니다.', language)}</ResultEmptyMessage>}
      {currentResult?.data?.items.map(row => {
        const food = asFood(row);
        return <HanjiButton key={food.id} type="button" onClick={() => navigate('/food-encyclopedia', { state: { food } })}>{food.name}</HanjiButton>;
      })}
      {pageCount > 1 && <ResultPageNavigation currentPage={request.page} pageCount={pageCount} onChange={page => setRequest({ ...request, page })} />}
      <HanjiButton type="button" onClick={onBack}>{translate('검색 내용 수정하기', language)}</HanjiButton>
    </HanjiCard>
  );
}

function ResultPageNavigation({ currentPage, pageCount = 2, onChange }) {
  return (
    <div className="result-page-navigation">
      <PageTurnArrows direction="previous" page={currentPage} pageCount={pageCount} onChange={onChange} />
      <span className="result-page-count" aria-label={`${currentPage} / ${pageCount}`}>
        <strong aria-current="page">{currentPage}</strong>
        <span>/</span>
        {pageCount}
      </span>
      <PageTurnArrows direction="next" page={currentPage} pageCount={pageCount} onChange={onChange} />
    </div>
  );
}

export default function FoodFinderPage() {
  const [loadedPhoto, setLoadedPhoto] = useState('');
  const navigate = useNavigate();
  const language = useLanguage();
  const location = useLocation();
  const mainRef = useRef(null);
  const scrollRestoreRef = useRef(null);
  const homeSearch = useRef(null);
  const [photo, setPhoto] = useState(() => {
    const query = new URLSearchParams(location.search);
    const isDescriptionOnlySearch = query.get('from') === 'home'
      && query.get('start') === 'candidates'
      && sessionStorage.getItem('kfoodSearchMode') === 'description';
    return isDescriptionOnlySearch ? '' : sessionStorage.getItem('kfoodPhotoDraft') || '';
  });
  const [description, setDescription] = useState(sessionStorage.getItem('kfoodSearchDraft') || '');
  const [phase, setPhase] = useState(() => {
    const query = new URLSearchParams(location.search);
    if (location.state?.restoreFoodSearchResult || sessionStorage.getItem('kfoodResumeFoodId')) return 'result';
    if (query.get('from') === 'home' && query.get('start') === 'candidates') return 'candidates';
    try {
      const snapshot = JSON.parse(sessionStorage.getItem('kfoodFoodFinderSnapshot') || 'null');
      return snapshot?.phase || 'candidates';
    } catch {
      return 'candidates';
    }
  });
  const [resultPage, setResultPage] = useState(() => {
    if (location.state?.resultPage === 2) return 2;
    try {
      return JSON.parse(sessionStorage.getItem('kfoodFoodFinderSnapshot') || 'null')?.resultPage === 2 ? 2 : 1;
    } catch {
      return 1;
    }
  });
  const resultSwipeHandlers = useSwipePagination(resultPage, 2, setResultPage);
  const [search, setSearch] = useState(null);
  const [searchPhotos, setSearchPhotos] = useState(null);
  const photoLookups = useRef(new Map());
  const [resultFood, setResultFood] = useState(null);
  const [busy, setBusy] = useState(false);
  const searchRows = search?.candidates || [];
  const candidates = searchRows.map(row => asFood(
    (searchPhotos?.search === search && searchPhotos.rows.get(row.food_id)) || row
  ));

  useEffect(() => {
    let active = true;
    for (const row of search?.candidates || []) {
      loadSearchCandidatePhotos(row, photoLookups.current).then(food => {
        if (!active || food === row) return;
        setSearchPhotos(current => {
          const rows = new Map(current?.search === search ? current.rows : []);
          rows.set(row.food_id, food);
          return { search, rows };
        });
      });
    }
    return () => { active = false; };
  }, [search]);
  const candidateIds = candidates.map(candidate => candidate.id);
  const foodGuide = Object.fromEntries(candidates.map(candidate => [candidate.id, candidate]));
  const question = search?.question;
  const questionList = search?.questions?.length
    ? search.questions
    : question
      ? [
          {
            question_id: 'category',
            text: '어떤 종류에 가까운가요?',
            options: [
              ...[...new Set((search?.candidates || []).map(candidate => candidate.category).filter(Boolean))]
                .map(category => ({
                  option_id: category,
                  label: ({ rice: '밥·죽', noodles: '면', stew: '국·찌개', street: '분식·간식', grill: '고기 요리', other: '기타' })[category] || '기타'
                })),
              { option_id: 'unknown', label: '모르겠어요' }
            ]
          },
          {
            question_id: 'spicy',
            text: '매운 양념이 보이거나 매운맛인가요?',
            options: [
              { option_id: 'yes', label: '네' },
              { option_id: 'no', label: '아니요' },
              { option_id: 'unknown', label: '모르겠어요' }
            ]
          }
        ]
      : [];
  const questions = questionList.map(item => ({ id: item.question_id, prompt: item.text, options: item.options }));
  const [selectedFoodId, setSelectedFoodId] = useState('');
  const [answers, setAnswers] = useState({});
  const [reviewText, setReviewText] = useState(sessionStorage.getItem('kfoodReviewDraft') || '');
  const [isLoggedIn, setIsLoggedIn] = useState(sessionStorage.getItem('kfoodLoggedIn') === 'true');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
  const [searchErrorCode, setSearchErrorCode] = useState('');
  const [toast, setToast] = useState('');
  const [savedAction, setSavedAction] = useState('');

  useEffect(() => {
    function syncLogin(event) {
      setIsLoggedIn(Boolean(event.detail?.loggedIn));
    }
    window.addEventListener('kfood:auth-state-change', syncLogin);
    return () => window.removeEventListener('kfood:auth-state-change', syncLogin);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const query = new URLSearchParams(location.search);
    if (query.get('from') !== 'home') return;
    // Returning from a similar-food detail restores the existing result.
    // Do not launch a fresh candidate search that can overwrite that state.
    if (location.state?.restoreFoodSearchResult || sessionStorage.getItem('kfoodFoodFinderSnapshot')) return;

    const savedDescription = sessionStorage.getItem('kfoodSearchDraft') || '';
    setDescription(savedDescription);

    if (query.get('start') !== 'candidates') return;

    const searchMode = sessionStorage.getItem('kfoodSearchMode') === 'description' ? 'description' : 'photo';
    const savedPhoto = searchMode === 'description' ? '' : sessionStorage.getItem('kfoodPhotoDraft') || '';
    if (savedPhoto || savedDescription.trim()) {
      setPhoto(savedPhoto);
      let active = true;
      setBusy(true);
      setSearchErrorCode('');
      setSearchMessage('음식 정보를 살펴보고 있어요…');
      homeSearch.current ??= startFoodSearch(savedPhoto, savedDescription, { autoCrop: true });
      const request = homeSearch.current;
      request.then(result => {
        if (!active) return;
        setSearch(result);
        setSearchErrorCode('');
        setSearchMessage('');
        setPhase('candidates');
      }).catch(error => {
        if (!active) return;
        setSearch(null);
        setSearchErrorCode(error.code || '');
        setSearchMessage(error.message);
      })
        .finally(() => {
          if (active) { setBusy(false); homeSearch.current = null; }
        });
      return () => { active = false; };
    }
  }, [location.search]);

  useEffect(() => {
    const resumeFoodId = sessionStorage.getItem('kfoodResumeFoodId');
    const resumePhoto = sessionStorage.getItem('kfoodResumeSourcePhoto');
    const hasVerifiedLogin = sessionStorage.getItem('kfoodLoggedIn') === 'true';

    if (hasVerifiedLogin && resumeFoodId) {
      setSelectedFoodId(resumeFoodId);
      setPhoto(resumePhoto || '');
      setReviewText(sessionStorage.getItem('kfoodResumeReviewDraft') || '');
      sessionStorage.setItem('kfoodReviewDraft', sessionStorage.getItem('kfoodResumeReviewDraft') || '');
      setPhase('result');
      setResultPage(Number(sessionStorage.getItem('kfoodResumeResultPage') || '1'));
      setIsLoggedIn(true);
      sessionStorage.removeItem('kfoodResumeFoodId');
      sessionStorage.removeItem('kfoodResumeSourcePhoto');
      sessionStorage.removeItem('kfoodResumeResultPage');
      sessionStorage.removeItem('kfoodResumeReviewDraft');
      sessionStorage.removeItem('kfoodFoodFinderSnapshot');
      return;
    }

    const savedResult = sessionStorage.getItem('kfoodFoodFinderSnapshot');

    if (savedResult) {
      try {
        const result = JSON.parse(savedResult);
        scrollRestoreRef.current = Number.isFinite(result.scrollTop) ? result.scrollTop : null;
        setSelectedFoodId(result.foodId);
        if (Array.isArray(result.searchCandidates)) {
          setSearch(result.searchState || { candidates: result.searchCandidates });
        }
        setPhoto(result.photo);
        setDescription(result.description || '');
        setIsLoggedIn(sessionStorage.getItem('kfoodLoggedIn') === 'true');
        setPhase(result.phase || 'result');
        setResultPage(location.state?.resultPage === 2 || result.resultPage === 2 ? 2 : 1);
        setReviewText(result.reviewText || '');
        setAnswers(result.answers || {});
        setSavedAction(result.savedAction || '');
        sessionStorage.removeItem('kfoodFoodFinderSnapshot');
        return;
      } catch {
        sessionStorage.removeItem('kfoodFoodFinderSnapshot');
      }
    }

  }, []);

  useEffect(() => {
    if (phase !== 'result' || resultPage !== 2 || scrollRestoreRef.current === null) {
      return undefined;
    }

    const savedScrollTop = scrollRestoreRef.current;
    const frame = window.requestAnimationFrame(() => {
      if (mainRef.current) {
        mainRef.current.scrollTop = savedScrollTop;
      }
      scrollRestoreRef.current = null;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [phase, resultPage]);

  useEffect(() => {
    if (!selectedFoodId || phase !== 'result') return;
    let active = true;
    loadFood(selectedFoodId).then(food => { if (active) setResultFood(food); })
      .catch(error => { if (active) setToast(error.message); });
    return () => { active = false; };
  }, [selectedFoodId, phase, language]);

  useEffect(() => {
    if (!selectedFoodId || phase !== 'result' || !isLoggedIn) {
      setSavedAction('');
      return undefined;
    }
    let active = true;
    readSavedRecords().then(records => {
      if (!active) return;
      const record = records.find(item => String(item.foodId) === String(selectedFoodId));
      setSavedAction(record?.action || '');
    }).catch(() => { if (active) setSavedAction(''); });
    return () => { active = false; };
  }, [selectedFoodId, phase, isLoggedIn]);

  async function selectCandidate(foodId) {
    if (busy) return;
    let currentSearch = search;
    if (currentSearch?.final_food_id || !currentSearch?.search_token) {
      setBusy(true);
      try {
        currentSearch = await startFoodSearch(photo, description, { autoCrop: true });
        setSearch(currentSearch);
        if (!currentSearch.candidates.some(candidate => String(candidate.food_id) === String(foodId))) return;
      } catch (error) {
        setToast(error.message);
        return;
      } finally {
        setBusy(false);
      }
    }
    setSelectedFoodId(foodId);
    setAnswers({});
    setReviewText('');
    sessionStorage.removeItem('kfoodReviewDraft');
    if (currentSearch.question) setPhase('questions');
    else confirmFood(foodId, currentSearch);
  }

  async function finalizeFoodSelection(foodId, searchState = search) {
    const detail = await loadFood(foodId);
    setSearch(await foodSearchAction(searchState, '/confirm', { food_id: foodId }));
    setSelectedFoodId(foodId);
    setResultFood(detail);
    setSavedAction('');
    setResultPage(1);
    setPhase('result');
  }

  async function confirmFood(foodId, searchState = search) {
    if (busy) return;
    setBusy(true);
    try {
      await finalizeFoodSelection(foodId, searchState);
    } catch (error) {
      setToast(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function answerQuestion(questionId, answer) {
    if (!question || busy || !answer) return;
    setAnswers(previousAnswers => ({ ...previousAnswers, [questionId]: answer }));
    setBusy(true);
    try {
      const result = await foodSearchAction(search, '/answers', {
        question_id: questionId,
        option_id: answer
      });
      setSearch(result);
      setAnswers(result.answers || {});

      if (result.question) {
        setPhase('questions');
        return;
      }

      const chosenCandidate = result.candidates?.map(asFood)
        .find(candidate => String(candidate.id) === String(selectedFoodId));
      const candidateToConfirm = chosenCandidate || foodGuide[selectedFoodId];
      if (candidateToConfirm) await finalizeFoodSelection(candidateToConfirm.id, result);
      else setToast('선택한 음식 결과를 찾지 못했어요. 다시 선택해 주세요.');
    } catch (error) {
      setAnswers(search?.answers || {});
      setToast(error.message);
    } finally {
      setBusy(false);
    }
  }

  function openFoodEncyclopedia(similarFood) {
    sessionStorage.setItem('kfoodFoodFinderSnapshot', JSON.stringify({
      foodId: selectedFoodId,
      photo,
      description,
      resultPage,
      isLoggedIn,
      phase: 'result',
      reviewText,
      answers,
      savedAction,
      searchCandidates: search?.candidates || [],
      searchState: search,
      scrollTop: mainRef.current?.scrollTop || 0
    }));
    const detailedFood = {
      ...similarFood
    };

    sessionStorage.setItem('kfoodEncyclopediaSelectedFood', JSON.stringify(detailedFood));

    navigate('/food-encyclopedia', {
      state: {
        food: detailedFood,
        returnTo: location.pathname + location.search,
        returnState: { restoreFoodSearchResult: true, resultPage: 1 }
      }
    });
  }

  async function recordFood(action) {
    if (!food) {
      setToast('음식 정보가 등록되면 이용할 수 있어요.');
      return;
    }

    if (!isLoggedIn) {
      setLoginDialogOpen(true);
      return;
    }

    try {
      const record = {
        foodId: selectedFoodId,
        foodName: food.name,
        category: getFoodCategoryName(food.category),
        action,
        savedAt: new Date().toISOString()
      };
      if (savedAction === action) {
        await removeFoodRecord(record);
        setSavedAction('');
        setToast(action + ' 기록을 해제했어요.');
      } else {
        await saveFoodRecord(record);
        setSavedAction(action);
        setToast(action + ' 기록을 저장했어요.');
      }
    } catch (error) {
      setToast(error.message);
    }
  }

  async function returnToCandidatesFromQuestions() {
    if (busy || !search) return;
    setBusy(true);
    setSearchMessage(translate('음식 정보를 살펴보고 있어요…', language));
    try {
      const hasAnswers = Object.keys(search.answers || {}).length > 0;
      const reopenedSearch = hasAnswers
        ? await foodSearchAction(search, '/answers/latest', undefined, 'DELETE')
        : search;
      setSearch(reopenedSearch);
      setAnswers(reopenedSearch.answers || {});
      if (hasAnswers) return;
      setSelectedFoodId('');
      setResultFood(null);
      setSavedAction('');
      setPhase('candidates');
    } catch (error) {
      setToast(error.message);
    } finally {
      setSearchMessage('');
      setBusy(false);
    }
  }

  async function returnToPreviousSearchStep() {
    if (busy) return;
    if (search?.search_token && Object.keys(search.answers || {}).length) {
      setBusy(true);
      try {
        const previous = await foodSearchAction(search, '/answers/latest?reopen=true', undefined, 'DELETE');
        setSearch(previous);
        setAnswers(previous.answers || {});
        setPhase('questions');
      } catch (error) {
        setToast(error.message);
      } finally {
        setBusy(false);
      }
      return;
    }
    setPhase('candidates');
  }

  function goBackToPreviousPage() {
    if (phase === 'result' && resultPage === 2) {
      setResultPage(1);
      return;
    }

    if (phase === 'questions') {
      returnToCandidatesFromQuestions();
      return;
    }
    if (phase === 'result') {
      returnToPreviousSearchStep();
      return;
    }
    if (phase === 'candidates') {
      if (Number(window.history.state?.idx) > 0) navigate(-1);
      else navigate('/?openSearch=1', { replace: true });
      return;
    }

    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) {
      navigate(-1);
      return;
    }

    navigate('/?return=home', { replace: true });
  }

  function returnToSearch() {
    navigate('/?openSearch=1');
  }

  function showToast(message) {
    setToast(message);
  }

  const food = String(resultFood?.id) === String(selectedFoodId) ? resultFood : foodGuide[selectedFoodId] || null;
  const foodNameSource = language === 'ko' ? (food?.nameKo || food?.name)
    : (food?.nameEn || food?.name || food?.nameKo);
  const foodDescriptionSource = language === 'ko' ? (food?.descriptionKo || food?.description)
    : (food?.descriptionEn || food?.description || food?.descriptionKo);
  const foodSteps = language === 'ko'
    ? (food?.stepsKo?.length ? food.stepsKo : food?.steps || [])
    : (food?.stepsEn?.length ? food.stepsEn : food?.steps || []);
  const candidateNameSource = candidate => language === 'ko'
    ? (candidate?.nameKo || candidate?.name)
    : (candidate?.nameEn || candidate?.name || candidate?.nameKo);
  const candidateDescriptionSource = candidate => language === 'ko'
    ? (candidate?.shortDescriptionKo || candidate?.shortDescription)
    : (candidate?.shortDescriptionEn || candidate?.shortDescription || candidate?.shortDescriptionKo);
  const candidateReasonSource = candidate => language === 'ko'
    ? candidate?.visualReason
    : (candidate?.visualReasonEn || candidate?.visualReason);
  const translated = useTranslatedContent([
    foodNameSource,
    foodDescriptionSource,
    ...candidates.map(candidateNameSource),
    ...candidates.map(candidateDescriptionSource),
    ...candidates.map(candidateReasonSource),
    ...foodSteps,
    ...questions.flatMap(question => [question.prompt, ...(question.options || []).map(option => option.label)])
  ], (phase === 'result' && Boolean(food?.id)) || phase === 'candidates' || phase === 'questions');
  const similarFoods = candidates.filter(item => String(item.id) !== String(selectedFoodId));
  const invalidDescription = ['EMPTY_SEARCH', 'FOOD_TEXT_NOT_RECOGNIZED'].includes(searchErrorCode);
  const invalidPhoto = [
    'FOOD_NOT_DETECTED', 'FOOD_PHOTO_UNCLEAR', 'EMPTY_TABLEWARE', 'PACKAGED_FOOD',
    'INVALID_IMAGE', 'IMAGE_TOO_LARGE', 'UNSUPPORTED_IMAGE', 'ANIMATED_IMAGE', 'INVALID_CROP'
  ].includes(searchErrorCode);
  const noSearchCandidates = !busy && Boolean(search) && candidateIds.length === 0;
  const searchFailed = !busy && Boolean(searchMessage);
  const retryTarget = invalidDescription || (noSearchCandidates && !photo)
    ? 'description' : invalidPhoto || (noSearchCandidates && photo) ? 'photo' : '';
  const failureTitle = retryTarget === 'description'
    ? '글로 음식을 찾을 수 없어요'
    : retryTarget === 'photo'
      ? '사진으로 음식을 찾을 수 없어요'
      : '검색을 완료하지 못했어요';

  return (
    <div className="app-shell finder-shell has-sticky-header">
      <AppHeader
        onBack={goBackToPreviousPage}

      />

      <main
        className={phase === 'candidates' || phase === 'questions'
          ? 'finder-main finder-main-centered-stage'
          : 'finder-main'}
        ref={mainRef}
      >
        {phase === 'candidates' && searchErrorCode === 'MODEL_UNAVAILABLE' && (
          <CatalogSearchFallback description={description} onBack={returnToSearch} />
        )}
        {phase === 'candidates' && searchErrorCode !== 'MODEL_UNAVAILABLE' && (
          <HanjiCard className={`finder-stage finder-matches${searchFailed || noSearchCandidates ? ' finder-matches--empty' : ''}`}>
            <div className="stage-title"><span className="finder-step">02</span><div><h2>{searchFailed || noSearchCandidates
              ? translate(failureTitle, language) : translate('이 음식들과 비슷한가요?', language)}</h2></div></div>
            {!searchFailed && !noSearchCandidates && (
              <p className="stage-description">{translate('등록한 사진이나 설명으로 찾은 후보예요. 가장 비슷한 음식을 골라보세요.', language)}</p>
            )}
            <div className="candidate-input-summary">{photo && <img src={photo} alt="" />}{description.trim() ? <p><span>{translate('입력한 특징:', language)}</span> <span translate="no">{description}</span></p> : <p>{searchFailed || noSearchCandidates ? translate('검색에 사용한 사진', language) : translate('사진으로 검색한 결과입니다.', language)}</p>}</div>
            {searchMessage && <p className="inline-result" role={searchFailed ? 'alert' : 'status'}>{searchMessage}</p>}
            {noSearchCandidates && !searchMessage && (
              <p className="inline-result" role="status">{translate(photo
                ? '도감에서 이 사진과 비슷한 음식을 찾지 못했어요.'
                : '도감에서 이 설명과 비슷한 음식을 찾지 못했어요.', language)}</p>
            )}
            {searchFailed || noSearchCandidates ? (
              <HanjiButton onClick={() => navigate(retryTarget ? `/?openSearch=1&focusSearch=${retryTarget}` : '/?openSearch=1')}>
                {translate(retryTarget === 'description' ? '설명 다시 쓰기'
                  : retryTarget === 'photo' ? '다른 사진 선택' : '검색 내용 수정하기', language)}
              </HanjiButton>
            ) : (
              <div className="match-list">
                {candidateIds.map((foodId, index) => {
                  const candidate = foodGuide[foodId];
                  return (
                    <button className="match-card" key={foodId} type="button" disabled={busy} onClick={() => selectCandidate(foodId)}>
                      <FoodImage
                        food={candidate}
                        alt={candidateNameSource(candidate) || '음식 후보 사진'}
                        fallbackLabel={language === 'ko' ? candidateNameSource(candidate) : translated.text(candidateNameSource(candidate))}
                      />
                      <em className="match-index">{translate('후보', language)} {index + 1}</em>
                      <strong className="match-food-name" translate="no">{language === 'ko' ? candidateNameSource(candidate) : translated.text(candidateNameSource(candidate))}</strong>
                    </button>
                  );
                })}
              </div>
            )}
          </HanjiCard>
        )}

        {phase === 'questions' && (
          <HanjiCard className="finder-stage finder-questions">
            <div className="stage-title"><span className="finder-step">03</span><div><h2>{translate('음식에서 보이는 특징을 알려주세요', language)}</h2></div></div>
            <p className="stage-description">{translate('선택한 후보를 더 정확히 찾기 위한 질문이에요. 모르는 내용은 ‘모르겠어요’를 골라도 괜찮아요.', language)}</p>
            <div className="question-list">
              {questions.map((question, index) => (
                <fieldset className="question-card" key={question.id}>
                  <legend><small>{translate('질문', language)} 0{index + 1}</small><strong>{translated.text(question.prompt)}</strong></legend>
                  <div className="answer-options">
                    {question.options.map(({ option_id: value, label }) => (
                      <button className={[answers[question.id] === value ? 'selected' : '', value === 'unknown' ? 'answer-unknown' : ''].filter(Boolean).join(' ')} key={value} type="button" disabled={busy || question.id !== search?.question?.question_id} aria-pressed={answers[question.id] === value} onClick={() => answerQuestion(question.id, value)}>{translated.text(label)}</button>
                    ))}
                  </div>
                </fieldset>
              ))}
              {questions.length === 0 && <ResultEmptyMessage>{translate('확인 질문이 준비되면 이곳에 표시됩니다.', language)}</ResultEmptyMessage>}
            </div>
            {busy && <p className="question-submit-status" role="status">{translate('답변을 반영하고 있어요…', language)}</p>}
          </HanjiCard>
        )}

        {phase === 'result' && (
          <HanjiCard className="finder-stage finder-detail">
            {translated.status && <p role="status">{translated.status}</p>}
            {resultPage === 1 ? (
              <div className="result-page" {...resultSwipeHandlers}>
                <h2 className="result-page-title">{foodNameSource && <span translate="no">{(language === 'ko' ? foodNameSource : translated.text(foodNameSource)) + ' '}</span>}{translate('검색 결과', language)}</h2>
                <div className="found-food-card">
                  <figure className="found-food-photo result-source-photo">
                    <figcaption>{translate('등록한 사진', language)}</figcaption>
                    {photo
                      ? <img src={photo} alt={translate('등록한 사진', language)} />
                      : <div className="empty-food-image">{translate('등록한 사진이 없어요.', language)}</div>}
                  </figure>
                  <figure className="found-food-photo">
                    <figcaption>{translate('검색 결과 음식 사진', language)}</figcaption>
                    {food
                      ? <FoodImage food={food} onLoad={event => setLoadedPhoto(event.currentTarget.getAttribute('src'))} alt={food.nameKo || food.name || '찾은 음식'} fallbackLabel={language === 'ko' ? foodNameSource : translated.text(foodNameSource)} />
                      : <div className="empty-food-image" role="status">{translate('음식 사진이 등록되면 표시됩니다.', language)}</div>}
                  </figure>
                  <section className="found-food-copy" aria-label={translate('음식 이름과 설명', language)}>
                    <PhotoCredit photo={creditForSource(food?.photos, loadedPhoto)} />
                    <h3 translate="no">{foodNameSource ? (language === 'ko' ? foodNameSource : translated.text(foodNameSource)) : translate('찾은 음식', language)}</h3>
                    {foodDescriptionSource
                      ? <BilingualFoodDescription korean={food.descriptionKo || food.description} translated={translated.text(foodDescriptionSource)} fallback={foodDescriptionSource} language={language} />
                      : <ResultEmptyMessage>{translate('음식 설명이 등록되면 표시됩니다.', language)}</ResultEmptyMessage>}
                    {foodSteps.length > 0 && (
                      <section className="result-recipe">
                        <h4>{translate('조리법', language)}</h4>
                        <ol>{foodSteps.map((step, index) => <li key={index}>{translated.text(step)}</li>)}</ol>
                      </section>
                    )}
                    <section className="similar-food-section">
                      <h3>{translate('외형이 비슷한 음식', language)}</h3>
                      <p className="stage-description">{translate('음식을 선택하면 같은 구성의 상세 페이지를 볼 수 있어요.', language)}</p>
                      <div className="similar-food-list">{similarFoods.length > 0
                        ? similarFoods.map(item => (
                          <RelatedFoodCard
                            key={item.nameKo || item.name}
                            food={{ ...item, name: candidateNameSource(item) ? (language === 'ko' ? candidateNameSource(item) : translated.text(candidateNameSource(item))) : item.name, description: candidateReasonSource(item) }}
                            keepKoreanName
                            descriptionContent={candidateReasonSource(item) ? (
                              <BilingualFoodDescription
                                korean={item.visualReason}
                                translated={translated.text(candidateReasonSource(item))}
                                fallback={candidateReasonSource(item)}
                                language={language}
                              />
                            ) : undefined}
                            onClick={() => openFoodEncyclopedia(item)}
                          />
                        ))
                        : <ResultEmptyMessage>{translate('비슷한 음식 정보가 등록되면 표시됩니다.', language)}</ResultEmptyMessage>}</div>
                    </section>
                  </section>
                </div>
                <ResultPageNavigation currentPage={1} onChange={setResultPage} />
              </div>
            ) : (
              <div className="result-page" {...resultSwipeHandlers}>
                <h2 className="result-page-title">{foodNameSource && <span translate="no">{(language === 'ko' ? foodNameSource : translated.text(foodNameSource)) + ' '}</span>}{translate('더 알아보기', language)}</h2>
                <div className="finder-result-more-content">
                  <section className="record-section">
                    <h3>{translate('나의 음식 기록', language)}</h3>
                    <p>{translate('이 음식에 대한 나의 관심과 경험을 기록해 보세요.', language)}</p>
                    <div className="record-actions">{['먹고 싶어요', '먹어봤어요'].map((action, index) => <button className={`record-action-${index === 0 ? 'wanted' : 'eaten'}${savedAction === action ? ` recorded recorded-${index === 0 ? 'wanted' : 'eaten'}` : ''}`} key={action} type="button" aria-pressed={savedAction === action} onClick={() => recordFood(action)}>{['♡', '⊙'][index]} {action}</button>)}</div>
                    <FoodRecordActions food={food} showReviews={false}
                      onOpenInterestList={() => isLoggedIn ? setSidebarOpen(true) : setLoginDialogOpen(true)} />
                  </section>
                  <FoodReviews
                    food={food}
                    hideGuestComposer
                    initialDraft={reviewText}
                    onDraftChange={value => {
                      setReviewText(value);
                      if (value) sessionStorage.setItem('kfoodReviewDraft', value);
                      else sessionStorage.removeItem('kfoodReviewDraft');
                    }}
                  />
                </div>
                <ResultPageNavigation currentPage={2} onChange={setResultPage} />
              </div>
            )}
            <HanjiButton className="detail-search-again" type="button" onClick={returnToSearch}>{translate('다른 음식 찾아보기', language)}</HanjiButton>
          </HanjiCard>
        )}
      </main>

      <BottomNavigation className="finder-nav" />

      <FloatingScrollButton />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)} isOpen={sidebarOpen} isLoggedIn={isLoggedIn} onClose={() => setSidebarOpen(false)} onMessage={showToast} />
      {toast && <div className="toast show" role="status">{toast}</div>}
      <LoginConfirmDialog open={loginDialogOpen} onCancel={() => setLoginDialogOpen(false)} />
    </div>
  );
}

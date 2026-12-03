import { useTranslatedContent } from '../공통/i18n/content.js';
import { HanjiCard } from '../공통/HanjiControls.jsx';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import FoodRecordActions from '../공통/FoodRecordActions.jsx';
import FoodReviews from '../공통/FoodReviews.jsx';
import { getSessionVersion, hasSession, loadFood, subscribeSession } from '../../JS/공통/backendApi.js';
import { translate, useLanguage } from '../공통/i18n/language.js';
import { readSavedRecords, removeFoodRecord, saveFoodRecord } from '../../JS/공통/foodRecords.js';
import { getFoodCategoryName } from '../../JS/음식 도감/foodCatalog.js';
import AppHeader from '../공통/AppHeader.jsx';
import LoginConfirmDialog from '../공통/LoginConfirmDialog.jsx';
import FoodImage, { prepareFoodPhoto } from '../공통/FoodImage.jsx';
import '../../CSS/음식찾기/food-finder.css';
import '../../CSS/음식도감/encyclopedia.css';

function readSelectedFood() {
  try {
    return JSON.parse(sessionStorage.getItem('kfoodEncyclopediaSelectedFood') || 'null');
  } catch {
    return null;
  }
}

function completeFoodDetails(food) {
  if (!food || typeof food !== 'object') return null;

  return {
    ...food
  };
}

function EmptyDetailMessage({ children }) {
  return <p className="result-empty-message" role="status">{children}</p>;
}

function EmptyFoodDetailTemplate({ onRecord, onOpenInterestList, savedAction, backButton, language }) {
  return (
    <HanjiCard as="article" className="encyclopedia-detail panel encyclopedia-detail-empty" aria-label={translate('음식 상세 화면 틀', language)}>
      {backButton}
      <div className="encyclopedia-hero">
        <figure className="encyclopedia-photo">
          <div className="encyclopedia-empty-image" role="status">{translate('음식 사진이 등록되면 표시됩니다.', language)}</div>
        </figure>
        <div className="encyclopedia-hero-copy">
          <h1>{translate('음식명', language)}</h1>
          <p role="status">{translate('음식 정보가 등록되면 이곳에 표시됩니다.', language)}</p>
        </div>
      </div>
      <section className="record-section">
        <h3>{translate('나의 음식 기록', language)}</h3>
        <p>{translate('이 음식에 대한 나의 관심과 경험을 기록해 보세요.', language)}</p>
        <div className="record-actions">
          {['먹고 싶어요', '먹어봤어요'].map((action, index) => (
            <button
              key={action}
              type="button"
              className={`record-action-${index === 0 ? 'wanted' : 'eaten'}${savedAction === action ? ` recorded recorded-${index === 0 ? 'wanted' : 'eaten'}` : ''}`}
              aria-pressed={savedAction === action}
              onClick={() => onRecord(action)}
            >
              {['♡', '⊙'][index]} {translate(action, language)}
            </button>
          ))}
        </div>
        <FoodRecordActions food={null} showReviews={false} onOpenInterestList={onOpenInterestList} />
      </section>
    </HanjiCard>
  );
}

export default function FoodEncyclopediaPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const summary = useMemo(() => completeFoodDetails(location.state?.food || readSelectedFood()), [location.key, location.state?.food]);
  const [details, setDetails] = useState(null);
  const language = useLanguage();
  const food = details?.id === summary?.id && details ? details : summary;
  const catalogPhoto = location.state?.catalogPhoto;
  const fromCatalog = typeof catalogPhoto === 'string';
  const nextPhoto = fromCatalog ? (summary?.catalogCutout || food?.image) : '';
  const [preparedPhoto, setPreparedPhoto] = useState(null);
  const displayedPhoto = preparedPhoto?.locationKey === location.key ? preparedPhoto.src : catalogPhoto;
  useEffect(() => {
    if (!nextPhoto || nextPhoto === displayedPhoto) return;
    let active = true;
    prepareFoodPhoto(nextPhoto).then(ready => {
      if (active && ready) setPreparedPhoto({ locationKey: location.key, src: nextPhoto });
    });
    return () => { active = false; };
  }, [displayedPhoto, location.key, nextPhoto]);
  const foodNameSource = language === 'ko' ? (food?.nameKo || food?.name)
    : (food?.nameEn || food?.nameKo || food?.name);
  const foodDescriptionSource = language === 'ko'
    ? (food?.descriptionKo || food?.introduction || food?.description)
    : (food?.descriptionEn || food?.descriptionKo || food?.introduction || food?.description);
  const translated = useTranslatedContent([
    ...(language === 'en' && food?.nameEn ? [] : [foodNameSource]),
    ...(language === 'en' && food?.descriptionEn ? [] : [foodDescriptionSource]),
    ...(food?.steps || []).filter(step => language !== 'en' || /[가-힣]/u.test(step)),
    ...(food?.visualReason ? [food.visualReason] : []),
  ], Boolean(food && language !== 'ko'));
  const displayFoodName = language === 'ko' || (language === 'en' && food?.nameEn)
    ? foodNameSource : translated.text(foodNameSource);
  useEffect(() => {
    if (!summary?.id) return;
    let active = true;
    loadFood(summary.id).then(data => { if (active) setDetails(data); })
      .catch(error => { if (active) setToast(error.message); });
    return () => { active = false; };
  }, [summary?.id, language]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loginRequest, setLoginRequest] = useState(null);
  const [savedAction, setSavedAction] = useState('');
  const pendingFoodRecords = useRef(new Set());
  const [toast, setToast] = useState('');
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const isLoggedIn = hasSession();

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!food?.id || !isLoggedIn) {
      setSavedAction('');
      return undefined;
    }
    let active = true;
    setSavedAction('');
    readSavedRecords().then(records => {
      if (!active || getSessionVersion() !== sessionVersion) return;
      const record = records.find(item => String(item.foodId) === String(food.id));
      setSavedAction(record?.action || '');
    }).catch(() => {});
    return () => { active = false; };
  }, [food?.id, isLoggedIn, sessionVersion]);

  function goBackToPreviousScreen() {
    sessionStorage.removeItem('kfoodEncyclopediaSelectedFood');

    if (location.state?.returnTo) {
      navigate(location.state.returnTo, {
        state: location.state.returnState,
        replace: true
      });
      return;
    }

    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) {
      navigate(-1);
      return;
    }

    navigate(fromCatalog ? '/encyclopedia' : '/?openSearch=1');
  }

  async function recordFood(action) {
    if (!isLoggedIn || !hasSession()) {
      setLoginRequest('record');
      return;
    }

    if (!food?.name) {
      setToast('음식 정보가 등록되면 기록할 수 있어요.');
      return;
    }

    const removing = savedAction === action;
    const requestKey = JSON.stringify([sessionVersion, food.id, action, removing]);
    const pending = pendingFoodRecords.current;
    if (pending.has(requestKey)) return;
    pending.add(requestKey);
    try {
      const record = { foodId: food.id, foodName: food.name, category: getFoodCategoryName(food.category), action, savedAt: new Date().toISOString() };
      if (removing) {
        await removeFoodRecord(record);
        if (getSessionVersion() !== sessionVersion) return;
        setSavedAction('');
        setToast(action + ' 기록을 해제했어요.');
      } else {
        await saveFoodRecord(record);
        if (getSessionVersion() !== sessionVersion) return;
        setSavedAction(action);
        setToast(action + ' 기록을 저장했어요.');
      }
    } catch (error) {
      if (getSessionVersion() === sessionVersion && error.name !== 'AbortError') {
        setToast('기록을 저장하지 못했어요. 서버 연결을 확인한 뒤 다시 시도해 주세요.');
      }
    } finally {
      pending.delete(requestKey);
    }
  }

  function openInterestList() {
    if (hasSession()) navigate('/profile');
    else setLoginRequest('interest');
  }

  function finishLogin() {
    setLoginRequest(null);
    if (loginRequest === 'interest') openInterestList();
  }

  const backButton = !fromCatalog && (
    <button type="button" className="encyclopedia-back-button" onClick={goBackToPreviousScreen}>
      <span aria-hidden="true">←</span>{translate('이전 화면으로 돌아가기', language)}
    </button>
  );

  return (
    <div className="app-shell finder-shell encyclopedia-shell">
      <AppHeader
        onBack={goBackToPreviousScreen}
        backLabel={fromCatalog ? translate('뒤로 가기', language) : undefined}
      />

      <main className="finder-main encyclopedia-main">
        {food ? (
          <HanjiCard as="article" className="encyclopedia-detail panel">
            {backButton}
            <div className="encyclopedia-hero">
              <figure className="encyclopedia-photo">
                {food
                  ? <FoodImage
                      food={food}
                      src={displayedPhoto}
                      alt={displayFoodName || translate('음식 사진', language)}
                      fallbackLabel={displayFoodName || foodNameSource}
                    />
                  : <div className="encyclopedia-empty-image" role="status">{translate('음식 사진이 등록되면 표시됩니다.', language)}</div>}
              </figure>
              <div className="encyclopedia-hero-copy">
                <h1>{displayFoodName || translate('음식명', language)}</h1>
                {foodDescriptionSource
                  ? <p>{language === 'ko' ? foodDescriptionSource : translated.text(foodDescriptionSource)}</p>
                  : <EmptyDetailMessage>{translate('음식 설명이 등록되면 표시됩니다.', language)}</EmptyDetailMessage>}
                {food.steps?.length > 0 && (
                  <section className="result-recipe">
                    <h2>{translate('조리법', language)}</h2>
                    <ol>{food.steps.map((step, index) => <li key={index}>{translated.text(step)}</li>)}</ol>
                  </section>
                )}
              </div>
            </div>
            <section className="record-section food-review-entry">
              <h3>{translate('나의 음식 기록', language)}</h3>
              <p>{translate('이 음식에 대한 나의 관심과 경험을 기록해 보세요.', language)}</p>
              <div className="record-actions">
                {['먹고 싶어요', '먹어봤어요'].map((action, index) => (
                  <button
                    key={action}
                    type="button"
                    className={`record-action-${index === 0 ? 'wanted' : 'eaten'}${savedAction === action ? ` recorded recorded-${index === 0 ? 'wanted' : 'eaten'}` : ''}`}
                    aria-pressed={savedAction === action}
                    onClick={() => recordFood(action)}
                  >
                    {['♡', '⊙'][index]} {translate(action, language)}
                  </button>
                ))}
              </div>
              <FoodRecordActions food={food} showReviews={false} onOpenInterestList={openInterestList} />
              <FoodReviews food={food} onLoginRequired={() => setLoginRequest('review')} requireLoginForRating paginateLocally focusComposer={Boolean(location.state?.focusReviewComposer)} />
            </section>

            {translated.status && <p role="status">{translated.status}</p>}

            {food.visualReason && (
              <p className="encyclopedia-visual-reason">비슷하게 보이는 이유: {translated.text(food.visualReason)}</p>
            )}

          </HanjiCard>
        ) : <EmptyFoodDetailTemplate onRecord={recordFood} onOpenInterestList={openInterestList} savedAction={savedAction} backButton={backButton} language={language} />}
      </main>

      <BottomNavigation className="finder-nav" />

      <FloatingScrollButton />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)}
          isOpen={sidebarOpen}
          isLoggedIn={isLoggedIn}
          onClose={() => setSidebarOpen(false)}
          onMessage={setToast}
        />
      {toast && <div className="toast show" role="status">{toast}</div>}
      <LoginConfirmDialog
        open={loginRequest !== null}
        initialStep="login"
        showCancel
        onAuthenticated={finishLogin}
        onCancel={() => setLoginRequest(null)}
      />
    </div>
  );
}

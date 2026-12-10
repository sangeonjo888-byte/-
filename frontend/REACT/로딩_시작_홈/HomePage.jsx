import { HanjiButton } from '../공통/HanjiControls.jsx';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import { SharedNavigationSlot } from '../공통/BottomNavigation.jsx';
import PhotoStackIcon from '../공통/PhotoStackIcon.jsx';
import CameraIcon from '../공통/CameraIcon.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import LiveCameraCapture from '../공통/LiveCameraCapture.jsx';
import AppHeader from '../공통/AppHeader.jsx';
import CommonDesignLayout from '../공통/CommonDesignLayout.jsx';
import { KFoodLoginScreen, KFoodFeatureGuide, MENU_TRANSLATION_GUIDE_CARD, FOOD_JOURNAL_GUIDE_STEPS } from './KFoodEntryScreens.jsx';
import { setLanguage, translate, useLanguage } from '../공통/i18n/language.js';
import { languages as supportedLanguages } from '../공통/i18n/locales.js';
import '../../CSS/로딩_시작_홈/loading-screen.css';
import '../../CSS/로딩_시작_홈/home-screen.css';
import '../../CSS/로딩_시작_홈/entry-screen.css';
import googleMark from '../../assets/entry/google-mark.webp';
import taegeuk from '../../assets/taegeuk.svg';
import atlasLogo from '../../assets/home-atlas/dishcovery-logo.svg';

let hasMountedHomePage = false;
const guideReleaseId = __KFOOD_GUIDE_RELEASE_ID__;
const guidePreferenceKey = `kfoodGuidePageEnabled.${guideReleaseId}`;

const searchPhotoAccept = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';
const searchDescriptionLimit = 500;
const searchPhotoMessages = {
  size: '사진 파일은 10MB 이하여야 해요.',
  type: 'JPG, PNG, WebP 사진만 올릴 수 있어요.',
  animation: '움직이는 사진은 지원하지 않아요.',
  resolution: '사진은 2천만 화소 이하여야 해요.',
  invalid: '사진을 읽지 못했어요. 다른 사진을 선택해 주세요.',
};

async function checkSearchPhoto(file) {
  if (file.size > 10 * 1024 * 1024) throw new Error(searchPhotoMessages.size);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const matches = (offset, signature) => signature.every((byte, index) => bytes[offset + index] === byte);
  const png = matches(0, [137, 80, 78, 71, 13, 10, 26, 10]);
  const webp = matches(0, [82, 73, 70, 70]) && matches(8, [87, 69, 66, 80]);
  const jpeg = matches(0, [255, 216, 255]);
  if (!png && !webp && !jpeg) throw new Error(searchPhotoMessages.type);

  // 캔버스가 애니메이션을 정지 사진으로 바꾸기 전에 원본의 애니메이션 청크를 검사합니다.
  for (let offset = png ? 8 : 12; (png || webp) && offset + 8 <= bytes.length;) {
    const tagOffset = png ? offset + 4 : offset;
    if ((png && matches(tagOffset, [97, 99, 84, 76]))
      || (webp && matches(tagOffset, [65, 78, 73, 77]))) {
      throw new Error(searchPhotoMessages.animation);
    }
    const size = view.getUint32(png ? offset : offset + 4, webp);
    offset += size + (png ? 12 : 8 + (size % 2));
  }
  return png ? 'image/png' : webp ? 'image/webp' : 'image/jpeg';
}

const welcomeFeatures = [
  { id: 'food-finder', title: 'AI 음식 찾기', steps: ['사진이나 설명 중 하나만 입력해도 돼요.', '검색을 눌러 후보를 확인해요.', '후보를 누르고 추가 질문에 답한 뒤, 후보를 다시 골라요.', '결과 1쪽에서 설명·조리법, 2쪽에서 비슷한 음식·리뷰를 확인해요.', '로그인하면 ‘먹고 싶어요’·‘먹어봤어요’ 기록과 리뷰를 저장할 수 있어요.'], icon: 'food' },
  MENU_TRANSLATION_GUIDE_CARD,
  { id: 'encyclopedia', title: '음식 도감', steps: ['음식 분류를 고르고 목록을 살펴봐요.', '검색창에 음식 이름을 입력해 찾아봐요.', '음식 항목을 누르면 상세 페이지가 열려요.', '상세 페이지에서 설명과 조리법을 확인하고 음식 기록을 남겨요.'], icon: 'book' },
  { id: 'journal', title: '음식 기록', steps: FOOD_JOURNAL_GUIDE_STEPS, icon: 'journal' },
  { id: 'convenience', title: '편의점 꿀조합', steps: ['추천 조합을 둘러보거나 상품 사진 등록을 눌러요.', '포장이 잘 보이게 상품 사진을 올리거나 촬영해요.', '인식된 상품을 고르거나 목록에서 직접 선택해요.', '등록된 조합의 상품 구성과 먹는 방법을 확인해요.'], icon: 'store' },
  { id: 'map', title: '지도', steps: ['지도에서 도를 선택해 지역을 살펴봐요.', '지역을 누르면 대표 음식과 방문 기록을 볼 수 있어요.', '방문 기록에 날짜·제목·사진·메모를 입력해요.', '로그인 후 기록을 저장하고 목록에서 확인하거나 수정해요.'], icon: 'map' },
];

function SearchLensIcon({ className = '' }) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 5 5" />
    </svg>
  );
}

function TranslateIcon() {
  return <svg aria-hidden="true" viewBox="0 0 28 25" fill="none" stroke="currentColor"
    strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
    <path d="M13 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5M6 13l3.5-7 3.5 7m-5.8-2.3h4.6M13 11h13m-6.5-3v3m-3 2c1.6 4 4.5 7 9 9m-2-11c-1 5-4 8.3-9 11" />
  </svg>;
}

function PhotoAddIcon() {
  return <svg aria-hidden="true" viewBox="0 0 64 56" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="5" width="43" height="37" rx="7" />
    <path d="m13 32 10-12 10 12H13Z" fill="currentColor" stroke="none" />
    <circle cx="35" cy="16" r="4" fill="currentColor" stroke="none" />
    <circle cx="47" cy="40" r="12" className="photo-add-badge" />
    <path d="M47 34v12m-6-6h12" className="photo-add-plus" />
  </svg>;
}

function DescriptionIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M7 8h5m-5 4h3m3 4-3 1 1-3L19 6l2 2Z" />
  </svg>;
}

function LoadingIllustration({ progress }) {
  return (
    <div className="loading-paper" role="progressbar" aria-label="Dishcovery 로딩 진행" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
      <h1 className="loading-wordmark" aria-label="Dishcovery">
        <span
          className="loading-wordmark-fill brand-lockup"
          lang="en"
          translate="no"
          aria-hidden="true"
          style={{ clipPath: `inset(0 ${100 - progress}% 0 0)` }}
        >
          Dishcovery
        </span>
      </h1>
    </div>
  );
}

function initialScreen(search, isFirstDocumentEntry) {
  const query = new URLSearchParams(search);
  if (query.get('screen') === 'closed') return 'closed';
  if (query.get('screen') === 'loading') return 'loading';
  if (query.get('openSearch') === '1' && sessionStorage.getItem('kfoodLoggedIn') !== null) return 'home';
  if (query.get('screen') === 'start' || query.get('screen') === 'login') return 'start';
  if (query.get('return') === 'home') return 'home';
  if (isFirstDocumentEntry) return 'loading';
  return sessionStorage.getItem('kfoodBackScreen')
    || (sessionStorage.getItem('kfoodLoggedIn') !== null ? 'home' : 'loading');
}

function shouldShowStartupLoading(search, isFirstDocumentEntry) {
  if (!isFirstDocumentEntry) return false;
  const query = new URLSearchParams(search);
  if (query.get('screen') === 'loading') return true;
  if (['closed', 'start', 'login'].includes(query.get('screen')) || query.get('return') === 'home') return false;
  return !(query.get('openSearch') === '1' && sessionStorage.getItem('kfoodLoggedIn') !== null);
}

export default function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const photoInput = useRef(null);
  const galleryButton = useRef(null);
  const changePhotoButton = useRef(null);
  const photoSourceDialog = useRef(null);
  const descriptionInput = useRef(null);
  const searchScreen = useRef(null);
  const photoRequest = useRef(0);
  const searchRequest = useRef(false);
  const isFirstDocumentEntry = useRef(!hasMountedHomePage);
  const startupLoadingPending = useRef(shouldShowStartupLoading(location.search, isFirstDocumentEntry.current));
  const [screen, setScreen] = useState(() => initialScreen(location.search, isFirstDocumentEntry.current));
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [isLoggedIn, setIsLoggedIn] = useState(
    sessionStorage.getItem('kfoodLoggedIn') === 'true'
  );
  const [photoPreview, setPhotoPreview] = useState(
    sessionStorage.getItem('kfoodPhotoDraft') || ''
  );
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [startingSearch, setStartingSearch] = useState(false);
  const [description, setDescription] = useState(() => sessionStorage.getItem('kfoodSearchDraft') || '');
  const [descriptionError, setDescriptionError] = useState('');
  const [toast, setToast] = useState('');
  const [loginNote, setLoginNote] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [guideAfterAccess, setGuideAfterAccess] = useState(false);
  const [guidePageEnabled, setGuidePageEnabled] = useState(
    () => localStorage.getItem(guidePreferenceKey) !== 'false'
  );

  useEffect(() => () => { photoRequest.current += 1; }, []);

  useEffect(() => {
    hasMountedHomePage = true;
  }, []);

  useEffect(() => {
    function syncSidebarLogin(event) {
      if (event.detail?.loggedIn) setIsLoggedIn(true);
    }
    window.addEventListener('kfood:auth-state-change', syncSidebarLogin);
    return () => window.removeEventListener('kfood:auth-state-change', syncSidebarLogin);
  }, []);

  useEffect(() => {
    const query = new URLSearchParams(location.search);

    if (query.get('screen') === 'closed') {
      startupLoadingPending.current = false;
      setScreen('closed');
      return;
    }

    if (query.get('screen') === 'loading') {
      sessionStorage.removeItem('kfoodBackScreen');
      setScreen('loading');
      setLoadingProgress(0);
      const loadingStartedAt = Date.now();
      const progressTimer = window.setInterval(() => {
        setLoadingProgress(Math.min(100, Math.floor(((Date.now() - loadingStartedAt) / 1940) * 100)));
      }, 17);
      const loadingCompleteTimer = window.setTimeout(() => {
        setLoadingProgress(100);
        startupLoadingPending.current = false;
        const hasActiveLogin = sessionStorage.getItem('kfoodLoggedIn') === 'true';
        if (hasActiveLogin) continueToGuide(true);
        else {
          setIsLoggedIn(false);
          setGuideAfterAccess(false);
          setScreen('start');
        }
      }, 2000);
      return () => {
        window.clearInterval(progressTimer);
        window.clearTimeout(loadingCompleteTimer);
      };
    }

    if (query.get('openSearch') === '1' && sessionStorage.getItem('kfoodLoggedIn') !== null) {
      setIsLoggedIn(sessionStorage.getItem('kfoodLoggedIn') === 'true');
      setScreen('home');
      return;
    }

    if (query.get('screen') === 'start') {
      sessionStorage.removeItem('kfoodBackScreen');
      setLoginNote('');
      const hasActiveLogin = sessionStorage.getItem('kfoodLoggedIn') === 'true';
      if (hasActiveLogin) continueToGuide(true);
      else {
        setIsLoggedIn(false);
        setGuideAfterAccess(false);
        setScreen('start');
      }
      return;
    }

    if (query.get('screen') === 'login') {
      setScreen('start');
      setLoginNote('');
      return;
    }

    if (query.get('return') === 'home') {
      sessionStorage.removeItem('kfoodBackScreen');
      setIsLoggedIn(sessionStorage.getItem('kfoodLoggedIn') === 'true');
      setScreen('home');
      return;
    }

    const previousScreen = sessionStorage.getItem('kfoodBackScreen');
    if (previousScreen && !startupLoadingPending.current) {
      sessionStorage.removeItem('kfoodBackScreen');
      setScreen(previousScreen);
      return;
    }

    if (sessionStorage.getItem('kfoodLoggedIn') !== null && !startupLoadingPending.current) {
      setIsLoggedIn(sessionStorage.getItem('kfoodLoggedIn') === 'true');
      setScreen('home');
      return;
    }

    const loadingStartedAt = Date.now();
    const loadingDurationMs = 2000;
    const progressDurationMs = loadingDurationMs - 60;
    setLoadingProgress(0);
    const progressTimer = window.setInterval(() => {
      const elapsed = Date.now() - loadingStartedAt;
      setLoadingProgress(Math.min(100, Math.floor((elapsed / progressDurationMs) * 100)));
    }, 17);
    const loadingCompleteTimer = window.setTimeout(() => {
      setLoadingProgress(100);
      startupLoadingPending.current = false;
      const hasActiveLogin = sessionStorage.getItem('kfoodLoggedIn') === 'true';
      if (hasActiveLogin) continueToGuide(true);
      else {
        setIsLoggedIn(false);
        setGuideAfterAccess(false);
        setScreen('start');
      }
    }, loadingDurationMs);

    return () => {
      window.clearInterval(progressTimer);
      window.clearTimeout(loadingCompleteTimer);
    };
  }, [location.search]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2300);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function goBackFromHome() {
    if (cameraOpen) { setCameraOpen(false); return; }
  }

  function showScreen(nextScreen) {
    setScreen(nextScreen);
    setLoginNote('');
  }

  function updateGuidePageEnabled(enabled) {
    setGuidePageEnabled(enabled);
    localStorage.setItem(guidePreferenceKey, String(enabled));
  }

  function logoutFromSidebar() {
    setIsLoggedIn(false);
    sessionStorage.removeItem('kfoodLoggedIn');
    setGuideAfterAccess(false);
    setSidebarOpen(false);
    showScreen('start');
  }

  function enterHome(loggedIn) {
    setIsLoggedIn(loggedIn);
    sessionStorage.setItem('kfoodLoggedIn', String(loggedIn));
    setGuideAfterAccess(false);
    setScreen('home');
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function continueToGuide(loggedIn) {
    setIsLoggedIn(loggedIn);
    sessionStorage.setItem('kfoodLoggedIn', String(loggedIn));
    // Read the persisted preference at the moment access is granted so the
    // login and guest paths always honor the latest guide toggle value.
    const shouldShowGuide = localStorage.getItem(guidePreferenceKey) !== 'false';
    setGuidePageEnabled(shouldShowGuide);
    if (shouldShowGuide) {
      setGuideAfterAccess(true);
      setScreen('guide');
      return;
    }
    enterHome(loggedIn);
  }

  function finishGoogleLogin() {
    setLoginNote('');
    sessionStorage.removeItem('kfoodBackScreen');
    ['kfoodReturnToFoodEncyclopedia', 'kfoodReturnToFinder', 'kfoodReturnToProfile', 'kfoodMapReturn']
      .forEach(key => sessionStorage.removeItem(key));
    continueToGuide(true);
  }

  async function storePhoto(file) {
    if (!file) return;
    const request = ++photoRequest.current;
    let sourceUrl;
    setPreparingPhoto(true);
    try {
      const format = await checkSearchPhoto(file);
      if (request !== photoRequest.current) return;
      sourceUrl = URL.createObjectURL(file.slice(0, file.size, format));
      const sourceImage = new Image();
      sourceImage.src = sourceUrl;
      await sourceImage.decode();
      if (request !== photoRequest.current) return;
      const { naturalWidth: width, naturalHeight: height } = sourceImage;
      if (width * height > 20_000_000) throw new Error(searchPhotoMessages.resolution);
      const scale = Math.min(1, 900 / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      canvas.getContext('2d').drawImage(sourceImage, 0, 0, canvas.width, canvas.height);
      const compressedPhoto = canvas.toDataURL('image/jpeg', 0.76);
      sessionStorage.setItem('kfoodPhotoDraft', compressedPhoto);
      setPhotoPreview(compressedPhoto);
    } catch (error) {
      if (request === photoRequest.current) {
        const message = Object.values(searchPhotoMessages).includes(error?.message) ? error.message : searchPhotoMessages.invalid;
        setToast(error?.name === 'QuotaExceededError'
          ? '사진을 저장할 공간이 부족해요.'
          : message);
      }
    } finally {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      if (request === photoRequest.current) setPreparingPhoto(false);
    }
  }

  function openPhotoPicker(useCamera = false) {
    if (!photoInput.current) return;
    photoSourceDialog.current?.close();
    if (useCamera) {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        photoInput.current.setAttribute('capture', 'environment');
        photoInput.current.click();
        return;
      }
      setCameraOpen(true);
      return;
    }
    photoInput.current.removeAttribute('capture');
    photoInput.current.click();
  }

  function removePhoto() {
    photoRequest.current += 1;
    sessionStorage.removeItem('kfoodPhotoDraft');
    setPhotoPreview('');
    setPreparingPhoto(false);
    requestAnimationFrame(() => galleryButton.current?.focus({ preventScroll: true }));
  }

  function startFoodSearch() {
    const text = description.trim();
    if (searchRequest.current || preparingPhoto || (!photoPreview && !text)) return;
    if (Array.from(text).length > searchDescriptionLimit) {
      setToast('음식 설명은 500자 이하여야 해요.');
      return;
    }
    // 한글 자모만 있거나 글자가 없는 입력은 서버로 보내지 않습니다.
    const letters = text.normalize('NFKC').replace(/[\u1100-\u11ff\ua960-\ua97f\ud7b0-\ud7ff]/g, ' ');
    if (text && !/[\uac00-\ud7a3\p{Script=Han}\p{Script=Thai}]|\p{L}[\p{L}\p{M}]/u.test(letters)) {
      setDescriptionError('음식이 보이는 대로 적어주세요.');
      descriptionInput.current?.focus();
      return;
    }
    sessionStorage.setItem('kfoodSearchDraft', text);
    sessionStorage.setItem('kfoodSearchMode', photoPreview ? (text ? 'both' : 'photo') : 'description');
    searchRequest.current = true;
    setStartingSearch(true);
    navigate('/food-finder?from=home&start=candidates');
  }

  useEffect(() => {
    if (screen !== 'home') return;
    const target = new URLSearchParams(location.search).get('focusSearch');
    if (target === 'description') descriptionInput.current?.focus();
    if (target === 'photo') (galleryButton.current ?? changePhotoButton.current)?.focus();
  }, [location.search, screen]);

  useEffect(() => {
    const viewport = window.visualViewport;
    const main = searchScreen.current;
    const input = descriptionInput.current;
    if (!viewport || !main || !input) return;

    // 키보드가 레이아웃 위에 겹치는 브라우저에서는 보이는 영역까지만 스크롤 영역을 둡니다.
    function updateKeyboardInset() {
      const focused = document.activeElement === input && viewport.scale === 1;
      const inset = focused ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
      main.style.setProperty('--home-keyboard-inset', `${inset}px`);
    }

    viewport.addEventListener('resize', updateKeyboardInset);
    viewport.addEventListener('scroll', updateKeyboardInset);
    input.addEventListener('focus', updateKeyboardInset);
    input.addEventListener('blur', updateKeyboardInset);
    return () => {
      viewport.removeEventListener('resize', updateKeyboardInset);
      viewport.removeEventListener('scroll', updateKeyboardInset);
      input.removeEventListener('focus', updateKeyboardInset);
      input.removeEventListener('blur', updateKeyboardInset);
    };
  }, [screen]);

  const homeIsVisible = screen === 'home';

  return (
    <CommonDesignLayout enabled={homeIsVisible}
      className={'app-shell has-sticky-header' + (homeIsVisible ? ' is-home is-atlas-home is-search-home' : '') + (homeIsVisible && !isLoggedIn ? ' is-guest' : '')}
      navigation={homeIsVisible ? <SharedNavigationSlot /> : null}>

      {screen === 'loading' && (
        <section className="app-screen loading-screen" aria-label="Dishcovery 로딩 화면">
          <LoadingIllustration progress={loadingProgress} />
        </section>
      )}

      {screen === 'start' && (
        <KFoodLoginScreen
          onGoogleLogin={finishGoogleLogin}
          onLoginMessage={setLoginNote}
          loginMessage={loginNote}
          onContinueAsGuest={() => continueToGuide(false)}
          googleIcon={googleMark}
          language={language}
          languages={supportedLanguages}
          onLanguageChange={setLanguage}
        />
      )}

      {screen === 'closed' && (
        <main className="app-screen kf-entry kf-entry--closed">
          <strong className="brand-lockup" lang="en" translate="no">Dishcovery</strong>
          <h1>{translate('이용을 종료했어요.', language)}</h1>
          <p>{translate('이제 브라우저 탭을 닫아도 돼요.', language)}</p>
          <button className="kf-entry__primary" type="button" onClick={() => navigate('/?return=home', { replace: true })}>
            {translate('다시 열기', language)}
          </button>
        </main>
      )}

      {(screen === 'guide' || screen === 'guest') && (
        <KFoodFeatureGuide
          cards={welcomeFeatures}
          heading="이용 가이드"
          languages={supportedLanguages}
          onLanguageChange={setLanguage}
          guidePageEnabled={guidePageEnabled}
          onGuidePageEnabledChange={updateGuidePageEnabled}
          onStart={() => guideAfterAccess ? enterHome(isLoggedIn) : showScreen('start')}
          startLabel="시작하기"
        />
      )}

      {homeIsVisible && (
        <>
          <AppHeader
            onBack={goBackFromHome}
            showBack={false}
            showCategoryMenu={false}
            brandLabel="Dishcovery"
            brandContent={<img className="atlas-logo" src={atlasLogo} alt="" />}
          />
          <main id="homeScreen" className="home-screen common-design-content" ref={searchScreen}>
            <div className="home-finder-layout">
              <form className="home-finder" id="searchPanel" aria-labelledby="homeFinderTitle" onSubmit={event => { event.preventDefault(); startFoodSearch(); }}>
                <h1 id="homeFinderTitle" className="home-search-title" translate="no"><SearchLensIcon />{translate('음식 찾기', language)}</h1>
                <div className={'home-photo-upload' + (photoPreview ? ' has-photo' : '')} aria-busy={preparingPhoto}>
                  <input ref={photoInput} type="file" accept={searchPhotoAccept} hidden onChange={event => { storePhoto(event.target.files?.[0]); event.target.value = ''; }} />
                  {photoPreview ? <>
                    <img className="home-photo-preview" src={photoPreview} alt={translate('선택한 음식 사진', language)} />
                    <div className="home-photo-controls">
                      <button type="button" ref={changePhotoButton} translate="no" disabled={preparingPhoto} onClick={() => photoSourceDialog.current?.showModal()}>{translate('사진 바꾸기', language)}</button>
                      <button type="button" translate="no" disabled={preparingPhoto} onClick={removePhoto}>{translate('사진 제거', language)}</button>
                    </div>
                  </> : <button type="button" className="home-photo-empty" ref={galleryButton} disabled={preparingPhoto}
                    aria-haspopup="dialog" onClick={() => photoSourceDialog.current?.showModal()}>
                    <PhotoAddIcon />
                    <strong translate="no">{translate('음식 사진을 등록해 보세요', language)}</strong>
                    <span translate="no">{translate('눌러서 사진을 촬영하거나 갤러리에서 선택할 수 있어요.', language)}</span>
                  </button>}
                  {preparingPhoto && <span className="home-photo-loading" role="status" translate="no">{translate('사진을 준비하고 있어요.', language)}</span>}
                </div>
                <div className="home-description-field">
                  <label htmlFor="foodDescription"><DescriptionIcon /><span translate="no">{translate('음식 이름 또는 특징 입력', language)} <small translate="no">{translate('(선택)', language)}</small></span></label>
                  <textarea ref={descriptionInput} id="foodDescription" rows="2" enterKeyHint="enter" translate="no"
                    aria-invalid={Boolean(descriptionError)}
                    aria-describedby={'homeSearchHint' + (descriptionError ? ' foodDescriptionError' : '')}
                    value={description}
                    onChange={event => {
                      setDescriptionError('');
                      const characters = Array.from(event.target.value);
                      if (characters.length > searchDescriptionLimit) setToast('음식 설명은 500자 이하여야 해요.');
                      setDescription(characters.slice(0, searchDescriptionLimit).join(''));
                    }}
                    onKeyDown={event => {
                      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing && event.keyCode !== 229) {
                        event.preventDefault();
                        event.currentTarget.form.requestSubmit();
                      }
                    }}
                    placeholder={translate('예: 빨간 국물에 두부가 들어 있어요.', language)} />
                  {descriptionError && <p id="foodDescriptionError" className="home-finder-error" role="alert">{translate(descriptionError, language)}</p>}
                </div>
                <p className="home-search-hint" id="homeSearchHint" translate="no"><span aria-hidden="true">ⓘ</span>{translate('사진과 설명 중 하나만 입력해도 검색할 수 있어요.', language)}</p>
                <button className="home-finder-submit" type="submit" aria-busy={startingSearch} translate="no"
                  disabled={startingSearch || preparingPhoto || (!photoPreview && !description.trim())}>
                  <SearchLensIcon />{translate(startingSearch ? '검색 중…' : '음식 검색하기', language)}
                </button>
              </form>
              <button className="home-menu-translation" type="button" onClick={() => navigate('/menu-translation')}>
                <TranslateIcon /><span><strong translate="no">{translate('메뉴판 번역하기', language)}</strong><small translate="no">{translate('낯선 한국어 메뉴를 사진으로 번역해 보세요.', language)}</small></span>
                <svg className="home-menu-arrow" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>
              </button>
            </div>
          </main>

          <dialog ref={photoSourceDialog} className="home-photo-source home-photo-sheet" aria-labelledby="homePhotoSourceTitle"
            onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
            <h2 id="homePhotoSourceTitle" translate="no">{translate(photoPreview ? '사진 바꾸기' : '음식 사진 등록', language)}</h2>
            <div className="home-finder-photo-actions">
              <HanjiButton translate="no" onClick={() => openPhotoPicker(true)}><CameraIcon />{translate('사진 촬영', language)}</HanjiButton>
              <HanjiButton translate="no" onClick={() => openPhotoPicker()}><PhotoStackIcon />{translate('갤러리에서 선택', language)}</HanjiButton>
            </div>
            <HanjiButton translate="no" onClick={() => photoSourceDialog.current?.close()}>{translate('취소', language)}</HanjiButton>
          </dialog>

          <FloatingScrollButton />
        </>
      )}

      {homeIsVisible && <ProfileSidebar onOpen={() => setSidebarOpen(true)}
          isOpen={sidebarOpen}
          isLoggedIn={isLoggedIn}
          onLogout={logoutFromSidebar}
          guidePageEnabled={guidePageEnabled}
          onGuidePageEnabledChange={updateGuidePageEnabled}
          onClose={() => setSidebarOpen(false)}
          onMessage={setToast}
        />}

      <LiveCameraCapture
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={storePhoto}
      />

      {toast && <div className="toast show" role="status">{translate(toast, language)}</div>}
    </CommonDesignLayout>
  );
}



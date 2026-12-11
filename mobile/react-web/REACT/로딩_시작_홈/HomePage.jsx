import { HanjiCard, HanjiButton } from '../공통/HanjiControls.jsx';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import PhotoStackIcon from '../공통/PhotoStackIcon.jsx';
import CameraIcon from '../공통/CameraIcon.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import LiveCameraCapture from '../공통/LiveCameraCapture.jsx';
import AppHeader from '../공통/AppHeader.jsx';
import { KFoodLoginScreen, KFoodWelcomeScreen, MENU_TRANSLATION_GUIDE_CARD } from './KFoodEntryScreens.jsx';
import { setLanguage, translate, useLanguage } from '../공통/i18n/language.js';
import { languages as supportedLanguages } from '../공통/i18n/locales.js';
import '../../CSS/로딩_시작_홈/loading-screen.css';
import '../../CSS/로딩_시작_홈/home-screen.css';
import '../../CSS/로딩_시작_홈/entry-screen.css';
import googleMark from '../../assets/entry/google-mark.webp';
import taegeuk from '../../assets/taegeuk.svg';

let hasMountedHomePage = false;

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
  { id: 'food-finder', title: 'AI 음식 찾기', steps: ['사진 또는 음식 특징 설명 중 하나를 입력해요.', '음식 찾아보기를 눌러 후보를 확인해요.', '후보를 누르고 추가 질문에 답한 뒤, 후보를 다시 골라요.', '결과 1쪽에서 설명·조리법, 2쪽에서 비슷한 음식·리뷰를 확인해요.', '로그인하면 ‘먹고 싶어요’·‘먹어봤어요’ 기록과 리뷰를 저장할 수 있어요.'], icon: 'food' },
  MENU_TRANSLATION_GUIDE_CARD,
  { id: 'encyclopedia', title: '음식 도감', steps: ['음식 분류를 고르고 목록을 살펴봐요.', '검색창에 음식 이름을 입력해 찾아봐요.', '음식 항목을 누르면 상세 페이지가 열려요.', '상세 페이지에서 설명과 조리법을 확인하고 음식 기록을 남겨요.'], icon: 'book' },
  { id: 'challenge', title: '챌린지', steps: ['난이도를 고르고 오늘의 미션을 확인해요.', '미션을 눌러 제시 사진과 촬영 안내를 살펴봐요.', '실제 음식을 제시 사진과 비슷한 구도로 촬영하거나 올려요.', '사진을 확인한 뒤 분석을 시작하고 유사도 결과를 봐요.'], icon: 'challenge' },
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
  if (query.get('screen') === 'start' || query.get('screen') === 'login' || query.get('return') === 'home') return false;
  return !(query.get('openSearch') === '1' && sessionStorage.getItem('kfoodLoggedIn') !== null);
}

export default function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const photoInput = useRef(null);
  const galleryButton = useRef(null);
  const descriptionInput = useRef(null);
  const photoRequest = useRef(0);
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
  const [description, setDescription] = useState(() => sessionStorage.getItem('kfoodSearchDraft') || '');
  const [descriptionError, setDescriptionError] = useState('');
  const [toast, setToast] = useState('');
  const [loginNote, setLoginNote] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [guideAfterAccess, setGuideAfterAccess] = useState(false);
  const [guidePageEnabled, setGuidePageEnabled] = useState(
    () => localStorage.getItem('kfoodGuidePageEnabled.v2') !== 'false'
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
        if (sessionStorage.getItem('kfoodLoggedIn') === 'true') continueToGuide(true);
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
      if (sessionStorage.getItem('kfoodLoggedIn') === 'true') continueToGuide(true);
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
    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) {
      navigate(-1);
      return;
    }
  }

  function showScreen(nextScreen) {
    setScreen(nextScreen);
    setLoginNote('');
  }

  function updateGuidePageEnabled(enabled) {
    setGuidePageEnabled(enabled);
    localStorage.setItem('kfoodGuidePageEnabled.v2', String(enabled));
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
    const shouldShowGuide = localStorage.getItem('kfoodGuidePageEnabled.v2') !== 'false';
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
      if (!descriptionInput.current?.value.trim()) setDescriptionError('');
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
    if (useCamera) {
      setCameraOpen(true);
      return;
    }
    photoInput.current.removeAttribute('capture');
    photoInput.current.click();
  }

  function startFoodSearch() {
    if (preparingPhoto) return;
    if (Array.from(description.trim()).length > searchDescriptionLimit) {
      setToast('음식 설명은 500자 이하여야 해요.');
      return;
    }
    const text = description.trim();
    if (!photoPreview && !text) {
      setDescriptionError('사진 또는 음식 설명 중 하나를 입력해 주세요.');
      descriptionInput.current?.focus();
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
    sessionStorage.setItem('kfoodSearchMode', 'both');
    navigate('/food-finder?from=home&start=candidates');
  }

  useEffect(() => {
    if (screen !== 'home') return;
    const target = new URLSearchParams(location.search).get('focusSearch');
    if (target === 'description') descriptionInput.current?.focus();
    if (target === 'photo') galleryButton.current?.focus();
  }, [location.search, screen]);

  const homeIsVisible = screen === 'home';

  return (
    <div className={'app-shell has-sticky-header' + (homeIsVisible ? ' is-home' : '') + (homeIsVisible && !isLoggedIn ? ' is-guest' : '')}>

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

      {(screen === 'guide' || screen === 'guest') && (
        <KFoodWelcomeScreen
          cards={welcomeFeatures}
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
          />
          <main id="homeScreen" className="home-screen">
            <section className="home-welcome-banner" aria-hidden="true" />

            <div className="home-cabinet">
              <HanjiCard className="search-card panel home-search-card" id="searchPanel">
                <div className="home-search-form" id="homeSearchForm">
                  <div className="home-search-heading">
                    <h1>{translate('음식 찾기', language)}</h1>
                    <button className="home-search-help" type="button" aria-label={translate('사진 또는 설명으로 음식 찾기 안내', language)} aria-describedby="homeSearchHelp">?</button>
                    <span className="home-search-tooltip" id="homeSearchHelp" role="tooltip">{translate('음식 사진 또는 특징 설명 중 하나만 입력해도 한국 음식을 찾을 수 있어요.', language)}</span>
                    <HanjiButton className="menu-translate-shortcut home-menu-translate-button" type="button" aria-label={translate('메뉴판 번역', language)} onClick={() => navigate('/menu-translation')}>
                      {translate('메뉴판 번역', language)}
                    </HanjiButton>
                  </div>
                  <div className="home-search-divider" aria-hidden="true" />
                  <div className="home-search-step"><span>01</span><span>{translate('음식 사진 추가하기', language)}</span></div>
                  <section className="home-search-camera" aria-label={translate('음식 사진 업로드 및 촬영', language)}>
                      <button className={'upload-zone finder-upload' + (photoPreview ? ' has-image' : '')} type="button" aria-label={translate('음식 사진 업로드', language)} onClick={() => openPhotoPicker()}>
                        {photoPreview ? (
                          <img className="home-photo-preview" src={photoPreview} alt={translate('선택한 음식 사진', language)} />
                        ) : (
                          <span className="upload-symbol"><PhotoStackIcon /><b>＋</b></span>
                        )}
                      </button>
                      <input ref={photoInput} type="file" accept={searchPhotoAccept} hidden onChange={event => { storePhoto(event.target.files?.[0]); event.target.value = ''; }} />
                      <div className="upload-actions finder-camera-actions">
                        <HanjiButton ref={galleryButton} className="home-photo-upload" type="button" onClick={() => openPhotoPicker()}><PhotoStackIcon />{translate('갤러리', language)}</HanjiButton>
                        <HanjiButton variant="red" className="home-photo-capture" type="button" onClick={() => openPhotoPicker(true)}><CameraIcon />{translate('촬영', language)}</HanjiButton>
                      </div>
                  </section>
                  <label className="home-search-step" htmlFor="foodDescription">
                    <span>02</span>
                    <span>{translate('음식 특징 설명하기 (선택)', language)}</span>
                  </label>
                  <textarea ref={descriptionInput} id="foodDescription" rows="2"
                    aria-invalid={Boolean(descriptionError)}
                    aria-describedby={descriptionError ? 'foodDescriptionError' : undefined}
                    value={description}
                    onChange={event => {
                      setDescriptionError('');
                      const characters = Array.from(event.target.value);
                      if (characters.length > searchDescriptionLimit) setToast('음식 설명은 500자 이하여야 해요.');
                      setDescription(characters.slice(0, searchDescriptionLimit).join(''));
                    }}
                    placeholder={translate('사진 또는 음식 설명 중 하나를 입력해 주세요.', language)} />
                  {descriptionError && <p id="foodDescriptionError" className="home-search-description-error" role="alert">
                    {translate(descriptionError, language)}
                  </p>}
                  <HanjiButton variant="outline" className="search-button" type="button" disabled={preparingPhoto} onClick={startFoodSearch}><span className="search-icon"><SearchLensIcon /></span><span className="search-button-label">{translate('검색', language)}</span></HanjiButton>
                </div>
              </HanjiCard>
            </div>
          </main>

          <BottomNavigation />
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
    </div>
  );
}

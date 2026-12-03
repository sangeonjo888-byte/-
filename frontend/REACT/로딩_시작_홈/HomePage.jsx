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

function initialScreen(search) {
  const query = new URLSearchParams(search);
  if (query.get('openSearch') === '1' && sessionStorage.getItem('kfoodLoggedIn') !== null) return 'home';
  if (query.get('screen') === 'start' || query.get('screen') === 'login') return 'start';
  if (query.get('return') === 'home') return 'home';
  return sessionStorage.getItem('kfoodBackScreen') || 'loading';
}

export default function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const photoInput = useRef(null);
  const [screen, setScreen] = useState(() => initialScreen(location.search));
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [isLoggedIn, setIsLoggedIn] = useState(
    sessionStorage.getItem('kfoodLoggedIn') === 'true'
  );
  const [photoPreview, setPhotoPreview] = useState(
    sessionStorage.getItem('kfoodPhotoDraft') || ''
  );
  const [description, setDescription] = useState(() => sessionStorage.getItem('kfoodSearchDraft') || '');
  const [toast, setToast] = useState('');
  const [loginNote, setLoginNote] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [guideAfterAccess, setGuideAfterAccess] = useState(false);
  const [guidePageEnabled, setGuidePageEnabled] = useState(
    () => localStorage.getItem('kfoodGuidePageEnabled') !== 'false'
  );

  useEffect(() => {
    function syncSidebarLogin(event) {
      if (event.detail?.loggedIn) setIsLoggedIn(true);
    }
    window.addEventListener('kfood:auth-state-change', syncSidebarLogin);
    return () => window.removeEventListener('kfood:auth-state-change', syncSidebarLogin);
  }, []);

  useEffect(() => {
    const query = new URLSearchParams(location.search);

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
    if (previousScreen) {
      sessionStorage.removeItem('kfoodBackScreen');
      setScreen(previousScreen);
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

  function showScreen(nextScreen) {
    setScreen(nextScreen);
    setLoginNote('');
  }

  function updateGuidePageEnabled(enabled) {
    setGuidePageEnabled(enabled);
    localStorage.setItem('kfoodGuidePageEnabled', String(enabled));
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
    const shouldShowGuide = localStorage.getItem('kfoodGuidePageEnabled') !== 'false';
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

  function storePhoto(file) {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const sourceImage = new Image();

      sourceImage.onload = () => {
        const scale = Math.min(1, 900 / Math.max(sourceImage.width, sourceImage.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(sourceImage.width * scale);
        canvas.height = Math.round(sourceImage.height * scale);
        canvas.getContext('2d').drawImage(sourceImage, 0, 0, canvas.width, canvas.height);
        const compressedPhoto = canvas.toDataURL('image/jpeg', 0.76);
        setPhotoPreview(compressedPhoto);

        try {
          sessionStorage.setItem('kfoodPhotoDraft', compressedPhoto);
        } catch {
          setToast('사진은 선택했지만 임시 저장 공간이 부족해요.');
        }
      };

      sourceImage.src = reader.result;
    };

    reader.readAsDataURL(file);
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
    if (!photoPreview && !description.trim()) {
      setToast('음식 사진이나 음식 특징을 입력해 주세요.');
      return;
    }
    sessionStorage.setItem('kfoodSearchDraft', description.trim());
    navigate('/food-finder?from=home&start=candidates');
  }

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
            showCategoryMenu={false}
          />
          <main id="homeScreen" className="home-screen">
            <section className="home-welcome-banner" aria-hidden="true" />

            <div className="home-cabinet">
              <HanjiCard className="search-card panel home-search-card" id="searchPanel">
                <div className="home-search-form" id="homeSearchForm">
                  <div className="home-search-heading">
                    <h1>음식 찾기</h1>
                    <button className="home-search-help" type="button" aria-label="사진 또는 설명으로 음식 찾기 안내" aria-describedby="homeSearchHelp">?</button>
                    <span className="home-search-tooltip" id="homeSearchHelp" role="tooltip">음식 사진 또는 특징 설명 중 하나만 입력해도 한국 음식을 찾을 수 있어요.</span>
                    <HanjiButton className="menu-translate-shortcut home-menu-translate-button" type="button" aria-label={translate('메뉴판 번역', language)} onClick={() => navigate('/menu-translation')}>
                      {translate('메뉴판 번역', language)}
                    </HanjiButton>
                  </div>
                  <div className="home-search-divider" aria-hidden="true" />
                  <div className="home-search-step home-search-optional-step"><span>01</span><span>음식 사진 추가하기 (선택)</span></div>
                  <section className="home-search-camera" aria-label="음식 사진 업로드 및 촬영">
                    <button className={'upload-zone finder-upload' + (photoPreview ? ' has-image' : '')} type="button" aria-label="음식 사진 업로드" onClick={() => openPhotoPicker()}>
                      {photoPreview ? (
                        <img className="home-photo-preview" src={photoPreview} alt="선택한 음식 사진" />
                      ) : (
                        <span className="upload-symbol"><PhotoStackIcon /><b>＋</b></span>
                      )}
                    </button>
                    <input ref={photoInput} type="file" accept="image/*" hidden onChange={event => { storePhoto(event.target.files?.[0]); event.target.value = ''; }} />
                    <div className="upload-actions finder-camera-actions">
                      <HanjiButton className="home-photo-upload" type="button" onClick={() => openPhotoPicker()}><PhotoStackIcon />{translate('갤러리', language)}</HanjiButton>
                      <HanjiButton variant="red" className="home-photo-capture" type="button" onClick={() => openPhotoPicker(true)}><CameraIcon />{translate('촬영', language)}</HanjiButton>
                    </div>
                  </section>
                  <label className="home-search-step" htmlFor="foodDescription"><span>02</span><span>음식 특징 설명하기 (선택)</span></label>
                  <textarea id="foodDescription" rows="2" value={description} onChange={event => setDescription(event.target.value)} placeholder={translate('특징을 적거나 비워도 검색돼요.', language)} />
                  <HanjiButton variant="red" className="search-button" type="button" onClick={startFoodSearch}><span className="search-icon"><SearchLensIcon /></span><span className="search-button-label">{translate('검색', language)}</span></HanjiButton>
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

      {toast && <div className="toast show" role="status">{toast}</div>}
    </div>
  );
}



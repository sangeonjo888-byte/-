import { HanjiCard, HanjiButton } from '../공통/HanjiControls.jsx';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import PhotoStackIcon from '../공통/PhotoStackIcon.jsx';
import CameraIcon from '../공통/CameraIcon.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import AppHeader, { DeviceStatusBar } from '../공통/AppHeader.jsx';
import { GuideCardIcon, KFoodLoginDialog, KFoodLoginScreen, KFoodWelcomeScreen } from './KFoodEntryScreens.jsx';
import { setLanguage, useLanguage } from '../공통/i18n/language.js';
import { languages as supportedLanguages } from '../공통/i18n/locales.js';
import '../../CSS/로딩_시작_홈/loading-screen.css';
import '../../CSS/로딩_시작_홈/home-screen.css';
import '../../CSS/로딩_시작_홈/entry-screen.css';
import googleMark from '../../assets/entry/google-mark.webp';
import taegeuk from '../../assets/taegeuk.svg';

const welcomeFeatures = [
  { id: 'food-finder', title: 'AI 음식 찾기', steps: ['사진 또는 음식 특징 설명 중 하나를 입력해요.', '음식 찾아보기를 눌러 후보를 확인해요.', '후보를 누르고 추가 질문에 답한 뒤, 후보를 다시 골라요.', '결과 1쪽에서 설명·조리법, 2쪽에서 비슷한 음식·리뷰를 확인해요.', '로그인하면 ‘먹고 싶어요’·‘먹어봤어요’ 기록과 리뷰를 저장할 수 있어요.'], icon: 'food' },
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

function HomeFoodSearchIcon() {
  return <span className="home-food-search-icon" aria-hidden="true">AI</span>;
}

function LoadingIllustration({ progress }) {
  return (
    <div className="loading-paper" role="progressbar" aria-label="K-Food Lens 로딩 진행" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
      <h1 className="loading-wordmark" aria-label="K-Food Lens">
        <span
          className="loading-wordmark-fill"
          aria-hidden="true"
          style={{ clipPath: `inset(0 ${100 - progress}% 0 0)` }}
        >
          K-Food Lens
        </span>
      </h1>
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const photoInput = useRef(null);
  const [screen, setScreen] = useState('loading');
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [isLoggedIn, setIsLoggedIn] = useState(
    sessionStorage.getItem('kfoodLoggedIn') === 'true'
  );
  const [photoPreview, setPhotoPreview] = useState(
    sessionStorage.getItem('kfoodPhotoDraft') || ''
  );
  const [description, setDescription] = useState('');
  const [searchPanelOpen, setSearchPanelOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [loginNote, setLoginNote] = useState('');
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [guideAfterAccess, setGuideAfterAccess] = useState(false);
  const [guidePageEnabled, setGuidePageEnabled] = useState(
    () => localStorage.getItem('kfoodGuidePageEnabled') !== 'false'
  );

  useEffect(() => {
    if (screen !== 'home') return undefined;
    const grid = document.querySelector('.app-shell.is-home .home-feature-grid');
    if (!grid) return undefined;

    let frame = 0;
    const fitTitles = () => {
      frame = 0;
      grid.querySelectorAll('.feature-copy b').forEach(title => {
        title.style.removeProperty('--home-title-fit-size');
        const baseSize = Number.parseFloat(window.getComputedStyle(title).fontSize);
        if (!Number.isFinite(baseSize) || baseSize <= 14) return;

        const isWrapped = () => {
          const style = window.getComputedStyle(title);
          const lineHeight = Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.35;
          const verticalPadding = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
          const contentHeight = title.getBoundingClientRect().height - verticalPadding;
          return contentHeight > lineHeight * 1.35;
        };

        if (!isWrapped()) return;
        const shrinkBy = language === 'ja' ? 4 : 2;
        title.style.setProperty('--home-title-fit-size', `${Math.max(14, baseSize - shrinkBy)}px`);
      });
    };
    const scheduleFit = () => {
      if (!frame) frame = window.requestAnimationFrame(fitTitles);
    };

    const resizeObserver = new ResizeObserver(scheduleFit);
    resizeObserver.observe(grid);
    grid.querySelectorAll('.feature-copy b').forEach(title => resizeObserver.observe(title));
    const textObserver = new MutationObserver(scheduleFit);
    textObserver.observe(grid, { subtree: true, childList: true, characterData: true });
    scheduleFit();

    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      textObserver.disconnect();
      grid.querySelectorAll('.feature-copy b').forEach(title => {
        title.style.removeProperty('--home-title-fit-size');
      });
    };
  }, [screen, language]);

  useEffect(() => {
    const query = new URLSearchParams(location.search);

    if (query.get('screen') === 'start') {
      sessionStorage.removeItem('kfoodBackScreen');
      setLoginNote('');
      setLoginDialogOpen(false);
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
      setLoginDialogOpen(true);
      return;
    }

    if (query.get('return') === 'home') {
      sessionStorage.removeItem('kfoodBackScreen');
      setLoginDialogOpen(false);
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
    setLoginDialogOpen(false);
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
    setLoginDialogOpen(false);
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
      photoInput.current.setAttribute('capture', 'environment');
    } else {
      photoInput.current.removeAttribute('capture');
    }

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
      <DeviceStatusBar />

      {screen === 'loading' && (
        <section className="app-screen loading-screen" aria-label="K-Food Lens 로딩 화면">
          <LoadingIllustration progress={loadingProgress} />
        </section>
      )}

      {screen === 'start' && (
        <KFoodLoginScreen
          onGoogleLogin={() => { setLoginNote(''); setLoginDialogOpen(true); }}
          onContinueAsGuest={() => continueToGuide(false)}
          googleIcon={googleMark}
          language={language}
          languages={supportedLanguages}
          onLanguageChange={setLanguage}
        />
      )}

      {loginDialogOpen && (
        <KFoodLoginDialog
          onClose={() => { setLoginDialogOpen(false); setLoginNote(''); }}
          onSuccess={finishGoogleLogin}
          onMessage={setLoginNote}
          message={loginNote}
          onContinueAsGuest={() => { setLoginDialogOpen(false); setLoginNote(''); continueToGuide(false); }}
        />
      )}

      {(screen === 'guide' || screen === 'guest') && (
        <KFoodWelcomeScreen
          cards={welcomeFeatures}
          guidePageEnabled={guidePageEnabled}
          onGuidePageEnabledChange={updateGuidePageEnabled}
          onStart={() => guideAfterAccess ? enterHome(isLoggedIn) : showScreen('start')}
          startLabel="시작하기"
        />
      )}

      {homeIsVisible && (
        <>
          <AppHeader
            onProfileClick={() => setSidebarOpen(open => !open)}
            showStatus={false}
            showCategoryMenu={false}
          />
          <main id="homeScreen" className="home-screen">
            <section className="home-welcome-banner" aria-hidden="true" />

            <div className="home-cabinet">
              <HanjiCard className={'search-card panel home-search-card' + (searchPanelOpen ? ' is-open' : '')} id="searchPanel">
                {!searchPanelOpen ? (
                  <button className="home-search-preview" type="button" onClick={() => setSearchPanelOpen(true)} aria-expanded="false" aria-controls="homeSearchForm">
                    <span className="home-search-camera-badge" aria-hidden="true"><HomeFoodSearchIcon /></span>
                    <strong className="home-search-preview-title">음식 찾기</strong>
                  </button>
                ) : (
                  <div className="home-search-form" id="homeSearchForm">
                    <button className="home-search-expanded-toggle" type="button" aria-label="검색창 접기" aria-expanded="true" aria-controls="homeSearchForm" onClick={() => setSearchPanelOpen(false)}>
                      <span className="home-search-toggle-chevron" aria-hidden="true">⌃</span>
                    </button>
                    <div className="home-search-step home-search-optional-step"><span>01</span><span>음식 사진 추가하기 (선택)</span><button className="home-search-help" type="button" aria-label="사진 또는 설명으로 음식 찾기 안내" aria-describedby="homeSearchHelp">?</button><span className="home-search-tooltip" id="homeSearchHelp" role="tooltip">사진 또는 설명 중 하나만 입력해도 검색이 됩니다.</span></div>
                    <section className="home-search-camera" aria-label="음식 사진 업로드 및 촬영">
                      <button className={'upload-zone finder-upload' + (photoPreview ? ' has-image' : '')} type="button" aria-label="음식 사진 업로드" onClick={() => openPhotoPicker()}>
                        {photoPreview ? (
                          <img className="home-photo-preview" src={photoPreview} alt="선택한 음식 사진" />
                        ) : (
                          <><span className="upload-symbol"><PhotoStackIcon /><b>＋</b></span><span><strong>음식 사진을 올리거나 촬영해 보세요</strong></span><small>JPG, PNG 이미지</small></>
                        )}
                      </button>
                      <input ref={photoInput} type="file" accept="image/*" hidden onChange={event => storePhoto(event.target.files?.[0])} />
                      <div className="upload-actions finder-camera-actions"><HanjiButton className="home-photo-upload" type="button" onClick={() => openPhotoPicker()}><PhotoStackIcon /> 사진 업로드</HanjiButton><HanjiButton variant="red" type="button" onClick={() => openPhotoPicker(true)}><CameraIcon /> 사진 촬영</HanjiButton></div>
                    </section>
                    <label className="home-search-step" htmlFor="foodDescription"><span>02</span> 음식 특징 설명하기 (선택)</label>
                    <textarea id="foodDescription" rows="2" value={description} onChange={event => setDescription(event.target.value)} placeholder="알고 있는 특징이 있다면 적어주세요. 비워두어도 검색할 수 있어요." />
                    <HanjiButton variant="red" className="search-button" type="button" onClick={startFoodSearch}><span className="search-icon"><SearchLensIcon /></span> 음식 찾기</HanjiButton>
                  </div>
                )}
              </HanjiCard>

              <div className="home-feature-grid">
                <HanjiCard as="a" className="feature-card encyclopedia-card" href="/encyclopedia"
                  onClick={event => { event.preventDefault(); navigate('/encyclopedia'); }}>
                  <GuideCardIcon name="book" className="home-feature-guide-icon" />
                  <span className="feature-copy"><b>도감</b></span>
                </HanjiCard>

                <HanjiCard as="a" className="feature-card store-card" href="/store-combos" onClick={event => { event.preventDefault(); navigate('/store-combos'); }}>
                    <GuideCardIcon name="store" className="home-feature-guide-icon" /><span className="feature-copy"><b>편의점 꿀조합</b></span>
                </HanjiCard>
                <HanjiCard as="a" className="feature-card challenge-card" href="/challenge" onClick={event => { event.preventDefault(); navigate('/challenge'); }}>
                    <GuideCardIcon name="challenge" className="home-feature-guide-icon" /><span className="feature-copy"><b>챌린지</b></span>
                </HanjiCard>
                <HanjiCard as="a" className="feature-card map-card" href="/map" onClick={event => { event.preventDefault(); navigate('/map'); }}>
                    <GuideCardIcon name="map" className="home-feature-guide-icon" /><span className="feature-copy"><b>지도</b></span>
                </HanjiCard>
              </div>
            </div>
            <div className="home-maru" aria-hidden="true" />
          </main>

          <BottomNavigation />
          <FloatingScrollButton />
        </>
      )}

      <ProfileSidebar
          isOpen={sidebarOpen}
          isLoggedIn={isLoggedIn}
          onLogout={logoutFromSidebar}
          guidePageEnabled={guidePageEnabled}
          onGuidePageEnabledChange={updateGuidePageEnabled}
          onClose={() => setSidebarOpen(false)}
          onMessage={setToast}
        />

      {toast && <div className="toast show" role="status">{toast}</div>}
    </div>
  );
}



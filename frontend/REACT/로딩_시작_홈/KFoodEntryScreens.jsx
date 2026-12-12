import '../../CSS/로딩_시작_홈/KFoodEntryScreens.css';
import taegeuk from '../../assets/taegeuk.svg';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { translate, useLanguage } from '../공통/i18n/language.js';
import GoogleLoginButton from '../공통/GoogleLoginButton.jsx';
import AppSelect from '../공통/AppSelect.jsx';
import guideFoodPhoto from '../../assets/start-foods/representative-27-1751829a90e050d5.jpg';
import StoreComboGuide from './StoreComboGuide.jsx';
import FoodFinderTutorial from './FoodFinderTutorial.jsx';
import EncyclopediaGuide from './EncyclopediaGuide.jsx';
import MapGuide from './MapGuide.jsx';
import FoodJournalGuide from './FoodJournalGuide.jsx';

const welcomeFoodImages = Object.entries(import.meta.glob('../../assets/start-foods/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }))
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([, url]) => url);

function shufflePhotoOrder(size, avoidFirst = -1) {
  const order = Array.from({ length: size }, (_, index) => index);
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [order[index], order[swap]] = [order[swap], order[index]];
  }
  if (order.length > 1 && order[0] === avoidFirst) [order[0], order[1]] = [order[1], order[0]];
  return order;
}

export const MENU_TRANSLATION_GUIDE_CARD = {
  id: 'menu-translation',
  icon: 'notice',
  title: '메뉴판 번역',
  steps: [
    '갤러리에서 메뉴판 사진을 고르거나 글자가 잘 보이게 촬영해요.',
    '‘사진에서 메뉴 읽기’를 누르면 메뉴판의 글자를 읽어요.',
    '음식 이름의 번역을 확인하세요.',
  ],
};

export const FOOD_JOURNAL_GUIDE_STEPS = [
  '달력에서 날짜를 골라 그날의 음식 기록을 확인해요.',
  '선택한 날짜에 추가하려면 ‘＋ 기록하기’를 눌러요.',
  '음식 이름을 입력하고, 원하면 사진과 메모를 추가해요.',
];

const menuGuideTabs = [
  { id: 'examples', title: '사용 예시' },
  { id: 'result', title: '결과 화면' },
];

function MenuPhotoGuide({ language }) {
  const id = useId();
  const [selection, setSelection] = useState(null);
  const activeTab = selection ?? 'examples';

  function handleTabKey(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : Number(activeTab === 'examples');
    setSelection(menuGuideTabs[nextIndex].id);
    event.currentTarget.querySelectorAll('button')[nextIndex].focus({ preventScroll: true });
  }

  return (
    <div className="kf-entry__menu-photo-guide" data-tab-transition={selection !== null || undefined}>
      <div className="kf-entry__menu-guide-tabs" role="tablist" aria-label={translate('메뉴판 번역', language)} onKeyDown={handleTabKey}>
        {menuGuideTabs.map(tab => (
          <button key={tab.id} id={id + '-tab-' + tab.id} role="tab" type="button"
            aria-selected={activeTab === tab.id} aria-controls={id + '-panel-' + tab.id}
            tabIndex={activeTab === tab.id ? 0 : -1} onClick={() => setSelection(tab.id)}>
            {translate(tab.title, language)}
          </button>
        ))}
      </div>
      <div className="kf-entry__menu-guide-tab-panel kf-entry__menu-guide-examples-panel" id={id + '-panel-examples'} role="tabpanel"
        aria-labelledby={id + '-tab-examples'} hidden={activeTab !== 'examples'} tabIndex={0}>
        <div className="kf-entry__menu-photo-examples">
          <figure>
            <h3>{translate('올바른 예시', language)}</h3>
            <div className="kf-entry__menu-photo-tile">
              <img src={guideFoodPhoto} alt="" />
              <span className="kf-entry__menu-photo-name" lang="ko" translate="no">비빔국수</span>
            </div>
            <figcaption>{translate('음식 이름이 잘 보이도록 찍어 주세요.', language)}</figcaption>
          </figure>
          <figure>
            <h3>{translate('잘못된 예시', language)}</h3>
            <div className="kf-entry__menu-photo-tile">
              <img src={guideFoodPhoto} alt="" />
            </div>
            <figcaption>{translate('음식 이름이 없으면 번역할 수 없어요.', language)}</figcaption>
          </figure>
        </div>
        <div className="kf-entry__menu-photo-notes">
          <p>{translate('여러 메뉴가 있으면 원하는 메뉴 하나를 가까이에서 찍어 주세요.', language)}</p>
          <p>{translate('인식이 안 되면 다시 촬영하거나 직접 입력해 주세요.', language)}</p>
        </div>
      </div>
      <div className="kf-entry__menu-guide-tab-panel" id={id + '-panel-result'} role="tabpanel"
        aria-labelledby={id + '-tab-result'} hidden={activeTab !== 'result'} tabIndex={0}>
        <figure className="kf-entry__menu-guide-result">
          <dl>
            <div>
              <dt>{translate('원문', language)}</dt>
              <dd lang="ko" translate="no">비빔국수</dd>
            </div>
            <div>
              <dt>{translate('번역', language)}</dt>
              <dd>{translate('매콤한 비빔국수', language)}</dd>
            </div>
          </dl>
          <img src={guideFoodPhoto} alt="" />
          <figcaption>{translate('음식 예시 사진', language)}</figcaption>
        </figure>
        <p className="kf-entry__menu-guide-result-tip">{translate('번역된 음식 이름과 사진으로 어떤 음식인지 확인할 수 있어요.', language)}</p>
      </div>
    </div>
  );
}

const DEFAULT_CARDS = [
  { icon: 'food', title: 'AI 음식 찾기', steps: ['사진 또는 음식 특징 설명 중 하나를 입력해요.', '음식 찾아보기를 눌러 후보를 확인해요.', '후보를 누르고 추가 질문에 답한 뒤, 후보를 다시 골라요.', '결과 1쪽에서 설명·조리법, 2쪽에서 비슷한 음식·리뷰를 확인해요.', '로그인하면 음식 기록과 리뷰를 저장할 수 있어요.'], id: 'food-finder' },
  MENU_TRANSLATION_GUIDE_CARD,
  { icon: 'book', title: '음식 도감', steps: ['음식 분류를 고르고 목록을 살펴봐요.', '검색창에 음식 이름을 입력해 찾아봐요.', '음식 항목을 눌러 상세 페이지를 열어요.', '상세 페이지에서 설명·조리법을 확인하고 음식 기록을 남겨요.'], id: 'encyclopedia' },
  { icon: 'journal', title: '음식 기록', steps: FOOD_JOURNAL_GUIDE_STEPS, id: 'journal' },
  { icon: 'store', title: '편의점 꿀조합', steps: ['추천 조합을 보거나 상품 사진 등록을 눌러요.', '포장이 잘 보이게 사진을 올리거나 촬영해요.', '인식된 상품을 고르거나 목록에서 직접 선택해요.', '등록된 조합의 상품 구성과 먹는 방법을 확인해요.'], id: 'convenience' },
  { icon: 'map', title: '음식 지도', steps: ['지도에서 도를 선택해 지역을 살펴봐요.', '지역을 눌러 대표 음식과 방문 기록을 확인해요.', '방문 기록에 날짜·제목·사진·메모를 입력해요.', '로그인 후 기록을 저장하고 목록에서 확인하거나 수정해요.'], id: 'map' },
];

export function GuideCardIcon({ name, className = '' }) {
  const shared = {
    viewBox: '0 0 64 64',
    fill: 'none',
    stroke: '#783b16',
    strokeWidth: 3,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  };

  const icons = {
    journal: <><rect x="17" y="10" width="34" height="44" rx="5" fill="#fff0d2" /><path d="M12 20h10m-10 12h10m-10 12h10M30 24h12m-12 8h12m-12 8h8" /></>,
    notice: <><rect x="15" y="11" width="34" height="42" rx="5" fill="#f7dcae" /><path d="M23 23h18M23 31h13M23 39h10" /><circle cx="46" cy="44" r="10" fill="#e6a84f" /><path d="M46 40v1m0 4v4" /></>,
    food: <><circle cx="27" cy="27" r="17" fill="#f7dcae" /><path d="m40 40 14 14" strokeWidth="6" /><circle cx="27" cy="27" r="9" stroke="#bd7028" /></>,
    book: <><path d="M8 17c10-4 18-2 24 4v34c-6-6-14-8-24-4V17Z" fill="#fff0d2" /><path d="M56 17c-10-4-18-2-24 4v34c6-6 14-8 24-4V17Z" fill="#f7dcae" /><path d="M15 26h11m-11 7h11m22-7H37m11 7H37" /></>,
    store: <><path d="M12 29h40v25H12z" fill="#fff0d2" /><path d="M9 27 15 12h34l6 15" fill="#e9b458" /><path d="M9 27c0 5 8 7 12 1 3 6 10 6 12 0 3 6 10 6 12 0 4 6 12 4 12-1" fill="#b64d2a" /><path d="M21 40h10v14H21zm17 0h8v7h-8" /></>,
    challenge: <><path d="M21 12h22v11c0 10-5 16-11 16s-11-6-11-16V12Z" fill="#eab14d" /><path d="M21 17H12v5c0 8 5 12 13 12m18-17h9v5c0 8-5 12-13 12M32 39v10m-11 5h22M25 49h14" /><path d="m32 17 2.5 5 5.5.8-4 3.9.9 5.4-4.9-2.6-4.9 2.6.9-5.4-4-3.9 5.5-.8L32 17Z" fill="#fff3cf" /></>,
    map: <><path d="m8 18 16-7 16 7 16-7v35l-16 7-16-7-16 7V18Z" fill="#f7e6c4" /><path d="M24 11v35m16-28v35" /><path d="M43 25c0-6 4-10 9-10s9 4 9 10c0 8-9 18-9 18s-9-10-9-18Z" fill="#c8583d" transform="translate(-5 -5) scale(.86)" /><circle cx="47" cy="17" r="3" fill="#fff4dc" /></>,
  };

  return <svg {...shared} className={className} aria-hidden="true">{icons[name] ?? icons.food}</svg>;
}

/**
 * Integration components: all application actions are supplied by the host app.
 * Do not replace your existing login/navigation/locale implementations.
 */
export function KFoodLoginScreen({
  onGoogleLogin, onLoginMessage, loginMessage = '', onContinueAsGuest, googleIcon,
  language = 'ko', languages = [{ code: 'ko', native: '한국어' }], onLanguageChange,
  googleLabel = 'Sign in', guestLabel = '로그인 없이 건너뛰기',
}) {
  const [photoCycle, setPhotoCycle] = useState(() => ({
    order: shufflePhotoOrder(welcomeFoodImages.length),
    position: 0,
  }));
  useEffect(() => {
    const imageCount = welcomeFoodImages.length;
    setPhotoCycle(previous => previous.order.length === imageCount
      ? previous
      : { order: shufflePhotoOrder(imageCount), position: 0 });

    if (imageCount < 2) return undefined;
    const timer = window.setInterval(() => {
      setPhotoCycle(previous => {
        const nextPosition = previous.position + 1;
        if (nextPosition < previous.order.length) return { ...previous, position: nextPosition };

        // Start a newly shuffled full cycle; prevent a repeat across the cycle boundary.
        return {
          order: shufflePhotoOrder(imageCount, previous.order[previous.order.length - 1]),
          position: 0,
        };
      });
    }, 1200);
    return () => window.clearInterval(timer);
  }, [welcomeFoodImages.length]);
  const currentFoodPhoto = welcomeFoodImages[photoCycle.order[photoCycle.position]];
  return (
    <section className="app-screen kf-entry kf-entry--login">
      <div className="kf-entry__top kf-entry__top--brand" aria-label="Dishcovery">
        <strong className="brand-lockup" lang="en" translate="no">Dishcovery</strong>
        <span className="kf-entry__taegeuk" aria-hidden="true">
          <span />
          <img src={taegeuk} alt="" />
          <span />
        </span>
      </div>
      <section className="kf-entry__login-body" aria-label={translate('로그인 선택', language)}>
        <div className="kf-entry__photo">
          {currentFoodPhoto && <img key={currentFoodPhoto} src={currentFoodPhoto} alt="" />}
        </div>
        <div className="kf-entry__controls">
          <GoogleLoginButton onSuccess={onGoogleLogin} onMessage={onLoginMessage} label={googleLabel} icon={googleIcon} />
          {loginMessage && <p className="kf-entry__login-message" role="status">{translate(loginMessage, language)}</p>}
          <button className="kf-entry__text-button" type="button" onClick={onContinueAsGuest}>
            <span className="kf-entry__text-label">{translate(guestLabel, language)}</span>
            <span className="kf-entry__text-arrow" aria-hidden="true">›</span>
          </button>
        </div>
        <div className="kf-entry__login-language">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="9" />
            <path d="M3.5 9h17M3.5 15h17M12 3c2.4 2.4 3.6 5.4 3.6 9s-1.2 6.6-3.6 9c-2.4-2.4-3.6-5.4-3.6-9S9.6 3.6 12 3Z" />
          </svg>
          <AppSelect triggerClassName="kf-entry__login-language-trigger"
            aria-label={translate('언어 선택', language)} value={language} placement="top"
            showChevron={false}
            menuWidth={184} menuMaxHeight={360}
            onChange={event => onLanguageChange?.(event.target.value)}
            options={languages.map(item => ({ value: typeof item === 'string' ? item : item.code, label: typeof item === 'string' ? item : item.native, translateNo: true }))} />
        </div>
      </section>
      <div className="kf-entry__bottom" aria-hidden="true" />
    </section>
  );
}

export function KFoodWelcomeScreen({
  onStart, onCardClick, cards = DEFAULT_CARDS,
  languages, onLanguageChange,
  guidePageEnabled = true, onGuidePageEnabledChange,
  heading = '환영합니다!',
  description = '로그인 없이 사용 가능하지만\n기록은 저장되지 않습니다.',
  startLabel = '시작하기',
  showStartButton = true,
  showGuideToggle = true,
  showHeading = true,
  showDescription = true,
}) {
  const carouselRef = useRef(null);
  const activeCardRef = useRef(0);
  const [activeCard, setActiveCard] = useState(0);
  const [trackIndex, setTrackIndex] = useState(1);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isResettingTrack, setIsResettingTrack] = useState(false);
  const touchStartX = useRef(null);
  const language = useLanguage();
  const [, setTranslationRevision] = useState(0);

  useEffect(() => {
    const updateTranslations = () => setTranslationRevision(revision => revision + 1);
    window.addEventListener('kfood-translations-ready', updateTranslations);
    return () => window.removeEventListener('kfood-translations-ready', updateTranslations);
  }, []);

  function moveCarousel(direction) {
    if (cards.length < 2) return;
    const currentIndex = activeCardRef.current;
    const nextIndex = (currentIndex + direction + cards.length) % cards.length;
    activeCardRef.current = nextIndex;
    setActiveCard(nextIndex);

    // Keep the virtual track bounded even if a fast repeated swipe interrupts
    // transitionend before the loop clone can reset to its matching real slide.
    const isForwardWrap = direction > 0 && currentIndex === cards.length - 1;
    const isBackwardWrap = direction < 0 && currentIndex === 0;
    setTrackIndex(isForwardWrap ? cards.length + 1 : isBackwardWrap ? 0 : nextIndex + 1);
  }

  function selectCard(index) {
    activeCardRef.current = index;
    setActiveCard(index);
    setTrackIndex(index + 1);
  }

  function handleTrackTransitionEnd(event) {
    if (event.target !== event.currentTarget || event.propertyName !== 'transform') return;
    if (trackIndex === 0) {
      setIsResettingTrack(true);
      setTrackIndex(cards.length);
      requestAnimationFrame(() => requestAnimationFrame(() => setIsResettingTrack(false)));
    } else if (trackIndex === cards.length + 1) {
      setIsResettingTrack(true);
      setTrackIndex(1);
      requestAnimationFrame(() => requestAnimationFrame(() => setIsResettingTrack(false)));
    }
  }

  const carouselCards = cards.length > 1 ? [cards[cards.length - 1], ...cards, cards[0]] : cards;

  return (
    <section className={`app-screen kf-entry kf-entry--welcome${language === 'ko' ? '' : ' is-translated'}`}>
      <div className="kf-entry__welcome-spacer" aria-hidden="true" />
      {languages && (
        <div className="kf-entry__guide-language-back">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="9" />
            <path d="M3.5 9h17M3.5 15h17M12 3c2.4 2.4 3.6 5.4 3.6 9s-1.2 6.6-3.6 9c-2.4-2.4-3.6-5.4-3.6-9S9.6 5.4 12 3Z" />
          </svg>
          <AppSelect triggerClassName="kf-entry__guide-language-trigger"
            aria-label={translate('언어 선택', language)} value={language} placement="auto"
            showChevron={false} menuWidth={184} menuMaxHeight={languages.length * 42 + 12}
            options={languages.map(item => ({ value: item.code, label: item.native, translateNo: true }))}
            onChange={event => onLanguageChange?.(event.target.value)}
          />
        </div>
      )}
      <section className="kf-entry__welcome-body">
        {showHeading && <h1>{translate(heading, language)}</h1>}
        {showDescription && <p className="kf-entry__description">{translate(description, language)}</p>}
        <div className="kf-entry__cards" ref={carouselRef}
          onTouchStart={event => {
            if (event.touches.length !== 1 || event.target.closest('input, textarea, select, [contenteditable="true"], .kf-entry__guide-arrow')) {
              touchStartX.current = null;
              return;
            }
            const touch = event.touches[0];
            touchStartX.current = { x: touch.clientX, y: touch.clientY };
            setDragOffset(0);
            setIsDragging(true);
          }}
          onTouchMove={event => {
            if (touchStartX.current === null || event.touches.length !== 1) return;
            const touch = event.touches[0];
            const distance = touch.clientX - touchStartX.current.x;
            const verticalDistance = touch.clientY - touchStartX.current.y;
            if (Math.abs(distance) > Math.abs(verticalDistance) * 1.25) {
              setDragOffset(distance);
            }
          }}
          onTouchEnd={event => {
            if (touchStartX.current === null || event.changedTouches.length !== 1) {
              touchStartX.current = null;
              setIsDragging(false);
              setDragOffset(0);
              return;
            }
            const touch = event.changedTouches[0];
            const distance = touch.clientX - touchStartX.current.x;
            const verticalDistance = touch.clientY - touchStartX.current.y;
            if (Math.abs(distance) >= 52 && Math.abs(distance) > Math.abs(verticalDistance) * 1.25) {
              moveCarousel(distance < 0 ? 1 : -1);
            }
            touchStartX.current = null;
            setIsDragging(false);
            setDragOffset(0);
          }}>
          <div className="kf-entry__track" onTransitionEnd={handleTrackTransitionEnd} style={{ transform: `translate3d(calc(-${(cards.length > 1 ? trackIndex : activeCard) * 100}% + ${dragOffset}px), 0, 0)`, transition: isDragging || isResettingTrack ? 'none' : undefined }}>
            {carouselCards.map((card, virtualIndex) => {
            const index = cards.length > 1 ? (virtualIndex - 1 + cards.length) % cards.length : virtualIndex;
            const position = virtualIndex === (cards.length > 1 ? trackIndex : activeCard) ? 'is-active' : virtualIndex === (cards.length > 1 ? trackIndex + 1 : activeCard + 1) ? 'is-next' : virtualIndex === (cards.length > 1 ? trackIndex - 1 : activeCard - 1) ? 'is-previous' : 'is-hidden';
            const Card = onCardClick ? 'button' : 'article';
            return (
              <div className="kf-entry__slide" key={`${card.id}-${virtualIndex}`}>
                <Card className={`kf-entry__card ${position}`} type={onCardClick ? 'button' : undefined}
                  aria-hidden={position !== 'is-active'} tabIndex={position === 'is-active' ? 0 : -1}
                  onClick={() => { if (position !== 'is-active') selectCard(index); else onCardClick?.(card.id); }}
                  >
                  <span className={`kf-entry__card-icon kf-entry__card-icon--${card.icon}`} aria-hidden="true">
                    <GuideCardIcon name={card.icon} />
                  </span>
                  <strong>{translate(card.title, language)}</strong>
                  <ol className="kf-entry__card-steps">{(card.steps || []).map(step => <li key={step}>{translate(step, language)}</li>)}</ol>
                </Card>
              </div>
            );
            })}
          </div>
          {cards.length > 1 && (
            <>
              <button className="kf-entry__guide-arrow is-previous" type="button" aria-label={translate('이전 페이지', language)} onClick={() => moveCarousel(-1)}>
                <span aria-hidden="true">‹</span>
              </button>
              <button className="kf-entry__guide-arrow is-next" type="button" aria-label={translate('다음 페이지', language)} onClick={() => moveCarousel(1)}>
                <span aria-hidden="true">›</span>
              </button>
            </>
          )}
        </div>
        {cards.length > 1 && (
          <div className="kf-entry__guide-dots">
            {cards.map((card, index) => <button key={card.id} type="button" className={index === activeCard ? 'is-active' : ''} aria-label={translate(card.title, language)} aria-current={index === activeCard ? 'step' : undefined} onClick={() => selectCard(index)} />)}
          </div>
        )}
        {showGuideToggle && <label className="kf-entry__guide-toggle">
          <input type="checkbox" checked={!guidePageEnabled} onChange={event => onGuidePageEnabledChange?.(!event.target.checked)} />
          <span>{translate('다음부터 가이드 보지 않기', language)}</span>
        </label>}
        {showStartButton && <button
          className="kf-entry__primary kf-entry__start"
          type="button"
          onClick={event => {
            event.stopPropagation();
            onStart?.();
          }}
        >
          {translate(startLabel, language)}<span aria-hidden="true">›</span>
        </button>}
      </section>
      <div className="kf-entry__bottom" aria-hidden="true" />
    </section>
  );
}

const guideLanguageConfirmedKey = 'kfoodGuideLanguageConfirmed';
const compactGuideInstructions = {
  vi: 'Chọn một tính năng để xem hướng dẫn.',
  id: 'Pilih fitur untuk melihat panduan.',
};
const guideLanguageLabels = {
  en: ['Select your language', 'Change language', 'Cancel'],
  ko: ['언어 선택', '언어 변경', '취소'],
  ja: ['言語を選択', '言語を変更', 'キャンセル'],
  'zh-CN': ['选择语言', '更改语言', '取消'],
  'zh-TW': ['選擇語言', '變更語言', '取消'],
  vi: ['Chọn ngôn ngữ', 'Đổi ngôn ngữ', 'Hủy'],
  th: ['เลือกภาษา', 'เปลี่ยนภาษา', 'ยกเลิก'],
  id: ['Pilih bahasa', 'Ubah bahasa', 'Batal'],
};

function GuideGlobe() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3.5 9h17m-17 6h17" />
    </svg>
  );
}

export function KFoodFeatureGuide({
  onStart, cards = DEFAULT_CARDS,
  languages, onLanguageChange,
  guidePageEnabled = true, onGuidePageEnabledChange,
  heading = '환영합니다!',
  startLabel = '시작하기',
  showStartButton = true, showGuideToggle = true, popupMode = false,
}) {
  const language = useLanguage();
  const languageTitleId = useId();
  const [hasConfirmedLanguage, setHasConfirmedLanguage] = useState(() => {
    try { return localStorage.getItem(guideLanguageConfirmedKey) === 'true'; }
    catch { return false; }
  });
  const [draftLanguage, setDraftLanguage] = useState(null);
  const activeLanguage = languages?.find(item => item.code === language);
  const showLanguagePicker = !!languages?.length && (!hasConfirmedLanguage || draftLanguage !== null);
  const pickerLanguage = draftLanguage ?? activeLanguage?.code ?? languages?.[0]?.code;
  const [pickerTitle, changeLanguageLabel, cancelLanguageLabel] = guideLanguageLabels[language] ?? guideLanguageLabels.en;
  const pickerRef = useRef(null);
  const headingRef = useRef(null);
  const changeLanguageRef = useRef(null);
  const languageFocus = useRef(null);
  const [selectedId, setSelectedId] = useState(null);
  const selectedCard = cards.find(card => card.id === selectedId);
  const Tutorial = selectedCard?.id === 'food-finder' ? FoodFinderTutorial
    : selectedCard?.id === 'encyclopedia' ? EncyclopediaGuide
    : selectedCard?.id === 'map' ? MapGuide
    : selectedCard?.id === 'journal' ? FoodJournalGuide : null;
  const SelectedGuide = selectedCard?.id === 'convenience' ? StoreComboGuide
    : selectedCard?.id === MENU_TRANSLATION_GUIDE_CARD.id ? MenuPhotoGuide : null;
  const scrollRef = useRef(null);
  const listRef = useRef(null);
  const backRef = useRef(null);
  const listPosition = useRef(null);
  const [hasOpenedGuide, setHasOpenedGuide] = useState(false);

  useLayoutEffect(() => {
    if (languageFocus.current === 'picker') pickerRef.current?.querySelector('input:checked')?.focus();
    if (languageFocus.current === 'heading') headingRef.current?.focus({ preventScroll: true });
    if (languageFocus.current === 'change') changeLanguageRef.current?.focus({ preventScroll: true });
    languageFocus.current = null;
  }, [showLanguagePicker]);

  useLayoutEffect(() => {
    if (!listPosition.current) return;
    if (selectedCard) {
      scrollRef.current.scrollTop = 0;
      backRef.current.focus({ preventScroll: true });
    } else {
      const { id, top } = listPosition.current;
      const list = listRef.current;
      list.scrollTop = top;
      Array.from(list.querySelectorAll('button')).find(button => button.value === id)?.focus({ preventScroll: true });
      listPosition.current = null;
    }
  }, [selectedCard?.id]);

  function openGuide(id) {
    listPosition.current = { id, top: listRef.current.scrollTop };
    setHasOpenedGuide(true);
    setSelectedId(id);
  }

  function confirmLanguage(event) {
    event.preventDefault();
    onLanguageChange?.(pickerLanguage);
    try { localStorage.setItem(guideLanguageConfirmedKey, 'true'); } catch { /* 현재 열린 가이드에는 선택을 유지합니다. */ }
    languageFocus.current = hasConfirmedLanguage ? 'change' : 'heading';
    setHasConfirmedLanguage(true);
    setDraftLanguage(null);
  }

  function cancelLanguageChange() {
    languageFocus.current = 'change';
    setDraftLanguage(null);
  }

  const guideToggle = (
    <label className="kf-entry__guide-toggle">
      <input type="checkbox" checked={!guidePageEnabled} onChange={event => onGuidePageEnabledChange?.(!event.target.checked)} />
      <span>{translate('다음부터 가이드 보지 않기', language)}</span>
    </label>
  );

  return (
    <section className={`app-screen kf-entry kf-entry--welcome is-feature-guide${popupMode ? ' is-guide-popup' : ''}${language === 'ko' ? '' : ' is-translated'}${activeLanguage ? ' has-guide-language' : ''}${selectedCard?.id === 'journal' ? ' is-journal-guide' : ''}`}>
      <div className="kf-entry__welcome-spacer" aria-hidden="true" />
      {(!showLanguagePicker || hasConfirmedLanguage) && <section className={'kf-entry__welcome-body' + (selectedCard ? ' is-guide-detail' : '')} inert={showLanguagePicker}>
        {!selectedCard && <h1 ref={headingRef} tabIndex={-1}>{translate(heading, language)}</h1>}
        <div className="kf-entry__guide-frame">
          <article className={`kf-entry__card is-active kf-entry__guide-panel kf-entry__guide-index-panel${hasOpenedGuide && !selectedCard ? ' has-guide-transition' : ''}`}
            inert={Boolean(selectedCard)}>
            <div ref={listRef} className="kf-entry__guide-scroll" tabIndex={0} role="group"
              aria-label={translate('가이드 기능 선택', language)}>
              <p className="kf-entry__guide-instruction">
                {compactGuideInstructions[language] ?? translate('원하는 기능을 눌러 이용 방법을 확인하세요.', language)}
              </p>
              <ul className="kf-entry__guide-list">
                {cards.map(card => (
                  <li key={card.id}>
                    <button type="button" value={card.id} onClick={() => openGuide(card.id)}>
                      <GuideCardIcon name={card.icon} />
                      <span>{translate(card.title, language)}</span>
                      <span aria-hidden="true">›</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            {showGuideToggle && guideToggle}
          </article>
          {selectedCard && (
            <article className="kf-entry__card is-active kf-entry__guide-panel kf-entry__guide-feature-panel has-guide-transition">
              <button className="kf-entry__guide-back" type="button" ref={backRef} onClick={() => setSelectedId(null)}>
                <span aria-hidden="true">‹</span> {translate('전체 가이드로 돌아가기', language)}
              </button>
              <div ref={scrollRef} className="kf-entry__guide-scroll" tabIndex={0} role="group"
                aria-label={translate(selectedCard.title, language)}>
                {Tutorial ? (
                  <Tutorial language={language} icon={selectedCard.id === 'journal' ? <GuideCardIcon name="journal" /> : undefined} />
                ) : (
                  <div key="feature-detail" className="kf-entry__guide-detail">
                    <span className={`kf-entry__card-icon kf-entry__card-icon--${selectedCard.icon}`} aria-hidden="true">
                      <GuideCardIcon name={selectedCard.icon} />
                    </span>
                    <strong>{translate(selectedCard.title, language)}</strong>
                    {SelectedGuide
                      ? <SelectedGuide language={language} />
                      : <ol className="kf-entry__card-steps">
                        {(selectedCard.steps || []).map(step => <li key={step}>{translate(step, language)}</li>)}
                      </ol>}
                  </div>
                )}
              </div>
            </article>
          )}
        </div>
        {showStartButton && <button
          className="kf-entry__primary kf-entry__start"
          type="button"
          onClick={event => {
            event.stopPropagation();
            onStart?.();
          }}
        >
          {translate(startLabel, language)}<span aria-hidden="true">›</span>
        </button>}
        {activeLanguage && (
          <button className="kf-entry__guide-language-change" type="button" ref={changeLanguageRef}
            onClick={() => {
              languageFocus.current = 'picker';
              setDraftLanguage(language);
            }}>
            <GuideGlobe />
            <span>{changeLanguageLabel}</span>
            <strong lang={language} translate="no">{activeLanguage.native}</strong>
          </button>
        )}
      </section>}
      {showLanguagePicker && (
        <div className={`kf-entry__guide-picker${hasConfirmedLanguage ? ' is-overlay' : ''}`}
          role={hasConfirmedLanguage ? 'dialog' : undefined}
          aria-modal={hasConfirmedLanguage || undefined} aria-labelledby={languageTitleId}>
          <form className="kf-entry__guide-picker-panel" ref={pickerRef} aria-labelledby={languageTitleId}
            onSubmit={confirmLanguage} onKeyDown={event => {
              if (event.key === 'Escape' && hasConfirmedLanguage) cancelLanguageChange();
            }}>
            <header>
              <GuideGlobe />
              <h1 id={languageTitleId}>{pickerTitle}</h1>
            </header>
            <div className="kf-entry__guide-language-options" role="radiogroup" aria-labelledby={languageTitleId}>
              {languages.map(item => (
                <label className="kf-entry__guide-language-option" key={item.code}>
                  <input type="radio" name={languageTitleId} value={item.code} checked={pickerLanguage === item.code}
                    onChange={() => setDraftLanguage(item.code)} />
                  <span lang={item.code} translate="no">{item.native}</span>
                  <span className="kf-entry__guide-language-check" aria-hidden="true">✓</span>
                </label>
              ))}
            </div>
            <button className="kf-entry__guide-continue" type="submit">{translate('계속하기', language)}</button>
            {hasConfirmedLanguage && (
              <button className="kf-entry__guide-language-cancel" type="button" onClick={cancelLanguageChange}>
                {cancelLanguageLabel}
              </button>
            )}
          </form>
        </div>
      )}
      <div className="kf-entry__bottom" aria-hidden="true" />
    </section>
  );
}

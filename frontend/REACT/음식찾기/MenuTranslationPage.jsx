import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AppHeader from '../공통/AppHeader.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import LiveCameraCapture from '../공통/LiveCameraCapture.jsx';
import { HanjiButton, HanjiCard } from '../공통/HanjiControls.jsx';
import PhotoStackIcon from '../공통/PhotoStackIcon.jsx';
import CameraIcon from '../공통/CameraIcon.jsx';
import FoodImage from '../공통/FoodImage.jsx';
import { translate, useLanguage } from '../공통/i18n/language.js';
import { scanMenuImage, translateMenuText } from '../../JS/공통/backendApi.js';
import '../../CSS/음식찾기/menu-translation.css';

function localizedLines(original = [], translated = []) {
  if (!original.length) return translated.filter(Boolean);
  return original.map((line, index) => translated[index] || line).filter(Boolean);
}

export default function MenuTranslationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const targetLanguage = language === 'ko' ? 'en' : language;
  const inputRef = useRef(null);
  const inputPanelRef = useRef(null);
  const pageTitleRef = useRef(null);
  const resultTitleRef = useRef(null);
  const resultScrollRef = useRef(null);
  const previousView = useRef(false);
  const menuRequest = useRef(null);
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [showingResults, setShowingResults] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useLayoutEffect(() => {
    if (showingResults) {
      resultScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
      resultTitleRef.current?.focus({ preventScroll: true });
    } else if (previousView.current) {
      pageTitleRef.current?.focus({ preventScroll: true });
    }
    previousView.current = showingResults;
  }, [showingResults]);

  const resetTranslation = useCallback(() => {
    menuRequest.current?.abort();
    menuRequest.current = null;
    setResult(null);
    setShowingResults(false);
    setBusy('');
    setError('');
  }, []);

  useLayoutEffect(() => {
    resetTranslation();
    return () => menuRequest.current?.abort();
  }, [language, resetTranslation]);

  function registerPhoto(photo) {
    if (!photo) return;
    resetTranslation();
    setFile(photo);
  }

  async function runTranslation(kind, request) {
    if (menuRequest.current) return;
    const controller = new AbortController();
    menuRequest.current = controller;
    setBusy(kind);
    setError('');
    try {
      const data = await request(controller.signal);
      if (controller.signal.aborted || menuRequest.current !== controller) return;
      if (data?.language !== targetLanguage) throw new Error('번역 결과의 언어가 요청과 다릅니다.');
      setResult(data);
      setShowingResults(true);
    } catch {
      if (!controller.signal.aborted && menuRequest.current === controller) {
        setError(translate('요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.', language));
      }
    } finally {
      if (!controller.signal.aborted && menuRequest.current === controller) {
        menuRequest.current = null;
        setBusy('');
      }
    }
  }

  function choosePhoto(camera = false) {
    if (!inputRef.current) return;
    if (camera) { setCameraOpen(true); return; }
    inputRef.current.removeAttribute('capture');
    inputRef.current.click();
  }

  function recognizeMenu() {
    if (!file) {
      setError(translate('메뉴판 사진을 먼저 선택해 주세요.', language));
      return;
    }
    return runTranslation('scan', signal => scanMenuImage(file, targetLanguage, { signal }));
  }

  function translateText(event) {
    event?.preventDefault();
    if (!text.trim()) {
      setError(translate('메뉴 내용을 입력해 주세요.', language));
      return;
    }
    return runTranslation('translate', signal => translateMenuText(text, targetLanguage, { signal }));
  }

  const items = Array.isArray(result?.items) ? result.items : [];
  const englishResult = targetLanguage === 'en';
  const notes = localizedLines(result?.notes, englishResult ? result?.notes_en : result?.notes_translation);
  const goBack = () => {
    if (showingResults) {
      setShowingResults(false);
      return;
    }
    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) navigate(-1);
    else navigate('/?openSearch=1', { replace: true });
  };

  return (
    <div className="app-shell menu-translation-page">
      <AppHeader onBack={goBack} />
      <main className="menu-translation-main">
        <HanjiCard className="menu-translation-card">
          <header className="menu-translation-heading">
            <h1 ref={pageTitleRef} tabIndex={-1}>{translate('메뉴판 번역', language)}</h1>
          </header>

          <div className="menu-translation-stage">
            <div ref={inputPanelRef} className={`menu-translation-inputs${showingResults ? '' : ' is-active'}`} inert={showingResults}>
              <p className="menu-translation-instructions">{translate('메뉴판 사진을 올리거나 촬영하면 음식 이름을 번역해 드려요.', language)}</p>
              <section className="menu-photo-section" aria-labelledby="menu-photo-step-title">
                <h2 id="menu-photo-step-title" className="menu-step-heading">{translate('메뉴판 사진 읽기', language)}</h2>
                <div className="menu-photo-preview">
                  {preview ? <img src={preview} alt={translate('선택한 메뉴판 사진', language)} /> : (
                    <span>{translate('메뉴판 사진을 올리거나 촬영해 주세요.', language)}</span>
                  )}
                </div>
                <input
                  ref={inputRef}
                  className="menu-photo-input"
                  type="file"
                  accept="image/*"
                  aria-label={translate('메뉴판 사진 선택', language)}
                  onChange={event => {
                    registerPhoto(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
                <div className="menu-photo-actions">
                  <HanjiButton type="button" onClick={() => choosePhoto(false)}><PhotoStackIcon />{translate('갤러리', language)}</HanjiButton>
                  <HanjiButton variant="red" type="button" onClick={() => choosePhoto(true)}><CameraIcon />{translate('촬영', language)}</HanjiButton>
                </div>
                <HanjiButton variant="red" className="menu-translate-action" type="button" disabled={Boolean(busy)} onClick={recognizeMenu}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4M8 9h8m-8 3h8m-8 3h5" /></svg>
                  <span>{busy === 'scan' ? translate('메뉴판을 인식하고 있어요…', language) : translate('사진 번역하기', language)}</span>
                </HanjiButton>
              </section>

              <details className="menu-text-section">
                <summary className="menu-text-toggle" id="menu-text-step-title">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6 4 4M5 15 16 4l4 4L9 19l-5 1z" /></svg>
                  <span>{translate('메뉴 직접 입력', language)}</span>
                  <svg className="menu-text-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
                </summary>
                <form className="menu-text-form" aria-labelledby="menu-text-step-title" onSubmit={translateText}>
                  <label className="sr-only" htmlFor="menu-source-text">{translate('메뉴 이름과 가격', language)}</label>
                  <textarea
                    id="menu-source-text"
                    rows={4}
                    value={text}
                    onChange={event => setText(event.target.value)}
                    placeholder={translate('예: 비빔밥 10,000원\n김치찌개 8,000원', language)}
                    maxLength={4000}
                  />
                  <HanjiButton variant="red" type="submit" disabled={Boolean(busy)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h7l4 4v12H7zM14 4v4h4M10 12h5m-5 4h5" /></svg>
                    <span>{busy === 'translate' ? translate('메뉴를 번역하고 있어요…', language) : translate('입력한 메뉴 확인하기', language)}</span>
                  </HanjiButton>
                </form>
              </details>
              {error && <p className="menu-translation-error" role="alert">{error}</p>}
            </div>

            <section className={`menu-translation-results${showingResults ? ' is-active' : ''}`} inert={!showingResults} aria-labelledby="menu-results-title">
              <div className="menu-results-header">
                <h2 id="menu-results-title" ref={resultTitleRef} tabIndex={-1}>{translate('메뉴판 결과', language)}</h2>
                <button type="button" className="menu-results-return" onClick={() => setShowingResults(false)}>
                  {translate('입력으로 돌아가기', language)}
                </button>
              </div>
              <div ref={resultScrollRef} className="menu-results-scroll" role="group" tabIndex={0} aria-labelledby="menu-results-title">
                {items.length ? items.map((item, index) => {
                  const origins = localizedLines(item.origin, englishResult ? item.origin_en : item.origin_translation);
                  const itemNotes = localizedLines(item.notes, englishResult ? item.notes_en : item.notes_translation);
                  return (
                    <article className="menu-result-item" key={`${item.original || item.name || 'item'}-${index}`}>
                      <div className="menu-result-title">
                        <strong>{item.original || item.name || item.recognized_name || '—'}</strong>
                        {item.price_original && <span>{item.price_original}</span>}
                      </div>
                      <p className="menu-result-translation"><b>{translate(englishResult ? '영어 번역' : '번역 결과', language)}:</b> {item.translation || item.short_translation || translate('정확한 번역이 준비되지 않았어요.', language)}</p>
                      {origins.length > 0 && <p><b>{translate('원산지', language)}:</b> {origins.join(' · ')}</p>}
                      {itemNotes.length > 0 && <p><b>{translate('추가 정보', language)}:</b> {itemNotes.join(' · ')}</p>}
                      {item.candidates?.length > 0 && (
                        <div className="menu-result-candidates">
                          <b>{translate('비슷한 음식 후보', language)}</b>
                          <div className="menu-candidate-list">
                            {item.candidates.map((candidate, candidateIndex) => {
                              const name = (englishResult ? candidate.name_en : candidate.name_localized)
                                || candidate.name_ko || candidate.name_en || candidate.name;
                              return (
                                <div className="menu-candidate" key={`${candidate.food_id || candidate.name_ko || 'candidate'}-${candidateIndex}`}>
                                  <FoodImage
                                    food={{ id: candidate.food_id, photos: candidate.photos, name_ko: candidate.name_ko, name_en: candidate.name_en }}
                                    fallbackLabel={name}
                                    alt=""
                                  />
                                  <span>{name}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                }) : result && !result.text && <p>{translate('메뉴판을 읽지 못했어요.', language)}</p>}
                {result?.text && <p className="menu-result-source">{result.text}</p>}
                {notes.length > 0 && <ul className="menu-translation-notes">{notes.map((note, index) => <li key={`${note}-${index}`}>{note}</li>)}</ul>}
              </div>
            </section>
          </div>
        </HanjiCard>
      </main>
      <BottomNavigation />
      <FloatingScrollButton scrollTargetRef={showingResults ? undefined : inputPanelRef} />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)} isOpen={isSidebarOpen} isLoggedIn={sessionStorage.getItem('kfoodLoggedIn') === 'true'} onClose={() => setSidebarOpen(false)} />
      <LiveCameraCapture
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={registerPhoto}
      />
    </div>
  );
}

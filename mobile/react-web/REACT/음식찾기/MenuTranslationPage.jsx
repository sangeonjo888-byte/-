import { useEffect, useRef, useState } from 'react';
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
import '../../CSS/공통/hover-help.css';
import '../../CSS/음식찾기/menu-translation.css';

function localizedLines(original = [], translations = []) {
  return original.map((line, index) => translations?.[index] || line).join(' · ');
}

export default function MenuTranslationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const language = useLanguage();
  const inputRef = useRef(null);
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  // 한국어 화면에서는 한국어 메뉴판을 영어로 읽는 기존 동작을 유지합니다.
  const targetLanguage = language === 'ko' ? 'en' : language;

  useEffect(() => {
    if (!file) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choosePhoto(camera = false) {
    if (!inputRef.current) return;
    if (camera) { setCameraOpen(true); return; }
    inputRef.current.removeAttribute('capture');
    inputRef.current.click();
  }

  async function recognizeMenu() {
    if (!file) return;
    setBusy('scan');
    setError('');
    try {
      const data = await scanMenuImage(file, targetLanguage);
      setResult(data);
      setText(data?.text || '');
    } catch (failure) {
      setError(translate(failure.message || '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.', language));
    } finally {
      setBusy('');
    }
  }

  async function translateText(event) {
    event?.preventDefault();
    if (!text.trim()) {
      setError(translate('메뉴 내용을 입력해 주세요.', language));
      return;
    }
    setBusy('translate');
    setError('');
    try {
      setResult(await translateMenuText(text, targetLanguage));
    } catch (failure) {
      setError(translate(failure.message || '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.', language));
    } finally {
      setBusy('');
    }
  }

  const visibleResult = result?.language === targetLanguage ? result : null;
  const items = Array.isArray(visibleResult?.items) ? visibleResult.items : [];
  const goBack = () => {
    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) navigate(-1);
    else navigate('/?openSearch=1', { replace: true });
  };

  return (
    <div className="app-shell menu-translation-page">
      <AppHeader onBack={goBack} />
      <main className="menu-translation-main">
        <HanjiCard className="menu-translation-card">
          <header className="menu-translation-heading">
            <div className="heading-help-row menu-translation-title-row" data-help-anchor="">
              <h1>{translate('메뉴판 번역', language)}</h1>
              <button type="button" className="heading-help-trigger"
                aria-label={translate('메뉴판 번역 안내', language)} aria-describedby="menuTranslationIntroHelp">?</button>
              <span className="heading-help-tooltip" id="menuTranslationIntroHelp" role="tooltip">
                {translate('메뉴판을 촬영하면 글자를 읽고 음식 이름을 번역해요.', language)}
              </span>
            </div>
          </header>

          <section className="menu-photo-section" aria-label={translate('메뉴판 사진 읽기', language)}>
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
                setFile(event.target.files?.[0] || null);
                setResult(null);
                setError('');
                event.target.value = '';
              }}
            />
            <div className="menu-photo-actions">
              <HanjiButton type="button" onClick={() => choosePhoto(false)}><PhotoStackIcon />{translate('갤러리', language)}</HanjiButton>
              <HanjiButton variant="red" type="button" onClick={() => choosePhoto(true)}><CameraIcon />{translate('촬영', language)}</HanjiButton>
            </div>
            <HanjiButton variant="red" className="menu-translate-action" type="button" disabled={Boolean(busy) || !file} onClick={recognizeMenu}>
              {busy === 'scan' ? translate('메뉴판을 인식하고 있어요…', language) : translate('번역하기', language)}
            </HanjiButton>
            {error && <p className="menu-translation-error" role="alert">{error}</p>}
          </section>

          <section className="menu-text-section">
            <h2 id="menu-text-step-title" className="menu-step-heading">{translate('메뉴 글 확인 또는 직접 입력', language)}</h2>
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
              <HanjiButton variant="red" type="submit" disabled={Boolean(busy) || !text.trim()}>
                {busy === 'translate' ? translate('메뉴를 번역하고 있어요…', language) : translate('입력한 메뉴 확인하기', language)}
              </HanjiButton>
            </form>
          </section>

        </HanjiCard>

        {visibleResult && (
          <section className="menu-translation-results" aria-live="polite">
            <h2>{translate('메뉴판 결과', language)}</h2>
            {visibleResult.text && <p className="menu-result-source">{visibleResult.text}</p>}
            {items.length ? items.map((item, index) => (
              <article className="menu-result-item" key={`${item.original || item.name || 'item'}-${index}`}>
                <div className="menu-result-title">
                  <strong>{item.original || item.name || item.recognized_name || '—'}</strong>
                  {item.price_original && <span>{item.price_original}</span>}
                </div>
                <p className="menu-result-translation"><b>{translate('번역 결과', language)}:</b> {item.translation || item.short_translation || translate('정확한 번역이 준비되지 않았어요.', language)}</p>
                {(item.origin?.length > 0 || item.origin_en?.length > 0) && <p><b>{translate('원산지', language)}:</b> {localizedLines(item.origin, item.origin_translation || item.origin_en)}</p>}
                {(item.notes?.length > 0 || item.notes_en?.length > 0) && <p><b>{translate('추가 정보', language)}:</b> {localizedLines(item.notes, item.notes_translation || item.notes_en)}</p>}
                {item.candidates?.length > 0 && (
                  <div className="menu-result-candidates">
                    <b>{translate('비슷한 음식 후보', language)}</b>
                    <div className="menu-candidate-list">
                      {item.candidates.map((candidate, candidateIndex) => (
                        <div className="menu-candidate" key={`${candidate.food_id || candidate.name_ko || 'candidate'}-${candidateIndex}`}>
                          <FoodImage
                            food={{ id: candidate.food_id, photos: candidate.photos, name_ko: candidate.name_ko, name_en: candidate.name_en }}
                            fallbackLabel={candidate.name_ko || candidate.name_en || candidate.name}
                            alt=""
                          />
                          <span>{candidate.name_localized || (language === 'en' ? candidate.name_en : candidate.name_ko) || candidate.name_en}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            )) : !result.text && <p>{translate('메뉴판을 읽지 못했어요.', language)}</p>}
            {result.notes?.length > 0 && <ul className="menu-translation-notes">{result.notes.map((note, index) => <li key={`${note}-${index}`}>{result.notes_translation?.[index] || note}</li>)}</ul>}
          </section>
        )}
      </main>
      <BottomNavigation />
      <FloatingScrollButton />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)} isOpen={isSidebarOpen} isLoggedIn={sessionStorage.getItem('kfoodLoggedIn') === 'true'} onClose={() => setSidebarOpen(false)} />
      <LiveCameraCapture
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={capturedFile => {
          setFile(capturedFile);
          setResult(null);
          setError('');
        }}
      />
    </div>
  );
}

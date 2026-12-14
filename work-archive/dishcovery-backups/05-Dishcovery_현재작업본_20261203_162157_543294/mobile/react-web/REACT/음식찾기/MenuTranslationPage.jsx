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
import '../../CSS/음식찾기/menu-translation.css';

function localizedLines(original = [], translated = []) {
  return (original || []).map((line, index) => translated?.[index] || line);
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
  const [submitted, setSubmitted] = useState(null);

  useEffect(() => {
    if (!file) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choosePhoto(camera = false) {
    if (busy || !inputRef.current) return;
    if (camera) { setCameraOpen(true); return; }
    inputRef.current.removeAttribute('capture');
    inputRef.current.click();
  }

  async function recognizeMenu() {
    if (busy) return;
    if (!file) {
      setError(translate('메뉴판 사진을 먼저 선택해 주세요.', language));
      return;
    }
    analyze('scan', file, language);
  }

  async function translateText(event) {
    event?.preventDefault();
    if (busy) return;
    if (!text.trim()) {
      setError(translate('메뉴 내용을 입력해 주세요.', language));
      return;
    }
    analyze('translate', text, language);
  }

  function updateInput() {
    setSubmitted(null);
    setResult(null);
    setError('');
  }

  async function analyze(kind, input, locale) {
    setSubmitted({ kind, input, locale });
    setBusy(kind);
    setError('');
    setResult(null);
    try {
      const data = kind === 'scan' ? await scanMenuImage(input, locale) : await translateMenuText(input, locale);
      setResult(data);
      if (kind === 'scan') setText(data?.text || '');
    } catch {
      setError(translate('요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.', language));
    } finally {
      setBusy('');
    }
  }

  useEffect(() => {
    if (submitted && submitted.locale !== language && !busy) analyze(submitted.kind, submitted.input, language);
  }, [submitted, language, busy]);

  const resultLanguage = result?.language || 'en';
  const showOrigin = item => localizedLines(item.origin, resultLanguage === 'en' ? item.origin_en : item.origin_translation);
  const showNotes = item => localizedLines(item.notes, resultLanguage === 'en' ? item.notes_en : item.notes_translation);
  const items = Array.isArray(result?.items) ? result.items : [];
  const goBack = () => {
    if (location.key !== 'default' && Number(window.history.state?.idx) > 0) navigate(-1);
    else navigate('/?openSearch=1', { replace: true });
  };

  return (
    <div className="app-shell menu-translation-page">
      <AppHeader showBrand={false} onBack={goBack} onProfileClick={() => setSidebarOpen(open => !open)} />
      <main className="menu-translation-main">
        <HanjiCard className="menu-translation-card">
          <header className="menu-translation-heading">
            <h1>{translate('메뉴판 번역', language)}</h1>
            <p>{translate('메뉴판을 촬영하면 글자를 읽고 음식 이름을 번역해요. 인식이 안 되면 메뉴를 직접 입력하세요.', language)}</p>
          </header>

          <section className="menu-photo-section" aria-labelledby="menu-photo-step-title">
            <h2 id="menu-photo-step-title" className="menu-step-heading"><span>1</span>{translate('메뉴판 사진 읽기', language)}</h2>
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
              disabled={Boolean(busy)}
              aria-label={translate('메뉴판 사진 선택', language)}
              onChange={event => {
                setFile(event.target.files?.[0] || null);
                updateInput();
                event.target.value = '';
              }}
            />
            <div className="menu-photo-actions">
              <HanjiButton type="button" disabled={Boolean(busy)} onClick={() => choosePhoto(false)}><PhotoStackIcon />{translate('갤러리', language)}</HanjiButton>
              <HanjiButton variant="red" type="button" disabled={Boolean(busy)} onClick={() => choosePhoto(true)}><CameraIcon />{translate('촬영', language)}</HanjiButton>
            </div>
            <HanjiButton variant="red" className="menu-translate-action" type="button" disabled={Boolean(busy)} onClick={recognizeMenu}>
              {busy === 'scan' ? translate('메뉴판을 인식하고 있어요…', language) : translate('사진에서 메뉴 읽기', language)}
            </HanjiButton>
          </section>

          <section className="menu-text-section" aria-labelledby="menu-text-step-title">
            <h2 id="menu-text-step-title" className="menu-step-heading"><span>2</span>{translate('메뉴 글 확인 또는 직접 입력', language)}</h2>
            <form className="menu-text-form" aria-labelledby="menu-text-step-title" onSubmit={translateText}>
              <label className="sr-only" htmlFor="menu-source-text">{translate('메뉴 이름과 가격', language)}</label>
              <textarea
                id="menu-source-text"
                rows={4}
                value={text}
                readOnly={Boolean(busy)}
                onChange={event => {
                  setText(event.target.value);
                  updateInput();
                }}
                placeholder={translate('예: 비빔밥 10,000원\n김치찌개 8,000원', language)}
                maxLength={4000}
              />
              <HanjiButton variant="red" type="submit" disabled={Boolean(busy)}>
                {busy === 'translate' ? translate('메뉴를 번역하고 있어요…', language) : translate('입력한 메뉴 확인하기', language)}
              </HanjiButton>
            </form>
          </section>
        </HanjiCard>

        {error && <p className="menu-translation-error" role="alert">{error}</p>}
        {result && (
          <section className="menu-translation-results" aria-live="polite">
            <h2>{translate('메뉴판 결과', language)}</h2>
            {result.text && <p className="menu-result-source" translate="no">{result.text}</p>}
            {items.length ? items.map((item, index) => (
              <article className="menu-result-item" key={`${item.original || item.name || 'item'}-${index}`}>
                <div className="menu-result-title">
                  <strong translate="no">{(item.name_status === 'ocr_corrected' ? item.name : item.original) || item.name || item.recognized_name || '—'}</strong>
                  {item.price_original && <span translate="no">{item.price_original}</span>}
                </div>
                <p className="menu-result-translation"><b>{translate('번역', language)}:</b> <span translate="no">{item.translation || item.short_translation || item.name}</span></p>
                {!item.translation && <p>{translate('정확한 번역이 준비되지 않았어요.', language)}</p>}
                {item.origin?.length > 0 && <p><b>{translate('원산지', language)}:</b> <span translate="no">{showOrigin(item).join(' · ')}</span></p>}
                {item.notes?.length > 0 && <p><b>{translate('추가 정보', language)}:</b> <span translate="no">{showNotes(item).join(' · ')}</span></p>}
                {item.candidates?.length > 0 && (
                  <div className="menu-result-candidates">
                    <b>{translate('비슷한 음식 후보', language)}</b>
                    <div className="menu-candidate-list">
                      {item.candidates.map((candidate, candidateIndex) => (
                        <div className="menu-candidate" key={`${candidate.food_id || candidate.name_ko || 'candidate'}-${candidateIndex}`}>
                          <FoodImage food={{ id: candidate.food_id }} src={candidate.photos?.[0]} alt="" />
                          <span translate="no">{candidate.name_localized || (resultLanguage === 'en' ? candidate.name_en || candidate.name_ko : candidate.name_ko)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            )) : !result.text && <p>{translate('메뉴판을 읽지 못했어요.', language)}</p>}
            {result.notes?.length > 0 && <ul className="menu-translation-notes">{showNotes(result).map((note, index) => <li key={`${note}-${index}`} translate="no">{note}</li>)}</ul>}
          </section>
        )}
      </main>
      <BottomNavigation />
      <FloatingScrollButton />
      <ProfileSidebar isOpen={isSidebarOpen} isLoggedIn={sessionStorage.getItem('kfoodLoggedIn') === 'true'} onClose={() => setSidebarOpen(false)} />
      <LiveCameraCapture
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={capturedFile => {
          setFile(capturedFile);
          updateInput();
        }}
      />
    </div>
  );
}

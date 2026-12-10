import CommonDesignLayout from '../공통/CommonDesignLayout.jsx';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
import { scanMenuImage } from '../../JS/공통/backendApi.js';
import '../../CSS/공통/hover-help.css';
import '../../CSS/음식찾기/menu-translation.css';

export default function MenuTranslationPage() {
  const navigate = useNavigate();
  const language = useLanguage();
  const inputRef = useRef(null);
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [result, setResult] = useState(null);
  const [confirmedCandidates, setConfirmedCandidates] = useState({});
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
      setConfirmedCandidates({});
    } catch (error) {
      setError(error?.code === 'MENU_EMPTY'
        ? translate('메뉴판이 아니거나 글자를 찾지 못했어요. 메뉴판을 다시 촬영해 주세요.', language)
        : translate(error?.message || '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.', language));
    } finally {
      setBusy('');
    }
  }

  const visibleResult = result?.language === targetLanguage ? result : null;
  const items = Array.isArray(visibleResult?.items) ? visibleResult.items : [];
  const notes = visibleResult?.notes || [];
  const goBack = () => navigate('/?openSearch=1', { replace: true });
  const candidateTranslation = candidate =>
    candidate?.name_localized || (targetLanguage === 'en' ? candidate?.name_en : '') || '';

  return (
    <CommonDesignLayout className="app-shell menu-translation-page">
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
              disabled={Boolean(busy)}
              aria-label={translate('메뉴판 사진 선택', language)}
              onChange={event => {
                setFile(event.target.files?.[0] || null);
                setResult(null);
                setError('');
                event.target.value = '';
              }}
            />
            <div className="menu-photo-actions">
              <HanjiButton type="button" disabled={Boolean(busy)} onClick={() => choosePhoto(false)}><PhotoStackIcon />{translate('갤러리', language)}</HanjiButton>
              <HanjiButton variant="red" type="button" disabled={Boolean(busy)} onClick={() => choosePhoto(true)}><CameraIcon />{translate('촬영', language)}</HanjiButton>
            </div>
            <HanjiButton variant="red" className="menu-translate-action" type="button" disabled={Boolean(busy) || !file} onClick={recognizeMenu}>
              {busy === 'scan' ? translate('메뉴판을 인식하고 있어요…', language) : translate('번역하기', language)}
            </HanjiButton>
            {error && <p className="menu-translation-error" role="alert">{error}</p>}
          </section>

        </HanjiCard>

        {visibleResult && (
          <section className="menu-translation-results" aria-live="polite">
            <h2>{translate('메뉴판 결과', language)}</h2>
            {visibleResult.text && <p className="menu-result-source">{visibleResult.text}</p>}
            {items.length ? items.map((item, index) => {
              const needsConfirmation = item.match_status === 'needs_confirmation';
              const selectedIndex = confirmedCandidates[index];
              const confirmedTranslation = candidateTranslation(item.candidates?.[selectedIndex]);
              const translation = confirmedTranslation || item.translation || item.short_translation;
              return (
                <article className="menu-result-item" key={`${item.original || item.name || 'item'}-${index}`}>
                  <div className="menu-result-title">
                    <strong>{item.recognized_name || item.original || item.name || '—'}</strong>
                    {item.recognized_name && item.price_original && <span>{item.price_original}</span>}
                  </div>
                  <p className="menu-result-translation">
                    {translation
                      ? <><b>{translate(targetLanguage === 'en' ? '영어 번역' : '번역 결과', language)}:</b> {translation}</>
                      : translate('메뉴 이름을 확인해 주세요.', language)}
                  </p>
                  {item.origin?.length > 0 && <p><b>{translate('원산지', language)}:</b> {item.origin.map((line, index) => (targetLanguage === 'en' ? item.origin_en : item.origin_translation)?.[index] || line).join(' · ')}</p>}
                  {item.notes?.length > 0 && <p><b>{translate('추가 정보', language)}:</b> {item.notes.map((line, index) => (targetLanguage === 'en' ? item.notes_en : item.notes_translation)?.[index] || line).join(' · ')}</p>}
                  {item.candidates?.length > 0 && (
                    <div className="menu-result-candidates">
                      <b>{translate(needsConfirmation ? '메뉴판과 대조해 음식을 선택해 주세요.' : '비슷한 음식 후보', language)}</b>
                      <div className="menu-candidate-list">
                        {item.candidates.map((candidate, candidateIndex) => {
                          const translatedName = candidateTranslation(candidate);
                          const canConfirm = needsConfirmation && Boolean(translatedName);
                          const Card = canConfirm ? 'button' : 'div';
                          const confirmProps = canConfirm ? {
                            type: 'button',
                            'aria-pressed': selectedIndex === candidateIndex,
                            onClick: () => setConfirmedCandidates(current => ({ ...current, [index]: candidateIndex }))
                          } : {};
                          return <Card className="menu-candidate" key={`${candidate.food_id || candidate.name_ko || 'candidate'}-${candidateIndex}`} {...confirmProps}>
                            <FoodImage
                              food={{ id: candidate.food_id, photos: candidate.photos, name_ko: candidate.name_ko, name_en: candidate.name_en }}
                              fallbackLabel={candidate.name_ko || candidate.name_en || candidate.name}
                              alt=""
                            />
                            <span>{needsConfirmation || !translatedName ? candidate.name_ko || translatedName : translatedName}
                              {needsConfirmation && translatedName && translatedName !== candidate.name_ko && <small>{translatedName}</small>}
                            </span>
                          </Card>;
                        })}
                      </div>
                    </div>
                  )}
                </article>
              );
            }) : !visibleResult.text && <p>{translate('메뉴판을 읽지 못했어요.', language)}</p>}
            {notes.length > 0 && <ul className="menu-translation-notes">{notes.map((note, index) => <li key={`${note}-${index}`}>{(targetLanguage === 'en' ? visibleResult.notes_en : visibleResult.notes_translation)?.[index] || note}</li>)}</ul>}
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
    </CommonDesignLayout>
  );
}

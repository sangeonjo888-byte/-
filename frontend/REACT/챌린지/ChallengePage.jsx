import { api, asFood, foodPhotoFallback, getSessionVersion, hasSession, imageUrl, loadFoodPhotoIndex, subscribeSession } from '../../JS/공통/backendApi.js';
import { useLanguage, translate } from '../공통/i18n/language.js';
import { useDialogFocus } from '../../JS/공통/useDialogFocus.js';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import AppSelect from '../공통/AppSelect.jsx';
import { HanjiCard, HanjiButton } from '../공통/HanjiControls.jsx';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import '../../CSS/챌린지/challenge.css';
import '../../CSS/공통/hover-help.css';
import AppHeader from '../공통/AppHeader.jsx';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import PhotoStackIcon from '../공통/PhotoStackIcon.jsx';
import LoginConfirmDialog from '../공통/LoginConfirmDialog.jsx';

const cameraIcon = <svg key="challenge-camera-icon" className="challenge-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path key="camera-body" d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle key="camera-lens" cx="12" cy="13" r="4"/></svg>;
const uploadIcon = <svg key="challenge-upload-icon" className="challenge-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect key="upload-frame" x="4" y="4" width="16" height="16" rx="2"/><circle key="upload-sun" cx="9" cy="9" r="1"/><path key="upload-mountain" d="m20 15-5-5L5 20"/></svg>;
const difficulties = ["beginner", "intermediate", "advanced"];
const difficultyLabels = {
  beginner: "초급",
  intermediate: "중급",
  advanced: "상급"
};

function DifficultySelector({ difficulty, onChange, t }) {
  return (
    <div className="challenge-difficulty" role="group" aria-label={t('챌린지 난이도 선택')}>
      <div>
        {difficulties.map((level, levelIndex) => (
          <button
            key={level}
            type="button"
            className={difficulty === level ? "is-selected" : ""}
            aria-pressed={difficulty === level}
            onClick={() => onChange(level)}
          >
            <span className="challenge-level-icon" aria-hidden="true">
              {[0, 1, 2].map(bar => <i key={bar} className={bar <= levelIndex ? 'is-filled' : ''} />)}
            </span>
            <span>{t(difficultyLabels[level])}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ChallengeImage({ src, fallbackSrc = '', fallbackSources = [], fallbackLabel = '', alt, className = '', t = translate }) {
  const sources = [...new Set([
    src,
    ...(Array.isArray(fallbackSources) ? fallbackSources : [fallbackSources]),
    fallbackSrc
  ].map(imageUrl).filter(Boolean))];
  const sourceKey = sources.join('\n');
  const [sourceIndex, setSourceIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setSourceIndex(0);
    setFailed(false);
  }, [sourceKey]);

  const image = sources[sourceIndex];
  if (!image || failed) {
    return <div className={`${className} challenge-empty-image`} role="status">{fallbackLabel ? t(fallbackLabel) : t('참고 사진을 불러오는 중이에요.')}</div>;
  }

  return <img className={className} src={image} alt={t(alt)} onError={() => {
    if (sourceIndex + 1 < sources.length) setSourceIndex(index => index + 1);
    else setFailed(true);
  }} />;
}

function ChallengeRecordPhoto({ src, label, t }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return failed
    ? <div className="challenge-personal-record-photo challenge-personal-record-photo-fallback" role="img" aria-label={t(label)}>{t(label)}</div>
    : <img className="challenge-personal-record-photo" src={src} alt={`${t(label)} ${t('기록 사진')}`} onError={() => setFailed(true)} />;
}

export default function ChallengePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const language = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loginIntent, setLoginIntent] = useState(null);
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const [analysisLoginOpen, setAnalysisLoginOpen] = useState(false);
  const [params, setParams] = useSearchParams();
  const difficulty = difficulties.includes(params.get('difficulty')) ? params.get('difficulty') : 'beginner';
  const isCapture = params.get('view') === 'capture';
  const isRecordsPage = location.pathname === '/challenge/records';
  const shellRef = useRef(null);
  const scrollByStep = useRef({});
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const [photoStep, setPhotoStep] = useState('capture');
  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const cameraPanel = useDialogFocus(cameraOpen, () => setCameraOpen(false));
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [missions, setMissions] = useState([]);
  const [score, setScore] = useState(null);
  const analysisRequest = useRef(null);
  const [ranking, setRanking] = useState(null);
  const [season, setSeason] = useState('');
  const [personalStats, setPersonalStats] = useState(null);
  const [personalRecords, setPersonalRecords] = useState([]);
  const [personalLoading, setPersonalLoading] = useState(false);
  const [personalError, setPersonalError] = useState('');
  const [recordPhotoUrls, setRecordPhotoUrls] = useState({});
  const [visibleRecordPhotos, setVisibleRecordPhotos] = useState({});
  const [recordActionId, setRecordActionId] = useState(null);
  const [pendingRecordDelete, setPendingRecordDelete] = useState(null);
  const recordPhotoUrlsRef = useRef({});
  const recordConfirmPanel = useDialogFocus(Boolean(pendingRecordDelete), () => {
    if (recordActionId === null) setPendingRecordDelete(null);
  });
  const mission = missions.find(item => item.difficulty === difficulty);
  const reference = imageUrl(mission?.reference?.url);
  const referenceFallback = foodPhotoFallback(mission?.food?.food_id);
  const referenceFallbackSources = mission?.food?.photos || [];
  const referenceFallbackLabel = mission?.food?.name_ko || mission?.food?.name_en || mission?.nameKo || mission?.name || '';
  const rankingSeasons = Array.isArray(ranking?.available_seasons) && ranking.available_seasons.length
    ? ranking.available_seasons
    : ranking?.season ? [ranking.season] : [];
  const rankingEntries = Array.isArray(ranking?.entries) ? ranking.entries : [];
  const [notice, setNotice] = useState('');
  const showReview = isCapture && Boolean(previewUrl) && photoStep !== 'capture';
  const showResult = showReview && photoStep === 'result' && Boolean(score);
  const step = isRecordsPage ? 'records' : showResult ? 'result'
    : showReview ? (analyzing ? 'analysis' : 'review') : isCapture ? 'capture' : 'overview';
  const t = value => translate(value, language);

  function rememberScroll() {
    const shell = shellRef.current;
    scrollByStep.current[step] = {
      main: shell?.querySelector(':scope > main')?.scrollTop || 0,
      shell: shell?.scrollTop || 0,
      page: document.scrollingElement?.scrollTop || 0
    };
  }

  useLayoutEffect(() => {
    const shell = shellRef.current;
    const position = scrollByStep.current[step];
    shell?.querySelector(':scope > main')?.scrollTo({ top: position?.main || 0, behavior: 'instant' });
    shell?.scrollTo({ top: position?.shell || 0, behavior: 'instant' });
    document.scrollingElement?.scrollTo({ top: position?.page || 0, behavior: 'instant' });
  }, [step]);

  useEffect(() => {
    if (isRecordsPage && !hasSession()) setLoginIntent('records');
  }, [isRecordsPage]);

  function finishChallengeLogin() {
    setLoginIntent(null);
    if (loginIntent === 'records' && !isRecordsPage) navigate('/challenge/records');
  }

  function cancelChallengeRecordsLogin() {
    setLoginIntent(null);
    if (isRecordsPage) navigate('/challenge', { replace: true });
  }

  // 같은 난이도에서는 이전 단계로 돌아가도 등록 사진과 스크롤을 유지합니다.
  useEffect(() => {
    scrollByStep.current = {};
    setPhotoStep('capture');
    setScore(null);
    setPhoto(null);
    setNotice('');
  }, [difficulty]);

  useEffect(() => {
    setAnalyzing(false);
    setCameraOpen(false);
    closeAnalysisLogin();
    return () => {
      analysisRequest.current?.abort();
      analysisRequest.current = null;
    };
  }, [isCapture, difficulty]);

  function selectPhoto(nextPhoto) {
    rememberScroll();
    analysisRequest.current?.abort();
    analysisRequest.current = null;
    setScore(null);
    setAnalyzing(false);
    setNotice('');
    setPhoto(nextPhoto);
    setPhotoStep('review');
  }

  function moveToPhotoStep(nextStep) {
    rememberScroll();
    setPhotoStep(nextStep);
  }

  useEffect(() => {
    if (!photo) { setPreviewUrl(''); return undefined; }
    const url = URL.createObjectURL(photo);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    if (!cameraOpen) return undefined;
    let stream;
    let alive = true;
    setCameraReady(false);
    setCameraError('');
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('카메라를 사용할 수 없는 환경입니다.');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (!alive) { stream.getTracks().forEach(track => track.stop()); return; }
        videoRef.current.srcObject = stream;
      } catch (error) {
        if (alive) setCameraError(error.message || '카메라를 열 수 없습니다. 브라우저 권한을 확인해 주세요.');
      }
    })();
    return () => { alive = false; stream?.getTracks().forEach(track => track.stop()); };
  }, [cameraOpen]);

  useEffect(() => {
    let active = true;
    if (isRecordsPage) {
      setMissions([]);
      return () => { active = false; };
    }
    Promise.all([
      Promise.allSettled(difficulties.map(level => api('/challenges/today?difficulty=' + level))),
      loadFoodPhotoIndex()
    ]).then(([results, photoIndex]) => {
      if (!active) return;
      setMissions(results.flatMap((item, index) => {
        if (item.status !== 'fulfilled') return [];
        const mission = item.value;
        const foodId = Number(mission.food?.food_id);
        const catalogPhotos = photoIndex.get(foodId) || [];
        const referenceUrl = catalogPhotos[0] || mission.reference?.url;
        return [{
          ...mission,
          reference: { ...mission.reference, url: referenceUrl },
          food: { ...mission.food, photos: [...catalogPhotos.map(url => ({ url })), ...(mission.food?.photos || [])] },
          difficulty: difficulties[index],
          name: asFood(mission.food).name
        }];
      }));
      const current = results[difficulties.indexOf(difficulty)];
      if (current.status === 'rejected') setNotice(current.reason.message);
    });
    return () => { active = false; };
  }, [difficulty, isRecordsPage, language]);

  useEffect(() => {
    setRanking(null);
    if (isCapture || isRecordsPage || !hasSession()) return;
    const request = new AbortController();
    const query = new URLSearchParams({ difficulty });
    if (season) query.set('season', season);
    api('/rankings?' + query, { auth: true, sessionGuard: true, signal: request.signal })
      .then(data => { if (!request.signal.aborted && sessionVersion === getSessionVersion()) setRanking(data); })
      .catch(error => { if (!request.signal.aborted && error.name !== 'AbortError') setNotice(error.message); });
    return () => request.abort();
  }, [difficulty, isCapture, isRecordsPage, season, sessionVersion]);

  useEffect(() => {
    if (isCapture || !isRecordsPage || !hasSession()) {
      setPersonalLoading(false);
      setPersonalStats(null);
      setPersonalRecords([]);
      setPersonalError('');
      return undefined;
    }
    const request = new AbortController();
    const isCurrent = () => !request.signal.aborted && sessionVersion === getSessionVersion();
    setPersonalLoading(true);
    setPersonalStats(null);
    setPersonalRecords([]);
    setPersonalError('');
    Promise.allSettled([
      api('/users/me/stats', { auth: true, sessionGuard: true, signal: request.signal }),
      api('/users/me/challenges', { auth: true, sessionGuard: true, signal: request.signal }),
    ]).then(([statsResult, recordsResult]) => {
      if (!isCurrent()) return;
      if (statsResult.status === 'fulfilled') setPersonalStats(statsResult.value);
      else setPersonalError(statsResult.reason.message || t('내 챌린지 통계를 불러오지 못했어요.'));
      if (recordsResult.status === 'fulfilled') setPersonalRecords(Array.isArray(recordsResult.value) ? recordsResult.value : []);
      else setPersonalError(recordsResult.reason.message || t('챌린지 기록을 불러오지 못했어요.'));
    }).finally(() => { if (isCurrent()) setPersonalLoading(false); });
    return () => request.abort();
  }, [isCapture, isRecordsPage, sessionVersion]);

  useEffect(() => () => {
    Object.values(recordPhotoUrlsRef.current).forEach(URL.revokeObjectURL);
    recordPhotoUrlsRef.current = {};
  }, [sessionVersion]);

  useEffect(() => {
    setRecordPhotoUrls({});
    setVisibleRecordPhotos({});
    setPendingRecordDelete(null);
    setRecordActionId(null);
  }, [sessionVersion]);

  async function showRecordPhoto(record) {
    const recordId = record.record_id;
    if (recordPhotoUrls[recordId]) {
      setVisibleRecordPhotos(current => ({ ...current, [recordId]: !current[recordId] }));
      return;
    }
    setRecordActionId(recordId);
    setPersonalError('');
    try {
      const response = await api(`/challenge-records/${recordId}/photo`, { auth: true, sessionGuard: true, raw: true });
      const blob = await response.blob();
      if (sessionVersion !== getSessionVersion()) return;
      const url = URL.createObjectURL(blob);
      recordPhotoUrlsRef.current[recordId] = url;
      setRecordPhotoUrls(current => ({ ...current, [recordId]: url }));
      setVisibleRecordPhotos(current => ({ ...current, [recordId]: true }));
    } catch (error) {
      if (sessionVersion === getSessionVersion()) setPersonalError(error.message || t('기록 사진을 불러오지 못했어요.'));
    } finally { if (sessionVersion === getSessionVersion()) setRecordActionId(null); }
  }

  async function confirmRecordDelete() {
    if (!pendingRecordDelete || recordActionId !== null) return;
    const { type, record } = pendingRecordDelete;
    const recordId = record.record_id;
    setRecordActionId(recordId);
    setPersonalError('');
    try {
      if (type === 'photo') {
        await api(`/challenge-records/${recordId}/photo`, { auth: true, method: 'DELETE' });
        const url = recordPhotoUrlsRef.current[recordId];
        if (url) URL.revokeObjectURL(url);
        delete recordPhotoUrlsRef.current[recordId];
        setRecordPhotoUrls(current => { const next = { ...current }; delete next[recordId]; return next; });
        setVisibleRecordPhotos(current => ({ ...current, [recordId]: false }));
        setPersonalRecords(current => current.map(item => item.record_id === recordId ? { ...item, photo_url: null } : item));
        setNotice(t('기록 사진을 삭제했어요.'));
      } else {
        await api(`/challenge-records/${recordId}`, { auth: true, method: 'DELETE' });
        const url = recordPhotoUrlsRef.current[recordId];
        if (url) URL.revokeObjectURL(url);
        delete recordPhotoUrlsRef.current[recordId];
        setRecordPhotoUrls(current => { const next = { ...current }; delete next[recordId]; return next; });
        setPersonalRecords(current => current.filter(item => item.record_id !== recordId));
        const [statsResult, rankingResult] = await Promise.allSettled([
          api('/users/me/stats', { auth: true }),
          api('/rankings?' + new URLSearchParams({ difficulty, ...(season ? { season } : {}) }), { auth: true }),
        ]);
        if (statsResult.status === 'fulfilled') setPersonalStats(statsResult.value);
        if (rankingResult.status === 'fulfilled') setRanking(rankingResult.value);
        setNotice(t('챌린지 기록과 사진을 삭제했어요.'));
      }
      setPendingRecordDelete(null);
    } catch (error) {
      setPersonalError(error.message || t('요청한 기록을 삭제하지 못했어요.'));
    } finally { setRecordActionId(null); }
  }

  function openAnalysisLogin() {
    setAnalysisLoginOpen(true);
  }

  function closeAnalysisLogin() {
    setAnalysisLoginOpen(false);
  }

  function finishAnalysisLogin() {
    closeAnalysisLogin();
    analyze();
  }

  async function analyze() {
    if (!mission || !photo || analyzing) return;
    if (!hasSession()) {
      openAnalysisLogin();
      return;
    }
    rememberScroll();
    const body = new FormData();
    body.append('image_file', photo, photo.name || 'challenge.jpg');
    body.append('mission_id', mission.mission_id);
    const request = new AbortController();
    analysisRequest.current?.abort();
    analysisRequest.current = request;
    setScore(null);
    setNotice('');
    setAnalyzing(true);
    try {
      const result = await api('/challenge-records', { method: 'POST', body, auth: true, sessionGuard: true, signal: request.signal });
      if (analysisRequest.current === request && !request.signal.aborted) {
        setScore(result);
        setPhotoStep('result');
      }
    } catch (error) {
      if (analysisRequest.current === request && !request.signal.aborted && error.name !== 'AbortError') {
        if (error.status === 401 || !hasSession()) openAnalysisLogin();
        else setNotice(error.message);
      }
    } finally {
      if (analysisRequest.current === request) {
        analysisRequest.current = null;
        setAnalyzing(false);
      }
    }
  }

  function takePhoto() {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    canvas.toBlob(blob => { if (blob) { selectPhoto(blob); setCameraOpen(false); } }, 'image/jpeg', 0.92);
  }

  function openPhotoPicker(useCamera = false) {
    if (!inputRef.current) return;
    if (useCamera) inputRef.current.setAttribute('capture', 'environment');
    else inputRef.current.removeAttribute('capture');
    inputRef.current.click();
  }

  function handleBack() {
    if (cameraOpen) { setCameraOpen(false); return; }
    if (analyzing) return;
    if (showResult) { moveToPhotoStep('review'); return; }
    if (showReview) { moveToPhotoStep('capture'); return; }
    if (isRecordsPage) { navigate('/challenge'); return; }
    if (isCapture) {
      rememberScroll();
      navigate('/challenge?difficulty=' + difficulty);
      return;
    }
    navigate('/?return=home');
  }

  function renderPersonalHistory() {
    if (!hasSession()) return <div className="challenge-records-content" aria-hidden="true" />;

    return <div className="challenge-records-content">
      {personalError && <p className="challenge-personal-error" role="alert">{t(personalError)}</p>}
      {personalLoading ? <p role="status">{t('챌린지 통계와 기록을 불러오는 중이에요.')}</p> : <>
        {personalStats && <dl className="challenge-personal-stats">
          <div><dt>{t('누적 경험치')}</dt><dd>{new Intl.NumberFormat(language).format(personalStats.total_exp || 0)} XP</dd></div>
          <div><dt>{t('현재 등급')}</dt><dd>{t(personalStats.grade || '새싹')}</dd></div>
          <div><dt>{t('연속 참여일')}</dt><dd>{new Intl.NumberFormat(language).format(personalStats.streak || 0)}{t('일')}</dd></div>
          <div><dt>{t('다음 등급까지 남은 경험치')}</dt><dd>{personalStats.next_grade_exp > 0 ? `${new Intl.NumberFormat(language).format(personalStats.next_grade_exp)} XP` : t('최고 등급')}</dd></div>
        </dl>}
        <h2>{t('도전 기록')}</h2>
        {personalRecords.length === 0 ? <p className="challenge-personal-empty">{t('저장된 챌린지 기록이 아직 없어요.')}</p> : <ol className="challenge-personal-records">
          {personalRecords.map(record => {
            const recordId = record.record_id;
            const foodName = language === 'en' ? (record.food_name_en || record.food_name_ko) : record.food_name_ko;
            return <li key={recordId}>
              <article className="challenge-personal-record">
                <div className="challenge-personal-record-heading"><strong>{t(foodName || '음식 챌린지')}</strong><span>{t(difficultyLabels[record.difficulty] || record.difficulty)}</span></div>
                <p>{record.mission_date} · {t('유사도')} {new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(record.total_score || 0)} · {t('획득 경험치')} {new Intl.NumberFormat(language).format(record.exp || 0)} XP</p>
                <div className="challenge-personal-record-actions">
                  {record.photo_url && <>
                    <button type="button" disabled={recordActionId === recordId} onClick={() => showRecordPhoto(record)}>{recordActionId === recordId ? t('처리 중…') : t(visibleRecordPhotos[recordId] ? '사진 숨기기' : '기록 사진 보기')}</button>
                    <button type="button" disabled={recordActionId === recordId} onClick={() => setPendingRecordDelete({ type: 'photo', record })}>{t('사진 삭제')}</button>
                  </>}
                  <button type="button" disabled={recordActionId === recordId} onClick={() => setPendingRecordDelete({ type: 'record', record })}>{t('기록 삭제')}</button>
                </div>
                {record.photo_url && visibleRecordPhotos[recordId] && recordPhotoUrls[recordId] && <ChallengeRecordPhoto src={recordPhotoUrls[recordId]} label={foodName || '음식 챌린지'} t={t} />}
                {!record.photo_url && <span className="challenge-personal-no-photo">{t('기록 사진이 없습니다.')}</span>}
              </article>
            </li>;
          })}
        </ol>}
      </>}
    </div>;
  }

  return <div ref={shellRef} className="app-shell challenge-page">
    <AppHeader key="challenge-header" onBack={handleBack} />
    <input key="challenge-photo-input" ref={inputRef} type="file" accept="image/*" hidden onChange={event => { const file = event.target.files?.[0]; if (file) { selectPhoto(file); setCameraOpen(false); } event.target.value = ''; }} />
    {isRecordsPage ? <main key="challenge-records" className="challenge-empty challenge-records-page"><div className="challenge-overview-sheet challenge-records-sheet">
      <header className="challenge-intro"><h1>{t('내 챌린지 기록과 통계')}</h1></header>
      {renderPersonalHistory()}
    </div></main> : showResult ? <main key="challenge-result" className="challenge-photo-review challenge-result"><div className="challenge-review-sheet">
      <small>{t('음식 사진 챌린지')} · {t('결과')}</small><header className="challenge-result-heading"><span aria-hidden="true"/><h1>{t('챌린지 결과')}</h1></header>
      <section className="challenge-analysis-progress"><h2>{t('사진 유사도 점수')}</h2><strong>{score.total_score}</strong><div className="challenge-analysis-track"><span style={{ width: score.total_score + '%' }} /></div></section>
      <h2>{t('사진 비교 결과')}</h2><div className="challenge-photo-comparison"><figure><ChallengeImage src={reference} fallbackSrc={referenceFallback} fallbackSources={referenceFallbackSources} fallbackLabel={referenceFallbackLabel} alt="앱 제시 사진" t={t}/><figcaption>{t('앱 제시 사진')}</figcaption></figure><figure><ChallengeImage src={previewUrl} alt="내 촬영 사진" t={t}/><figcaption>{t('내 촬영 사진')}</figcaption></figure></div>
      <section className="challenge-review"><h3>{t('AI 분석 피드백')}</h3><ul>{Object.entries(score.subscores).map(([name, value]) => <li key={name}>{t(name)} · {value}</li>)}</ul></section>{score.recorded ? <section className="challenge-review challenge-result-points"><h3>{t('이번 챌린지 획득 포인트')}</h3><strong>{score.exp}</strong><p>{t(score.stats?.grade || '')}</p></section> : <p className="challenge-guest-result-note">{t('로그인 없이 사용 가능하지만 기록은 저장되지 않습니다.')}</p>}
    </div></main> : showReview && analyzing ? <main key="challenge-analysis" className="challenge-photo-review challenge-analysis"><div className="challenge-review-sheet">
      <small>{t('음식 사진 챌린지')} · {t('3단계')}</small><h1>{t('AI 사진 분석 중')}</h1><p>{t('두 사진을 비교하는 단계예요.')}</p><div className="challenge-photo-comparison"><figure><ChallengeImage src={reference} fallbackSrc={referenceFallback} fallbackSources={referenceFallbackSources} fallbackLabel={referenceFallbackLabel} alt="앱 제시 사진" t={t}/><figcaption>{t('앱 제시 사진')}</figcaption></figure><figure><ChallengeImage src={previewUrl} alt="내 촬영 사진" t={t}/><figcaption>{t('내 촬영 사진')}</figcaption></figure></div>
      <section className="challenge-analysis-progress"><div className="challenge-analysis-ring">{cameraIcon}<small>{t('AI 분석')}</small></div><h2>{t('사진을 비교하고 있어요')}</h2><p>{t('음식의 모양 · 색상 · 배치 · 촬영 구도')}</p><div className="challenge-analysis-track" role="progressbar" aria-label={t('사진 비교 중')} /></section>
      <section className="challenge-review"><h3>{t('AI가 확인하는 항목')}</h3><ul><li>{t('음식의 전체적인 형태')}</li><li>{t('재료와 색상의 배치')}</li><li>{t('사진의 촬영 방향과 구도')}</li><li>{t('참고 사진과의 전체적인 유사도')}</li></ul></section>
    </div></main> : showReview ? <main key="challenge-review" className="challenge-photo-review"><div className="challenge-review-sheet">
      <small>{t('음식 사진 챌린지')} · {t('2단계')}</small><h1>{t('촬영한 사진을 확인해 주세요')}</h1><p>{t('사진이 괜찮다면 AI 유사도 분석을 시작할 수 있어요.')}</p><h2>{t('내가 촬영한 사진')}</h2><figure className="challenge-selected-photo"><img src={previewUrl} alt={t('내가 촬영하거나 업로드한 음식 사진')}/></figure>
      <div className="challenge-review-photo-actions"><HanjiButton type="button" onClick={() => openPhotoPicker()}>{uploadIcon} {t('갤러리')}</HanjiButton><HanjiButton variant="red" type="button" onClick={() => setCameraOpen(true)}>{cameraIcon} {t('촬영')}</HanjiButton></div><h2>{t('참고 사진과 비교하기')}</h2><div className="challenge-photo-comparison"><figure><ChallengeImage src={reference} fallbackSrc={referenceFallback} fallbackSources={referenceFallbackSources} fallbackLabel={referenceFallbackLabel} alt="앱 제시 사진" t={t}/><figcaption>{t('앱 제시 사진')}</figcaption></figure><figure><ChallengeImage src={previewUrl} alt="내 촬영 사진" t={t}/><figcaption>{t('내 촬영 사진')}</figcaption></figure></div><section className="challenge-review"><h3>ⓘ {t('분석 전 확인')}</h3><p>{t('음식이 잘 보이고 흔들리지 않은 사진인지 확인해 주세요.')}</p></section>
      {score
        ? <button className="challenge-analyze" type="button" onClick={() => moveToPhotoStep('result')}>{t('챌린지 결과')}</button>
        : <button className="challenge-analyze" type="button" disabled={!mission} onClick={analyze}>{t('분석하기')}</button>}
    </div></main> : isCapture ? <main key="capture" className="challenge-capture">
      <HanjiCard className="challenge-capture-panel" aria-labelledby="challengeCaptureTitle">
        <header className="challenge-intro section-heading finder-page-heading">
          <span className="heading-icon" aria-hidden="true">{cameraIcon}</span>
          <div><h1 id="challengeCaptureTitle">{t('음식 사진 챌린지')}</h1><p>{t('제시된 사진과 비슷하게 촬영해 보세요.')}</p></div>
        </header>
        <div className="field-label challenge-step"><span>01</span> {t('앱이 제시한 사진')}</div>
        <div className="challenge-reference-panel"><ChallengeImage src={reference} fallbackSrc={referenceFallback} fallbackSources={referenceFallbackSources} fallbackLabel={referenceFallbackLabel} className="challenge-reference" alt="앱 제시 사진" t={t}/></div>
        <div className="field-label challenge-step"><span>02</span> {t('나의 음식 사진 촬영')}</div>
        <section className="challenge-camera" aria-label={t('나의 음식 사진')}><div className={'challenge-preview finder-upload' + (previewUrl ? ' has-image' : '')}>{previewUrl ? <img src={previewUrl} alt={t('내가 선택한 음식 사진')}/> : <span className="upload-symbol finder-upload-icon"><PhotoStackIcon/><b>＋</b></span>}</div><div className="challenge-camera-actions"><HanjiButton type="button" onClick={() => openPhotoPicker()}>{uploadIcon} {t('갤러리')}</HanjiButton><HanjiButton variant="red" type="button" onClick={() => setCameraOpen(true)}>{cameraIcon} {t('촬영')}</HanjiButton></div></section>
        {previewUrl && <button className="challenge-analyze" type="button" onClick={() => moveToPhotoStep('review')}>{t('촬영 사진 미리보기')}</button>}
        <section className="challenge-guide"><h2>{t('촬영 TIP')}</h2><ul className="challenge-tips"><li><div><h3>{t('음식 전체 담기')}</h3><p>{t('음식이 사진 안에 잘 보이도록 촬영해 주세요.')}</p></div></li><li><div><h3>{t('비슷한 구도 맞추기')}</h3><p>{t('앱이 제시한 사진의 촬영 방향과 배치를 참고해 주세요.')}</p></div></li><li><div><h3>{t('실제 음식 촬영하기')}</h3><p>{t('인터넷 이미지가 아닌 실제 음식 사진을 사용해 주세요.')}</p></div></li></ul><section className="challenge-review"><h3>{t('사진 제출 전 확인')}</h3><p>{t('사진이 흔들리거나 너무 어둡지 않은지 확인해 주세요.')}</p></section><p className="challenge-guide-status" role="status">{photo ? t('촬영하거나 업로드한 사진을 확인해 주세요.') : t('사진을 먼저 촬영해 주세요')}</p></section>
      </HanjiCard>
    </main> : <main key="overview" className="challenge-empty">
      <div className="challenge-overview-sheet">
        <header key="challenge-intro" className="challenge-intro">
          <div className="heading-help-row"><h1 key="challenge-title">{t('음식 챌린지')}</h1><button key="challenge-help-trigger" className="heading-help-trigger" type="button" aria-label={t('음식 챌린지 설명')} aria-describedby="challengeIntroHelp">?</button><span key="challenge-help-copy" className="heading-help-tooltip" id="challengeIntroHelp" role="tooltip">{t('오늘의 음식 사진을 확인한 뒤 비슷한 구도로 촬영해 도전해 보세요.\n제출한 사진의 유사도를 평가합니다.')}</span></div>
        </header>

        <HanjiCard key="today-challenge-card" className="challenge-card-main" aria-label={t('오늘의 미션')}>
          <DifficultySelector
            key="today-difficulty-selector"
            difficulty={difficulty}
            t={t}
            onChange={level => {
              if (level === difficulty) return;
              setSeason('');
              setParams({ difficulty: level });
            }}
          />
          <div key="today-mission-label" className="challenge-today-heading">
            <span>{t('오늘의 미션')}</span>
          </div>
          <div key="today-reference-frame" className="challenge-overview-reference-frame">
            <ChallengeImage key="today-reference-image" src={reference} fallbackSrc={referenceFallback} fallbackSources={referenceFallbackSources} fallbackLabel={referenceFallbackLabel} alt={mission?.name || '앱 제시 사진'} t={t} className="challenge-reference challenge-overview-reference" />
          </div>
          <p key="today-challenge-copy" className="challenge-overview-mission-copy">{mission ? <>{t(mission.nameKo || mission.name)} · {t(mission.guide).split(/(?<=[.!?。！？])\s*/u).map((sentence, index) => <span key={`today-guide-sentence-${index}`}>{index > 0 && <br />}{sentence}</span>)}</> : t('오늘의 챌린지를 불러오는 중입니다.')}</p>
          <div key="today-challenge-score-row" className="challenge-row"><small key="similarity-score">{t('사진 유사도 평가')}</small><small key="completion-points">{t('완료 시 점수 획득')}</small></div>
          <div className="challenge-start-row"><Link key="today-challenge-start" className="challenge-start-link" to={"/challenge?view=capture&difficulty=" + difficulty} onClick={rememberScroll}><span key="challenge-start-label">{t('도전하기')}</span></Link></div>
        </HanjiCard>

        <Link key="challenge-records-next-link" className="challenge-records-next-link" to="/challenge/records"
          onClick={event => { if (!hasSession()) { event.preventDefault(); setLoginIntent('records'); } }}>
          <span>{t('내 챌린지 기록과 통계')}</span><span aria-hidden="true">→</span>
        </Link>

        <HanjiCard key="season-ranking-card" className="challenge-card-main">
          <h2 key="season-ranking-heading">{t('시즌 랭킹')}</h2>
          <div key="ranking-difficulty-control"><AppSelect aria-label={t('난이도')} value={difficulty} onChange={event => { setSeason(''); setParams({ difficulty: event.target.value }); }} options={[
              { value: 'beginner', label: t('초급') }, { value: 'intermediate', label: t('중급') }, { value: 'advanced', label: t('상급') }
          ]} /></div>
          {!hasSession() ? <p key="ranking-login" className="challenge-ranking-login"><Link to="/challenge" onClick={event => {
            event.preventDefault();
            setLoginIntent('ranking');
          }}>{t('로그인 후 순위 보기')}</Link></p>
            : ranking && <div key="ranking-data">
              <label key="ranking-season-label">{t('시즌')} <AppSelect aria-label={t('시즌')} value={season || ranking.season} onChange={event => setSeason(event.target.value)} options={rankingSeasons.map(item => ({ value: item, label: item }))} /></label>
              {rankingEntries.length ? <ol key="ranking-entries">{rankingEntries.map((item, index) => <li key={item.user_id || `${item.nickname}-${index}`}>{item.nickname} · {item.score}</li>)}</ol>
                : <p key="ranking-empty">{t('아직 랭킹 기록이 없습니다.')}</p>}
          </div>}
        </HanjiCard>
      </div>
    </main>}
    {pendingRecordDelete && <div className="challenge-record-confirm-backdrop" onClick={() => { if (recordActionId === null) setPendingRecordDelete(null); }}>
      <section ref={recordConfirmPanel} className="challenge-record-confirm" role="alertdialog" aria-modal="true" aria-labelledby="challengeRecordConfirmTitle" aria-describedby="challengeRecordConfirmDescription" onClick={event => event.stopPropagation()}>
        <h2 id="challengeRecordConfirmTitle">{t(pendingRecordDelete.type === 'photo' ? '기록 사진을 삭제할까요?' : '챌린지 기록과 사진을 삭제할까요?')}</h2>
        <p id="challengeRecordConfirmDescription">{t(pendingRecordDelete.type === 'photo' ? '삭제한 기록 사진은 복구할 수 없습니다.' : '삭제하면 해당 점수와 경험치가 통계에서 제외됩니다.')}</p>
        <div><button type="button" disabled={recordActionId !== null} onClick={() => setPendingRecordDelete(null)}>{t('취소')}</button><button type="button" className="is-destructive" disabled={recordActionId !== null} onClick={confirmRecordDelete}>{recordActionId !== null ? t('삭제 중…') : t(pendingRecordDelete.type === 'photo' ? '사진 삭제' : '기록과 사진 삭제')}</button></div>
      </section>
    </div>}
    <BottomNavigation key="challenge-bottom-navigation" />
      <ProfileSidebar onOpen={() => setSidebarOpen(true)} key="challenge-profile-sidebar" isOpen={sidebarOpen} isLoggedIn={sessionStorage.getItem('kfoodLoggedIn') === 'true'}
        onClose={() => setSidebarOpen(false)} onMessage={setNotice} />
    {!cameraOpen && !isRecordsPage && <FloatingScrollButton key={isCapture ? 'capture-scroll' : 'overview-scroll'} />}
    {cameraOpen && <section ref={cameraPanel} role="dialog" aria-modal="true" className="challenge-live-camera" aria-label={t('카메라 촬영')}><header><button type="button" onClick={() => setCameraOpen(false)}>‹ {t('닫기')}</button>{cameraError && <span>{t(cameraError)}</span>}</header><div className="challenge-live-view"><video ref={videoRef} autoPlay muted playsInline onPlaying={() => setCameraReady(true)}/>{cameraReady && <div className="challenge-camera-grid" aria-hidden="true"/>}{!cameraReady && <p role="status">{cameraError ? t(cameraError) : t('카메라를 여는 중입니다.')}</p>}</div><footer>{cameraError && <button className="challenge-camera-fallback" type="button" onClick={() => openPhotoPicker(true)}>{t('기기 카메라 열기')}</button>}<span aria-hidden="true">1×</span><button className="challenge-shutter" type="button" aria-label={t('사진 찍기')} onClick={takePhoto} disabled={!cameraReady}/></footer></section>}
    {notice && <div key="challenge-notice" className="toast show" role="status" onClick={() => setNotice('')}>{t(notice)}</div>}
    <LoginConfirmDialog open={loginIntent !== null} onAuthenticated={finishChallengeLogin} onCancel={cancelChallengeRecordsLogin} showCancel />
    {analysisLoginOpen && (
      <LoginConfirmDialog
        open
        initialStep="login"
        showCancel
        onCancel={closeAnalysisLogin}
        onAuthenticated={finishAnalysisLogin}
      />
    )}
  </div>;
}


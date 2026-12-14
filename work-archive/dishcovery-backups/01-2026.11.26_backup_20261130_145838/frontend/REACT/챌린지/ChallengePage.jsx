import { api, asFood, hasSession } from '../../JS/공통/backendApi.js';
import { useLanguage, translate } from '../공통/i18n/language.js';
import { useDialogFocus } from '../../JS/공통/useDialogFocus.js';
import ProfileSidebar from '../공통/ProfileSidebar.jsx';
import AppSelect from '../공통/AppSelect.jsx';
import { HanjiCard, HanjiButton } from '../공통/HanjiControls.jsx';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import '../../CSS/챌린지/challenge.css';
import '../../CSS/공통/hover-help.css';
import AppHeader from '../공통/AppHeader.jsx';
import FloatingScrollButton from '../공통/FloatingScrollButton.jsx';
import BottomNavigation from '../공통/BottomNavigation.jsx';
import PhotoStackIcon from '../공통/PhotoStackIcon.jsx';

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
        {difficulties.map(level => (
          <button
            key={level}
            type="button"
            className={difficulty === level ? "is-selected" : ""}
            aria-pressed={difficulty === level}
            onClick={() => onChange(level)}
          >
            {t(difficultyLabels[level])}
          </button>
        ))}
      </div>
    </div>
  );
}

function ChallengeMissionCard({ mission, t }) {
  const name = t(mission.nameKo || mission.name);
  return (
    <article className="challenge-mission">
      <ChallengeImage key="mission-reference" src={mission.reference?.url} alt={name} className="challenge-mission-placeholder" t={t} />
      <div key="mission-details">
        <div key="mission-heading" className="challenge-mission-heading">
          <strong key="mission-name">{name}</strong>
          <span key="mission-difficulty" className="challenge-difficulty-badge">{t(difficultyLabels[mission.difficulty] || mission.label || '')}</span>
        </div>
        <p key="mission-guide">{t(mission.guide)}</p>
        <Link key="mission-start" className="challenge-mission-link" to={"/challenge?view=capture&difficulty=" + mission.difficulty}><span key="mission-start-label">{t('도전하기')}</span></Link>
      </div>
    </article>
  );
}

function ChallengeImage({ src, alt, className = '', t = translate, reserveFrame = false }) {
  const [loadedSource, setLoadedSource] = useState('');

  if (reserveFrame) {
    const imageReady = Boolean(src) && loadedSource === src;
    return (
      <div className={`challenge-reference-frame ${className}`} aria-busy={!imageReady}>
        {src && <img
          key={src}
          className="challenge-reference-frame-image"
          src={src}
          alt={t(alt)}
          decoding="async"
          onLoad={() => setLoadedSource(src)}
        />}
        {!imageReady && <div className="challenge-reference challenge-empty-image" role="status">
          {t('참고 사진을 불러오는 중이에요.')}
        </div>}
      </div>
    );
  }

  if (!src) {
    return <div className={`${className} challenge-empty-image`} role="status">{t('참고 사진을 불러오는 중이에요.')}</div>;
  }

  return <img className={className} src={src} alt={t(alt)} />;
}

export default function ChallengePage() {
  const navigate = useNavigate();
  const language = useLanguage();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [params, setParams] = useSearchParams();
  const difficulty = difficulties.includes(params.get('difficulty')) ? params.get('difficulty') : 'beginner';
  const isCapture = params.get('view') === 'capture';
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const cameraPanel = useDialogFocus(cameraOpen, () => setCameraOpen(false));
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [missionData, setMissionData] = useState([]);
  const missionDifficulty = useRef(difficulty);
  const missionRequest = useRef(null);
  missionDifficulty.current = difficulty;
  const [score, setScore] = useState(null);
  const analysisRequest = useRef(null);
  const [ranking, setRanking] = useState(null);
  const [season, setSeason] = useState('');
  const [tipsMounted, setTipsMounted] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);
  const tipsPanel = useDialogFocus(tipsMounted, () => setTipsOpen(false));
  const openTips = () => {
    setTipsMounted(true);
    requestAnimationFrame(() => setTipsOpen(true));
  };
  const missions = missionData.map(item => ({ ...item, name: asFood(item.food).name }));
  const mission = missions.find(item => item.difficulty === difficulty);
  const reference = mission?.reference?.url;
  const ongoingMissions = missions.filter(item => item.difficulty !== difficulty);
  const rankingSeasons = Array.isArray(ranking?.available_seasons) && ranking.available_seasons.length
    ? ranking.available_seasons
    : ranking?.season ? [ranking.season] : [];
  const rankingEntries = Array.isArray(ranking?.entries) ? ranking.entries : [];
  const [notice, setNotice] = useState('');
  const showReview = isCapture && Boolean(previewUrl);
  const showResult = showReview && Boolean(score);
  const t = value => translate(value, language);

  // 촬영 화면을 나가거나 난이도가 바뀌면 이전 도전 상태를 폐기합니다.
  useEffect(() => {
    analysisRequest.current?.abort();
    analysisRequest.current = null;
    setScore(null);
    setPhoto(null);
    setPreviewUrl('');
    setAnalyzing(false);
    setCameraOpen(false);
    setNotice('');
    return () => {
      analysisRequest.current?.abort();
      analysisRequest.current = null;
    };
  }, [isCapture, difficulty]);

  function selectPhoto(nextPhoto) {
    analysisRequest.current?.abort();
    analysisRequest.current = null;
    setScore(null);
    setAnalyzing(false);
    setNotice('');
    setPhoto(nextPhoto);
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
    if (!missionRequest.current) {
      missionRequest.current = Promise.allSettled(
        difficulties.map(level => api('/challenges/today?difficulty=' + level))
      );
    }
    missionRequest.current.then(results => {
      if (!active) return;
      setMissionData(results.flatMap((item, index) => item.status === 'fulfilled' ? [{
        ...item.value,
        difficulty: difficulties[index]
      }] : []));
      const current = results[difficulties.indexOf(missionDifficulty.current)];
      if (current.status === 'rejected') setNotice(current.reason.message);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setRanking(null);
    if (!hasSession() || isCapture) return;
    let active = true;
    const query = new URLSearchParams({ difficulty });
    if (season) query.set('season', season);
    api('/rankings?' + query, { auth: true }).then(data => { if (active) setRanking(data); })
      .catch(error => { if (active) setNotice(error.message); });
    return () => { active = false; };
  }, [difficulty, isCapture, season]);

  async function analyze() {
    if (!hasSession()) {
      sessionStorage.setItem('kfoodReturnToChallenge', location.pathname + location.search);
      navigate('/?screen=login');
      return;
    }
    if (!mission || !photo || analyzing) return;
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
      const result = await api('/challenge-records', { auth: true, method: 'POST', body, signal: request.signal });
      if (analysisRequest.current === request && !request.signal.aborted) setScore(result);
    } catch (error) {
      if (analysisRequest.current === request && !request.signal.aborted) setNotice(error.message);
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

  function handleBack() {
    if (cameraOpen) { setCameraOpen(false); return; }
    if (analyzing) return;
    if (showReview) { selectPhoto(null); return; }
    if (isCapture) { navigate('/challenge'); return; }
    navigate('/?return=home');
  }

  return <div className="app-shell challenge-page">
    <AppHeader key="challenge-header" onBack={handleBack} onProfileClick={() => setSidebarOpen(open => !open)} />
    <input key="challenge-photo-input" ref={inputRef} type="file" accept="image/*" hidden onChange={event => { const file = event.target.files?.[0]; if (file) selectPhoto(file); event.target.value = ''; }} />
    {showResult ? <main key="challenge-result" className="challenge-photo-review challenge-result"><div className="challenge-review-sheet">
      <small>{t('음식 사진 챌린지')} · {t('결과')}</small><header className="challenge-result-heading"><span aria-hidden="true"/><h1>{t('챌린지 결과')}</h1></header>
      <section className="challenge-analysis-progress"><h2>{t('사진 유사도 점수')}</h2><strong>{score.total_score}</strong><div className="challenge-analysis-track"><span style={{ width: score.total_score + '%' }} /></div></section>
      <h2>{t('사진 비교 결과')}</h2><div className="challenge-photo-comparison"><figure><ChallengeImage src={reference} alt="앱 제시 사진" t={t}/><figcaption>{t('앱 제시 사진')}</figcaption></figure><figure><ChallengeImage src={previewUrl} alt="내 촬영 사진" t={t}/><figcaption>{t('내 촬영 사진')}</figcaption></figure></div>
      <section className="challenge-review"><h3>{t('AI 분석 피드백')}</h3><ul>{Object.entries(score.subscores).map(([name, value]) => <li key={name}>{t(name)} · {value}</li>)}</ul></section><section className="challenge-review challenge-result-points"><h3>{t('이번 챌린지 획득 포인트')}</h3><strong>{score.exp}</strong><p>{t(score.stats?.grade || '')}</p></section>
    </div></main> : showReview && analyzing ? <main key="challenge-analysis" className="challenge-photo-review challenge-analysis"><div className="challenge-review-sheet">
      <small>{t('음식 사진 챌린지')} · {t('3단계')}</small><h1>{t('AI 사진 분석 중')}</h1><p>{t('두 사진을 비교하는 단계예요.')}</p><div className="challenge-photo-comparison"><figure><ChallengeImage src={reference} alt="앱 제시 사진" t={t}/><figcaption>{t('앱 제시 사진')}</figcaption></figure><figure><ChallengeImage src={previewUrl} alt="내 촬영 사진" t={t}/><figcaption>{t('내 촬영 사진')}</figcaption></figure></div>
      <section className="challenge-analysis-progress"><div className="challenge-analysis-ring">{cameraIcon}<small>{t('AI 분석')}</small></div><h2>{t('사진을 비교하고 있어요')}</h2><p>{t('음식의 모양 · 색상 · 배치 · 촬영 구도')}</p><div className="challenge-analysis-track" role="progressbar" aria-label={t('사진 비교 중')} /></section>
      <section className="challenge-review"><h3>{t('AI가 확인하는 항목')}</h3><ul><li>{t('음식의 전체적인 형태')}</li><li>{t('재료와 색상의 배치')}</li><li>{t('사진의 촬영 방향과 구도')}</li><li>{t('참고 사진과의 전체적인 유사도')}</li></ul></section>
    </div></main> : showReview ? <main key="challenge-review" className="challenge-photo-review"><div className="challenge-review-sheet">
      <small>{t('음식 사진 챌린지')} · {t('2단계')}</small><h1>{t('촬영한 사진을 확인해 주세요')}</h1><p>{t('사진이 괜찮다면 AI 유사도 분석을 시작할 수 있어요.')}</p><h2>{t('내가 촬영한 사진')}</h2><figure className="challenge-selected-photo"><img src={previewUrl} alt={t('내가 촬영하거나 업로드한 음식 사진')}/><figcaption><span>{t('촬영 사진 미리보기')}</span><span>{t('사진 등록 완료')}</span></figcaption></figure>
      <button className="challenge-reupload" type="button" onClick={() => inputRef.current?.click()}>{t('다시 업로드하기')}</button><h2>{t('참고 사진과 비교하기')}</h2><div className="challenge-photo-comparison"><figure><ChallengeImage src={reference} alt="앱 제시 사진" t={t}/><figcaption>{t('앱 제시 사진')}</figcaption></figure><figure><ChallengeImage src={previewUrl} alt="내 촬영 사진" t={t}/><figcaption>{t('내 촬영 사진')}</figcaption></figure></div><section className="challenge-review"><h3>ⓘ {t('분석 전 확인')}</h3><p>{t('음식이 잘 보이고 흔들리지 않은 사진인지 확인해 주세요.')}</p></section><button className="challenge-analyze" type="button" disabled={!mission} onClick={analyze}>{t('분석하기')}</button>
    </div></main> : isCapture ? <main key="capture" className="challenge-capture">
      <HanjiCard className="challenge-capture-panel" aria-labelledby="challengeCaptureTitle">
        <header className="challenge-intro section-heading finder-page-heading">
          <span className="heading-icon" aria-hidden="true">{cameraIcon}</span>
          <div><h1 id="challengeCaptureTitle">{t('음식 사진 챌린지')}</h1><p>{t('제시된 사진과 비슷하게 촬영해 보세요.')}</p></div>
        </header>
        <div className="field-label challenge-step"><span>01</span> {t('앱이 제시한 사진')}</div>
        <div className="challenge-reference-panel"><ChallengeImage src={reference} className="challenge-reference" alt="앱 제시 사진" t={t} reserveFrame/></div>
        <div className="field-label challenge-step"><span>02</span> {t('나의 음식 사진 촬영')}</div>
        <section className="challenge-camera" aria-label={t('나의 음식 사진')}><div className={'challenge-preview finder-upload' + (previewUrl ? ' has-image' : '')}>{previewUrl ? <img src={previewUrl} alt={t('내가 선택한 음식 사진')}/> : <><span className="upload-symbol finder-upload-icon"><PhotoStackIcon/><b>＋</b></span><span><strong>{t('음식 사진을 올리거나 촬영해 보세요')}</strong></span><small>JPG, PNG 이미지</small></>}</div><div className="challenge-camera-actions"><HanjiButton type="button" onClick={() => inputRef.current?.click()}>{uploadIcon} {t('사진 업로드')}</HanjiButton><HanjiButton variant="red" type="button" onClick={() => setCameraOpen(true)}>{cameraIcon} {t('사진 촬영')}</HanjiButton></div></section>
        <button className="challenge-guide-trigger" type="button" onClick={openTips}>
          <span aria-hidden="true">ⓘ</span><strong>{t('촬영 TIP')}</strong><span className="challenge-guide-trigger-arrow" aria-hidden="true">›</span>
        </button>
      </HanjiCard>
    </main> : <main key="overview" className="challenge-empty">
      <div className="challenge-overview-sheet">
        <header key="challenge-intro" className="challenge-intro">
          <div className="heading-help-row"><h1 key="challenge-title">{t('음식 챌린지')}</h1><button key="challenge-help-trigger" className="heading-help-trigger" type="button" aria-label={t('음식 챌린지 설명')} aria-describedby="challengeIntroHelp">?</button><span key="challenge-help-copy" className="heading-help-tooltip" id="challengeIntroHelp" role="tooltip">{t('오늘의 음식 사진을 확인한 뒤 비슷한 구도로 촬영해 도전해 보세요. 제출한 사진의 유사도를 평가합니다.')}</span></div>
        </header>

        <HanjiCard key="today-challenge-card" className="challenge-card-main" aria-label={t('오늘의 미션')}>
          <DifficultySelector
            key="today-difficulty-selector"
            difficulty={difficulty}
            t={t}
            onChange={level => { setSeason(''); setParams({ difficulty: level }); }}
          />
          <div key="today-mission-label" className="challenge-today-heading">
            <span>{t('오늘의 미션')}</span>
          </div>
          <Link key="today-challenge-start" className="challenge-start" to={"/challenge?view=capture&difficulty=" + difficulty}><span key="challenge-start-label">{t('도전하기')}</span></Link>
          <p key="today-challenge-copy" className="challenge-today-copy">{mission ? t(mission.nameKo || mission.name) + " · " + t(mission.guide) : t('오늘의 챌린지를 불러오는 중입니다.')}</p>
          <div key="today-challenge-score-row" className="challenge-row"><small key="similarity-score">{t('사진 유사도 평가')}</small><small key="completion-points">{t('완료 시 점수 획득')}</small></div>
          <ChallengeImage key="today-reference-image" src={reference} alt={mission?.name || '앱 제시 사진'} t={t} className="challenge-reference challenge-overview-reference" reserveFrame />
        </HanjiCard>

        <h2 key="ongoing-heading">{t('진행 중인 챌린지')}</h2>
        <section key="ongoing-challenge-list" aria-label={t('진행 중인 챌린지 목록')}>
          {ongoingMissions.map((mission, index) => <ChallengeMissionCard key={mission.mission_id || `${mission.difficulty}-${index}`} mission={mission} t={t} />)}
          {ongoingMissions.length === 0 && <article key="empty-challenges" className="challenge-mission challenge-mission-empty" role="status"><div><strong key="empty-challenges-title">{t('진행 중인 챌린지가 없습니다.')}</strong><p key="empty-challenges-copy">{t('새로운 챌린지가 등록되면 이곳에 표시됩니다.')}</p></div></article>}
        </section>
        <HanjiCard key="season-ranking-card" className="challenge-card-main">
          <h2 key="season-ranking-heading">{t('시즌 랭킹')}</h2>
          {hasSession() ? <>
            <label key="ranking-difficulty-label">{t('난이도')} <AppSelect aria-label={t('난이도')} value={difficulty} onChange={event => { setSeason(''); setParams({ difficulty: event.target.value }); }} options={[
              { value: 'beginner', label: t('초급') }, { value: 'intermediate', label: t('중급') }, { value: 'advanced', label: t('상급') }
            ]} /></label>
            {ranking && <div key="ranking-data">
              <label key="ranking-season-label">{t('시즌')} <AppSelect aria-label={t('시즌')} value={season || ranking.season} onChange={event => setSeason(event.target.value)} options={rankingSeasons.map(item => ({ value: item, label: item }))} /></label>
              {rankingEntries.length ? <ol key="ranking-entries">{rankingEntries.map((item, index) => <li key={item.user_id || `${item.nickname}-${index}`}>{item.nickname} · {item.score}</li>)}</ol>
                : <p key="ranking-empty">{t('아직 랭킹 기록이 없습니다.')}</p>}
            </div>}
          </> : <Link key="ranking-login-link" to="/?screen=login" onClick={() => sessionStorage.setItem('kfoodReturnToChallenge', '/challenge')}><span>{t('로그인 후 순위 보기')}</span></Link>}
        </HanjiCard>
      </div>
    </main>}
    <BottomNavigation key="challenge-bottom-navigation" />
      <ProfileSidebar key="challenge-profile-sidebar" isOpen={sidebarOpen} isLoggedIn={sessionStorage.getItem('kfoodLoggedIn') === 'true'}
        onClose={() => setSidebarOpen(false)} onMessage={setNotice} />
    {!cameraOpen && <FloatingScrollButton key={isCapture ? 'capture-scroll' : 'overview-scroll'} />}
    {tipsMounted && <section
      ref={tipsPanel}
      role="dialog"
      aria-modal="true"
      aria-label={t('촬영 TIP')}
      className="challenge-tips-overlay"
      data-open={tipsOpen ? 'true' : 'false'}
    >
      <div className="challenge-tips-backdrop" onClick={() => setTipsOpen(false)} />
      <div className="challenge-tips-sheet" onTransitionEnd={event => {
        if (event.propertyName === 'transform' && !tipsOpen) setTipsMounted(false);
      }}>
        <header className="challenge-tips-sheet-heading">
          <h2>{t('촬영 TIP')}</h2>
          <button type="button" aria-label={t('닫기')} onClick={() => setTipsOpen(false)}>×</button>
        </header>
        <section className="challenge-guide">
          <ul className="challenge-tips">
            <li><div><h3>{t('음식 전체 담기')}</h3><p>{t('음식이 사진 안에 잘 보이도록 촬영해 주세요.')}</p></div></li>
            <li><div><h3>{t('비슷한 구도 맞추기')}</h3><p>{t('앱이 제시한 사진의 촬영 방향과 배치를 참고해 주세요.')}</p></div></li>
            <li><div><h3>{t('실제 음식 촬영하기')}</h3><p>{t('인터넷 이미지가 아닌 실제 음식 사진을 사용해 주세요.')}</p></div></li>
          </ul>
          <section className="challenge-review">
            <h3>{t('사진 제출 전 확인')}</h3>
            <p>{t('사진이 흔들리거나 너무 어둡지 않은지 확인해 주세요.')}</p>
          </section>
          <p className="challenge-guide-status" role="status">
            {photo ? t('촬영하거나 업로드한 사진을 확인해 주세요.') : t('사진을 먼저 촬영해 주세요')}
          </p>
        </section>
      </div>
    </section>}
    {cameraOpen && <section ref={cameraPanel} role="dialog" aria-modal="true" className="challenge-live-camera" aria-label={t('카메라 촬영')}><header><button type="button" onClick={() => setCameraOpen(false)}>‹ {t('닫기')}</button>{cameraError && <span>{t(cameraError)}</span>}</header><div className="challenge-live-view"><video ref={videoRef} autoPlay muted playsInline onPlaying={() => setCameraReady(true)}/>{cameraReady && <div className="challenge-camera-grid" aria-hidden="true"/>}{!cameraReady && <p role="status">{cameraError ? t(cameraError) : t('카메라를 여는 중입니다.')}</p>}</div><footer><span aria-hidden="true">1×</span><button className="challenge-shutter" type="button" aria-label={t('사진 찍기')} onClick={takePhoto} disabled={!cameraReady}/></footer></section>}
    {notice && <div key="challenge-notice" className="toast show" role="status" onClick={() => setNotice('')}>{t(notice)}</div>}
  </div>;
}

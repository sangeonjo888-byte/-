import { useEffect, useRef, useState } from 'react';
import { useDialogFocus } from '../../JS/공통/useDialogFocus.js';
import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/live-camera-capture.css';

export default function LiveCameraCapture({ open, onClose, onCapture }) {
  const language = useLanguage();
  const dialogRef = useDialogFocus(open, onClose);
  const videoRef = useRef(null);
  const fallbackInputRef = useRef(null);
  const streamRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setReady(false);
    setError('');

    async function startCamera() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError(translate('이 브라우저에서 카메라를 바로 열 수 없어요.', language));
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' } }
        });
        if (!active) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch {
        if (active) setError(translate('카메라 권한을 확인해 주세요.', language));
      }
    }

    startCamera();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [open, language]);

  if (!open) return null;

  function takePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1800 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(blob => {
      if (!blob) return;
      const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
      onCapture(file);
      onClose();
    }, 'image/jpeg', 0.9);
  }

  function useFallbackPhoto(event) {
    const file = event.target.files?.[0];
    if (file) onCapture(file);
    event.target.value = '';
    if (file) onClose();
  }

  return (
    <section ref={dialogRef} className="live-camera-capture" role="dialog" aria-modal="true" aria-label={translate('카메라 촬영', language)}>
      <header className="live-camera-header">
        <button type="button" onClick={onClose} aria-label={translate('닫기', language)}>×</button>
        <strong>{translate('카메라 촬영', language)}</strong>
        <span aria-hidden="true" />
      </header>
      <div className="live-camera-view">
        <video ref={videoRef} autoPlay muted playsInline onPlaying={() => setReady(true)} />
        {!ready && <p role="status">{error || translate('카메라를 여는 중입니다…', language)}</p>}
      </div>
      {error && <p className="live-camera-error" role="alert">{error}</p>}
      <footer className="live-camera-actions">
        <input ref={fallbackInputRef} type="file" accept="image/*" capture="environment" hidden onChange={useFallbackPhoto} />
        {error && <button type="button" className="live-camera-fallback" onClick={() => fallbackInputRef.current?.click()}>{translate('기기 카메라 열기', language)}</button>}
        <button type="button" className="live-camera-shutter" onClick={takePhoto} aria-label={translate('사진 찍기', language)} disabled={!ready}>
          <span aria-hidden="true" />
        </button>
      </footer>
    </section>
  );
}

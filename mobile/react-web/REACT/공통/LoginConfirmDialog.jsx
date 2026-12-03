import { useEffect, useId, useRef } from 'react';
import { translate, useLanguage } from './i18n/language.js';
import '../../CSS/공통/login-confirm-dialog.css';

export default function LoginConfirmDialog({ open, onConfirm, onCancel }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const language = useLanguage();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="login-confirm-dialog"
      aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onCancel?.(); }}
      onClick={event => { if (event.target === event.currentTarget) onCancel?.(); }}
    >
      <section>
        <h2 id={titleId}>{translate('로그인하시겠습니까?', language)}</h2>
        <div className="login-confirm-actions">
          <button type="button" className="login-confirm-no" onClick={onCancel}>{translate('아니요', language)}</button>
          <button type="button" className="login-confirm-yes" onClick={onConfirm}>{translate('예', language)}</button>
        </div>
      </section>
    </dialog>
  );
}

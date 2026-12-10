import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { api, getSessionVersion, hasSession, subscribeSession } from '../../JS/공통/backendApi.js';
import { translate } from '../공통/i18n/language.js';
import { useTranslatedContent } from '../공통/i18n/content.js';

const trashPath = '/users/me/review-trash';

export default function ReviewTrashPanel({ language }) {
  const requestBusy = useRef(false);
  const sessionVersion = useSyncExternalStore(subscribeSession, getSessionVersion);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [conflict, setConflict] = useState(null);
  const t = label => translate(label, language);
  const translated = useTranslatedContent((items || []).map(item => item.name_en || item.name),
    language !== 'ko' && language !== 'en');

  useEffect(() => {
    if (!hasSession()) {
      return undefined;
    }
    const controller = new AbortController();
    setItems(null);
    setConflict(null);
    setError('');
    api(trashPath, { auth: true, signal: controller.signal })
      .then(rows => { if (!controller.signal.aborted) setItems(rows); })
      .catch(() => {
        if (!controller.signal.aborted) {
          setItems([]);
          setError('지금은 리뷰 휴지통을 사용할 수 없어요.');
        }
      });
    return () => controller.abort();
  }, [sessionVersion]);

  async function restore(id, replaceExisting = false) {
    if (requestBusy.current) return;
    const version = getSessionVersion();
    requestBusy.current = true;
    setRestoring(true);
    setError('');
    try {
      await api(trashPath + '/restore', {
        auth: true, method: 'POST', json: { ids: [id], replace_existing: replaceExisting },
      });
      if (version !== getSessionVersion()) return;
      if (replaceExisting) {
        const rows = await api(trashPath, { auth: true });
        if (version !== getSessionVersion()) return;
        setItems(rows);
      } else {
        setItems(rows => rows.filter(row => row.id !== id));
      }
      setConflict(null);
    } catch (restoreError) {
      if (version !== getSessionVersion()) return;
      if (restoreError.code === 'REVIEW_RESTORE_CONFLICT') setConflict(id);
      else setError('리뷰를 복원하지 못했어요.');
    } finally {
      requestBusy.current = false;
      setRestoring(false);
    }
  }

  return (
    <section id="review-trash-panel" className="review-trash-panel" aria-labelledby="review-trash-title">
      <h2 id="review-trash-title">{t('휴지통')}</h2>
      <p className="review-trash-summary">{t('삭제한 리뷰는 30일 동안 복원할 수 있어요.')}</p>
      {error && <p role="alert">{t(error)}</p>}
      {items === null ? <p role="status">{t('나의 리뷰를 불러오는 중이에요.')}</p> : (
        <div className="review-trash-items">
          {!error && items.length === 0 && <p>{t('휴지통이 비어 있어요.')}</p>}
          {items.map(item => (
            <article key={item.id}>
              <strong>{(language === 'ko' ? item.name : translated.text(item.name_en || item.name)) || '#' + item.target_id}</strong>
              {item.memo && <p>{item.memo}</p>}
              <small>{t('{count}일 남음').replace('{count}', new Intl.NumberFormat(language).format(item.days_remaining))}</small>
              {conflict === item.id ? <>
                <p>{t('현재 리뷰를 휴지통으로 옮기고 이 리뷰를 복원할까요?')}</p>
                <div className="review-bulk-delete-actions">
                  <button type="button" className="button button-outline" disabled={restoring}
                    onClick={() => setConflict(null)}>{t('취소')}</button>
                  <button type="button" className="button button-red" disabled={restoring}
                    onClick={() => restore(item.id, true)}>{t('이 리뷰 복원')}</button>
                </div>
              </> : <button type="button" className="button button-outline" disabled={restoring}
                onClick={() => restore(item.id)}>{t('복원')}</button>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

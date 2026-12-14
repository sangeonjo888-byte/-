import { useEffect, useState } from 'react';
import { api } from '../../JS/공통/backendApi.js';
import { translate, useLanguage } from './i18n/language.js';

export default function ReviewPhoto({ photoUrl, authenticated = false, className = '' }) {
  const [source, setSource] = useState('');
  const language = useLanguage();

  useEffect(() => {
    if (!photoUrl) { setSource(''); return undefined; }
    let active = true;
    let objectUrl = '';
    const path = photoUrl.startsWith('/api/') ? photoUrl.slice(4) : photoUrl;
    api(path, { raw: true, auth: authenticated })
      .then(response => response.blob())
      .then(blob => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSource(objectUrl);
      })
      .catch(() => { if (active) setSource(''); });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoUrl, authenticated]);

  return source ? <img className={className} src={source} alt={translate('리뷰에 첨부된 음식 사진', language)} loading="lazy" /> : null;
}

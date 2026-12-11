import { useEffect, useMemo, useState } from 'react';
import { imageUrl } from '../../JS/공통/backendApi.js';

export default function PhotoImage({ src, sources = [], fallbackSrc, fallbackLabel, alt = '', onUnavailable, ...props }) {
  const normalizedSources = useMemo(() => [...new Set([
    src,
    ...(Array.isArray(sources) ? sources : [sources]),
    fallbackSrc
  ].map(imageUrl).filter(Boolean))], [src, sources, fallbackSrc]);
  const sourceKey = normalizedSources.join('\n');
  const [sourceIndex, setSourceIndex] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSourceIndex(0);
    setFailed(false);
  }, [sourceKey]);

  const currentSource = normalizedSources[sourceIndex];
  if (!currentSource || failed) {
    return fallbackLabel
      ? <span className="photo-name-fallback" role="img" aria-label={alt || fallbackLabel}>{fallbackLabel}</span>
      : null;
  }

  return <img
    {...props}
    src={currentSource}
    alt={alt}
    onError={event => {
      if (sourceIndex + 1 < normalizedSources.length) {
        setSourceIndex(index => index + 1);
        return;
      }
      setFailed(true);
      onUnavailable?.(event);
    }}
  />;
}

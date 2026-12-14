import { useEffect, useState } from 'react';
import { foodPhotoUrl } from '../../JS/공통/backendApi.js';

export default function FoodImage({ food, src, alt = '', onUnavailable, ...props }) {
  const image = foodPhotoUrl(src ?? food?.image);
  const [failedSrc, setFailedSrc] = useState(null);
  useEffect(() => {
    if (!image) onUnavailable?.();
  }, [image, onUnavailable]);
  if (!image || failedSrc === image) return null;

  return <img
    {...props}
    src={image}
    alt={alt}
    onError={event => {
      setFailedSrc(image);
      onUnavailable?.(event);
    }}
  />;
}

import { useEffect, useMemo, useState } from 'react';
import { foodPhotoFallback, imageUrl } from '../../JS/공통/backendApi.js';

export async function prepareFoodPhoto(src) {
  if (!src) return false;
  const image = new Image();
  image.src = src;
  let timeout;
  try {
    return await Promise.race([
      image.decode().then(() => true, () => false),
      new Promise(resolve => { timeout = window.setTimeout(() => resolve(false), 1800); })
    ]);
  } finally {
    window.clearTimeout(timeout);
  }
}

export default function FoodImage({ food, src, fallbackSrc, fallbackLabel, onUnavailable, alt = '', ...props }) {
  const foodId = food?.id ?? food?.food_id ?? food?.foodId;
  const nameFallback = fallbackLabel ?? food?.name ?? food?.nameKo ?? food?.name_ko
    ?? food?.foodName ?? food?.food_name ?? food?.nameEn ?? food?.name_en ?? '';
  const sources = useMemo(() => [...new Set([
    src,
    food?.image,
    food?.image_url,
    food?.photo_url,
    food?.photo,
    ...(Array.isArray(food?.photos) ? food.photos : []),
    food?.thumbnail,
    fallbackSrc,
    food?.imageFallback,
    foodPhotoFallback(foodId)
  ].map(imageUrl).filter(Boolean))], [src, food, fallbackSrc, foodId]);
  const sourceKey = sources.join('\n');
  const [sourceIndex, setSourceIndex] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSourceIndex(0);
    setFailed(false);
  }, [sourceKey]);

  const currentSrc = sources[sourceIndex];
  if (!currentSrc || failed) {
    return nameFallback
      ? <span className="food-image-name-fallback" role="img" aria-label={alt || nameFallback}>{nameFallback}</span>
      : null;
  }

  return <img
    {...props}
    src={currentSrc}
    alt={alt}
    onError={event => {
      if (sourceIndex + 1 < sources.length) {
        setSourceIndex(index => index + 1);
        return;
      }
      setFailed(true);
      onUnavailable?.(event);
    }}
  />;
}

import { useRef } from 'react';

const SWIPE_THRESHOLD = 52;

/** Adds a horizontal touch gesture to a paginated content area. */
export function useSwipePagination(page, pageCount, onChange) {
  const touchStart = useRef(null);
  const suppressClickUntil = useRef(0);

  function handleTouchStart(event) {
    if (pageCount < 2 || event.touches.length !== 1 || event.targetTouches?.length > 1) {
      touchStart.current = null;
      return;
    }
    if (event.target.closest('[data-swipe-scroll="true"]')) {
      touchStart.current = null;
      return;
    }
    if (event.target.closest('input, textarea, select, [contenteditable="true"]')) {
      touchStart.current = null;
      return;
    }
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event) {
    if (!touchStart.current || pageCount < 2 || event.changedTouches.length !== 1) {
      touchStart.current = null;
      return;
    }
    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - touchStart.current.x;
    const deltaY = touch.clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(deltaX) < SWIPE_THRESHOLD || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;

    const nextPage = deltaX < 0 ? page + 1 : page - 1;
    if (nextPage < 1 || nextPage > pageCount) return;
    event.stopPropagation();
    suppressClickUntil.current = Date.now() + 450;
    onChange(nextPage);
  }

  function handleTouchCancel() {
    touchStart.current = null;
  }

  function suppressSwipeClick(event) {
    if (Date.now() > suppressClickUntil.current) return;
    suppressClickUntil.current = 0;
    event.preventDefault();
    event.stopPropagation();
  }

  return {
    onTouchStart: handleTouchStart,
    onTouchEnd: handleTouchEnd,
    onTouchCancel: handleTouchCancel,
    onClickCapture: suppressSwipeClick,
  };
}

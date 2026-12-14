import { useEffect, useRef, useState } from 'react';
import '../../CSS/공통/SwipeToDelete.css';

const DELETE_DISTANCE_RATIO = 0.55;
const MIN_DELETE_DISTANCE = 110;
const FLING_DISTANCE = 60;
const FLING_VELOCITY = -0.8;
const EXIT_DURATION = 180;
const REVEAL_WIDTH = 72;
const REVEAL_THRESHOLD = 34;

export default function SwipeToDelete({ children, enabled = true, disabled = false, onDelete, actionLabel = '삭제' }) {
  const pointerRef = useRef(null);
  const deleteTimerRef = useRef(null);
  const trackRef = useRef(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => () => {
    window.clearTimeout(deleteTimerRef.current);
    window.clearTimeout(suppressTimerRef.current);
  }, []);

  function startSwipe(event) {
    if (!enabled || disabled || deleting || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (event.target.closest('button, input, textarea, select, [contenteditable="true"]')) return;
    pointerRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      width: event.currentTarget.getBoundingClientRect().width,
      previousX: event.clientX,
      previousTime: event.timeStamp,
      velocityX: 0,
      horizontal: false,
      startOffset: offset,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function moveSwipe(event) {
    const pointer = pointerRef.current;
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!pointer.horizontal && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
      pointerRef.current = null;
      return;
    }
    if (Math.abs(dx) < 8 && !pointer.horizontal) return;
    if (Math.abs(dx) <= Math.abs(dy) && !pointer.horizontal) return;
    pointer.horizontal = true;
    const elapsed = Math.max(1, event.timeStamp - pointer.previousTime);
    pointer.velocityX = (event.clientX - pointer.previousX) / elapsed;
    pointer.previousX = event.clientX;
    pointer.previousTime = event.timeStamp;
    setDragging(true);
    setOffset(Math.max(-pointer.width, Math.min(0, pointer.startOffset + dx)));
  }

  function endSwipe(event) {
    const pointer = pointerRef.current;
    if (!pointer || pointer.id !== event.pointerId) return;
    pointerRef.current = null;
    setDragging(false);
    if (!pointer.horizontal) return;

    const deltaX = event.clientX - pointer.x;
    const endOffset = Math.max(-pointer.width, Math.min(0, pointer.startOffset + deltaX));
    const deletedByDistance = endOffset <= -Math.max(MIN_DELETE_DISTANCE, pointer.width * DELETE_DISTANCE_RATIO);
    const deletedByFling = deltaX <= -FLING_DISTANCE && pointer.velocityX <= FLING_VELOCITY;
    suppressClickRef.current = true;
    window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => { suppressClickRef.current = false; }, 450);

    if (!deletedByDistance && !deletedByFling) {
      setOffset(endOffset <= -REVEAL_THRESHOLD ? -Math.min(REVEAL_WIDTH, pointer.width) : 0);
      return;
    }

    setDeleting(true);
    setOffset(-pointer.width);
    deleteTimerRef.current = window.setTimeout(async () => {
      try {
        const deleted = await onDelete?.();
        if (deleted === false) setOffset(0);
      } catch {
        setOffset(0);
      } finally {
        setDeleting(false);
      }
    }, EXIT_DURATION);
  }

  function cancelSwipe() {
    if (!pointerRef.current) return;
    pointerRef.current = null;
    setDragging(false);
    setOffset(0);
  }

  return <div className="swipe-delete-shell">
    <div className="swipe-delete-reveal">
      <button type="button" className="swipe-delete-button" aria-label={actionLabel}
        aria-hidden={offset > -8} tabIndex={offset <= -8 ? 0 : -1} disabled={!enabled || disabled || deleting}
        onClick={event => {
          event.stopPropagation();
          if (deleting) return;
          setDeleting(true);
          const width = trackRef.current?.getBoundingClientRect().width || REVEAL_WIDTH;
          setOffset(-width);
          deleteTimerRef.current = window.setTimeout(async () => {
            try {
              const deleted = await onDelete?.();
              if (deleted === false) setOffset(-Math.min(REVEAL_WIDTH, width));
            } catch {
              setOffset(-Math.min(REVEAL_WIDTH, width));
            } finally {
              setDeleting(false);
            }
          }, EXIT_DURATION);
        }}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7h16M10 11v6m4-6v6M5.5 7l1 13h11l1-13M9 7V4h6v3" />
        </svg>
      </button>
    </div>
    <div ref={trackRef} className="swipe-delete-track" style={{ '--swipe-offset': `${offset}px` }}
      data-dragging={dragging ? 'true' : 'false'} data-deleting={deleting ? 'true' : 'false'}
      onPointerDown={startSwipe} onPointerMove={moveSwipe} onPointerUp={endSwipe}
      onPointerCancel={cancelSwipe} onLostPointerCapture={cancelSwipe}
      onClickCapture={event => {
        if (!suppressClickRef.current) return;
        suppressClickRef.current = false;
        window.clearTimeout(suppressTimerRef.current);
        event.preventDefault();
        event.stopPropagation();
      }}>
      {children}
    </div>
  </div>;
}

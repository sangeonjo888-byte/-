import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import '../../CSS/공통/hover-help.css';

const TRIGGER_SELECTOR = '.heading-help-trigger, .home-search-help';

function tooltipText(trigger) {
  const id = trigger.getAttribute('aria-describedby');
  const source = id && document.getElementById(id);
  if (!source) return '';

  const template = document.createElement('template');
  template.innerHTML = source.innerHTML;
  template.content.querySelectorAll('br').forEach(lineBreak => lineBreak.replaceWith('\n'));
  return template.content.textContent.trim();
}

export default function GlobalHelpTooltip() {
  const tooltipRef = useRef(null);
  const triggerRef = useRef(null);
  const pointerTypeRef = useRef('');
  const [content, setContent] = useState(null);
  const [position, setPosition] = useState({ left: 12, top: 12, visibility: 'hidden' });

  function updatePosition() {
    const trigger = triggerRef.current;
    const tooltip = tooltipRef.current;
    if (!trigger || !tooltip) return;

    const anchor = trigger.getBoundingClientRect();
    const bounds = tooltip.getBoundingClientRect();
    const margin = 12;
    const frame = trigger.closest('.app-shell')?.getBoundingClientRect();
    const leftEdge = Math.max(0, frame?.left ?? 0) + margin;
    const rightEdge = Math.min(window.innerWidth, frame?.right ?? window.innerWidth) - margin;
    const topEdge = Math.max(0, frame?.top ?? 0) + margin;
    const bottomEdge = Math.min(window.innerHeight, frame?.bottom ?? window.innerHeight) - margin;
    const heading = trigger.closest('[data-help-anchor]')?.getBoundingClientRect();
    const maxWidth = Math.min(heading?.width ?? bounds.width, rightEdge - leftEdge);
    const tooltipWidth = Math.min(bounds.width, maxWidth);
    const left = Math.max(leftEdge, Math.min(
      heading?.left ?? anchor.left + anchor.width / 2 - tooltipWidth / 2,
      rightEdge - tooltipWidth
    ));
    const below = (heading ?? anchor).bottom + 7;
    const top = below + bounds.height <= bottomEdge
      ? below
      : Math.max(topEdge, Math.min(anchor.top - bounds.height - 7, bottomEdge - bounds.height));
    setPosition({ left, top, maxWidth, visibility: 'visible' });
  }

  function open(trigger) {
    if (triggerRef.current === trigger) return;
    const text = tooltipText(trigger);
    if (!text) return;
    triggerRef.current = trigger;
    document.body.classList.add('global-help-open');
    setPosition({ left: 12, top: 12, visibility: 'hidden' });
    setContent({ text });
  }

  function close() {
    triggerRef.current = null;
    pointerTypeRef.current = '';
    document.body.classList.remove('global-help-open');
    setContent(null);
  }

  useLayoutEffect(() => {
    if (!content) return;
    updatePosition();
  }, [content]);

  useEffect(() => {
    if (!content) return undefined;
    const reposition = () => updatePosition();
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [content]);

  useEffect(() => {
    const isTrigger = target => target instanceof Element && target.closest(TRIGGER_SELECTOR);
    const onPointerOver = event => {
      const trigger = isTrigger(event.target);
      if (trigger && event.pointerType === 'mouse') open(trigger);
    };
    const onPointerOut = event => {
      if (event.pointerType !== 'mouse' || pointerTypeRef.current) return;
      const trigger = isTrigger(event.target);
      if (trigger && !trigger.contains(event.relatedTarget)) close();
    };
    const onPointerDown = event => {
      const trigger = isTrigger(event.target);
      if (!trigger) return;
      pointerTypeRef.current = event.pointerType || 'touch';
      open(trigger);
    };
    const onPointerUp = event => {
      if (pointerTypeRef.current && pointerTypeRef.current !== 'mouse') close();
      else pointerTypeRef.current = '';
    };
    const onFocusIn = event => {
      const trigger = isTrigger(event.target);
      if (trigger) open(trigger);
    };
    const onFocusOut = event => {
      const trigger = isTrigger(event.target);
      if (trigger && !trigger.contains(event.relatedTarget)) close();
    };

    document.addEventListener('pointerover', onPointerOver, true);
    document.addEventListener('pointerout', onPointerOut, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('pointerup', onPointerUp, true);
    document.addEventListener('pointercancel', close, true);
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', onFocusOut, true);
    return () => {
      document.removeEventListener('pointerover', onPointerOver, true);
      document.removeEventListener('pointerout', onPointerOut, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('pointerup', onPointerUp, true);
      document.removeEventListener('pointercancel', close, true);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', onFocusOut, true);
      document.body.classList.remove('global-help-open');
    };
  }, []);

  if (!content) return null;
  return createPortal(
    <div className="global-help-tooltip-layer" aria-live="polite">
      <span ref={tooltipRef} className="global-help-tooltip" role="tooltip" style={position}>{content.text}</span>
    </div>,
    document.body
  );
}

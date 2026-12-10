import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './AppSelect.css';

export default function AppSelect({
  value,
  options = [],
  onChange,
  'aria-label': ariaLabel = '선택',
  className = '',
  triggerClassName = '',
  disabled = false,
  showChevron = true,
  placement = 'auto',
  menuWidth,
  menuMaxHeight,
}) {
  const id = useId();
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const selectedIndex = options.findIndex(option => String(option.value) === String(value));
  const selectedOption = options[selectedIndex];

  function measureMenu() {
    const trigger = triggerRef.current;
    const rect = trigger?.getBoundingClientRect();
    if (!rect) return;
    const frame = trigger.closest('.app-shell')?.getBoundingClientRect();
    const topEdge = Math.max(0, frame?.top ?? 0);
    const bottomEdge = Math.min(window.innerHeight, frame?.bottom ?? window.innerHeight);
    const leftEdge = Math.max(0, frame?.left ?? 0);
    const rightEdge = Math.min(window.innerWidth, frame?.right ?? window.innerWidth);
    const maxHeight = menuMaxHeight ?? Math.min(280, Math.round(window.innerHeight * 0.42));
    const estimatedHeight = Math.min(maxHeight, Math.max(42, options.length * 42 + 10));
    const spaceBelow = bottomEdge - rect.bottom;
    const spaceAbove = rect.top - topEdge;
    const opensUp = placement === 'top' || (placement === 'auto' && spaceBelow < estimatedHeight + 12 && spaceAbove > spaceBelow);
    const requestedWidth = typeof menuWidth === 'number' ? menuWidth : rect.width;
    const width = Math.min(requestedWidth, rightEdge - leftEdge - 16);
    const left = Math.max(leftEdge + 8, Math.min(rect.left, rightEdge - width - 8));
    setPosition({
      left,
      width,
      maxHeight: Math.max(0, Math.min(maxHeight, (opensUp ? spaceAbove : spaceBelow) - 12)),
      ...(opensUp
        ? { bottom: window.innerHeight - rect.top + 5 }
        : { top: rect.bottom + 5 }),
    });
  }

  function openMenu(index = selectedIndex >= 0 ? selectedIndex : 0) {
    if (disabled || options.length === 0) return;
    setActiveIndex(Math.max(0, Math.min(index, options.length - 1)));
    measureMenu();
    setOpen(true);
  }

  function closeMenu(returnFocus = false) {
    setOpen(false);
    if (returnFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function choose(option) {
    onChange?.({ target: { value: String(option.value) } });
    closeMenu(true);
  }

  useEffect(() => {
    if (!open) return undefined;
    const closeFromOutside = event => {
      if (rootRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return;
      closeMenu();
    };
    const reposition = () => measureMenu();
    document.addEventListener('pointerdown', closeFromOutside);
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    requestAnimationFrame(() => menuRef.current?.querySelector(`[data-option-index="${activeIndex}"]`)?.focus());
    return () => {
      document.removeEventListener('pointerdown', closeFromOutside);
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open, activeIndex]);

  function handleTriggerKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) openMenu(event.key === 'ArrowUp' ? options.length - 1 : selectedIndex >= 0 ? selectedIndex : 0);
      else setActiveIndex(index => (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if ((event.key === 'Enter' || event.key === ' ') && !open) {
      event.preventDefault();
      openMenu();
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      closeMenu(true);
    }
  }

  function handleOptionKeyDown(event, index) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      setActiveIndex(next);
      requestAnimationFrame(() => menuRef.current?.querySelector(`[data-option-index="${next}"]`)?.focus());
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : options.length - 1;
      setActiveIndex(next);
      requestAnimationFrame(() => menuRef.current?.querySelector(`[data-option-index="${next}"]`)?.focus());
    }
  }

  return (
    <div ref={rootRef} className={'app-select ' + className}>
      <button
        ref={triggerRef}
        className={'app-select__trigger ' + triggerClassName}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-activedescendant={open ? `${id}-option-${activeIndex}` : undefined}
        disabled={disabled}
        onClick={() => open ? closeMenu() : openMenu()}
        onKeyDown={handleTriggerKeyDown}
      >
        <span key="select-value" className="app-select__value" translate={selectedOption?.translateNo ? 'no' : undefined}>{selectedOption?.label ?? ''}</span>
        {showChevron && <svg key="select-chevron" className="app-select__chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 6 4.5 4 4.5-4" /></svg>}
      </button>
      {open && position && createPortal(
        <div
          ref={menuRef}
          id={id}
          className="app-select__menu"
          role="listbox"
          aria-label={ariaLabel}
          style={position}
          onKeyDown={event => { if (event.key === 'Tab') closeMenu(); }}
        >
          {options.map((option, index) => {
            const selected = String(option.value) === String(value);
            return (
              <button
                key={String(option.value) + ':' + index}
                id={`${id}-option-${index}`}
                data-option-index={index}
                type="button"
                className="app-select__option"
                role="option"
                aria-selected={selected}
                onFocus={() => setActiveIndex(index)}
                onKeyDown={event => handleOptionKeyDown(event, index)}
                onClick={() => choose(option)}
              >
                <span key="option-label" translate={option.translateNo ? 'no' : undefined}>{option.label}</span>
                {selected && <svg key="option-check" className="app-select__check" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3.2 3.2L13 4.5" /></svg>}
              </button>
            );
          })}
        </div>,
        triggerRef.current?.closest('dialog[open]') || document.body
      )}
    </div>
  );
}

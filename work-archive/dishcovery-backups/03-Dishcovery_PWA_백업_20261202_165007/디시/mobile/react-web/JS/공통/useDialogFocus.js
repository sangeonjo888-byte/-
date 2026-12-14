import { useEffect, useRef } from 'react';

// 패널이 열려 있는 동안 배경 컨트롤과 스크롤 위치를 보호합니다.
export function useDialogFocus(isOpen, onClose) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!isOpen || !panel) return;
    const trigger = document.activeElement;
    const siblings = [...panel.parentElement.children].filter(element =>
      element !== panel && !element.inert && !element.matches('.account-drawer-backdrop, .category-menu-backdrop')
    );
    siblings.forEach(element => { element.inert = true; });
    const controls = () => [...panel.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]')]
      .filter(control => control.getClientRects().length);
    controls()[0]?.focus({ preventScroll: true });

    function handleKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      } else if (event.key === 'Tab') {
        const items = controls();
        const first = items[0], last = items.at(-1);
        if (event.shiftKey && document.activeElement === first || !event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }
    }
    panel.addEventListener('keydown', handleKey);
    return () => {
      panel.removeEventListener('keydown', handleKey);
      siblings.forEach(element => { element.inert = false; });
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [isOpen]);
  return panelRef;
}

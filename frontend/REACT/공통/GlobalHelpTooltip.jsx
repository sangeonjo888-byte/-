import { useEffect, useRef, useState } from 'react';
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

function getInlineHost(trigger) {
  return trigger.closest('.heading-help-row, .home-search-step, .home-search-heading')
    || trigger.parentElement;
}

export default function GlobalHelpTooltip() {
  const [content, setContent] = useState(null);
  const contentRef = useRef(null);

  function updateContent(nextContent) {
    contentRef.current = nextContent;
    setContent(nextContent);
  }

  useEffect(() => {
    function setExpanded(trigger, expanded, id) {
      trigger?.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      if (expanded && id) trigger?.setAttribute('aria-controls', id);
      else trigger?.removeAttribute('aria-controls');
    }

    function open(trigger) {
      const text = tooltipText(trigger);
      const host = getInlineHost(trigger);
      if (!text || !host) return;
      const sourceId = trigger.getAttribute('aria-describedby');
      const id = sourceId ? `${sourceId}-expanded` : 'expanded-help';
      host.classList.add('has-expanded-help');
      updateContent({ text, host, trigger, id });
      setExpanded(trigger, true, id);
      document.body.classList.add('global-help-open');
    }

    function close() {
      setExpanded(contentRef.current?.trigger, false);
      contentRef.current?.host?.classList.remove('has-expanded-help');
      updateContent(null);
      document.body.classList.remove('global-help-open');
    }

    function onClick(event) {
      const trigger = event.target instanceof Element ? event.target.closest(TRIGGER_SELECTOR) : null;
      if (trigger) {
        if (trigger.getAttribute('aria-expanded') === 'true') close();
        else {
          close();
          open(trigger);
        }
        return;
      }
      if (contentRef.current && !(event.target instanceof Element && event.target.closest('.global-help-inline'))) close();
    }

    function onKeyDown(event) {
      if (event.key === 'Escape' && contentRef.current) {
        const trigger = contentRef.current.trigger;
        close();
        trigger?.focus();
      }
    }

    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKeyDown, true);
      contentRef.current?.trigger?.setAttribute('aria-expanded', 'false');
      contentRef.current?.host?.classList.remove('has-expanded-help');
      document.body.classList.remove('global-help-open');
    };
  }, []);

  if (!content || !content.host.isConnected) return null;
  return createPortal(
    <div className="global-help-inline" id={content.id} role="note" aria-live="polite">{content.text}</div>,
    content.host
  );
}

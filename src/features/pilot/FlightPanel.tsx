import { useEffect, useRef, useState, type ReactNode } from 'react';

function label(target: EventTarget) {
  const button = (target as Element).closest('button');
  return button?.getAttribute('aria-description') ?? button?.getAttribute('aria-label') ?? '';
}

// The name is available to screen readers immediately. Touch explorers
// can hold a symbol to check it, then lift without taking the action.
export function FlightPanel({ panel, children }: { panel: string; children: ReactNode }) {
  const [hint, setHint] = useState('');
  // A focused button can change its action without remounting (next pair).
  // Keep its visible hint in sync with the accessible name.
  useEffect(() => {
    const button = document.activeElement;
    if (!hint || !button?.matches('.pilot-panel button:focus-visible')) return;
    const observer = new MutationObserver(() => setHint(label(button)));
    observer.observe(button, { attributeFilter: ['aria-label', 'aria-description'] });
    return () => observer.disconnect();
  }, [hint]);
  const timer = useRef(0);
  const suppress = useRef(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function hide() {
    window.clearTimeout(timer.current);
    setHint('');
  }
  return (
    <section
      className="pilot-panel"
      aria-label="Flight controls"
      data-panel={panel}
      onPointerDownCapture={(e) => {
        suppress.current = false;
        hide();
        const text = label(e.target);
        if (!text || e.pointerType === 'mouse' || !e.isPrimary) return;
        timer.current = window.setTimeout(() => {
          setHint(text);
          suppress.current = true;
        }, 430);
      }}
      onContextMenu={(e) => {
        if (label(e.target)) e.preventDefault();
      }}
      onPointerUpCapture={hide}
      onPointerCancelCapture={hide}
      onClickCapture={(e) => {
        if (suppress.current && e.detail !== 0) {
          e.preventDefault();
          e.stopPropagation();
        }
        suppress.current = false;
      }}
      onPointerOver={(e) => {
        if (e.pointerType !== 'mouse') return;
        hide();
        const text = label(e.target);
        if (text) timer.current = window.setTimeout(() => setHint(label(e.target)), 430);
      }}
      onPointerLeave={hide}
      onFocus={(e) => {
        if (e.target.matches(':focus-visible')) setHint(label(e.target));
      }}
      onBlur={hide}
    >
      {children}
      {hint && (
        <span className="pilot-hint" aria-hidden="true">
          {hint}
        </span>
      )}
    </section>
  );
}

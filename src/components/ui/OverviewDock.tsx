import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { ModeToggle } from './ModeToggle';
import { TimeControls } from './TimeControls';
import { useDockHint, ShortcutHint } from './useDockHint';
import './OverviewDock.css';

type Panel = 'clock' | 'mode' | 'more';
interface Props {
  world?: string;
  onFacts: () => void;
  onBack: () => void;
  scenes: ReactNode;
  stella: ReactNode;
  more: boolean;
  setMore: (open: boolean) => void;
  cinema: boolean;
  setCinema: (on: boolean) => void;
}

export function OverviewDock({
  world,
  onFacts,
  onBack,
  scenes,
  stella,
  more,
  setMore,
  cinema,
  setCinema,
}: Props) {
  const { mode } = useAstronomy();
  const [panel, setPanel] = useState<Exclude<Panel, 'more'> | null>(null);
  const [idle, setIdle] = useState(false);
  const dock = useRef<HTMLDivElement>(null);
  const {events, hint, selected, hide} = useDockHint();
  const active = more ? 'more' : panel;
  const toggle = (id: Panel) => {
    setMore(id === 'more' && !more);
    setPanel(id === 'more' || active === id ? null : id);
  };

  useEffect(() => {
    const root = dock.current!;
    let timer: number;
    let tap: PointerEvent | null = null;
    // Leave keyboard focus visible, even when a visitor spends time reading.
    const rest = () => {
      if (
        root.querySelector('.overview__hint') ||
        document.querySelector('dialog[open], .moon-texture-info details[open], .app :focus-visible') ||
        (matchMedia('(hover:hover)').matches && root.matches(':hover'))
      ) {
        timer = window.setTimeout(rest, 1000);
        return;
      }
      setIdle(true);
    };
    const wake = () => {
      window.clearTimeout(timer);
      setIdle(false);
      if (!active) timer = window.setTimeout(rest, 3600);
    };
    const close = () => {
      if (active) root.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
      setPanel(null);
      setMore(false);
    };
    const down = (e: PointerEvent) => {
      tap =
        e.isPrimary &&
        e.button === 0 &&
        e.target instanceof Element &&
        e.target.closest('[data-solar-canvas]')
          ? e
          : null;
      if (!tap && !cinema) wake();
      if (active && e.target instanceof Element && !e.target.closest('.app__toolbar,dialog')) close();
    };
    const move = (e: PointerEvent) => {
      if (tap && Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) > 7) tap = null;
      if (!cinema && !e.buttons && e.pointerType === 'mouse') wake();
    };
    const up = (e: PointerEvent) => {
      if (tap?.pointerId === e.pointerId) {
        if (cinema) setCinema(false);
        wake();
      } else if (!cinema && e.target instanceof Element && e.target.closest('.overview__strip')) {
        // Give visitors the normal tap window after a long inspection.
        wake();
      }
      tap = null;
    };
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape' && document.querySelector('.moon-texture-info details[open]')) {
        document.querySelector('.moon-texture-info details[open]')?.removeAttribute('open');
        return;
      }
      if (e.key === 'Tab' || e.key === 'Escape') {
        if (cinema) setCinema(false);
        wake();
        if (e.key === 'Escape') {
          if (active || cinema) close();
          else if (world) onBack();
        }
      }
    };
    const listeners = new AbortController();
    const options = { signal: listeners.signal, capture: true };
    window.addEventListener('pointerdown', down, options);
    window.addEventListener('pointermove', move, options);
    window.addEventListener('pointerup', up, options);
    window.addEventListener(
      'pointercancel',
      () => {
        tap = null;
      },
      options,
    );
    window.addEventListener('keydown', key, { signal: listeners.signal });
    if (!active && !cinema) timer = window.setTimeout(rest, 3600);
    return () => {
      listeners.abort();
      window.clearTimeout(timer);
    };
  }, [active, cinema, setCinema, setMore, world, onBack]);

  function button(id: Panel, label: string, icon: ReactNode) {
    return (
      <button
        type="button"
        className="app__toolbar-btn"
        title={label}
        aria-label={label}
        aria-expanded={active === id}
        onClick={() => toggle(id)}
      >
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          {icon}
        </svg>
      </button>
    );
  }

  return (
    <div ref={dock} className="overview" data-idle={cinema || (idle && !active) || undefined}>
      {world && (
        <div className="overview__world">
          <button type="button" aria-label="Go back" title="Go back" onClick={onBack}>
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="m15 5-7 7 7 7" />
            </svg>
          </button>
          <button
            type="button"
            aria-label={'About ' + world}
            aria-haspopup="dialog"
            onClick={() => {
              setPanel(null);
              onFacts();
            }}
          >
            {world}
            <svg
              viewBox="0 0 24 24"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v6m0-11v2" />
            </svg>
          </button>
        </div>
      )}
      <div
        className="overview__strip"
        {...events}
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest('[data-shortcut]')) hide();
          if (
            e.target instanceof Element &&
            e.target.closest('[aria-haspopup="dialog"],[data-stella-entry]')
          ) {
            setPanel(null);
            setMore(false);
          }
        }}
      >
        {hint && !hint.dataset.previews && !active && !cinema && (
          <span className="overview__hint" aria-hidden="true">{hint.getAttribute('aria-label')}</span>
        )}
        <ShortcutHint.Provider value={hint?.dataset.previews && !active && !cinema
          ? {label: hint.getAttribute('aria-label') ?? '', selected} : null}>
          {scenes}
        </ShortcutHint.Provider>
        {mode === 'orrery' &&
          button(
            'clock',
            'Time controls',
            <>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 6v6l4 2" />
            </>,
          )}
        {panel === 'clock' && <TimeControls />}
        {button(
          'mode',
          'Change view',
          <>
            <circle cx="12" cy="12" r="6.8" />
            <ellipse cx="12" cy="12" rx="11.5" ry="3.4" transform="rotate(-32 12 12)" />
          </>,
        )}
        {panel === 'mode' && <ModeToggle onSelect={() => setPanel(null)} />}
        {stella}
        {button(
          'more',
          'More controls',
          [5, 12, 19].map((x) => <circle key={x} cx={x} cy="12" r="1.6" fill="currentColor" stroke="none" />),
        )}
      </div>
    </div>
  );
}

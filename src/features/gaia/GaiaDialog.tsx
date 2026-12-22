import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { gaiaReport } from '../../data/gaia';
import { icons } from '../pilot/icons';
import { type StarDance, modes, gaiaNotes } from './model';
import '../bennu/bennu.css';
import '../sunsets/sunset.css';

export function GaiaDialog({
  view,
  back,
  stella,
  talking,
}: {
  view: StarDance;
  back: () => void;
  stella?: () => void;
  talking: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [info, show] = useState(false);
  useSyncExternalStore(view.subscribe, view.snapshot);
  useSyncExternalStore(view.subscribe, view.timeline);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.focus();
    let timer = 0;
    const wake = () => {
      delete dialog.dataset.idle;
      clearTimeout(timer);
      timer = window.setTimeout(() => (dialog.dataset.idle = 'true'), 2600);
    };
    wake();
    const events = ['pointerdown', 'pointermove', 'keydown'];
    for (const e of events) dialog.addEventListener(e, wake);
    return () => {
      clearTimeout(timer);
      for (const e of events) dialog.removeEventListener(e, wake);
      dialog.close();
    };
  }, []);
  const button = (label: string, icon: keyof typeof icons, click: () => void) => (
    <button type="button" aria-label={label} title={label} onClick={click}>
      <svg
        width={22}
        height={22}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={icons[icon]} />
      </svg>
    </button>
  );
  const start = useRef<{ x: number; y: number; year: number; drag: boolean } | null>(null);
  const next = (view.mode + 1) % 3;
  return (
    <dialog
      ref={ref}
      aria-label="Gaia star dance"
      className="bennu sunset"
      data-pinned={info || talking || undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (info) show(false);
        else back();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.target instanceof HTMLInputElement) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          view.seek(view.time + (e.key === 'ArrowLeft' ? -1 : 1) / 12);
        }
        if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          view.toggle();
        }
      }}
    >
      <div
        className="bennu__stage"
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = { x: e.clientX, y: e.clientY, year: view.time, drag: false };
        }}
        onPointerMove={(e) => {
          const s = start.current;
          if (!s || !e.isPrimary) return;
          if (Math.hypot(s.x - e.clientX, s.y - e.clientY) > 5) s.drag = true;
          if (s.drag) view.seek(s.year + ((e.clientX - s.x) * 6) / innerWidth);
        }}
        onPointerUp={(e) => {
          if (e.isPrimary && start.current && !start.current.drag) view.focus();
        }}
        onLostPointerCapture={() => (start.current = null)}
      />
      <header>
        {button('Back to the story', 'back', back)}
        <strong>Gaia</strong>
        {stella &&
          button(talking ? 'End conversation' : 'Talk to Stella', talking ? 'stop' : 'voice', stella)}
        {button(view.solo ? 'Show all stars' : 'Follow one star', 'lens', () => view.focus())}
        {button(modes[next], (['bothOrbits', 'lap', 'meteor'] as const)[next], () => view.choose(next))}
        {button('About the star dance', 'info', () => show(!info))}
      </header>
      <footer>
        {button(
          view.playing ? 'Pause' : view.time === 6 ? 'Replay' : 'Play',
          view.playing ? 'pause' : view.time === 6 ? 'replay' : 'play',
          () => view.toggle(),
        )}
        <label>
          {modes[view.mode]} · {2014 + Math.floor(view.month / 12)}
          <input
            type="range"
            min={0}
            max={72}
            value={view.month}
            aria-label="Months since 2014"
            onChange={(e) => view.seek(+e.target.value / 12)}
          />
        </label>
      </footer>
      {info && (
        <aside>
          {gaiaNotes} The gold star is about 42 light-years away. Tap the sky to isolate it. Drag sideways
          through six years.
          <a href="/ar?observation=gaia">Open in headset</a>
          <a href={gaiaReport.link} target="_blank" rel="noreferrer">
            NASA · 22 Dec 2026 ↗
          </a>
          <a href="https://gea.esac.esa.int/archive/" target="_blank" rel="noreferrer">
            Gaia DR3 · 4758877919212831104 ↗
          </a>
        </aside>
      )}
    </dialog>
  );
}

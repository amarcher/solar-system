import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { formatObserver } from '../../astronomy/earthSite';
import { solargraphReport, sunsetReport } from '../../data/sunsets';
import { icons } from '../pilot/icons';
import { type Sunsets, sunsetTitle } from './model';
import '../bennu/bennu.css';
import './sunset.css';

export function SunsetDialog({
  view,
  back,
  stella,
  talking,
}: {
  view: Sunsets;
  back: () => void;
  stella?: () => void;
  talking: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [info, show] = useState(false);
  useSyncExternalStore(view.subscribe, view.snapshot);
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
  const start = useRef<{ x: number; month: number } | null>(null);
  return (
    <dialog
      ref={ref}
      aria-label={sunsetTitle}
      className="bennu sunset"
      data-pinned={info || talking || !!view.notice || undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (info) show(false);
        else back();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.target instanceof HTMLInputElement) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          view.seek(view.index + (e.key === 'ArrowRight' ? 1 : -1));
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
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = { x: e.clientX, month: view.month };
        }}
        onPointerMove={(e) => {
          if (start.current && Math.abs(e.clientX - start.current.x) > 3)
            view.seek(Math.round(start.current.month + ((e.clientX - start.current.x) * 15) / innerWidth));
        }}
        onPointerUp={(e) => {
          if (
            start.current &&
            Math.abs(start.current.x - e.clientX) < 4 &&
            Math.abs(e.clientY - innerHeight * 0.565) < 42
          )
            view.seek(view.nearest(e.clientX / innerWidth - 0.5));
        }}
        onLostPointerCapture={() => (start.current = null)}
      />
      <header>
        {button(view.site ? 'Back to Earth' : 'Back to the story', 'back', back)}
        <strong>{view.site ? formatObserver(view.site) : view.northern ? '60° N' : 'Santa Monica'}</strong>
        {stella &&
          button(talking ? 'End conversation' : 'Talk to Stella', talking ? 'stop' : 'voice', stella)}
        {view.canCompare &&
          button(
            view.comparing ? 'Show one sunset' : 'Compare June and December',
            view.comparing ? 'sunrise' : 'sunsetPair',
            () => view.compare(!view.comparing),
          )}
        {button('About the sunsets', 'info', () => show(!info))}
      </header>
      <footer>
        {button(
          view.playing ? 'Pause' : view.month === 12 ? 'Replay' : 'Play',
          view.playing ? 'pause' : view.month === 12 ? 'replay' : 'play',
          () => view.toggle(),
        )}
        <label>
          <span>{view.notice ?? (view.playing ? view.range : view.reading)}</span>
          {!view.comparing && (
            <input
              aria-label="Month"
              aria-valuetext={view.date}
              type="range"
              min={0}
              max={12}
              value={view.index}
              onChange={(e) => view.seek(+e.target.value)}
            />
          )}
        </label>
      </footer>
      {info && (
        <aside>
          {view.site || view.northern || view.comparing ? (
            view.detail
          ) : (
            <>
              Facing west, north is on your right. Each dot marks a sunset on the 21st of a month, from
              December 2024 to December 2025. Earth’s tilt moves the sunset about 57° along this horizon.
              <br />
              <br />
              Calculated directions for a level horizon. Illustrated coast and enlarged Sun.
            </>
          )}
          {!view.site && (
            <>
              <a href={view.northern ? '/ar?observation=solargraph' : '/ar?observation=sunsets'}>
                Open in a headset ↗
              </a>
              <a
                href={view.northern ? solargraphReport.link : sunsetReport.link}
                target="_blank"
                rel="noreferrer"
              >
                NASA · Original photograph ↗
              </a>
            </>
          )}
        </aside>
      )}
    </dialog>
  );
}

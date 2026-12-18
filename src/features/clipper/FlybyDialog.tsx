import { useEffect, useRef, useState } from 'react';
import { closest, duration, encounter, type Flyby } from './model';
import { clipperReport } from '../../voice/clipper';
import '../bennu/bennu.css';
import './flyby.css';

export function FlybyDialog({
  view,
  back,
  stella,
  talking,
}: {
  view: Flyby;
  back: () => void;
  stella?: () => void;
  talking: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ x: number; y: number; id: number } | undefined>(undefined);
  const [info, setInfo] = useState(false);
  const [, update] = useState(0);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.focus();
    let timeout = 0;
    const wake = () => {
      clearTimeout(timeout);
      delete el.dataset.idle;
      timeout = window.setTimeout(() => (el.dataset.idle = 'true'), 3000);
    };
    const wheel = (e: WheelEvent) => {
      if (el.querySelector('aside')) return;
      e.preventDefault();
      wake();
      view.zoom = Math.min(4, Math.max(0.65, view.zoom * Math.exp(-e.deltaY * 0.002)));
    };
    wake();
    let previous = '';
    const tick = window.setInterval(() => {
      const key = [view.seconds, view.playing, view.aboard].join('/');
      if (key !== previous) update((n) => n + 1);
      previous = key;
    }, 80);
    el.addEventListener('pointermove', wake);
    el.addEventListener('pointerdown', wake);
    el.addEventListener('keydown', wake);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      clearInterval(tick);
      clearTimeout(timeout);
      el.close();
      el.removeEventListener('pointermove', wake);
      el.removeEventListener('pointerdown', wake);
      el.removeEventListener('keydown', wake);
      el.removeEventListener('wheel', wheel);
    };
  }, [view]);
  const frame = encounter(view.seconds);
  const toggle = () => {
    if (view.playing) view.playing = false;
    else view.play();
  };
  return (
    <dialog
      ref={dialog}
      aria-label="Europa Clipper Earth flyby"
      className="bennu flyby"
      data-pinned={info || talking || undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (info) setInfo(false);
        else back();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          toggle();
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          view.seek(view.seconds + (e.key === 'ArrowLeft' ? -30 : 30));
        }
      }}
    >
      <div
        className="bennu__stage"
        onPointerDown={(e) => {
          if (info) {
            setInfo(false);
            return;
          }
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        }}
        onLostPointerCapture={() => (drag.current = undefined)}
        onPointerMove={(e) => {
          const p = drag.current;
          if (!p || p.id !== e.pointerId) return;
          view.yaw -= ((e.clientX - p.x) * 0.006) / view.zoom;
          view.pitch = Math.max(-1.38, Math.min(1.38, view.pitch - ((e.clientY - p.y) * 0.006) / view.zoom));
          p.x = e.clientX;
          p.y = e.clientY;
        }}
      />
      <header>
        <button aria-label="Back to story" onClick={back}>
          ←
        </button>
        <strong>Europa Clipper</strong>
        {stella && (
          <button onClick={stella} aria-label={talking ? 'End conversation' : 'Talk to Stella'}>
            {talking ? '■' : '✦'}
          </button>
        )}
        <button aria-label="About the flyby" aria-expanded={info} onClick={() => setInfo(!info)}>
          ⓘ
        </button>
      </header>
      <footer>
        <div className="flyby__time">
          <time>3 Dec 2026 · {frame.utc} UTC</time>
          <span>{Math.round(frame.altitude).toLocaleString('en-US')} km</span>
        </div>
        <button
          aria-label={view.playing ? 'Pause' : view.seconds === duration ? 'Replay' : 'Play'}
          onClick={toggle}
        >
          {view.playing ? 'Ⅱ' : view.seconds === duration ? '↻' : '▶'}
        </button>
        <input
          type="range"
          min="0"
          max={duration}
          step="1"
          value={Math.round(view.seconds)}
          aria-label="Flyby time"
          aria-valuetext={frame.utc + ' UTC'}
          onChange={(e) => view.seek(e.target.valueAsNumber)}
        />
        <button aria-label="Closest approach" onClick={() => view.seek(closest)}>
          ◎
        </button>
        <button
          aria-label={view.aboard ? 'Show whole path' : 'Ride with Clipper'}
          onClick={() => view.camera(!view.aboard)}
        >
          <svg
            width="23"
            height="23"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            {view.aboard ? (
              <>
                <ellipse cx="12" cy="12" rx="11" ry="5" transform="rotate(-35 12 12)" />
                <circle cx="12" cy="12" r="4" />
              </>
            ) : (
              <>
                <path d="M2 12Q12-2 22 12Q12 26 2 12Z" />
                <circle cx="12" cy="12" r="3.5" />
              </>
            )}
          </svg>
        </button>
      </footer>
      {info && (
        <aside>
          Earth’s gravity turned Clipper toward the direction Earth travels around the Sun. During these 90
          minutes its Sun-relative speed rose from about 36 to 40 km/s.
          <div>Relative to Earth · {frame.velocity.length().toFixed(2)} km/s</div>
          <div>Relative to Sun · {frame.solarSpeed.toFixed(2)} km/s</div>
          JPL prediction based on tracking through November 18, 2026. Height above a 6,371 km sphere. Gold
          marker enlarged. The camera, fixed clouds, night lights and lighting are illustrated.
          <a href={clipperReport.link} target="_blank" rel="noreferrer">
            NASA · Earth flyby
          </a>
          <a href="https://ssd.jpl.nasa.gov/horizons/" target="_blank" rel="noreferrer">
            JPL Horizons · Europa Clipper −159
          </a>
          <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">
            Solar System Scope · CC BY 4.0
          </a>
          <a
            href="https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/"
            target="_blank"
            rel="noreferrer"
          >
            NASA · Black Marble 2016
          </a>
        </aside>
      )}
    </dialog>
  );
}

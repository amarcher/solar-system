import { useEffect, useRef, useState } from 'react';
import { voyagerReport } from '../../data/voyager';
import type { Signal } from './model';
import '../bennu/bennu.css';
import './voyager.css';

export function VoyagerDialog({
  guide,
  view,
  back,
  stella,
  talking,
}: {
  guide?: React.ReactNode;
  view: Signal;
  back: () => void;
  stella?: () => void;
  talking: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const [info, show] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.focus();
    const resize = () => view.changed();
    window.addEventListener('resize', resize);
    let timer = 0;
    const wake = () => {
      clearTimeout(timer);
      delete el.dataset.idle;
      timer = window.setTimeout(() => (el.dataset.idle = 'true'), 2700);
    };
    const wheel = (e: WheelEvent) => {
      if (el.querySelector('aside')) return;
      e.preventDefault();
      wake();
      if (!view.inspect && e.deltaY < 0) view.toggleInspect();
      else if (view.inspect && view.zoom === 1 && e.deltaY > 0) view.toggleInspect();
      else view.zoom = Math.min(2.4, Math.max(1, view.zoom * Math.exp(-e.deltaY * 0.002)));
    };
    wake();
    el.addEventListener('pointermove', wake);
    el.addEventListener('pointerdown', wake);
    el.addEventListener('keydown', wake);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      window.removeEventListener('resize', resize);
      clearTimeout(timer);
      el.removeEventListener('pointermove', wake);
      el.removeEventListener('pointerdown', wake);
      el.removeEventListener('keydown', wake);
      el.removeEventListener('wheel', wheel);
      el.close();
    };
  }, [view]);
  const toggle = () => (view.inspect ? view.toggleInspect() : view.play(view.paused));
  const exit = () => (info ? show(false) : view.inspect ? view.toggleInspect() : back());
  const inspect = view.inspect;
  const button = (label: string, d: string, click: () => void) => (
    <button type="button" title={label} aria-label={label} onClick={click}>
      <svg
        width="23"
        height="23"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={d} />
      </svg>
    </button>
  );
  return (
    <dialog
      ref={dialog}
      className="bennu voyager"
      aria-label="Voyager 1 light-day"
      data-pinned={info || talking || view.status !== 'ready' || undefined}
      onCancel={(e) => {
        e.preventDefault();
        exit();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          toggle();
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          view.seek(view.hours + (e.key === 'ArrowRight' ? 1 : -1));
        }
      }}
    >
      {guide}
      <div
        className="bennu__stage"
        onPointerDown={(e) => {
          if (info) {
            show(false);
            return;
          }
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.focus();
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        tabIndex={-1}
        onLostPointerCapture={(e) => fingers.current.delete(e.pointerId)}
        onPointerMove={(e) => {
          const f = fingers.current.get(e.pointerId);
          if (!f) return;
          const dx = e.clientX - f.x,
            dy = e.clientY - f.y;
          const other = [...fingers.current.values()].find((p) => p !== f);
          if (other) {
            const factor =
              Math.hypot(e.clientX - other.x, e.clientY - other.y) /
              Math.max(1, Math.hypot(f.x - other.x, f.y - other.y));
            if (!view.inspect && factor > 1) view.toggleInspect();
            if (view.inspect && view.zoom === 1 && factor < 0.97) view.toggleInspect();
            view.zoom = Math.max(1, Math.min(2.4, view.zoom * factor));
          } else if (inspect) {
            view.yaw += dx * 0.009;
            view.pitch += dy * 0.009;
          } else {
            const portrait = innerHeight > innerWidth * 1.14;
            view.seek(view.hours + 48 * (portrait ? -dy / innerHeight : dx / innerWidth));
          }
          f.x = e.clientX;
          f.y = e.clientY;
        }}
        onDoubleClick={() => view.toggleInspect()}
      />
      <header>
        {button(inspect ? 'Back to signal' : 'Back to report', 'M15 5l-7 7 7 7', exit)}
        <strong>Voyager 1</strong>
        {stella &&
          button(
            talking ? 'End conversation' : 'Talk to Stella',
            'M5 10v4M9 6v12M13 3v18M17 7v10M21 10v4',
            stella,
          )}
        {button('About this signal', 'M12 11v6M12 7v.5M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0', () =>
          show(!info),
        )}
      </header>
      {view.status !== 'ready' ? (
        <p role="status">{view.status === 'failed' ? 'Voyager model unavailable' : 'Loading Voyager…'}</p>
      ) : (
        <>
          {!inspect && (
            <time
              ref={(el) => {
                view.clock = el;
                if (el) view.changed();
              }}
              aria-label="Elapsed radio travel time"
            />
          )}
          <footer>
            {button(
              inspect ? 'Show signal' : view.paused ? (view.hours === 48 ? 'Replay' : 'Play') : 'Pause',
              inspect ? 'M3 12h18m-5-5 5 5-5 5' : view.paused ? 'M7 4v16l12-8Z' : 'M8 5v14M16 5v14',
              toggle,
            )}
            {!inspect &&
              button('Inspect Voyager', 'M15 15l6 6M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M7 10h6m-3-3v6', () =>
                view.toggleInspect(),
              )}
          </footer>
        </>
      )}
      {info && (
        <aside>
          {voyagerReport.excerpt} The pulse is a visual guide. The scale, lighting and timing are
          illustrative. Drag to change the time or rotate the close-up.
          <a href={voyagerReport.link} target="_blank" rel="noreferrer">
            NASA · November 19, 2026
          </a>
          <a href="https://science.nasa.gov/resource/voyager-3d-model/" target="_blank" rel="noreferrer">
            Voyager model · NASA VTAD
          </a>
          <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">
            Earth · Solar System Scope · CC BY 4.0
          </a>
        </aside>
      )}
    </dialog>
  );
}

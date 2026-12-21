import { useEffect, useRef, useState } from 'react';
import { icons } from '../pilot/icons';
import { shapeSource } from '../../data/bennu';
import type { Bennu } from './model';
import './bennu.css';

export function BennuDialog({
  guide,
  view,
  back,
  stella,
  talking,
  notice,
}: {
  guide?: React.ReactNode;
  view: Bennu;
  back: () => void;
  stella?: () => void;
  talking: boolean;
  notice?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [info, setInfo] = useState(false);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  useEffect(() => {
    const dialog = ref.current!;
    let timer = 0;
    const reveal = () => {
      delete dialog.dataset.idle;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        dialog.dataset.idle = 'true';
      }, 3100);
    };
    // Notify Stella once after a gesture instead of on every wheel or pinch sample.
    let settled = 0;
    const notifyZoom = () => {
      window.clearTimeout(settled);
      settled = window.setTimeout(() => view.changed(), 200);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      view.magnify(Math.exp(-e.deltaY * scale * 0.0015));
      notifyZoom();
    };
    dialog.addEventListener('pointerup', notifyZoom);
    dialog.addEventListener('keyup', notifyZoom);
    dialog.addEventListener('wheel', wheel, { passive: false });
    dialog.addEventListener('pointermove', reveal);
    dialog.addEventListener('pointerdown', reveal);
    dialog.addEventListener('keydown', reveal);
    reveal();
    dialog.showModal();
    dialog.focus();
    return () => {
      window.clearTimeout(timer);
      dialog.removeEventListener('pointermove', reveal);
      dialog.removeEventListener('pointerdown', reveal);
      dialog.removeEventListener('keydown', reveal);
      window.clearTimeout(settled);
      dialog.removeEventListener('pointerup', notifyZoom);
      dialog.removeEventListener('keyup', notifyZoom);
      dialog.removeEventListener('wheel', wheel);
      dialog.close();
    };
  }, [view]);
  const release = (e: { pointerId: number }) => fingers.current.delete(e.pointerId);
  const button = (icon: keyof typeof icons, label: string, press: () => void, disabled = false) => (
    <button type="button" disabled={disabled} title={label} aria-label={label} onClick={press}>
      <svg
        width="22"
        height="22"
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d={icons[icon]} />
      </svg>
    </button>
  );
  return (
    <dialog
      ref={ref}
      className="bennu"
      data-shape={view.status}
      data-pinned={talking || info || view.status !== 'ready' || undefined}
      aria-label="Bennu 3D model"
      onCancel={(e) => {
        e.preventDefault();
        if (info) setInfo(false);
        else back();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.target instanceof HTMLButtonElement && e.key === ' ') return;
        if (e.key === ' ') view.command(view.paused ? 'play' : 'pause');
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          view.release();
          view.yaw += e.key === 'ArrowLeft' ? -0.14 : 0.14;
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp')
          view.tilt(e.key === 'ArrowDown' ? 0.1 : -0.1);
        else if (e.key === '+' || e.key === '=') view.magnify(1.2);
        else if (e.key === '-') view.magnify(1 / 1.2);
        else if (e.key === 'n') view.aim(true);
        else if (e.key === 'l') view.command('change the light');
        else if (e.key === 'Home') view.command('reset');
        else return;
        e.preventDefault();
      }}
    >
      {guide}
      <div
        className="bennu__stage"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={(e) => {
          const last = fingers.current.get(e.pointerId);
          if (!last) return;
          if (!view.paused) view.command('pause');
          const other = [...fingers.current.values()].find((p) => p !== last);
          if (other) {
            const d = Math.hypot(last.x - other.x, last.y - other.y);
            if (d > 1) view.magnify(Math.hypot(e.clientX - other.x, e.clientY - other.y) / d);
          } else {
            view.release();
            const speed = 3.4 / Math.min(innerWidth, innerHeight) / view.zoom;
            view.yaw += (e.clientX - last.x) * speed;
            view.tilt((e.clientY - last.y) * speed);
          }
          last.x = e.clientX;
          last.y = e.clientY;
        }}
        onPointerUp={release}
        onLostPointerCapture={release}
        onPointerCancel={release}
        onDoubleClick={() => view.command('reset')}
      />
      {view.status === 'ready' && view.site === 'nightingale' && (
        <span className="bennu__mark" role="status" aria-label="Nightingale sampling area centered" />
      )}
      <header>
        {button('back', 'Back to report', back)}
        <strong>Bennu</strong>
        {stella && button('voice', talking ? 'End conversation' : 'Talk to Stella', stella)}
        {button('info', 'Model credits', () => setInfo(!info))}
      </header>
      {notice && <p role="alert">{notice}</p>}
      {info && (
        <aside>
          OSIRIS-REx mapped the surface with laser pulses. This simplified shape uses the OLA v21 model.
          Surface grain, color, lighting and spin are illustrative.
          <a href="https://ntrs.nasa.gov/citations/20210025301" target="_blank" rel="noreferrer">
            Nightingale · approximate sampling area · NASA Recon C ↗
          </a>
          <a href={shapeSource} target="_blank" rel="noreferrer">
            NASA SVS · OSIRIS-REx · CSA / York University ↗
          </a>
        </aside>
      )}
      {(view.status === 'loading' || view.status === 'preview') && (
        <span className="bennu__loading" role="status">
          {view.status === 'loading' ? 'Loading Bennu…' : 'Bennu is interactive. Loading surface detail…'}
        </span>
      )}
      {view.status === 'failed' && <p role="status">Model unavailable. Return to the report.</p>}
      {view.status === 'coarse' && <span className="bennu__limited" role="status">Low resolution · Surface detail unavailable</span>}
      <footer>
        {button(view.paused ? 'play' : 'pause', view.paused ? 'Resume spin' : 'Pause spin', () =>
          view.command(view.paused ? 'play' : 'pause'),
        )}
        {button('circle', 'Find Nightingale sample site', () => view.aim(true), view.status !== 'ready')}
        {button('light', 'Change light direction', () => view.command('change the light'))}
        {button('lens', 'Reset view', () => view.command('reset'))}
      </footer>
    </dialog>
  );
}

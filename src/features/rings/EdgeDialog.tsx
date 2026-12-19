import { useEffect, useRef, useState } from 'react';
import { icons } from '../pilot/icons';
import { ringFrames } from '../../data/ringBands';
import { edgeBrief, type RingVisit } from './edge';
import './edge.css';

export function EdgeDialog({
  view,
  back,
  voice,
  talking,
  guide,
}: {
  view: RingVisit;
  back: () => void;
  voice?: () => void;
  talking: boolean;
  guide?: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const [info, setInfo] = useState(false);

  useEffect(() => {
    const d = dialog.current!;
    let timer = 0;
    const show = () => {
      delete d.dataset.idle;
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        d.dataset.idle = 'true';
      }, 3200);
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      view.target = Math.min(24, Math.max(0, view.target + event.deltaY * (event.deltaMode ? 0.7 : 0.022)));
      show();
    };
    d.addEventListener('wheel', wheel, { passive: false });
    d.addEventListener('pointermove', show);
    d.addEventListener('pointerdown', show);
    d.addEventListener('keydown', show);

    d.showModal();
    d.focus();
    show();
    return () => {
      clearTimeout(timer);
      d.removeEventListener('wheel', wheel);
      d.removeEventListener('pointermove', show);
      d.removeEventListener('pointerdown', show);
      d.removeEventListener('keydown', show);

      d.close();
    };
  }, [view]);
  const button = (icon: keyof typeof icons, label: string, action: () => void) => (
    <button type="button" onClick={action} aria-label={label} title={label}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden
      >
        <path d={icons[icon]} />
      </svg>
    </button>
  );
  const span = () => {
    const [a, b] = fingers.current.values();
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  return (
    <dialog
      ref={dialog}
      aria-label="Inside Saturn’s rings"
      className="ice-view"
      tabIndex={-1}
      onCancel={(e) => {
        e.preventDefault();
        if (info) setInfo(false);
        else back();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === ' ' && e.target instanceof HTMLButtonElement) return;
        if (e.key === ' ') {
          view.command(view.paused ? 'play' : 'pause', back);
        } else if (e.key === 'ArrowDown') view.command('descend', back);
        else if (e.key === 'ArrowUp') view.command('rise', back);
        else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
          view.angle += e.key === 'ArrowRight' ? -0.15 : 0.15;
        else return;
        e.preventDefault();
      }}
    >
      <div
        className="ice-view__sky"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onLostPointerCapture={(e) => fingers.current.delete(e.pointerId)}
        onPointerMove={(e) => {
          const p = fingers.current.get(e.pointerId);
          if (!p) return;
          const prev = span(),
            scale = 1.4 / Math.min(innerHeight, innerWidth);
          if (fingers.current.size === 1) {
            view.angle += (e.clientX - p.x) * scale;
            view.pitch = Math.min(Math.PI / 2, Math.max(-Math.PI / 2, view.pitch + (e.clientY - p.y) * scale));
          }
          p.x = e.clientX;
          p.y = e.clientY;
          if (prev) view.target = Math.min(24, Math.max(0, view.target + (prev - span()) * 0.055));
        }}
      />
      {view.opening === 1 && guide}
      <header>
        {button('back', 'Back to Saturn', back)}
        {voice && button('voice', talking ? 'End conversation' : 'Talk to Stella', voice)}
        {view.opening === 1 && button('info', 'About the ring ice', () => setInfo(!info))}
      </header>
      {info && (
        <aside>
          {edgeBrief}
          <a href={ringFrames.saturn.source} target="_blank" rel="noreferrer">
            PDS · Ring dimensions ↗
          </a>
          <a href="https://science.nasa.gov/mission/cassini/faq/" target="_blank" rel="noreferrer">
            NASA · Ice particles ↗
          </a>
        </aside>
      )}
      {view.opening === 1 && (
        <footer>
          {button('up', 'Rise above the rings', () => view.command('rise', back))}
          {button(view.paused ? 'play' : 'pause', view.paused ? 'Resume drift' : 'Pause drift', () => {
            view.command(view.paused ? 'play' : 'pause', back);
          })}
          {button('land', 'Descend to ring plane', () => view.command('descend', back))}
        </footer>
      )}
    </dialog>
  );
}

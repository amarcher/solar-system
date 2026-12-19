import { useEffect, useRef, useState } from 'react';
import { icons } from '../pilot/icons';
import { ringFrames } from '../../data/ringBands';
import { panBrief } from './pan';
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
  const leave = () => (view.pan ? view.setPan(false) : back());
  const dialog = useRef<HTMLDialogElement>(null);
  const dragged = useRef(false);
  const start = useRef([0, 0]);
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
      if (view.pan) view.zoom = Math.min(3, Math.max(0.65, view.zoom * Math.exp(-event.deltaY * 0.0015)));
      else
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
        else leave();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === ' ' && e.target instanceof HTMLButtonElement) return;
        if (e.key === ' ') {
          view.command(view.paused ? 'play' : 'pause', back);
        } else if (view.pan && e.key.startsWith('Arrow')) {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
            view.yaw += e.key === 'ArrowLeft' ? 0.14 : -0.14;
          else view.tilt = Math.max(0.13, Math.min(1.56, view.tilt + (e.key === 'ArrowUp' ? 0.1 : -0.1)));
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
        onClick={(e) => {
          if (
            view.pan &&
            Math.hypot(e.clientX - innerWidth / 2, e.clientY - innerHeight / 2) <
              innerHeight * view.zoom * 0.075 &&
            !dragged.current
          )
            view.togglePull();
        }}
        onPointerDown={(e) => {
          dragged.current = fingers.current.size > 0;
          start.current = [e.clientX, e.clientY];
          e.currentTarget.setPointerCapture(e.pointerId);
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onLostPointerCapture={(e) => fingers.current.delete(e.pointerId)}
        onPointerMove={(e) => {
          const p = fingers.current.get(e.pointerId);
          if (!p) return;
          const prev = span(),
            scale = 1.4 / Math.min(innerHeight, innerWidth);
          if (Math.hypot(e.clientX - start.current[0], e.clientY - start.current[1]) > 5)
            dragged.current = true;
          if (view.pan) {
            if (fingers.current.size === 1) {
              view.yaw += (e.clientX - p.x) * scale;
              view.tilt = Math.min(1.56, Math.max(0.13, view.tilt + (e.clientY - p.y) * scale));
            }
            p.x = e.clientX;
            p.y = e.clientY;
            if (prev) view.zoom = Math.max(0.65, Math.min(3, (view.zoom * span()) / prev));
            return;
          }
          if (fingers.current.size === 1) {
            view.angle += (e.clientX - p.x) * scale;
            view.pitch = Math.min(
              Math.PI / 2,
              Math.max(-Math.PI / 2, view.pitch + (e.clientY - p.y) * scale),
            );
          }
          p.x = e.clientX;
          p.y = e.clientY;
          if (prev) view.target = Math.min(24, Math.max(0, view.target + (prev - span()) * 0.055));
        }}
      />
      {view.opening === 1 && guide}
      <header>
        {button('back', view.pan ? 'Back to ring ice' : 'Back to Saturn', leave)}
        {voice && button('voice', talking ? 'End conversation' : 'Talk to Stella', voice)}
        {view.opening === 1 && button('info', 'About the ring ice', () => setInfo(!info))}
      </header>
      {info && (
        <aside>
          {view.pan ? (
            <>
              {panBrief} Tap Pan to switch its pull off or on. Drag to tilt and rotate. Radial excursions are
              enlarged up to 19× and along-orbit distances divided by six. One second represents about 1.85
              hours.
              <a
                href="https://science.nasa.gov/resource/revealing-pans-influence/"
                target="_blank"
                rel="noreferrer"
              >
                Cassini · Pan’s wakes ↗
              </a>
              <a href="https://ssd.jpl.nasa.gov/sats/phys_par/" target="_blank" rel="noreferrer">
                JPL · Pan’s gravity ↗
              </a>
            </>
          ) : (
            edgeBrief
          )}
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
          {view.pan
            ? button('gravity', view.gravity ? 'Turn off Pan’s gravity' : 'Restore Pan’s gravity', () =>
                view.togglePull(),
              )
            : button('up', 'Rise above the rings', () => view.command('rise', back))}
          {button(view.paused ? 'play' : 'pause', view.paused ? 'Resume drift' : 'Pause drift', () => {
            view.command(view.paused ? 'play' : 'pause', back);
          })}
          {view.pan
            ? button('replay', 'Reset view of Pan', () => {
                view.zoom = 1;
                view.yaw = -0.12;
                view.tilt = 0.75;
              })
            : button('land', 'Descend to ring plane', () => view.command('descend', back))}
          {!view.pan && button('gravity', 'Show Pan’s wakes', () => view.setPan(true))}
        </footer>
      )}
    </dialog>
  );
}

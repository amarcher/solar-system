import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { audioSource, recording, type Jezero } from './jezero';
import { WindPlayer } from './WindPlayer';
import { icons } from '../pilot/icons';
import { singingCredit } from './singing';
import { width, type Motion, type Panorama } from './mars';
import './Curiosity.css';

type Point = { x: number; y: number };
function gesture(touches: Map<number, Point>) {
  const [a, b] = touches.values();
  if (!b) return { ...a, gap: 0 };
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) };
}
export function Curiosity({
  jezero,
  view,
  startAt,
  back, backLabel = 'Back to story',
  hangUp,
  talk,
}: {
  jezero: Jezero;
  view: Panorama;
  startAt?: 'cordillera';
  talk?: () => void;
  backLabel?: string;
  back: () => void;
  hangUp?: () => void;
}) {
  const { home, height, source, nativeWidth, tiles, singing } = view;
  const folder = '/scenes/' + view.id + '/';
  const frame = view.frame.bind(view);
  const root = useRef<HTMLDivElement>(null);
  const touches = useRef(new Map<number, Point>());
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight });
  const [pose, setPose] = useState(() => startAt ? view.destination(startAt, home, size.w / size.h) : home);
  const [loaded, setLoaded] = useState(false);
  const [failure, setFailure] = useState(false);
  const [idle, setIdle] = useState(false);
  const timer = useRef(0),
    animation = useRef(0);
  const aspect = size.w / size.h;
  const f = frame(pose, aspect);
  const scale = size.w / f.w;
  const ax = size.w / 2 - f.x * scale,
    ay = size.h / 2 - f.y * scale;
  function reveal() {
    setIdle(false);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setIdle(true), 2300);
  }
  function cancel() {
    cancelAnimationFrame(animation.current);
  }
  function move(action: Motion) {
    cancel();
    const target = frame(view.destination(action, f, aspect), aspect);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPose(target);
      return;
    }
    const start = performance.now();
    const duration = Math.min(1900, 480 + Math.abs(target.x - f.x) * 1.9);
    function animate(now: number) {
      const u = Math.min(1, Math.max(0, (now - start) / duration));
      const t = u * u * (3 - 2 * u);
      setPose({
        x: f.x + (target.x - f.x) * t,
        y: f.y + (target.y - f.y) * t,
        zoom: f.zoom * (target.zoom / f.zoom) ** t,
      });
      if (u < 1) animation.current = requestAnimationFrame(animate);
    }
    animation.current = requestAnimationFrame(animate);
  }
  function pan(before: Point, after: Point, ratio: number) {
    cancel();
    setPose((prev) => {
      const p = frame(prev, aspect);
      const zoom = Math.max(1, Math.min(9, p.zoom * ratio));
      const k = p.w / size.w;
      return frame(
        {
          x: p.x + k * (before.x - size.w / 2 - ((after.x - size.w / 2) * p.zoom) / zoom),
          y: p.y + k * (before.y - size.h / 2 - ((after.y - size.h / 2) * p.zoom) / zoom),
          zoom,
        },
        aspect,
      );
    });
  }
  useLayoutEffect(() => {
    const el = root.current!;
    el.focus({ preventScroll: true });
    const resize = new ResizeObserver(() => {
      if (el.clientWidth && el.clientHeight) setSize({ w: el.clientWidth, h: el.clientHeight });
    });
    resize.observe(el);
    timer.current = window.setTimeout(() => setIdle(true), 2300);
    return () => {
      resize.disconnect();
      cancel();
      clearTimeout(timer.current);
    };
  }, []);
  useLayoutEffect(() => view.bind(move));
  useEffect(() => {
    if (!loaded && !failure) return;
    // Send one settled description after a drag or a guided move.
    const id = window.setTimeout(() => view.report({ x: f.x, y: f.y, zoom: f.zoom }, failure), 320);
    return () => window.clearTimeout(id);
  }, [f.x, f.y, f.zoom, view, loaded, failure]);
  function scrub(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    cancel();
    const x = (width * (e.clientX - rect.left)) / rect.width;
    const y = (height * (e.clientY - rect.top)) / rect.height;
    setPose(frame({ x, y, zoom: f.zoom }, aspect));
  }
  function release(e: PointerEvent) {
    touches.current.delete(e.pointerId);
  }
  const px = (v: number) => Math.round(ax) + Math.round((v * width * scale) / nativeWidth);
  const py = (v: number) => Math.round(ay) + Math.round((v * width * scale) / nativeWidth);
  return (
    <div
      ref={root}
      className="curiosity"
      data-idle={idle}
      data-zoom={f.zoom.toFixed(2)}
      tabIndex={-1}
      role="region"
      aria-label={singing ? 'Perseverance’s Mars panorama' : 'Curiosity’s Mars panorama'}
      onPointerMove={reveal}
      onPointerDown={reveal}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).closest('button,a,input')) return;
        const action = (
          {
            ArrowLeft: 'left',
            ArrowRight: 'right',
            Home: 'home',
            '+': 'in',
            '=': 'in',
            '-': 'out',
          } as Record<string, Motion>
        )[e.key];
        if (action) {
          e.preventDefault();
          move(action);
        }
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          pan({ x: 0, y: 0 }, { x: 0, y: size.h * (e.key === 'ArrowUp' ? 0.25 : -0.25) }, 1);
        }
      }}
    >
      <div
        className="curiosity__image"
        role="img"
        aria-label={
          singing
            ? 'Perseverance wheel tracks below the slopes of Singing Canyon on Mars'
            : 'Layered rock on Mishe Mokwa above the floor of Valle Grande on Mars'
        }
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          cancel();
          root.current?.focus({ preventScroll: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={(e) => {
          const t = touches.current;
          if (!t.has(e.pointerId)) return;
          const a = gesture(t);
          t.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const b = gesture(t);
          pan(a, b, a.gap > 0 && b.gap > 0 ? b.gap / a.gap : 1);
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onWheel={(e) => {
          const p = { x: e.clientX, y: e.clientY };
          pan(p, p, Math.exp(Math.max(-0.5, Math.min(0.5, -e.deltaY * (e.deltaMode ? 0.055 : 0.0016)))));
        }}
        onDoubleClick={(e) => {
          const p = { x: e.clientX, y: e.clientY };
          pan(p, p, f.zoom > 5 ? 1 / 9 : 2.3);
        }}
      >
        <img
          alt=""
          src={folder + 'preview.webp'}
          onLoad={() => setLoaded(true)}
          onError={() => setFailure(true)}
          style={{ left: ax, top: ay, width: width * scale, height: height * scale }}
        />
        {tiles.map(({ x, y, r, b }) => {
          const left = px(x),
            top = py(y),
            right = px(r),
            bottom = py(b);
          if (left > size.w + 60 || top > size.h + 60 || right < -60 || bottom < -60) return null;
          return (
            <img
              alt=""
              key={x + '-' + y}
              src={folder + x + '-' + y + '.webp'}
              decoding="async"
              onError={(e) => {
                e.currentTarget.hidden = true;
                setFailure(true);
              }}
              style={{ left, top, width: right - left, height: bottom - top }}
            />
          );
        })}
      </div>
      <div
        className="curiosity__strip"
        style={{ backgroundImage: 'url(' + folder + 'preview.webp)', aspectRatio: width / height }}
        role="slider"

        tabIndex={0}
        aria-label="Panorama position"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(
          (100 * (f.x - frame({ ...f, x: 0 }, aspect).x)) /
            (frame({ ...f, x: width }, aspect).x - frame({ ...f, x: 0 }, aspect).x),
        )}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          scrub(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e);
        }}
      >
        <div
          style={{
            left: (100 * (f.x - f.w / 2)) / width + '%',
            top: (100 * (f.y - f.h / 2)) / height + '%',
            width: (100 * f.w) / width + '%',
            height: (100 * f.h) / height + '%',
          }}
        />
      </div>
      <nav aria-label="Panorama controls">
        <button aria-label={backLabel} onClick={back}>
          ‹
        </button>
        <button aria-label="Recenter panorama" onClick={() => move('home')}>
          <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" fill="none">
            <path d={icons.lens} />
          </svg>
        </button>
        {singing && (
          <button title="Find wheel tracks" aria-label="Find wheel tracks" onClick={() => move('tracks')}>
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="3"
              strokeDasharray="2 1.5"
              fill="none"
            >
              <path d="M7 22C-2 13 16 11 8 2M16 22C7 13 25 11 17 2" />
            </svg>
          </button>
        )}
        {singing && <button aria-label={jezero.label} title={jezero.label} onClick={jezero.toggle} aria-pressed={jezero.active}>
          <svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" fill="none">
            <path d={jezero.active ? icons.soundOff : icons.soundHigh} />
          </svg>
        </button>}
        <button aria-label="About this panorama" popoverTarget="mars-credit">
          ⓘ
        </button>
        {talk && !hangUp && (
          <button aria-label="Talk to Stella" onClick={talk}>
            <svg width="21" height="21" viewBox="0 0 24 24" stroke="#ffda97" strokeWidth="1.6" fill="none">
              <path d={icons.stella} />
            </svg>
          </button>
        )}
        {hangUp && (
          <button aria-label="End conversation" onClick={hangUp}>
            ■
          </button>
        )}
      </nav>
      {singing && <WindPlayer audio={jezero} />}
      {failure && (
        <a className="curiosity__error" href={source} target="_blank" rel="noreferrer">
          Some detail unavailable · Open NASA image ↗
        </a>
      )}
      <aside id="mars-credit" popover="auto">
        {singing ? (
          <>
            <strong>Singing Canyon · Mars</strong>
            <p>
              Perseverance took 36 Mastcam-Z images on December 7, 2025, sol 1706. Look for the two wheel
              tracks curving below the pale layers outside Jezero Crater.
            </p>
            <p>The team enhanced the colors to bring out differences between rocks.</p>
            <a href={source} target="_blank" rel="noreferrer">
              {singingCredit} ↗
            </a>
            <p>{recording}</p>
            <a href={audioSource} target="_blank" rel="noreferrer">NASA/JPL-Caltech · Mars audio ↗</a>
          </>
        ) : (
          <>
            <strong>Mishe Mokwa · Mars</strong>
            <p>
              Curiosity took 29 pictures here on May 29, 2025, its 4,554th day on Mars. The butte rises about
              200 metres. Pan right across Valle Grande to see Cordillera.
            </p>
            <p>The mosaic uses Earth-like daylight colors. Only the photographed terrain is shown.</p>
            <a href={source} target="_blank" rel="noreferrer">
              NASA/JPL-Caltech/MSSS · PIA26807 ↗
            </a>
          </>
        )}
      </aside>
    </div>
  );
}

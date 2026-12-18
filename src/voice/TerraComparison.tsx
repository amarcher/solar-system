import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { frameTerra, terraHome, terraCredit, terraReport, type TerraPose } from './terra';
import './Terra.css';

type Point = { x: number; y: number };
const center = (a: Point, b: Point = a) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const span = (a: Point, b: Point) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
export function Terra({
  onFailure,
  pose,
  change,
  back,
  talk,
  hangUp,
}: {
  onFailure: () => void;
  pose: TerraPose;
  change: (p: TerraPose) => void;
  back: () => void;
  talk?: () => void;
  hangUp?: () => void;
}) {
  const screen = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const slide = useRef(false);
  const [preview, setPreview] = useState<TerraPose>();
  const live = useRef<TerraPose | undefined>(undefined);
  const [size, resize] = useState({ w: innerWidth, h: innerHeight });
  const [failed, fail] = useState(false);
  const [loaded, load] = useState(0);
  const p = preview ?? pose;
  const { w, h } = size;
  const frame = frameTerra(p, w, h);
  const edge = Math.max(0, frame.left);
  const extent = w - 2 * edge;
  const divider = edge + (extent * p.split) / 100;
  useEffect(() => {
    const el = screen.current!;
    const observer = new ResizeObserver(() => resize({ w: el.clientWidth, h: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  function show(next: TerraPose) {
    live.current = next;
    setPreview(next);
  }
  function move(from: Point, to: Point, factor: number) {
    const old = live.current ?? pose;
    const a = frameTerra(old, w, h);
    const b = frameTerra({ ...old, zoom: a.zoom * factor }, w, h);
    const target = frameTerra(
      {
        ...old,
        zoom: b.zoom,
        x: a.x + (from.x - w / 2) / a.width - (to.x - w / 2) / b.width,
        y: a.y + (from.y - h / 2) / a.height - (to.y - h / 2) / b.height,
      },
      w,
      h,
    );
    return { x: target.x, y: target.y, zoom: target.zoom, split: old.split };
  }
  function split(value: number) {
    return { ...p, split: Math.max(0, Math.min(100, Math.round(value))) };
  }
  function end(e: PointerEvent) {
    if (!pointers.current.delete(e.pointerId)) return;
    slide.current = false;
    if (pointers.current.size) return;
    if (live.current) change(live.current);
    live.current = undefined;
    setPreview(undefined);
  }
  const img = {
    width: frame.width,
    height: frame.height,
    transform: 'translate(' + frame.left + 'px,' + frame.top + 'px)',
  };
  const middle = { x: w / 2, y: h / 2 };
  const ready = loaded === 3 && !failed;
  return (
    <div className="terra" data-zoom={frame.zoom.toFixed(2)}>
      <div
        className="terra__screen"
        ref={screen}
        role="group"
        tabIndex={0}
        aria-label="Gulf Coast from Terra"
        aria-description="Drag the divider to compare years. Drag the photos to pan. Use pinch, wheel or plus and minus to zoom."
        onPointerDown={(e) => {
          if (e.button !== 0 || pointers.current.size >= 2) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          slide.current = pointers.current.size === 0 && Math.abs(e.clientX - divider) < 26;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={(e) => {
          if (!pointers.current.has(e.pointerId)) return;
          const before = [...pointers.current.values()];
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const after = [...pointers.current.values()];
          if (slide.current) show(split((100 * (e.clientX - edge)) / extent));
          else
            show(
              move(
                center(before[0], before[1]),
                center(after[0], after[1]),
                after.length === 2 ? span(after[0], after[1]) / span(before[0], before[1]) : 1,
              ),
            );
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onWheel={(e) => {
          const pt = { x: e.clientX, y: e.clientY };
          change(move(pt, pt, Math.exp(-e.deltaY * 0.002)));
        }}
        onDoubleClick={(e) => {
          const pt = { x: e.clientX, y: e.clientY };
          change(move(pt, pt, frame.zoom >= 3 ? 0 : 2));
        }}
        onKeyDown={(e) => {
          const k = e.key;
          if (['ArrowLeft', 'ArrowRight'].includes(k)) change(split(p.split + (k === 'ArrowLeft' ? -5 : 5)));
          else if (k === 'Home' || k === 'End') change(split(k === 'Home' ? 0 : 100));
          else if (k === '+' || k === '=' || k === '-') change(move(middle, middle, k === '-' ? 0.72 : 1.4));
          else if (k === '0') change(terraHome);
          else return;
          e.preventDefault();
        }}
      >
        {['2026', '2000'].map((year) => (
          <div
            key={year}
            className="terra__layer"
            style={{
              clipPath: year === '2000' ? 'inset(0 ' + (w - divider) + 'px 0 0)' : undefined,
              visibility: ready ? 'visible' : 'hidden',
            }}
          >
            <img
              draggable={false}
              src={'/scenes/terra/' + year + '.jpg'}
              alt={'Gulf Coast, ' + year}
              style={img}
              onLoad={() => load((n) => n | (year === '2000' ? 1 : 2))}
              onError={() => {
                fail(true);
                onFailure();
              }}
            />
          </div>
        ))}
        {ready && (
          <div
            role="slider"
            tabIndex={0}
            aria-label="Compare Gulf Coast images"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={p.split}
            aria-valuetext={p.split + '% from 2000, ' + (100 - p.split) + '% from 2026'}
            className="terra__divider"
            style={{ left: divider }}
          >
            <span>‹ ›</span>
          </div>
        )}
      </div>
      {!ready && (
        <div role="status">
          {failed ? (
            <a href={terraReport.link} target="_blank" rel="noreferrer">
              View the images at NASA ↗
            </a>
          ) : (
            'Loading Terra…'
          )}
        </div>
      )}
      <nav aria-label="Terra controls">
        <button aria-label="Back to story" onClick={back}>
          ←
        </button>
        <button
          aria-label="Fit both photographs"
          onClick={() => change({ ...terraHome, zoom: 0, split: p.split })}
        >
          <svg viewBox="0 0 24 24" width="20" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5" />
          </svg>
        </button>
        <button aria-label="About Terra’s photographs" popoverTarget="terra-note">
          ⓘ
        </button>
        {(talk || hangUp) && (
          <button aria-label={hangUp ? 'End conversation' : 'Talk to Stella'} onClick={hangUp ?? talk}>
            {hangUp ? '■' : '✧'}
          </button>
        )}
      </nav>
      <aside id="terra-note" popover="auto">
        <strong>One coast, nearly 27 years apart</strong>
        <p>
          Terra’s MODIS instrument first saw this stretch of coast on February 24, 2000. Its last view here
          came on November 30, 2026.
        </p>
        <p>
          Compare the clouds over land and sea. They hide much of the Mississippi Delta, so this pair alone
          can’t tell us how the shoreline changed.
        </p>
        <small>{terraCredit}</small>
        <a href={terraReport.link} target="_blank" rel="noreferrer">
          NASA Earth Observatory ↗
        </a>
      </aside>
      {ready && (
        <div className="terra__dates">
          <button
            aria-label="February 24, 2000"
            aria-pressed={p.split === 100}
            onClick={() => change(split(100))}
          >
            2000
          </button>
          <button
            aria-label="Compare both years"
            aria-pressed={p.split > 0 && p.split < 100}
            onClick={() => change(split(50))}
          >
            ↔
          </button>
          <button
            aria-label="November 30, 2026"
            aria-pressed={p.split === 0}
            onClick={() => change(split(0))}
          >
            2026
          </button>
        </div>
      )}
    </div>
  );
}

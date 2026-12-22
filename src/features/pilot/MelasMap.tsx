import { useLayoutEffect, useRef, useState } from 'react';
import { Vector2 } from 'three';
import { melasLink, readings, samplePoint, type Relief } from '../../ar/melasModel';
import { marsRegions, parallel, type MarsRegion } from './melas';
import { CopyView } from './CopyView';
import { icons } from './icons';
import './MelasMap.css';

// North up. Use the headset's exact sample centres and a northwest light.
function shade(canvas: HTMLCanvasElement, grid: DataView, region: MarsRegion = 'melas') {
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(256, 192);
  const dxMetres = 926.1153344 * parallel(region);
  const at = (x: number, y: number) => samplePoint(x / 255, 1 - y / 191, grid, region).relief;
  for (let y = 0; y < 192; y++)
    for (let x = 0; x < 256; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) / dxMetres;
      const dy = (at(x, y + 1) - at(x, y - 1)) / 926;
      const light = Math.max(0, (0.54 + 1.7 * dx + 1.3 * dy) / Math.hypot(1, 2 * dx, 2 * dy));
      const tint = Math.min(1, Math.max(0, (at(x, y) + 2700) / 7000));
      const sun = 0.25 + 0.98 * light;
      image.data.set(
        [46 + (105 + 102 * tint) * sun, 23 + (46 + 108 * tint) * sun, 22 + (20 + 86 * tint) * sun, 255],
        4 * (x + 256 * y),
      );
    }
  ctx.putImageData(image, 0, 0);
}

export function MelasMap({
  view,
  mark,
  switchRegion,
  close,
  fly,
}: {
  view: Relief;
  switchRegion: (region: MarsRegion) => void;
  mark: (v: Vector2) => void;
  close: () => void;
  fly: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cursor, setCursor] = useState<Vector2>();
  useLayoutEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  useLayoutEffect(() => {
    if (view.grid) shade(canvas.current!, view.grid, view.region);
  }, [view.grid, view.region]);
  const [a, b] = readings(view);
  const link = melasLink(view);
  return (
    <dialog
      ref={dialog}
      className="melas-map"
      aria-label={marsRegions[view.region ?? 'melas'].label + ' route'}
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <select
          aria-label="Mars region"
          value={view.region ?? 'melas'}
          onChange={(e) => {
            setCursor(undefined);
            switchRegion(e.target.value as MarsRegion);
          }}
        >
          <option value="melas">Melas Chasma</option>
          <option value="olympus">Olympus Mons</option>
        </select>
        <button aria-label="Close map" onClick={close}>
          <svg viewBox="0 0 24 24">
            <path d={icons.close} />
          </svg>
        </button>
      </header>
      <div className="melas-map__plate" style={{ aspectRatio: String((256 * parallel(view.region)) / 192) }}>
        <canvas
          width={256}
          height={192}
          ref={canvas}
          tabIndex={0}
          aria-label="Select two points with the arrow keys and Enter, or tap the map"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setCursor(undefined);
            const x = Math.floor((256 * (e.clientX - r.left)) / r.width);
            const y = Math.floor((192 * (e.clientY - r.top)) / r.height);
            mark(new Vector2(x / 255, 1 - y / 191));
          }}
          onKeyDown={(e) => {
            const next = cursor?.clone() ?? new Vector2(0.5, 0.5);
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              mark(next);
              return;
            }
            if (!e.key.startsWith('Arrow')) return;
            e.preventDefault();
            const step = e.shiftKey ? 1 : 8;
            next.x += (step * (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'))) / 255;
            next.y += (step * (Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown'))) / 191;
            setCursor(next.clampScalar(0, 1));
          }}
        />
        <svg viewBox="0 0 256 192" preserveAspectRatio="none">
          {a && b && (
            <line
              x1={(a.index % 256) + 0.5}
              y1={Math.floor(a.index / 256) + 0.5}
              x2={(b.index % 256) + 0.5}
              y2={Math.floor(b.index / 256) + 0.5}
            />
          )}
          {[a, b].map(
            (pt, i) =>
              pt && (
                <circle
                  key={i}
                  cx={(pt.index % 256) + 0.5}
                  cy={Math.floor(pt.index / 256) + 0.5}
                  r="3.5"
                  fill={i ? '#ffc661' : '#c6f6ff'}
                />
              ),
          )}
          {cursor && (
            <circle
              cx={cursor.x * 255 + 0.5}
              cy={(1 - cursor.y) * 191 + 0.5}
              r="5"
              fill="none"
              stroke="white"
            />
          )}
        </svg>
      </div>
      <footer>
        <output aria-live="polite">
          {!a
            ? 'Pick a starting point'
            : !link
              ? 'Pick a destination'
              : 'Δ ' + (Math.abs(a.elevation - b.elevation) / 1000).toFixed(2) + ' km'}
        </output>
        {link && <CopyView link={() => new URL(link, location.origin).href} />}
        <button aria-label="Fly this route" disabled={!link} onClick={fly}>
          <svg viewBox="0 0 24 24">
            <path d={icons.fly} />
          </svg>
        </button>
      </footer>
    </dialog>
  );
}

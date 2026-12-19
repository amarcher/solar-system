import { windPainter } from './jovianWind';
import { useEffect, useRef, useState } from 'react';
import { jupiterCloudMap } from '../../data/textureManifest';
import { blueMarble, earthSlide, stormScale } from './stormScale';

export function StormComparison({ width, height, report, position, setPosition, moving, grid }: {
  moving: boolean;
  grid?: Uint8Array | null;
  position: number;
  setPosition: (x: number) => void;
  width: number;
  height: number;
  report: (status: 'ready' | 'failed') => void;
}) {
  const { diameter, stormX, travel, mapWidth, mapHeight, left, top } = stormScale(width, height);
  // Keep pointer-rate updates local. Publish only the final location.
  const [drag, setDrag] = useState<number>();
  const grip = useRef<{ id: number; x: number; initial: number; moved: boolean }>(undefined);
  const loaded = useRef(0);
  const [failed, setFailed] = useState(false);
  const images = {
    draggable: false,
    onLoad() {
      if (++loaded.current === 2) report('ready');
    },
    onError() {
      report('failed');
      setFailed(true);
    },
  };
  const toggle = () => setPosition(position > 0.5 ? 0 : 1);
  if (failed) return <div className="jupiter-photo__stage" role="alert">Comparison unavailable</div>;
  return (
    <div
      className="jupiter-photo__stage jupiter-photo__comparison"
      tabIndex={0}
      role="slider"
      aria-label="Slide Earth across the Great Red Spot"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round((drag ?? position) * 100)}
      aria-valuetext={drag !== undefined ? undefined : position === 0 ? 'Over the storm' : position === 1 ? 'Beside the storm' : undefined}
      onKeyDown={e => {
        if (!['Home', 'End', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter'].includes(e.key)) return;
        e.preventDefault();
        if (e.key === 'Home') setPosition(0);
        if (e.key === 'End') setPosition(1);
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setPosition(Math.max(0, position - .1));
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setPosition(Math.min(1, position + .1));
        if (e.key === ' ' || e.key === 'Enter') toggle();
      }}
      onPointerDown={e => {
        if (grip.current || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        grip.current = { id: e.pointerId, x: e.clientX, initial: position, moved: false };
      }}
      onPointerMove={e => {
        const g = grip.current;
        if (!g || e.pointerId !== g.id) return;
        const dx = e.clientX - g.x;
        if (!g.moved && Math.abs(dx) < 4) return;
        g.moved = true;
        setDrag(earthSlide(g.initial, dx, travel));
      }}
      onPointerUp={e => {
        const g = grip.current;
        if (!g || e.pointerId !== g.id) return;
        if (g.moved) setPosition(earthSlide(g.initial, e.clientX - g.x, travel));
        else toggle();
      }}
      onLostPointerCapture={e => { if (grip.current?.id === e.pointerId) { grip.current = undefined; setDrag(undefined); } }}
    >
      <img {...images} alt="Great Red Spot, June 2019" src={jupiterCloudMap.variants[0].path}
        style={{ width: mapWidth, height: mapHeight, left, top }} />
      {grid && <WindCanvas grid={grid} moving={moving} width={width} height={height} />}
      <span className="jupiter-photo__earth" style={{
        width: diameter, height: diameter, left: stormX - diameter / 2,
        transform: `translate(${(drag ?? position) * travel}px, -50%)`,
        transition: drag !== undefined ? 'none' : undefined,
      }}>
        <img {...images} alt="Apollo 17 Earth, 1972" src={blueMarble.src}
          style={{ width: 100 / blueMarble.span + '%' }} />
      </span>
    </div>
  );
}

function WindCanvas({grid, moving, width, height}: {
  grid: Uint8Array; moving: boolean; width: number; height: number;
}) {
  const node = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const ratio = Math.min(devicePixelRatio, 1600 / Math.max(width, height));
  useEffect(() => {
    const draw = windPainter(grid, node.current!);
    let last = performance.now();
    let frame = 0;
    function update(now: number) {
      elapsed.current += Math.min(0.1, (now-last)/1000);
      last = now;
      draw(elapsed.current);
      if (moving) frame = requestAnimationFrame(update);
    }
    update(last);
    return () => cancelAnimationFrame(frame);
  }, [grid, moving, width, height, ratio]);
  return <canvas ref={node} width={Math.round(width*ratio)} height={Math.round(height*ratio)}
    aria-hidden="true" style={{position:'absolute', width:'100%', height:'100%', pointerEvents:'none'}} />;
}

import { tideSiteAt, tideSites, type TideSite } from './tideSites';
import { useEffect, useRef, type PointerEvent } from 'react';
import type { JupiterDisk } from './jupiterDisk';
import { tideDrawing } from './tideDrawing';
import { tideKey } from './localTide';

export function LocalTide({ disk, visit }: { disk: JupiterDisk; visit: (site: TideSite) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const gesture = useRef<{ id: number; x: number; y: number; moved: boolean; preview?: TideSite } | null>(null);
  const suppressClick = useRef(false);
  const hit = (e: PointerEvent<HTMLDivElement>, dragging = false) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return tideSiteAt((e.clientX - rect.left) / rect.width, 1 - (e.clientY - rect.top) / rect.height, dragging);
  };
  useEffect(() => {
    const draw = tideDrawing(canvas.current!);
    let frame = 0;
    function paint() {
      draw(disk.siteCosine, gesture.current?.preview?.cosine);
      frame = requestAnimationFrame(paint);
    }
    paint();
    return () => cancelAnimationFrame(frame);
  }, [disk]);
  return (
    <div
      className="local-tide"
      onPointerDown={(e) => {
        suppressClick.current = false;
        if (!e.isPrimary || e.button !== 0 || !hit(e)) return;
        gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
        (e.target as Element).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const g = gesture.current;
        if (!g || g.id !== e.pointerId) return;
        if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 4) return;
        g.moved = true;
        g.preview = hit(e, true);
      }}
      onPointerUp={(e) => {
        const g = gesture.current;
        if (!g || e.pointerId !== g.id) return;
        gesture.current = null;
        if (!g.moved) return;
        suppressClick.current = true;
        const site = hit(e, true);
        if (site) visit(site);
      }}
      onLostPointerCapture={() => {
        gesture.current = null;
      }}
      onClickCapture={(e) => {
        if (e.detail && suppressClick.current) e.stopPropagation();
        suppressClick.current = false;
      }}
    >
      <button
        type="button"
        className="local-tide__hide"
        aria-label="Hide the local tide"
        title="Hide the local tide"
        aria-description={tideKey}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const site =
            e.detail && tideSiteAt((e.clientX - rect.left) / rect.width, 1 - (e.clientY - rect.top) / rect.height);
          if (site) visit(site);
          else disk.toggleTide(false);
        }}
      >
        <canvas ref={canvas} aria-hidden="true" />
      </button>
      {tideSites.map((site) => (
        <button
          type="button"
          key={site.id}
          className="local-tide__site"
          aria-label={site.name}
          title={site.name}
          style={{ left: site.x / 5.12 + '%', top: site.y / 5.12 + '%' }}
          onClick={() => visit(site)}
        />
      ))}
    </div>
  );
}

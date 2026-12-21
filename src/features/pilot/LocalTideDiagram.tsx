import { tideSites, type TideSite } from './tideSites';
import { useEffect, useRef } from 'react';
import type { JupiterDisk } from './jupiterDisk';
import { tideDrawing } from './tideDrawing';
import { tideKey } from './localTide';

export function LocalTide({ disk, visit }: { disk: JupiterDisk; visit: (site: TideSite) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const draw = tideDrawing(canvas.current!);
    let frame = 0;
    function paint() {
      draw(disk.siteCosine);
      frame = requestAnimationFrame(paint);
    }
    paint();
    return () => cancelAnimationFrame(frame);
  }, [disk]);
  return (
    <div className="local-tide">
      <button
        type="button"
        className="local-tide__hide"
        aria-label="Hide the local tide"
        title="Hide the local tide"
        aria-description={tideKey}
        onClick={() => disk.toggleTide(false)}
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

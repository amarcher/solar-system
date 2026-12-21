import { useEffect, useRef } from 'react';
import type { JupiterDisk } from './jupiterDisk';
import { tideDrawing } from './tideDrawing';
import { tideKey } from './localTide';

export function LocalTide({ disk }: { disk: JupiterDisk }) {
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
    <button
      type="button"
      className="local-tide"
      aria-label="Hide the local tide"
      title="Hide the local tide"
      aria-description={tideKey}
      onClick={() => disk.toggleTide(false)}
    >
      <canvas ref={canvas} aria-hidden="true" />
    </button>
  );
}

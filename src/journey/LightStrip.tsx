import { useEffect, useRef } from 'react';
import { front, height, lightMap, rail, width, targets, targetWidth } from './lightMap';
import { arrivals, solarLine, type Sunlight } from './sunlight';

export function LightStrip({ flash, select }: { flash: Sunlight; select: (world: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    const atlas = lightMap(flash.scene);
    let frame = 0;
    const draw = (now: number) => {
      const fraction = flash.advance(now, document.hidden);
      const x = front(fraction);
      const clip = fraction === 1 ? width : Math.round(x);
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(atlas, 0, height, clip, height, 0, 0, clip, height);
      if (clip < width) {
        ctx.drawImage(atlas, clip, 0, width - clip, height, clip, 0, width - clip, height);
        const beam = ctx.createRadialGradient(x, rail, 1, x, rail, 35);
        beam.addColorStop(0, '#fff');
        beam.addColorStop(0.2, '#fff2b9');
        beam.addColorStop(1, '#ffb33800');
        ctx.fillStyle = beam;
        ctx.fillRect(x - 35, rail - 35, 70, 70);
        frame = requestAnimationFrame(draw);
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [flash]);
  return (
    <div className="journey-light">
      <canvas
        ref={ref}
        width={width}
        height={height}
        role="img"
        aria-label={solarLine(flash.reduced) + ' ' + arrivals.map((a) => a.name + ' ' + a.label).join(', ')}
      />
      {targets.map(({ id, name, center }) => {
        const label =
          flash.scene === 'home-' + id
            ? flash.reduced
              ? 'Close light comparison'
              : 'Replay the flash'
            : 'Visit ' + name;
        return (
          <button
            type="button"
            key={id}
            style={{ left: (center - targetWidth / 2) * 100 + '%', width: targetWidth * 100 + '%' }}
            aria-label={label}
            title={label}
            onClick={() => select(id)}
          />
        );
      })}
    </div>
  );
}

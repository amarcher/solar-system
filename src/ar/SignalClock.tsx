import { useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { finish } from './textSprite';
import type { Signal } from '../features/voyager/model';

// Update one texture only when the displayed minute changes. Keep both
// eyes on the same quiet, room-anchored readout.
function makeClock(view: Signal) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const texture = finish(canvas);
  const ctx = canvas.getContext('2d')!;
  ctx.font = '600 62px system-ui';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#060a14';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let last = '';
  return {
    texture,
    update() {
      const minute = Math.floor(view.hours * 60);
      const reply = view.hours > 24;
      const time =
        Math.floor(minute / 60)
          .toString()
          .padStart(2, '0') +
        ':' +
        (minute % 60).toString().padStart(2, '0') +
        ' h';
      const label =
        view.status === 'failed'
          ? 'Unavailable'
          : view.status === 'loading'
            ? '…'
            : reply
              ? '← ' + time
              : time + ' →';
      if (label === last) return;
      last = label;
      ctx.clearRect(0, 0, 512, 112);
      ctx.fillStyle = reply ? '#83deff' : '#ffdaa1';
      ctx.strokeText(label, 256, 56);
      ctx.fillText(label, 256, 56);
      texture.needsUpdate = true;
    },
  };
}
export function SignalClock({ view }: { view: Signal }) {
  const draw = useMemo(() => makeClock(view), [view]);
  useEffect(() => () => draw.texture.dispose(), [draw]);
  useFrame(() => draw.update());
  return (
    <mesh name="Signal clock" position={[-0.08, -0.254, 0]} visible={!view.inspect}>
      <planeGeometry args={[0.48, 0.105]} />
      <meshBasicMaterial map={draw.texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, LinearFilter, SRGBColorSpace, type Sprite, Vector2, Vector3 } from 'three';
import type { Breakup, decodeMoon } from './breakup';
import { separation } from './fragmentDistance';

// A billboard next to each model uses its local origin as the anchor.
// Keep the glyphs readable when the common scale changes during spreading.
export function Distance({
  study,
  paths,
  wide,
  tabletop,
}: {
  study: Breakup;
  paths: ReturnType<typeof decodeMoon>;
  wide: boolean;
  tabletop: boolean;
}) {
  const ref = useRef<Sprite>(null);
  const badge = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 288;
    canvas.height = 84;
    const context = canvas.getContext('2d')!;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearFilter;
    texture.generateMipmaps = false;
    function draw(metres: number) {
      const ctx = context;
      ctx.clearRect(0, 0, 288, 84);
      ctx.beginPath();
      ctx.roundRect(2, 2, 284, 80, 40);
      ctx.fillStyle = 'rgba(6,14,27,.92)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(199,220,255,.45)';
      ctx.stroke();
      for (const x of [31, 257]) {
        ctx.fillStyle = x === 31 ? '#ffb749' : '#65caff';
        ctx.beginPath();
        ctx.arc(x, 42, 8, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.font = '500 42px system-ui';
      ctx.fillStyle = '#f4f8ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(metres + ' m', 144, 43);
      texture.needsUpdate = true;
    }
    return { texture, draw, view: new Vector3(), size: new Vector2() };
  }, []);
  useEffect(() => () => badge.texture.dispose(), [badge]);
  useFrame(({ size, gl }) => {
    const sprite = ref.current!;
    const span = size.width < 0.9 * size.height ? 0.82 : 0.58;
    const height = gl.xr.isPresenting
      ? tabletop
        ? study.paired
          ? 0.128
          : 0.05
        : 0.09
      : (span * 4 * 30) / (size.height * study.zoom);
    sprite.scale.set((height * 288) / 84, height, 1);
    if (study.paired && gl.xr.isPresenting) sprite.center.set(-0.34, 0.65);
    else
      sprite.center.set(
        0.5,
        0.5 + (gl.xr.isPresenting ? 6.4 : Math.min(size.height * 0.32, size.height / 2 - 90) / 30),
      );
    const metres = Math.round(separation(paths.fragment, study.time, wide));
    if (sprite.userData.metres === metres) return;
    sprite.userData.metres = metres;
    badge.draw(metres);
  });
  return (
    <sprite
      ref={ref}
      name={wide ? 'Wide fragment distance' : 'Close fragment distance'}
      onBeforeRender={(renderer, _scene, camera) => {
        if (!study.paired || renderer.xr.isPresenting) return;
        // The portal has its own camera. Choose the side with enough room
        // after rotation or zoom, using the projection of this actual draw.
        const sprite = ref.current!;
        const { x: width, y: height } = renderer.getSize(badge.size);
        const view = badge.view
          .setFromMatrixPosition(sprite.matrixWorld)
          .applyMatrix4(camera.matrixWorldInverse);
        const pixels = (height * camera.projectionMatrix.elements[5]) / (-2 * view.z);
        const right = width / 2 - view.x * pixels;
        const top = height / 2 - view.y * pixels;
        const h = sprite.scale.y * pixels;
        const y = Math.max(84, Math.min(height - 88, top + 0.15 * h));
        sprite.center.set(right < sprite.scale.x * pixels * 1.34 + 8 ? 1.34 : -0.34, 0.5 + (y - top) / h);
      }}
      renderOrder={6}
      raycast={() => {}}
    >
      <spriteMaterial map={badge.texture} depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  CanvasTexture,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Texture,
  type Vector2,
} from 'three';
import { width } from '../features/curiosity/mars';
import { aspect, type RoverView } from './roverView';

// A curved display at the same distance as the other exhibits. Keep the
// original mosaic finite and the viewer's eye matrices untouched.
function arc() {
  const radius = 1.6,
    span = 2.2;
  const geometry = new PlaneGeometry(radius * span, (radius * span) / aspect, 96, 1);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const theta = p.getX(i) / radius;
    p.setXYZ(i, radius * Math.sin(theta), p.getY(i), radius * (1 - Math.cos(theta)));
  }
  return geometry;
}

export function RoverArc({
  view,
  preview,
  pointer,
}: {
  view: RoverView;
  preview: Texture;
  pointer: {
    onPointerDown: (e: { pointerId: number; uv?: Vector2; stopPropagation: () => void }) => void;
    onPointerMove: (e: { pointerId: number; uv?: Vector2 }) => void;
  };
}) {
  const { height, tiles, nativeWidth } = view;
  const geometry = useMemo(() => arc(), []);
  const material = useRef<MeshBasicMaterial>(null);
  const detail = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = Math.round(canvas.width / aspect);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, []);
  const active = useRef<RoverView['pose'] | null>(null);
  const idle = useRef(0);
  useEffect(() => {
    // If a visitor stays on a crop, retry its native tiles on reconnect.
    const retry = () => { active.current = null; };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, []);
  useEffect(
    () => () => {
      active.current = null;
      geometry.dispose();
      detail.dispose();
    },
    [geometry, detail],
  );
  useFrame((_, dt) => {
    view.advance(dt);
    const pose = view.pose;
    if (active.current !== pose) {
      active.current = pose;
      idle.current = 0;
      preview.repeat.set(pose.w / width, pose.h / height);
      preview.offset.set((pose.x - pose.w / 2) / width, 1 - (pose.y + pose.h / 2) / height);
      material.current!.map = preview;
    }
    if (idle.current >= 0.14) return;
    idle.current += Math.min(0.06, dt);
    if (idle.current < 0.14) return;

    if (!navigator.onLine) {
      view.report(pose, false);
      return;
    }
    // Fetch just the visible native tiles after the drag settles. Keep
    // the overview visible until the entire crop can be swapped at once.
    const scale = nativeWidth / width;
    const l = (pose.x - pose.w / 2) * scale,
      t = (pose.y - pose.h / 2) * scale;
    const w = pose.w * scale,
      h = pose.h * scale;
    const visible = tiles.filter((tile) => tile.r > l && tile.b > t && tile.x < l + w && tile.y < t + h);
    Promise.all(
      visible.map(async ({ x, y }) => {
        const image = new Image();
        image.src = '/scenes/' + view.id + '/' + x + '-' + y + '.webp';
        await image.decode();
        return { image, x, y };
      }),
    )
      .then((images) => {
        if (active.current !== pose || !material.current) return;
        const canvas = detail.image;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        const sx = canvas.width / w,
          sy = canvas.height / h;
        // Share integer pixel boundaries. Subpixel canvas edges otherwise
        // leave partly transparent seams and retain the previous crop.
        const px = (x: number) => Math.round((x - l) * sx);
        const py = (y: number) => Math.round((y - t) * sy);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const { image, x, y } of images)
          ctx.drawImage(image, px(x), py(y), px(x + image.width) - px(x), py(y + image.height) - py(y));
        detail.needsUpdate = true;
        material.current.map = detail;
        view.report(pose, false);
      })
      .catch(() => {
        if (active.current === pose) view.report(pose, true);
      });
  });
  return (
    <mesh
      name={view.singing ? 'Perseverance panorama' : 'Curiosity panorama'}
      geometry={geometry}
      {...pointer}
    >
      <meshBasicMaterial ref={material} map={preview} toneMapped={false} />
    </mesh>
  );
}

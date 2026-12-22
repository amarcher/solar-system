import { useRef } from 'react';
import type { Mesh } from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { useExposure } from './useExposure';

export function Observation({
  image,
  xr,
  press,
}: {
  image: NonNullable<ReturnType<typeof useExposure>>;
  xr: boolean;
  press?: () => void;
}) {
  const { map, photo } = image;
  const size = useThree((s) => s.size);
  const ratio = photo.source.width / photo.source.height;
  // The XR exhibit already sits 1.24 m in front of the visitor. The web
  // camera has a 42 degree vertical field of view at unit distance.
  const height = 2 * Math.tan((21 * Math.PI) / 180);
  const maxWidth = xr ? 1.45 : (height * 0.98 * size.width) / size.height;
  const maxHeight = xr ? 1.04 : height * 0.93;
  const width = Math.min(maxWidth, maxHeight * ratio);
  const panel = useRef<Mesh>(null);
  useFrame(() => {
    const mesh = panel.current!;
    // Use spare space for detail on portrait displays. The physical XR panel stays fixed.
    const zoom = photo.zoom;
    mesh.scale.set(
      xr ? 1 : Math.min(zoom, maxWidth / width),
      xr ? 1 : Math.min(zoom, (maxHeight * ratio) / width),
      1,
    );
    map.repeat.set(mesh.scale.x / zoom, mesh.scale.y / zoom);

    const dx = map.repeat.x,
      dy = map.repeat.y;
    map.offset.set(
      Math.min(1 - dx, Math.max(0, photo.x - dx / 2)),
      Math.min(1 - dy, Math.max(0, 1 - photo.y - dy / 2)),
    );
  });
  return (
    <mesh
      ref={panel}
      name="Enceladus observation"
      position-z={xr ? 0 : -1}
      onPointerDown={(e) => {
        e.stopPropagation();
        press?.();
      }}
    >
      <planeGeometry args={[width, width / ratio]} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  );
}

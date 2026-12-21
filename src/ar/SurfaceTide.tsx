import { tideSiteAt, type TideSite } from '../features/pilot/tideSites';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, Mesh, SRGBColorSpace, Vector3 } from 'three';
import type { JupiterDisk } from '../features/pilot/jupiterDisk';
import { tideDrawing } from '../features/pilot/tideDrawing';
import { anchorInFront } from './arPlacement';

// Place one physical panel beside the line of sight when requested.
// Turning the head afterwards leaves the diagram in place.
export function SurfaceTide({
  disk,
  head,
  heading,
  select,
}: {
  disk: JupiterDisk;
  head: () => Vector3;
  heading: () => Vector3;
  select: (site: TideSite | undefined) => void;
}) {
  const panel = useRef<Mesh>(null);
  const placed = useRef(false);
  const state = useMemo(() => {
    const canvas = document.createElement('canvas');
    const draw = tideDrawing(canvas);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return {
      map,
      update(cosine?: number) {
        if (draw(cosine)) map.needsUpdate = true;
      },
    };
  }, []);
  useEffect(() => () => state.map.dispose(), [state]);
  useFrame(() => {
    const mesh = panel.current!;
    if (!placed.current) {
      const eye = head();
      anchorInFront(eye, heading(), { distance: 1.22, drop: -0.32 }, mesh.position);
      const side = mesh.position.clone().sub(eye);
      mesh.position.addScaledVector(side.set(-side.z, 0, side.x).normalize(), 0.54);
      mesh.rotation.y = Math.atan2(eye.x - mesh.position.x, eye.z - mesh.position.z);
      placed.current = true;
    }
    state.update(disk.siteCosine);
  });
  return (
    <mesh
      ref={panel}
      name="Local tide"
      renderOrder={350}
      onPointerDown={(e) => {
        if (!e.uv || Math.hypot(e.uv.x - 0.5, e.uv.y - 0.5) > 0.49) return;
        e.stopPropagation();
        select(tideSiteAt(e.uv.x, e.uv.y));
      }}
    >
      <planeGeometry args={[0.45, 0.45]} />
      <meshBasicMaterial
        map={state.map}
        toneMapped={false}
        transparent
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}

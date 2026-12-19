import { advanceRotors, movingBlades, shafts } from './rotors';
import type { RotorDrive } from './useRotorDrive';
import { scoutDuration } from './scout';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, Color, Float32BufferAttribute, type Camera, type Mesh } from 'three';
import { partIds, rotorDiameter } from './parts';

// Blade tracks in the printable model's local metres. The hubs and blade
// planes are fitted to assemblies 7–10. The two colors separate each pair.
// Give the lines a round cross-section so they also read at eye level.
function tracks() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const segments = 96,
    sides = 6;
  for (const { x, z, top } of shafts) {
    for (const upper of [true, false]) {
      const color = new Color(upper ? '#8effff' : '#ffc666');
      const base = positions.length / 3;
      const y = upper ? top : 0.865;
      for (let i = 0; i < segments; i++) {
        const a = (i * 2 * Math.PI) / segments;
        for (let j = 0; j < sides; j++) {
          const b = (j * 2 * Math.PI) / sides;
          const r = rotorDiameter / 2 + 0.009 * Math.cos(b);
          positions.push(x + r * Math.cos(a), y + 0.009 * Math.sin(b), z + r * Math.sin(a));
          colors.push(color.r, color.g, color.b);
          const here = base + i * sides,
            next = base + ((i + 1) % segments) * sides;
          const k = (j + 1) % sides;
          indices.push(here + j, here + k, next + j, next + j, here + k, next + k);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

export function RotorPaths({
  focus,
  drive,
  eye,
}: {
  drive?: RotorDrive;
  eye?: Camera;
  focus: { value: number };
}) {
  const mesh = useRef<Mesh>(null);
  const geometry = useMemo(() => tracks(), []);
  const state = useRef<{ geometry: BufferGeometry; rotate: ReturnType<typeof movingBlades> } | null>(null);
  useFrame(({ camera, gl }, dt) => {
    const lines = mesh.current!;
    lines.visible = focus.value === partIds.rotors;
    const model = lines.parent as Mesh;
    if (!model.visible) return;
    if (!drive) {
      state.current?.rotate?.(0);
      return;
    }
    const { motion, running, paused } = drive;
    if (!running && motion.speed === 0) return;
    if (state.current?.geometry !== model.geometry)
      state.current = { geometry: model.geometry, rotate: movingBlades(model.geometry) };
    if (!state.current.rotate) return;
    if (!paused) {
      const target = drive.flight ? Math.min(1, scoutDuration - drive.flight.seconds) : drive.gentle ? .52 : 1;
      advanceRotors(motion, running, dt, drive.flight?.blur, target);
    }
    state.current.rotate(motion.angle, motion.thrust);
    const listener = eye ?? (gl.xr.isPresenting ? gl.xr.getCamera() : camera);
    model.updateWorldMatrix(true, false);
    if (eye) eye.updateMatrixWorld();
    shafts.forEach(({ x, z }, i) =>
      motion.sources[i]
        .set(x, 1, z)
        .applyMatrix4(model.matrixWorld)
        .applyMatrix4(listener.matrixWorldInverse),
    );
  });
  return (
    <mesh name="Rotor paths" ref={mesh} geometry={geometry} raycast={() => {}} renderOrder={2}>
      <meshBasicMaterial vertexColors transparent opacity={0.82} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, Color, Float32BufferAttribute, type Mesh } from 'three';
import { partIds, rotorDiameter } from './parts';

// Blade tracks in the printable model's local metres. The hubs and blade
// planes are fitted to assemblies 7–10. The two colors separate each pair.
// Give the lines a round cross-section so they also read at eye level.
function tracks() {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const segments = 96, sides = 6;
  for (const side of [-1, 1]) {
    for (const front of [true, false]) {
      for (const upper of [true, false]) {
        const color = new Color(upper ? '#8effff' : '#ffc666');
        const base = positions.length / 3;
        const x = side * (front ? 1.245 : 1.22);
        const y = upper ? (front ? 1.12 : 1.10) : 0.865;
        const z = front ? 0.49 : -1;
        for (let i = 0; i < segments; i++) {
          const a = i * 2 * Math.PI / segments;
          for (let j = 0; j < sides; j++) {
            const b = j * 2 * Math.PI / sides;
            const r = rotorDiameter / 2 + 0.009 * Math.cos(b);
            positions.push(x + r * Math.cos(a), y + 0.009 * Math.sin(b), z + r * Math.sin(a));
            colors.push(color.r, color.g, color.b);
            const here = base + i * sides, next = base + ((i + 1) % segments) * sides;
            const k = (j + 1) % sides;
            indices.push(here+j, here+k, next+j, next+j, here+k, next+k);
          }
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

export function RotorPaths({ focus }: { focus: { value: number } }) {
  const mesh = useRef<Mesh>(null);
  const geometry = useMemo(() => tracks(), []);
  useFrame(() => { mesh.current!.visible = focus.value === partIds.rotors; });
  return (
    <mesh name="Rotor paths" ref={mesh} geometry={geometry} raycast={() => {}} renderOrder={2}>
      <meshBasicMaterial vertexColors transparent opacity={0.82} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

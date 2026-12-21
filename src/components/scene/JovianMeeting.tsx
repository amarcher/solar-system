import { useContext, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import { pairs, thirdMoon, type Pair } from '../../astronomy/jovianMeetings';
import { getMoonPosition, getPlanetPosition } from '../../utils/planetPositions';
import { MoonSizing } from './labelLayout';

// The short, depth-tested spokes follow the same world coordinates as
// the enlarged discs. The planet hides their roots and any far-side arc.
function Spoke({ id, color, third = false }: { id: string; color: string; third?: boolean }) {
  const chart = useContext(MoonSizing);
  const group = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const ray = useRef<Mesh>(null);
  useFrame(({ camera, size, gl }) => {
    const g = group.current,
      marker = ring.current,
      line = ray.current;
    if (!g || !marker || !line) return;
    const center = getPlanetPosition('jupiter'),
      moon = getMoonPosition(id);
    g.visible = !!center && !!moon && !gl.domElement.closest('.app--cinema');
    if (!g.visible || !center || !moon) return;
    const disc = chart?.get(id);
    const px = (2 * moon.distanceTo(camera.position)) / (size.height * camera.projectionMatrix.elements[5]);
    marker.position.copy(moon);
    marker.quaternion.copy(camera.quaternion);
    marker.scale.setScalar(((disc?.pixels ?? 6) + (size.width < 520 ? 2 : 5)) * px);
    line.position.copy(center).lerp(moon, 0.5);
    line.lookAt(moon);
    line.scale.set(1.5 * px, 1.5 * px, moon.distanceTo(center));
  });
  return (
    <group ref={group} name={(third ? 'third-' : 'alignment-') + id}>
      <mesh ref={ray} raycast={() => {}}>
        <boxGeometry />
        <meshBasicMaterial color={color} transparent opacity={third ? 0.53 : 0.72} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={ring} raycast={() => {}} renderOrder={11}>
        <ringGeometry args={[0.88, 1, 80]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
export function JovianMeeting({ pair }: { pair: Pair }) {
  const [a, b] = pairs[pair];
  return (
    <>
      <Spoke id={a} color="#ffc672" />
      <Spoke id={b} color="#94ecff" />
      <Spoke id={thirdMoon[pair].toLowerCase()} color="#d4acff" third />
    </>
  );
}

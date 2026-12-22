import { JupiterLightGuide } from './JupiterLightGuide';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { useContext, useRef, useLayoutEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera } from 'three';
import { useReducedMotion } from '../../hooks/useReducedMotion';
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
        <meshBasicMaterial
          color={color}
          transparent
          opacity={third ? 0.53 : 0.72}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={ring} raycast={() => {}} renderOrder={11}>
        <ringGeometry args={[0.88, 1, 80]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
// Reserve the clock's actual footprint without changing the orbit controls,
// moon coordinates or zoom. Restore the full projection on exit.
function usePlotSpace(plot?: HTMLDivElement | null) {
  const camera = useThree((state) => state.camera);
  const { width, height } = useThree((state) => state.size);
  const reduced = useReducedMotion();
  const applied = useRef(false);
  const goal = useRef({ x: 0, y: 0, scale: 1 });
  const current = useRef({ x: 0, y: 0, scale: 1 });
  useLayoutEffect(() => {
    if (!plot) {
      goal.current = { x: 0, y: 0, scale: 1 };
      return;
    }
    const measure = () => {
      const box = plot.getBoundingClientRect();
      const side = box.left < 32 && box.right < width * 0.65;
      // The standard pole-on shot fits Ganymede to the shorter axis.
      const diameter = Math.min(width * 0.96, height * 0.85);
      const left = side ? box.right + 18 : 0;
      const top = side ? 12 : 52;
      const bottom = side ? height - 86 : box.top - 24;
      const scale = Math.max(1, diameter / Math.max(1, Math.min(width - left, bottom - top)));
      const radius = diameter / (2 * scale);
      const x = Math.max(width / 2, left + radius);
      const y = Math.min(height / 2, bottom - radius);
      goal.current = { x: width / 2 - x * scale, y: height / 2 - y * scale, scale };
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(plot);
    return () => observer.disconnect();
  }, [plot, width, height]);
  useLayoutEffect(
    () => () => {
      if (camera instanceof PerspectiveCamera && applied.current) camera.clearViewOffset();
      applied.current = false;
      current.current = { x: 0, y: 0, scale: 1 };
    },
    [camera, width, height],
  );
  useFrame((_, dt) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const a = current.current,
      b = goal.current;
    if (a.x === b.x && a.y === b.y && a.scale === b.scale) return;
    const blend = reduced ? 1 : 1 - Math.exp(-16 * dt);
    for (const key of ['x', 'y', 'scale'] as const) {
      a[key] += (b[key] - a[key]) * blend;
      if (Math.abs(a[key] - b[key]) < 0.0001) a[key] = b[key];
    }
    applied.current = a.scale !== 1 || a.x !== 0 || a.y !== 0;
    if (!applied.current) camera.clearViewOffset();
    else camera.setViewOffset(width, height, a.x, a.y, width * a.scale, height * a.scale);
  }, -1);
}
export function JovianMeeting({ pair, plot }: { pair: Pair; plot?: HTMLDivElement | null }) {
  const {timeRef}=useAstronomy();
  usePlotSpace(plot);
  const [a, b] = pairs[pair];
  return (
    <>
      <JupiterLightGuide clock={()=>timeRef.current}/>
      <Spoke id={a} color="#ffc672" />
      <Spoke id={b} color="#94ecff" />
      <Spoke id={thirdMoon[pair].toLowerCase()} color="#d4acff" third />
    </>
  );
}

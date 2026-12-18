import { useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Planet } from '../../types/celestialBody';
import { useFocusedSpace } from '../../sceneLayout/useFocusedSpace';
import { useAstronomy } from '../../astronomy/useAstronomy';
import {
  DoubleSide,
  type BufferAttribute,
  type Object3D,
  type Group,
  type LineBasicMaterial,
  type MeshBasicMaterial,
} from 'three';
import { getPlanetPosition } from '../../utils/planetPositions';

// Use the actual rendered Sun and planet so focus-space expansion affects the
// path and bodies together. Explore uses circular orbits in the XZ plane.
export function SolarOrbitGuide({ planet: body, amount }: { planet: Planet; amount: RefObject<number> }) {
  const space = useFocusedSpace();
  const { mode } = useAstronomy();
  const tilt = useRef<Object3D | undefined>(undefined);
  const loop = useRef<BufferAttribute>(null);
  const fan = useRef<BufferAttribute>(null);
  const last = useRef<Float32Array | undefined>(undefined);
  const guide = useRef<Group>(null);
  const pole = useRef<Group>(null);
  const dashes = useMemo(() => {
    const vertices = [];
    for (let i = -16; i < 16; i++) {
      vertices.push(0, (i + 0.14) * 0.2, 0, 0, (i + 0.86) * 0.2, 0);
    }
    return new Float32Array(vertices);
  }, []);
  const axis = useRef<LineBasicMaterial>(null);
  const stroke = useRef<LineBasicMaterial>(null);
  const plane = useRef<MeshBasicMaterial>(null);
  const points = useMemo(() => {
    const vertices = new Float32Array(512 * 3);
    for (let i = 0; i < 512; i++) {
      const a = (i * Math.PI) / 256;
      vertices[3 * i] = Math.cos(a);
      vertices[3 * i + 2] = Math.sin(a);
    }
    return vertices;
  }, []);
  const count = mode === 'orrery' ? 192 : 512;
  const vertices = useMemo(() => new Float32Array(count * 3), [count]);
  const triangles = useMemo(() => new Float32Array(count * 9), [count]);
  useFrame(({ scene }) => {
    const sun = getPlanetPosition('sun'),
      planet = getPlanetPosition(body.id);
    if (
      !pole.current ||
      !axis.current ||
      !guide.current ||
      !stroke.current ||
      !plane.current ||
      !sun ||
      !planet
    )
      return;
    const path = mode === 'orrery' ? space.paths.get(body.id)?.points : points;
    pole.current.visible = guide.current.visible = amount.current > 0.001 && !!path;
    if (!guide.current.visible || !path || !loop.current || !fan.current) return;
    if (last.current !== path) {
      last.current = path;
      for (let i = 0; i < count; i++) {
        const index = Math.floor((i * path.length) / (3 * count)) * 3;
        loop.current.setXYZ(i, path[index], path[index + 1], path[index + 2]);
      }
      for (let i = 0; i < count; i++) {
        const next = (i + 1) % count;
        fan.current.setXYZ(i * 3 + 1, loop.current.getX(i), loop.current.getY(i), loop.current.getZ(i));
        fan.current.setXYZ(
          i * 3 + 2,
          loop.current.getX(next),
          loop.current.getY(next),
          loop.current.getZ(next),
        );
      }
      loop.current.needsUpdate = fan.current.needsUpdate = true;
    }
    tilt.current ??= scene.getObjectByName('planet-axis-' + body.id);
    if (tilt.current) pole.current.quaternion.copy(tilt.current.quaternion);
    guide.current.position.copy(sun);
    guide.current.scale.setScalar(mode === 'orrery' ? space.scale : sun.distanceTo(planet));
    pole.current.position.copy(planet);

    axis.current.opacity = 0.54 * amount.current;
    stroke.current.opacity = 0.82 * amount.current;
    plane.current.opacity = 0.006 * amount.current;
  });
  return (
    <>
      <group
        ref={pole}
        rotation-z={(body.axialTilt * Math.PI) / 180}
        scale={body.visualRadius}
        visible={false}
      >
        <lineSegments>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[dashes, 3]} />
          </bufferGeometry>
          <lineBasicMaterial ref={axis} color="#80efff" transparent depthWrite={false} toneMapped={false} />
        </lineSegments>
      </group>
      <group ref={guide} visible={false}>
        <lineLoop frustumCulled={false}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" ref={loop} args={[vertices, 3]} />
          </bufferGeometry>
          <lineBasicMaterial ref={stroke} color="#ffcd78" transparent depthWrite={false} toneMapped={false} />
        </lineLoop>
        <mesh frustumCulled={false}>
          <bufferGeometry>
            <bufferAttribute ref={fan} attach="attributes-position" args={[triangles, 3]} />
          </bufferGeometry>
          <meshBasicMaterial
            ref={plane}
            color="#ffc275"
            side={DoubleSide}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>
    </>
  );
}

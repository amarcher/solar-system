import { useMemo, useRef } from 'react';
import { Mesh, Sphere, Vector3 } from 'three';
import { getPlanetById } from '../data/planets';
import { castsOn, transitRadii, type Caster } from '../features/pilot/ioTransit';
import { getMoonPosition, getPlanetPosition } from '../utils/planetPositions';

const radius = getPlanetById('jupiter')!.visualRadius;

export function TransitTarget({
  moon,
  room,
  sunlight,
  select,
}: {
  moon: Caster;
  room: { radiusBoost: number };
  sunlight: Vector3;
  select: (moon: Caster) => void;
}) {
  const mesh = useRef<Mesh>(null);
  const ring = useRef<Mesh>(null);
  const pointer = useRef<number | undefined>(undefined);
  const scratch = useMemo(
    () => ({
      sphere: new Sphere(),
      hit: new Vector3(),
      other: new Vector3(),
    }),
    [],
  );

  return (
    <>
      <mesh
        ref={mesh}
        frustumCulled={false}
        raycast={({ ray }, hits) => {
          const jupiter = getPlanetPosition('jupiter');
          const io = getMoonPosition('io');
          const europa = getMoonPosition('europa');
          if (!mesh.current || !jupiter || !io || !europa) return;
          const { sphere, hit, other } = scratch;
          // Use the near cloud surface and the same parallel light rays as the shader.
          if (
            !ray.intersectSphere(sphere.set(jupiter, radius + room.radiusBoost), hit) ||
            other.subVectors(hit, jupiter).dot(sunlight) <= 0 ||
            !castsOn(hit, moon === 'io' ? io : europa, sunlight, transitRadii[moon])
          )
            return;
          const distance = hit.distanceTo(ray.origin);
          // Neither the foreground moon nor the ice is a shortcut through to Jupiter.
          if (
            (ray.intersectSphere(sphere.set(io, transitRadii.io), other) &&
              other.distanceTo(ray.origin) < distance) ||
            (ray.intersectSphere(sphere.set(europa, transitRadii.europa), other) &&
              other.distanceTo(ray.origin) < distance)
          )
            return;
          hits.push({ object: mesh.current, point: hit.clone(), distance });
        }}
        onPointerMove={(e) => {
          const marker = ring.current;
          const europa = getMoonPosition('europa');
          if (!marker || !europa) return;
          pointer.current = e.pointerId;
          marker.position.copy(e.point);
          marker.lookAt(europa);
          marker.scale.setScalar(e.point.distanceTo(europa) * 0.012);
          marker.visible = true;
        }}
        onPointerOut={(e) => {
          if (ring.current && pointer.current === e.pointerId) ring.current.visible = false;
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          select(moon);
        }}
      >
        <meshBasicMaterial visible={false} />
      </mesh>
      <mesh ref={ring} name={moon + ' shadow aim'} visible={false} pointerEvents="none" renderOrder={100}>
        <ringGeometry args={[0.8, 1, 40]} />
        <meshBasicMaterial
          transparent
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
          color="#99e6ff"
        />
      </mesh>
    </>
  );
}

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, RingGeometry, Vector3, type Group, type Mesh } from 'three';
import {
  behindJupiter,
  jupiterDiscScale,
  satellites,
  telescopeFrame,
  type SkyGiantId,
  type SatelliteId,
} from '../../astronomy/telescope';
import { skyBodyColor } from '../../astronomy/skyFinder';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { usePlanetTexture, useRingTexture } from '../../utils/textures';
import { ringFrames } from '../../data/ringBands';

const up = new Vector3(0, 1, 0);
const frame = ringFrames.saturn;
const outer = frame.outer / frame.radius;

function SkyRings() {
  const texture = useRingTexture('saturn');
  const geometry = useMemo(() => {
    const ring = new RingGeometry(frame.inner / frame.radius, outer, 128);
    const { uv, position } = ring.attributes;
    for (let i = 0; i < position.count; i++) {
      const r = Math.hypot(position.getX(i), position.getY(i));
      uv.setXY(i, (r * frame.radius - frame.inner) / (frame.outer - frame.inner), 0.5);
    }
    return ring;
  }, []);
  return (
    <mesh name="Sky rings" geometry={geometry} rotation-x={Math.PI / 2}>
      <meshBasicMaterial
        map={texture}
        color={[1.8, 1.8, 1.8]}
        transparent
        side={DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

// Textures and a soft limb replace the flat marker as magnification increases.
// Group scale cancels SkyScene's fixed-size dot compensation. The moon
// centers keep their ephemeris offsets even when the discs are enhanced.
export function SkyGiant({
  id,
  focus,
  select,
  selectMoon,
  moonGroup,
}: {
  id: SkyGiantId;
  moonGroup?: React.RefObject<Group | null>;
  focus?: string | null;
  select: () => void;
  selectMoon: (name: SatelliteId) => void;
}) {
  const { timeRef, observer } = useAstronomy();
  const texture = usePlanetTexture(id, { maxWidth: 1024 });
  const system = useRef<Group>(null);
  const sight = useMemo(() => new Vector3(), []);
  const axis = useRef<Group>(null);
  const globe = useRef<Mesh>(null);
  const localPoints = useRef<Group>(null);
  const points = moonGroup ?? localPoints;
  const sample = useRef<{
    time: number;
    site: typeof observer;
    data: ReturnType<typeof telescopeFrame>;
  } | null>(null);
  const saturn = id === 'saturn';
  useFrame(({ camera, size }) => {
    const root = system.current;
    const parent = root?.parent;
    if (!root || !parent?.visible || !axis.current || !globe.current || !points.current) return;
    const time = timeRef.current;
    if (!sample.current || sample.current.site !== observer || Math.abs(time - sample.current.time) > 1000) {
      sample.current = {
        time,
        site: observer,
        data: telescopeFrame(id, new Date(time), observer, parent.position),
      };
    }
    const data = sample.current.data;
    const zoom = camera.zoom;
    const blend = MathUtils.smoothstep(zoom, 14, 60);
    const base = parent.position.length() * data.radius * zoom;
    const radius = MathUtils.lerp(saturn ? 0.8 : 1, base * (saturn ? 3 : jupiterDiscScale), blend);
    root.scale.setScalar(radius);
    axis.current.quaternion.setFromUnitVectors(up, data.pole);
    globe.current.rotation.y = data.spin;
    // Pass the projected extent to the Sky label layout.
    parent.userData.labelRadius = radius * (saturn ? Math.max(1, outer * blend) : 1);
    const ring = axis.current.children[1];
    if (ring) ring.scale.setScalar(Math.max(0.001, blend));
    const pixels =
      (size.height * camera.projectionMatrix.elements[5]) / (2 * parent.position.length() * zoom);
    sight.copy(parent.position).normalize();
    points.current.children.forEach((moon, index) => {
      moon.position.copy(data.offsets[index]).multiplyScalar(base / radius);
      moon.scale.setScalar((blend * Math.max(0.04 * base, 1.8 / pixels)) / radius);
      moon.visible = blend > 0;
      // The shared scene event filter favors the nearest projected center
      // when padded targets overlap. Keep the actual dot at its true offset.
      const hit = moon.children[0];
      const active = zoom >= 60 && !behindJupiter(data.offsets[index], sight);
      moon.userData.pickable = active;
      const dotPixels = moon.scale.x * radius * pixels;
      hit.scale.setScalar(active ? 21 / dotPixels : 0);
      const reticle = moon.children[1];
      if (reticle) {
        reticle.visible = active;
        reticle.quaternion.copy(camera.quaternion);
        reticle.scale.setScalar(active ? 1 / dotPixels : 0);
      }
    });
  }, -0.5);
  return (
    <group
      ref={system}
      name={'Telescope ' + id}
      onClick={(event) => {
        event.stopPropagation();
        select();
      }}
    >
      <group ref={axis}>
        <mesh ref={globe} scale-y={saturn ? 0.902 : 0.935}>
          <sphereGeometry args={[1, 48, 32]} />
          <meshBasicMaterial
            key={texture?.uuid}
            map={texture}
            color={texture ? 'white' : saturn ? '#efcf91' : '#e3be94'}
            onBeforeCompile={(shader) => {
              shader.vertexShader =
                'varying float limb;\n' +
                shader.vertexShader.replace(
                  '#include <begin_vertex>',
                  '#include <begin_vertex>\n limb=abs(normalize(mat3(modelViewMatrix)*normal).z);',
                );
              shader.fragmentShader =
                'varying float limb;\n' +
                shader.fragmentShader.replace(
                  '#include <color_fragment>',
                  '#include <color_fragment>\n diffuseColor.rgb*=.18+1.3*clamp(limb,0.,1.);',
                );
            }}
          />
        </mesh>
        {saturn && <SkyRings />}
      </group>
      <group ref={points}>
        {!saturn &&
          satellites.map((name) => (
            <mesh
              name={'Sky ' + name}
              key={name}
              onClick={(event) => {
                if (!event.eventObject.userData.pickable || !system.current?.parent?.visible) return;
                event.stopPropagation();
                selectMoon(name);
              }}
            >
              <sphereGeometry args={[1, 12, 10]} />
              <meshBasicMaterial color={skyBodyColor(name)} />
              <mesh userData={{ planetHitArea: true, overview: true }}>
                <sphereGeometry args={[1, 16, 12]} />
                <meshBasicMaterial visible={false} />
              </mesh>
              {focus === name && (
                <mesh name="Sky moon focus" raycast={() => {}}>
                  <ringGeometry args={[10, 11, 48]} />
                  <meshBasicMaterial color="#ffda9c" depthTest={false} depthWrite={false} transparent />
                </mesh>
              )}
            </mesh>
          ))}
      </group>
    </group>
  );
}

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  DirectionalLight,
  Euler,
  Mesh,
  MeshStandardMaterial,
  MathUtils,
  Object3D,
  Quaternion,
  Raycaster,
  Vector3,
} from 'three';
import { rockFinish } from '../features/bennu/rockFinish';
import { Bennu, nightingale } from '../features/bennu/model';

// Keep a real, bounded three-dimensional patch in reach at high magnification.
// Each eye and the visitor's head retain their tracked pose throughout.
const scale = 0.00145;
const rotation = new Quaternion().setFromEuler(
  new Euler(nightingale.pitch - Math.PI / 2, 0, nightingale.yaw),
);
const pole = new Vector3(0, 0, 1).applyQuaternion(rotation.invert());
function siteRadius(rock: Mesh) {
  const ray = new Raycaster(pole.clone().multiplyScalar(400), pole.clone().negate());
  const probe = new Mesh(rock.geometry, rock.material);
  return ray.intersectObject(probe, false)[0]?.point.length() ?? 240;
}

// At 21× the equatorial ridge would carry the surface metres past
// the visitor if we kept spinning around a fixed depth. Follow the broad
// local radius while letting individual boulders pass in actual relief.
function depthSampler(mesh: Mesh) {
  const attr = mesh.geometry.attributes.position;
  const samples = new Float32Array(4 * Math.ceil(attr.count / 6));
  const v = new Vector3();
  for (let i = 0, k = 0; i < attr.count; i += 6, k += 4) {
    v.fromBufferAttribute(attr, i);
    samples[k + 3] = v.length();
    v.normalize().toArray(samples, k);
  }
  const last = new Vector3();
  let depth = 240;
  return (axis: Vector3) => {
    if (last.equals(axis)) return depth;
    last.copy(axis);
    let sum = 0,
      weight = 0;
    for (let k = 0; k < samples.length; k += 4) {
      const d = samples[k] * axis.x + samples[k + 1] * axis.y + samples[k + 2] * axis.z - 0.995;
      if (d <= 0) continue;
      sum += d * d * samples[k + 3];
      weight += d * d;
    }
    if (weight > 0) depth = sum / weight;
    return depth;
  };
}

export function RoomBennu({ view, tap }: { view: Bennu; tap: () => void }) {
  const body = useRef<Mesh>(null);
  const sun = useRef<DirectionalLight>(null);
  const ring = useRef<Mesh>(null);
  const target = useMemo(() => new Object3D(), []);
  const radius = useRef(240);
  const depth = useRef<ReturnType<typeof depthSampler>>(undefined);
  const guide = useRef(0);
  const lastSite = useRef(false);
  const light = useRef(view.light);
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), []);
  const center = useRef(new Vector3());
  const inverse = useRef(new Quaternion());
  const units = useRef({ value: scale });
  const finish = useMemo<MeshStandardMaterial['onBeforeCompile']>(
    () => (shader) => {
      rockFinish(shader, true);
      // Distances in the shared grain shader are metres on Bennu, not room metres.
      shader.uniforms.center = { value: center.current };
      shader.uniforms.units = { value: scale };
      units.current = shader.uniforms.units;
    },
    [],
  );

  useEffect(() => {
    const abort = new AbortController();
    const mesh = body.current!;
    import('../features/bennu/geometry')
      .then(({ loadShape }) => loadShape(abort.signal))
      .then((shape) => {
        if (abort.signal.aborted) {
          shape.dispose();
          return;
        }
        mesh.geometry.dispose();
        mesh.geometry = shape;
        radius.current = siteRadius(mesh);
        depth.current = depthSampler(mesh);
        mesh.visible = true;
        view.status = 'ready';
        view.changed();
      })
      .catch(() => {
        if (!abort.signal.aborted) {
          view.status = 'failed';
          view.changed();
        }
      });
    return () => {
      abort.abort();
      mesh.geometry.dispose();
    };
  }, [view]);
  useFrame((_, dt) => {
    if (view.status !== 'ready') return;
    const mesh = body.current!;
    const step = Math.min(0.06, dt);

    view.advance(step);
    if (!view.paused) view.yaw += step * 0.095;
    const zoom = view.zoom;
    mesh.rotation.set(view.pitch - Math.PI / 2, 0, view.yaw);
    mesh.scale.setScalar(scale * zoom);
    units.current.value = scale * zoom;
    const axis = center.current.set(0, 0, 1).applyQuaternion(inverse.current.copy(mesh.quaternion).invert());
    const local = zoom > 1 ? depth.current!(axis) : radius.current;
    const distance = MathUtils.lerp(local, radius.current, MathUtils.smoothstep(axis.dot(pole), 0.998, 1));
    mesh.position.z = -(zoom - 1) * (scale * distance + 0.009);
    axis.multiplyScalar(-mesh.position.z / units.current.value);
    light.current = reduced.matches
      ? view.light
      : light.current +
        Math.sign(view.light - light.current) * Math.min(Math.abs(view.light - light.current), step * 2.4);
    sun.current!.position.set(Math.sin(light.current * 1.15), 0.41, Math.cos(light.current * 1.15));
    if (!lastSite.current && view.site === 'nightingale') guide.current = 3;
    lastSite.current = view.site === 'nightingale';
    guide.current = Math.max(0, guide.current - step);
    ring.current!.position.z = mesh.position.z + scale * zoom * radius.current + 0.012;
    ring.current!.visible = guide.current > 0 && view.site === 'nightingale';
  });

  return (
    <>
      <primitive object={target} />
      <hemisphereLight args={['#c3d3ec', '#77737c', 0.45]} />
      <directionalLight ref={sun} target={target} intensity={3.8} color="#fff6ed" />
      <mesh ref={body} name="Bennu OLA v21" visible={false} pointerEvents="none">
        <meshStandardMaterial color="#a4a2a0" roughness={0.94} onBeforeCompile={finish} />
      </mesh>
      <mesh ref={ring} visible={false} name="Nightingale guide" renderOrder={3} pointerEvents="none">
        <ringGeometry args={[0.092, 0.096, 64]} />
        <meshBasicMaterial color="#ffcc75" depthTest={false} depthWrite={false} transparent />
      </mesh>
      {view.status === 'ready' && (
        <mesh
          name="target-bennu"
          onPointerDown={(e) => {
            e.stopPropagation();
            tap();
          }}
        >
          <sphereGeometry args={[0.4, 24, 16]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      )}
    </>
  );
}

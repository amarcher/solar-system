import { rockFinish } from './rockFinish';
import { createPortal, useFrame } from '@react-three/fiber';
import { useMemo, useEffect, useRef } from 'react';
import {
  Scene,
  PerspectiveCamera,
  Mesh,
  DirectionalLight,
  Color,
  PCFShadowMap,
} from 'three';
import { RealisticStarField } from '../../components/scene/RealisticStarField';
import type { Bennu } from './model';

export function BennuLayer({ view }: { view: Bennu }) {
  const rock = useRef<Mesh>(null);
  const sun = useRef<DirectionalLight>(null);
  const bearing = useRef(1);
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), []);
  const local = useMemo(() => new Scene(), []);
  const eye = useMemo(() => new PerspectiveCamera(40, 1, 5, 2200), []);
  useEffect(() => {
    const cancel = new AbortController();
    const mesh = rock.current!;
    const light = sun.current!;
    import('./geometry')
      .then(({ loadShape }) => loadShape(cancel.signal))
      .then((shape) => {
        if (cancel.signal.aborted) {
          shape.dispose();
          return;
        }
        mesh.geometry.dispose();
        mesh.geometry = shape;
        mesh.visible = true;
        view.status = 'ready';
        view.changed();
      })
      .catch(() => {
        if (!cancel.signal.aborted) {
          view.status = 'failed';
          view.changed();
        }
      });
    return () => {
      cancel.abort();
      mesh.geometry.dispose();
      light.shadow.dispose();
    };
  }, [view]);
  useFrame(({ gl, size }, dt) => {
    const mesh = rock.current,
      lamp = sun.current;
    if (!mesh || !lamp) return;
    if (mesh.visible) view.advance(Math.min(0.06, dt));
    if (!view.paused && mesh.visible) view.yaw += Math.min(0.06, dt) * 0.095;
    mesh.rotation.set(view.pitch - Math.PI / 2, 0, view.yaw, 'XYZ');
    const offset = view.light - bearing.current;
    bearing.current =
      reduced.matches || Math.abs(offset) < 0.001
        ? view.light
        : bearing.current + Math.sign(offset) * Math.min(Math.abs(offset), dt * 2.4);
    const angle = bearing.current * 1.15;
    lamp.position.set(930 * Math.sin(angle), 380, 930 * Math.cos(angle));
    eye.aspect = size.width / size.height;
    eye.position.z = 1040;
    eye.zoom = Math.min(1, eye.aspect) * view.zoom;
    eye.updateProjectionMatrix();
    const { enabled, type } = gl.shadowMap;
    try {
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = PCFShadowMap;
      gl.setRenderTarget(null);
      gl.clear();
      gl.render(local, eye);
    } finally {
      gl.shadowMap.enabled = enabled;
      gl.shadowMap.type = type;
    }
  }, 10);
  return createPortal(
    <>
      <color attach="background" args={['#020409']} />
      <RealisticStarField sizeScale={1.1} />
      <hemisphereLight args={[new Color('#c3d3ec'), new Color('#77737c'), 0.23]} />
      <directionalLight
        ref={sun}
        color="#fff6ed"
        intensity={3.8}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-315}
        shadow-camera-right={315}
        shadow-camera-top={315}
        shadow-camera-bottom={-315}
        shadow-camera-near={500}
        shadow-camera-far={1450}
        shadow-normalBias={0.45}
        shadow-bias={-0.00008}
      />
      <mesh name="Bennu OLA v21" ref={rock} visible={false} castShadow receiveShadow>
        <meshStandardMaterial color="#a4a2a0" onBeforeCompile={shader => rockFinish(shader)} roughness={0.94} />
      </mesh>
    </>,
    local,
  );
}

import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useEffect, useRef } from 'react';
import {
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  Texture,
  MathUtils,
  MeshStandardMaterial,
  Object3D,
  DoubleSide,
} from 'three';
import { RealisticStarField } from '../../components/scene/RealisticStarField';
import { usePlanetTexture, useTexturePath } from '../../utils/textures';
import { progress, type Signal } from './model';

function dispose(group: Group) {
  const assets = new Set<Texture>();
  group.traverse((m) => {
    if (m instanceof Mesh) {
      m.geometry.dispose();
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        for (const property of Object.values(mat)) if (property instanceof Texture) assets.add(property);
        mat.dispose();
      }
    }
  });
  for (const map of assets) {
    map.dispose();
    if (map.image instanceof ImageBitmap) map.image.close();
  }
}
export function VoyagerLayer({ view }: { view: Signal }) {
  const local = useMemo(() => new Scene(), []);
  const aspect = useThree(({ size }) => size.width / size.height);
  const eye = useMemo(() => {
    const camera = new PerspectiveCamera(38, aspect, 0.05, 2500);
    camera.position.z = diagramDistance(aspect);
    return camera;
  }, [aspect]);
  useFrame(({ gl }) => {
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(local, eye);
  }, 10);
  return createPortal(
    <>
      <color attach="background" args={['#01040b']} />
      <RealisticStarField sizeScale={1.65} />
      <VoyagerRig view={view} />
    </>,
    local,
  );
}

function diagramDistance(aspect: number) {
  return 10 / Math.tan((19 * Math.PI) / 180) / (aspect < 1 / 1.14 ? 1 : aspect);
}

// XR uses the headset's own cameras. Its pulse travels to the physical feed
// in three dimensions so walking around the diagram preserves alignment.
export function VoyagerRig({ view, stereo = false }: { view: Signal; stereo?: boolean }) {
  const target = useMemo(() => new Object3D(), []);
  const rig = useRef<Group>(null),
    probe = useRef<Group>(null),
    earth = useRef<Mesh>(null),
    pulse = useRef<Group>(null),
    path = useRef<Group>(null);
  const focus = useRef(0);
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), []);
  const map = usePlanetTexture('earth', { maxWidth: 2048 });
  const clouds = useTexturePath('/textures/2k/earth_clouds.jpg');
  useEffect(() => {
    let cancelled = false;
    const holder = probe.current!;
    let loaded: Group | undefined;
    import('three/examples/jsm/loaders/GLTFLoader.js')
      .then(({ GLTFLoader }) => new GLTFLoader().loadAsync('/models/voyager.glb'))
      .then(({ scene }) => {
        if (cancelled) {
          dispose(scene);
          return;
        }
        scene.traverse((m) => {
          if (m instanceof Mesh && m.material instanceof MeshStandardMaterial) m.material.metalness *= 0.65;
        });
        loaded = scene;
        holder.add(scene);
        view.status = 'ready';
        view.changed();
      })
      .catch(() => {
        if (!cancelled) {
          view.status = 'failed';
          view.changed();
        }
      });
    return () => {
      cancelled = true;
      if (loaded) {
        holder.remove(loaded);
        dispose(loaded);
      }
    };
  }, [view]);
  useFrame(({ size }, dt) => {
    view.advance(dt);
    const portrait = !stereo && size.height > size.width * 1.14;
    const aspect = stereo ? 1.6 : size.width / size.height;
    const ratio = portrait ? 1 / aspect : aspect;
    const fit = Math.min(1, 1.6 / ratio);
    const t = (focus.current = reduced.matches
      ? Number(view.inspect)
      : MathUtils.damp(focus.current, Number(view.inspect), 8, dt));
    rig.current!.rotation.z = portrait ? Math.PI / 2 : 0;
    const craft = probe.current!;
    craft.position.x = 5.4 * (1 - t);
    craft.scale.setScalar(fit * (1.04 * (1 - t) + t * 1.82 * view.zoom));
    craft.rotation.set(0.42 + view.pitch * t, 2.72 + view.yaw * t, Math.PI / 2, 'ZXY');
    const globe = earth.current!;
    const radius = 3.75 * fit;
    globe.scale.setScalar(radius);
    globe.position.x = -8 - 12 * t;
    globe.visible = !stereo || t < 0.95;
    globe.rotation.y = -0.6 + (view.hours * Math.PI) / 12;
    const start = globe.position.x + radius;
    // Project the antenna feed onto the plane of the signal. The model's
    // high-gain axis is local +Y, with the feed about 2.2 model units out.
    const feed = 2.2 * craft.scale.x;
    const distance = diagramDistance(aspect);
    const end = stereo
      ? craft.position.x - feed * Math.cos(0.42)
      : ((craft.position.x - feed * Math.cos(0.42)) * distance) / (distance - feed * Math.sin(0.42));
    const inbound = view.hours > 24;
    path.current!.visible = t < 0.05 && view.status === 'ready';
    const beam = path.current!.children[0];
    const depth = stereo ? feed * Math.sin(0.42) : 0;
    const span = Math.hypot(end - start, depth);
    path.current!.position.x = start;
    path.current!.rotation.y = -Math.atan2(depth, end - start);
    beam.position.x = span / 2;
    beam.scale.x = span;
    const dot = pulse.current!;
    dot.position.x = span * progress(view.hours);
    dot.rotation.z = inbound ? Math.PI : 0;
    dot.scale.setScalar(stereo ? 1.35 : fit);
    dot.children[0].visible = !inbound;
    dot.children[1].visible = inbound;
  });
  return (
    <>
      <hemisphereLight intensity={0.44} color="#d4eaff" groundColor="#74624c" />
      <group ref={rig}>
        <primitive object={target} />
        <directionalLight target={target} position={[4, 4, 1]} intensity={3.1} color="#fff1d8" />
        <directionalLight target={target} position={[-4, -1, 4]} intensity={2.6} color="#aad9ff" />

        <group ref={probe} name="Voyager 1" />
        <mesh ref={earth}>
          <sphereGeometry args={[1, 128, 80]} />
          <meshStandardMaterial key={map?.uuid} map={map} color={map ? '#d3e2ff' : '#4578bf'} />
          {clouds && (
            <mesh scale={1.008}>
              <sphereGeometry args={[1, 96, 64]} />
              <meshStandardMaterial map={clouds} transparent opacity={0.35} blending={2} depthWrite={false} />
            </mesh>
          )}
          <mesh scale={1.016}>
            <sphereGeometry args={[1, 96, 64]} />
            <shaderMaterial
              transparent
              depthWrite={false}
              vertexShader="varying float limb;void main(){vec4 p=modelViewMatrix*vec4(position,1.);limb=1.-max(0.,dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}"
              fragmentShader="varying float limb;void main(){gl_FragColor=vec4(.3,.68,1.,pow(limb,3.)*.86);}"
            />
          </mesh>
        </mesh>
        <group ref={path}>
          <mesh>
            <planeGeometry args={[1, stereo ? 0.044 : 0.018]} />
            <meshBasicMaterial side={DoubleSide} transparent opacity={0.4} color="#a7dfff" />
          </mesh>
          <group ref={pulse} name="Radio signal">
            {['#ffbb58', '#61deff'].map((color) => (
              <group key={color}>
                <mesh>
                  <sphereGeometry args={[0.076, 24, 16]} />
                  <meshBasicMaterial />
                </mesh>
                <mesh>
                  <planeGeometry args={[1.9, 1.9]} />
                  <shaderMaterial
                    transparent
                    depthWrite={false}
                    blending={2}
                    vertexShader="varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
                    fragmentShader={`varying vec2 v;void main(){float d=length(v);float a=exp(-d*11.)+exp(-abs(v.y)*75.-abs(v.x)*6.);gl_FragColor=vec4(${color === '#ffbb58' ? '1.,.63,.2' : '.24,.8,1.'},a);}`}
                  />
                </mesh>
                {[0, 1, 2].map((i) => (
                  <mesh key={i} position={[-0.44 - i * 0.52, 0, 0]}>
                    <ringGeometry args={[0.57 + i * 0.18, 0.602 + i * 0.18, 40, 1, -0.78, 1.56]} />
                    <meshBasicMaterial
                      side={DoubleSide}
                      transparent
                      opacity={0.92 - i * 0.26}
                      color={color}
                    />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
        </group>
      </group>
    </>
  );
}

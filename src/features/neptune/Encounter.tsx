import { useMemo, useRef, useEffect, useSyncExternalStore } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import {
  Group,
  Mesh,
  ShaderMaterial,
  Vector3,
  Vector2,
  Raycaster,
  Quaternion,
  PerspectiveCamera,
  Scene,
  AdditiveBlending,
} from 'three';
import { referencePole } from '../../astronomy/moonOrbitShape';
import { usePlanetTexture } from '../../utils/textures';
import { RealisticStarField } from '../../components/scene/RealisticStarField';
import { MilkyWay } from '../../components/scene/CelestialLayers';
import { Passage, type View } from './passage';
import { geometryAt, instrument, radii, moonBasis } from './camera';
import { position, approach } from './trajectory';

const vertex = `
 varying vec3 n,v;
 varying vec2 tex;
 void main(){
   tex=uv;n=normal;
   vec4 eye=modelViewMatrix*vec4(position,1.);
   v=vec3(dot(modelViewMatrix[0].xyz,-eye.xyz),dot(modelViewMatrix[1].xyz,-eye.xyz),dot(modelViewMatrix[2].xyz,-eye.xyz));
   gl_Position=projectionMatrix*eye;
 }`;
const fragment = `
 varying vec3 n,v;
 varying vec2 tex;
 uniform sampler2D photo;
 uniform vec3 sun;
 uniform bool mapped,atmosphere;
 uniform float gain;
 void main(){
   vec3 norm=normalize(n);
   float mu=clamp(dot(norm,normalize(v)),0.,1.);
   float day=dot(norm,sun);
   vec3 ice=mapped?texture2D(photo,tex).rgb:(atmosphere?vec3(.09,.3,.8):vec3(.56));
   float light=pow(max(0.,day),.64);
   vec3 color=ice*(.027+pow(light,.79)*1.52);
   if(atmosphere){
     float rim=pow(1.-mu,2.7);
     float dusk=smoothstep(-.16,.24,day);
     vec3 blue=ice*vec3(.72,1.09,1.04);
     color=blue*(.008+1.18*light)+vec3(.035,.23,.57)*dusk*(.16+rim);
     // Stylized twilight and forward scattering above the cloud deck.
     float tangent=pow(1.-mu,12.);
     float forward=pow(max(0.,dot(-normalize(v),sun)),3.);
     color+=vec3(.075,.45,1.)*forward*(.35*rim+.85*tangent)*smoothstep(-.42,.07,day);
     color+=vec3(.38,.72,1.)*pow(1.-mu,8.)*smoothstep(-.24,.44,day);
   }
   gl_FragColor=vec4(color*gain,1.);
   #include <colorspace_fragment>
 }`;
const scale = 1 / 400000;
const up = new Vector3(0, 1, 0);
const axis = new Quaternion().setFromUnitVectors(up, referencePole('neptune').clone().normalize());
type Props = { model: Passage; camera?: PerspectiveCamera; press?: (view: View) => void };
type Body = keyof typeof radii;
function Disk({ id, model, camera, press }: Props & { id: Body }) {
  const mesh = useRef<Mesh<never, ShaderMaterial>>(null!);
  const map = usePlanetTexture(id);
  // Keep the compiled shader bound to the same vectors across clock updates.
  const uniforms = useMemo(
    () => ({
      photo: { value: map },
      mapped: { value: !!map },
      atmosphere: { value: id === 'neptune' },
      sun: { value: new Vector3() },
      gain: { value: 1 },
    }),
    [map, id],
  );
  const overview = model.view === 'system';
  const radius = id === 'neptune' ? radii.neptune : id === 'triton' ? 11400 : 5200;
  const select = id === 'proteus' ? undefined : overview ? id : 'system';
  useFrame(() => {
    const data = model.data!,
      t = model.seconds;
    const s = geometryAt(data, t);
    const m = mesh.current;
    const basis =
      id === 'neptune'
        ? axis
            .clone()
            .multiply(new Quaternion().setFromAxisAngle(up, ((t - approach) * Math.PI * 2) / (16.11 * 3600)))
        : moonBasis(data, id, t);
    const { sun, gain } = m.material.uniforms;
    sun.value.copy(s.sun).sub(s[id]).normalize().applyQuaternion(basis.clone().invert());
    gain.value = model.exposure;
    m.quaternion.copy(basis);
    if (overview || camera) {
      m.position.copy(s[id]).multiplyScalar(scale);
      m.scale.setScalar((overview ? radius : radii[id]) * scale);
    } else if (id !== 'proteus') {
      // In XR keep the view in a stable, room-scale frame. Apply spacecraft
      // attitude to the globe instead of changing the wearer's projection.
      const { rotation } = instrument(s, id, 1);
      m.position.set(0, 0, 0);
      m.quaternion.premultiply(rotation.invert());
      m.scale.setScalar(0.66 * Math.min(1.1, model.zoom));
    }
  });
  return (
    <mesh
      name={'Encounter ' + id}
      ref={mesh}
      userData={{ destination: select }}
      onPointerDown={
        press && select
          ? (e) => {
              e.stopPropagation();
              press(select);
            }
          : undefined
      }
    >
      <sphereGeometry args={[1, 192, 128]} />
      <shaderMaterial
        key={map?.uuid ?? 'loading'}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
      />
    </mesh>
  );
}
function Route({ model, press }: Props) {
  const beacon = useRef<Group>(null!);
  const tracks = useMemo(
    () =>
      (['voyager', 'triton', 'proteus'] as const).map((id) => {
        const span = id === 'voyager' ? 43200 : id === 'triton' ? 5.877 * 86400 : 1.122 * 86400;
        return Array.from({ length: 361 }, (_, i) =>
          position(
            model.data!,
            id,
            approach + span * (i / 360 - (id === 'voyager' ? 0 : 0.5)),
          ).multiplyScalar(scale),
        );
      }),
    [model],
  );
  useFrame(() =>
    position(model.data!, 'voyager', model.seconds, beacon.current.position).multiplyScalar(scale),
  );
  return (
    <>
      {tracks.map((points, i) => (
        <Line
          key={i}
          points={points}
          color={['#ffbf69', '#9ff9ff', '#abbde7'][i]}
          lineWidth={i === 0 ? 2.2 : 1.25}
          transparent
          opacity={i === 0 ? 0.95 : 0.58}
          depthWrite={false}
        />
      ))}
      <group name="Voyager 2 position" ref={beacon}>
        <mesh
          userData={{ destination: 'ride' }}
          onPointerDown={
            press
              ? (e) => {
                  e.stopPropagation();
                  model.ride();
                }
              : undefined
          }
        >
          <sphereGeometry args={[0.011, 24, 18]} />
          <meshBasicMaterial color="#fff5d3" toneMapped={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.045, 32, 20]} />
          <shaderMaterial
            vertexShader={vertex}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            fragmentShader={`
 varying vec3 n,v;
 void main(){float c=clamp(dot(normalize(n),normalize(v)),0.,1.);
 gl_FragColor=vec4(1.,.56,.13,pow(c,9.));}
 `}
          />
        </mesh>
      </group>
    </>
  );
}
function frame(
  group: Group,
  model: Passage,
  view: View,
  camera: PerspectiveCamera | undefined,
  aspect: number,
) {
  if (view === 'system') {
    group.rotation.set(model.pitch, model.target, 0);
    group.scale.setScalar(model.zoom);
    if (camera) {
      camera.position.set(0, 0, 3.4);
      camera.quaternion.identity();
      camera.fov = 34;
      camera.zoom = Math.min(1, aspect * 0.95);
    }
  } else {
    group.rotation.set(0, 0, 0);
    group.scale.setScalar(1);
    if (camera) {
      const s = geometryAt(model.data!, model.seconds);
      const { rotation, fov } = instrument(s, view, aspect, model.zoom);
      camera.position.copy(s.voyager).multiplyScalar(scale);
      camera.quaternion.copy(rotation);
      camera.fov = fov;
      camera.zoom = 1;
    }
  }
  if (camera) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
}
export function EncounterModel(props: Props) {
  const { model, camera } = props;
  const root = useRef<Group>(null!);
  useSyncExternalStore(model.subscribe, model.snapshot);
  useEffect(() => {
    if (!model.data) void model.load();
  }, [model]);
  // Switch lenses on the frame React commits the new mesh. The clock
  // can cross a handoff inside advance(), one frame before that commit.
  const view = model.view;
  const overview = view === 'system';
  useFrame(({ size }, dt) => {
    if (!model.data) return;
    model.advance(dt);
    frame(root.current, model, view, camera, size.width / size.height);
  }, -1);
  return (
    <group ref={root}>
      {model.data && (
        <>
          {overview && <Route {...props} />}
          {(['neptune', 'triton', 'proteus'] as const).map((id) =>
            overview || view === id ? <Disk {...props} key={id} id={id} /> : null,
          )}
        </>
      )}
    </group>
  );
}
export function EncounterLayer({ model }: { model: Passage }) {
  const scene = useMemo(() => new Scene(), []);
  const camera = useMemo(() => new PerspectiveCamera(34, 1, 0.00015, 2000), []);
  useEffect(() => {
    const ray = new Raycaster();
    return model.bindPicker((x, y) => {
      ray.setFromCamera(new Vector2(x, y), camera);
      const hit = ray.intersectObjects(scene.children, true).find((h) => h.object.userData.destination);
      const view = hit?.object.userData.destination;
      if (view === 'ride') {
        model.ride();
        return;
      }
      return view;
    });
  }, [model, camera, scene]);
  // Wait for the React commit that includes the encounter meshes.
  const ready = useSyncExternalStore(model.subscribe, () => !!model.data);
  useFrame(({ gl, scene: orbit, camera: orbitCamera }) => {
    gl.setRenderTarget(null);
    if (!ready) {
      gl.render(orbit, orbitCamera);
      return;
    }
    gl.clear();
    gl.render(scene, camera);
  }, 10);
  return createPortal(
    <>
      <color attach="background" args={['#010309']} />
      <group rotation-x={(-23.4393 * Math.PI) / 180}>
        <MilkyWay opacity={0.14} />
        <RealisticStarField sizeScale={0.82} />
      </group>
      <EncounterModel model={model} camera={camera} />
    </>,
    scene,
  );
}

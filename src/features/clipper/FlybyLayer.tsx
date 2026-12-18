import { createPortal, useFrame } from '@react-three/fiber';
import { useMemo, useRef, useEffect } from 'react';
import {
  CanvasTexture,
  AdditiveBlending,
  Group,
  Mesh,
  Matrix4,
  CatmullRomCurve3,
  Quaternion,
  PerspectiveCamera,
  Scene,
  Vector3,
} from 'three';
import { RealisticStarField } from '../../components/scene/RealisticStarField';
import { usePlanetTexture, useTexturePath } from '../../utils/textures';
import { earthNightMap } from '../../data/textureManifest';
import { closest, duration, encounter, normal, radius, type Flyby } from './model';

const vertexShader = `
varying vec3 n;
varying vec3 v;
varying vec2 tex;
void main(){
 tex=uv;
 vec4 p=modelMatrix*vec4(position,1.);
 n=normalize(mat3(modelMatrix)*normal);
 v=cameraPosition-p.xyz;
 gl_Position=projectionMatrix*viewMatrix*p;
}`;
const fragmentShader = `
varying vec3 n;
varying vec3 v;
varying vec2 tex;
uniform vec3 sun;
uniform sampler2D surfaceMap,clouds,lights;
void main(){
 vec3 normal=normalize(n),eye=normalize(v);
 float cosine=dot(normal,sun);
 float rim=pow(1.-max(dot(normal,eye),0.),3.);
 float day=smoothstep(-.14,.09,cosine);
 vec3 surface=texture2D(surfaceMap,tex).rgb;
 float cloud=pow(texture2D(clouds,tex).r,.58);
 vec3 night=texture2D(lights,tex).rgb;
 float water=smoothstep(.005,.07,surface.b-surface.r);
 float glint=pow(max(0.,dot(reflect(-sun,normal),eye)),90.);
 vec3 lit=surface*vec3(1.,1.08,1.18)+water*vec3(.006,.032,.09);
 lit+=vec3(1.,.8,.53)*glint*water*.63;
 lit=mix(lit,vec3(.92,.96,1.),cloud);
 lit*=.17+1.15*sqrt(max(cosine,0.));
 lit+=vec3(.09,.28,.62)*(.094+rim);
 vec3 dark=vec3(.002,.005,.014)+surface*.032+cloud*.014;
 dark+=night*vec3(1.8,1.25,.74)*(1.-.78*cloud);
 vec3 color=mix(dark,lit,day);
 color+=vec3(.94,.28,.06)*exp(-abs(cosine+.015)*28.)*(.13+rim*.6);
 color+=vec3(.12,.47,1.)*rim*mix(.12,1.,day);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}`;
const near = encounter(closest);
const direction = near.velocity.clone().normalize();
const radial = near.position.clone().normalize();
const positions = Float32Array.from(
  Array.from({ length: 361 }, (_, i) =>
    encounter((duration * i) / 360)
      .position.divideScalar(radius)
      .toArray(),
  ).flat(),
);

export function FlybyLayer({ view }: { view: Flyby }) {
  const scene = useMemo(() => new Scene(), []);
  const camera = useMemo(() => new PerspectiveCamera(40, 1, 0.01, 1500), []);

  const trail = useRef<Group>(null);
  const marker = useMemo(() => new Vector3(), []);
  const travel = useRef(0);
  const overview = useMemo(() => new Quaternion(), []);
  useFrame(({ gl, size }, dt) => {
    if (!trail.current) return;
    const step = view.reduced ? 1 : Math.min(dt, 0.1) / 0.85;
    travel.current = Math.max(0, Math.min(1, travel.current + (view.aboard ? step : -step)));
    const t = travel.current ** 2 * (3 - 2 * travel.current);
    trail.current.visible = t < 0.84;
    camera.aspect = size.width / size.height;
    const portrait = camera.aspect < 1;
    camera.up.copy(portrait ? direction : radial).multiplyScalar(portrait ? 1 : -1);
    const distance = portrait ? Math.max(17, 7 / camera.aspect) : Math.max(7.4, 17 / camera.aspect);
    camera.position.copy(normal).applyAxisAngle(camera.up, (view.aboard ? 0 : view.yaw) - 0.28);
    camera.position.applyAxisAngle(
      camera.up.clone().cross(camera.position).normalize(),
      view.aboard ? 0 : view.pitch,
    );
    camera.lookAt(0, 0, 0);
    overview.copy(camera.quaternion);
    camera.position.copy(marker);
    camera.up.copy(normal);
    camera.lookAt(0, 0, 0);
    // Interpolate the orientation and orbital radius separately so the
    // camera cannot cut through Earth even after orbiting to its far side.
    camera.quaternion.slerpQuaternions(overview, camera.quaternion.clone(), t);
    camera.position.set(0, 0, distance ** (1 - t) * marker.length() ** t).applyQuaternion(camera.quaternion);
    camera.fov = 46 + ((portrait ? 96 : 72) - 46) * t;
    if (view.aboard) {
      camera.rotateY(view.yaw * t);
      camera.rotateX(view.pitch * t);
    }
    camera.zoom = view.zoom;
    camera.updateProjectionMatrix();
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(scene, camera);
  }, 10);
  return createPortal(
    <>
      <color attach="background" args={['#02050c']} />
      <RealisticStarField sizeScale={1.4} />

      <Encounter view={view} marker={marker} trail={trail} />
    </>,
    scene,
  );
}

// In the room the model moves, never the headset camera. The path is
// sampled uniformly in time, so the pickup tube's U is encounter time.
const orientation = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(direction, radial.clone().negate(), normal).transpose(),
);

class TimedPath extends CatmullRomCurve3 {
  override getPointAt(t: number, target?: Vector3) {
    return this.getPoint(t, target);
  }
  override getTangentAt(t: number, target?: Vector3) {
    return this.getTangent(t, target);
  }
}
const timedPath = new TimedPath(
  Array.from({ length: duration / 60 + 1 }, (_, i) => encounter(i * 60).position.divideScalar(radius)),
);
export function RoomFlyby({
  view,
  press,
  ended,
}: {
  view: Flyby;
  press: (seconds?: number) => void;
  ended: () => void;
}) {
  const marker = useMemo(() => new Vector3(), []);
  const trail = useRef<Group>(null);
  return (
    <group rotation-y={0.32} scale={0.19} name="Room flyby">
      <group quaternion={orientation}>
        <Encounter view={view} marker={marker} trail={trail} ended={ended} />
        <mesh
          name="Flyby playback"
          onPointerDown={(e) => {
            e.stopPropagation();
            press();
          }}
        >
          <sphereGeometry args={[1.02, 32, 24]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        <mesh
          name="Flyby scrub"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.uv) press(e.uv.x * duration);
          }}
        >
          <tubeGeometry args={[timedPath, 120, 0.19, 8, false]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
function Encounter({
  view,
  marker,
  trail,
  ended,
}: {
  view: Flyby;
  marker: Vector3;
  trail: React.RefObject<Group | null>;
  ended?: () => void;
}) {
  const glow = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'white');
    gradient.addColorStop(0.25, 'rgba(255,255,255,.55)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => glow.dispose(), [glow]);

  const worldTurn = useMemo(() => new Quaternion(), []);
  const body = useRef<Mesh>(null),
    beacon = useRef<Group>(null);
  const day = usePlanetTexture('earth', { maxWidth: view.room ? 2048 : 4096 });
  const night = useTexturePath(earthNightMap.variants[0].path);
  const clouds = useTexturePath('/textures/2k/earth_clouds.jpg');
  const sun = useMemo(() => new Vector3(), []);
  const uniforms = useMemo(
    () => ({
      surfaceMap: { value: day },
      lights: { value: night },
      clouds: { value: clouds },
      sun: { value: sun },
    }),
    [day, night, clouds, sun],
  );

  useFrame((_, dt) => {
    if (!body.current || !beacon.current) return;
    const playing = view.playing;
    view.advance(dt);
    const frame = encounter(view.seconds);
    sun.copy(frame.sun);
    // Approximate Greenwich rotation in ICRF, neglecting nutation and precession.
    const days = (Date.UTC(2026, 11, 3, 19, 30) + view.seconds * 1000 - Date.UTC(2000, 0, 1, 12)) / 86400000;
    body.current.rotation.y = (((280.46061837 + 360.98564736629 * days) % 360) * Math.PI) / 180;
    marker.copy(frame.position).divideScalar(radius);

    beacon.current.position.copy(marker);
    if (playing && !view.playing) ended?.();
    if (view.room) sun.applyQuaternion(body.current.parent!.getWorldQuaternion(worldTurn));
  });
  return (
    <group pointerEvents="none">
      <mesh name="Clipper Earth" ref={body}>
        <sphereGeometry args={[1, 160, 112]} />
        <shaderMaterial
          key={[day?.uuid, night?.uuid, clouds?.uuid].join('/')}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={uniforms}
          toneMapped={false}
        />
      </mesh>
      <group ref={trail}>
        <lineSegments name="Clipper trajectory">
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[positions, 3]} />
            <bufferAttribute
              attach="index"
              args={[Uint16Array.from({ length: 720 }, (_, i) => Math.ceil(i / 2)), 1]}
            />
          </bufferGeometry>
          <lineBasicMaterial color="#ffd789" transparent opacity={0.72} toneMapped={false} />
        </lineSegments>
        <group ref={beacon} name="Europa Clipper position">
          <mesh>
            <sphereGeometry args={[view.room ? 0.074 : 0.049, 24, 16]} />
            <meshBasicMaterial color="#fff6dd" toneMapped={false} />
          </mesh>
          {view.room ? (
            <mesh>
              <sphereGeometry args={[0.29, 32, 20]} />
              <shaderMaterial
                transparent
                depthWrite={false}
                blending={AdditiveBlending}
                vertexShader={vertexShader}
                fragmentShader={`
                  varying vec3 n;
                  varying vec3 v;
                  void main(){
                    float a=pow(max(0.,dot(normalize(n),normalize(v))),9.);
                    gl_FragColor=vec4(1.,.65,.22,a);
                  }
                `}
              />
            </mesh>
          ) : (
            <sprite scale={[0.52, 0.52, 1]}>
              <spriteMaterial
                transparent
                blending={AdditiveBlending}
                depthWrite={false}
                color="#ffaf48"
                map={glow}
              />
            </sprite>
          )}
        </group>
      </group>
    </group>
  );
}

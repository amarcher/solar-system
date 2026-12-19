import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Line as ThinLine,
  LineBasicMaterial,
  MathUtils,
  Mesh,
  InstancedMesh,
  Matrix4,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
  Quaternion,
} from 'three';
import { MilkyWay } from '../../components/scene/CelestialLayers';
import { RealisticStarField } from '../../components/scene/RealisticStarField';
import { earthNightMap } from '../../data/textureManifest';
import { referencePole } from '../../astronomy/moonOrbitShape';
import { usePlanetTexture, useRingTexture, useTexturePath } from '../../utils/textures';
import { BlueDot, dot, source, smooth, trail, spacing, earthRadius, moonRadius } from './model';

type Props = { model: BlueDot; xr?: boolean; tap?: () => void };
const vertex = `
 varying vec2 tex;
 void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const image = `
 varying vec2 tex;
 uniform sampler2D photo;
 uniform vec2 center;
 uniform float zoom,opacity,ring;
 void main(){
   vec2 p=(tex-.5)/zoom+center;
   vec3 rgb=texture2D(photo,p).rgb;
   float d=length(p-vec2(${dot[0]},${1 - dot[1]}))*zoom;
   float edge=max(.0006,fwidth(d));
   float mark=1.-smoothstep(0.,edge*1.4,abs(d-(.031+.0035*zoom)));
   rgb=mix(rgb,vec3(1.,.81,.43),ring*mark);
   gl_FragColor=vec4(rgb,opacity);
   #include <colorspace_fragment>
 }`;
function Photo({ model, tap }: Props) {
  const [photo, set] = useState<Texture>();
  const mesh = useRef<Mesh>(null!);
  const mat = useRef<ShaderMaterial>(null!);
  useEffect(() => {
    // NASA supplies a 5230px enlargement of a 666px composite. Limit GPU
    // memory on standalone headsets while preserving the full field.
    let live = true;
    let map: Texture | undefined;
    fetch(source, { signal: AbortSignal.timeout(12000) })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.blob();
      })
      .then((blob) =>
        createImageBitmap(blob, {
          resizeWidth: 2048,
          resizeHeight: 2026,
          resizeQuality: 'high',
          imageOrientation: 'flipY',
        }),
      )
      .then((bitmap) => {
        if (!live) {
          bitmap.close();
          return;
        }
        map = new Texture(bitmap);
        map.colorSpace = SRGBColorSpace;
        map.flipY = false;
        map.needsUpdate = true;
        set(map);
        model.ready(true);
      })
      .catch(() => {
        if (live) model.ready(false);
      });
    return () => {
      live = false;
      if (map) (map.image as ImageBitmap).close();
      map?.dispose();
    };
  }, [model]);
  const uniforms = useMemo(
    () => ({
      photo: { value: photo },
      center: { value: [0.5, 0.5] },
      zoom: { value: 1 },
      ring: { value: 0 },
      opacity: { value: 1 },
    }),
    [photo],
  );
  useFrame(() => {
    if (!mat.current) return;
    const t = model.elapsed;
    mesh.current.visible = t < 15;
    const q = smooth(t, 2, 10);
    const zoom = (1 + 9 * q) * Math.max(1, model.zoom);
    const u = mat.current.uniforms;
    u.zoom.value = zoom;
    u.opacity.value = 1 - smooth(t, 13, 15);
    u.ring.value = smooth(t, 1.6, 3.5) * (1 - 0.73 * smooth(t, 7, 10));
    const p = 0.5 / zoom;
    const focus = Math.max(smooth(t, 2, 7), smooth(zoom, 1, 2));
    u.center.value[0] = MathUtils.clamp(0.5 + (dot[0] - 0.5) * focus - model.target / zoom / 1.85, p, 1 - p);
    u.center.value[1] = MathUtils.clamp(0.5 + (0.5 - dot[1]) * focus + model.pitch / zoom / 2.3, p, 1 - p);
  });
  return photo ? (
    <mesh
      name="Voyager photograph"
      ref={mesh}
      onPointerDown={
        tap
          ? (e) => {
              e.stopPropagation();
              tap();
            }
          : undefined
      }
    >
      <planeGeometry args={[1.84, (1.84 * 5175) / 5230]} />
      <shaderMaterial
        ref={mat}
        transparent
        depthWrite={false}
        vertexShader={vertex}
        fragmentShader={image}
        uniforms={uniforms}
      />
    </mesh>
  ) : null;
}
function Glow({ color, size }: { color: string; size: number }) {
  return (
    <mesh scale={size} renderOrder={3}>
      <sphereGeometry args={[1, 32, 20]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        depthTest={false}
        blending={AdditiveBlending}
        uniforms={{ tint: { value: new Color(color) } }}
        vertexShader={`varying float cosine;void main(){vec4 p=modelViewMatrix*vec4(position,1.);cosine=max(0.,dot(normalize(-p.xyz),normalize(normalMatrix*normal)));gl_Position=projectionMatrix*p;}`}
        fragmentShader={`varying float cosine;uniform vec3 tint;void main(){gl_FragColor=vec4(tint,.66*pow(cosine,14.)+.18*pow(cosine,3.));}`}
      />
    </mesh>
  );
}
function Marker({ color, size }: { color: string; size: number }) {
  return (
    <>
      <mesh>
        <sphereGeometry args={[size, 32, 20]} />
        <meshBasicMaterial
          color={color}
          toneMapped={false}
          transparent
          depthWrite={false}
          depthTest={false}
        />
      </mesh>
      <Glow color={color} size={size * 6} />
    </>
  );
}
const scale = 1 / 4.2e9;
function Giant({ position, id }: { position: Vector3; id: 'saturn' | 'jupiter' }) {
  const map = usePlanetTexture(id);
  const bands = useRingTexture(id);
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), referencePole(id));
  const sun = position.clone().negate().normalize().applyQuaternion(q.clone().invert());
  return (
    <group
      position={position.clone().multiplyScalar(scale)}
      quaternion={q}
      scale={id === 'saturn' ? 0.025 : 0.03}
    >
      <mesh name={'Flyby ' + id}>
        <sphereGeometry args={[1, 80, 40]} />
        <shaderMaterial
          key={map?.uuid}
          vertexShader={surfaceVertex}
          uniforms={{ map: { value: map }, sun: { value: sun } }}
          fragmentShader={`
   varying vec2 st; varying vec3 n,v; uniform sampler2D map; uniform vec3 sun;
   void main(){
    float mu=max(0.,dot(normalize(n),normalize(v)));
    float light=max(0.,dot(normalize(n),sun));
    gl_FragColor=vec4(texture2D(map,st).rgb*(.17+1.34*sqrt(light))*(.62+.38*sqrt(mu)),1.);
    #include <colorspace_fragment>
   }`}
        />
      </mesh>
      {bands && (
        <mesh rotation-x={-Math.PI / 2}>
          <ringGeometry args={[1.11, 2.32, 160]} />
          <shaderMaterial
            side={DoubleSide}
            transparent
            depthWrite={false}
            uniforms={{ bands: { value: bands }, sun: { value: sun } }}
            vertexShader="varying vec3 pos; void main(){pos=vec3(position.x,0.,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
            fragmentShader={`varying vec3 pos;uniform vec3 sun; uniform sampler2D bands;
      void main(){
       float shadow=smoothstep(.97,1.04,length(pos+sun*max(0.,-dot(sun,pos))));
       vec4 ring=texture2D(bands,vec2((length(pos)-1.11)/1.21,.5));
       gl_FragColor=vec4(ring.rgb*(.16+shadow),ring.a);
       #include <colorspace_fragment>
      }`}
          />
        </mesh>
      )}
    </group>
  );
}
function MapView({ model, xr }: Props) {
  const group = useRef<Group>(null!);
  const system = useRef<Group>(null!);
  const point = useRef<Group>(null!);
  const home = useRef<Group>(null!);
  const beam = useRef<Group>(null!);
  const path = model.data!.path;
  const track = useMemo(
    () =>
      new ThinLine(
        new BufferGeometry().setFromPoints(path.map((p) => p.clone().multiplyScalar(scale))),
        new LineBasicMaterial({ color: 0xffcb81 }),
      ),
    [path],
  );
  useEffect(
    () => () => {
      track.material.dispose();
      track.geometry.dispose();
    },
    [track],
  );
  const start = path.at(-1)!.clone().multiplyScalar(scale);
  const end = model.data!.earth.clone().multiplyScalar(scale);
  const worlds = model.data!.encounters;
  const returnLine = useRef<Group>(null!);
  const guides = useMemo(
    () => model.data!.guides.map((g) => g.map((p) => p.clone().multiplyScalar(scale))),
    [model],
  );
  const center = new Vector3(0.125, 0, 0.035);
  const trackCenter = path
    .at(-1)!
    .clone()
    .multiplyScalar(-0.5 * scale);
  const shipCenter = useRef<Group>(null!);

  useFrame(() => {
    const t = model.elapsed;
    group.current.visible = t >= 14 && t < 40;
    if (!group.current.visible) return;
    const step = trail(t);
    const i = Math.min(path.length - 2, Math.floor(step));
    track.geometry.setDrawRange(0, Math.floor(step) + 1);
    point.current.position
      .copy(path[i])
      .lerp(path[i + 1], step - i)
      .multiplyScalar(scale);
    const pull = smooth(t, 25, 32);
    const reveal = smooth(t, 14, 16) * (1 - smooth(t, 38, 40));
    const zoom = Math.min(xr ? 1.17 : 1.5, model.zoom);
    const factor = 3.48 / (1 + 2.95 * pull);
    const size = factor * reveal * zoom;
    group.current.rotation.set(0.76 - 0.94 * pull + model.pitch, model.target - 0.41 - 0.6 * pull, 0);
    group.current.scale.setScalar(Math.max(0.00001, size));
    system.current.position
      .copy(center)
      .lerp(trackCenter, pull)
      .lerp(end.clone().negate(), smooth(t, 35, 39.7));
    const radius = 1 / factor;
    returnLine.current.visible = t >= 33;
    shipCenter.current.scale.setScalar(0.76 + 0.24 * pull);
    home.current.scale.setScalar(radius * smooth(t, 32, 34));
    point.current.scale.setScalar(radius);
    beam.current.visible = t >= 33;
    beam.current.position
      .copy(path.at(-1)!)
      .multiplyScalar(scale)
      .lerp(end, smooth(t, 33, 39));
    beam.current.scale.setScalar(radius * (1 + 3 * smooth(t, 38, 40)));
  });
  return (
    <group ref={group} name="Voyager route">
      <group ref={system}>
        <primitive object={track} />
        <group ref={point} name="Voyager beacon">
          <Marker size={0.013} color="#ffc069" />
        </group>
        <group ref={shipCenter}>
          <Marker size={0.017} color="#ffd699" />
        </group>
        {guides.map((points, i) => (
          <Line
            key={i}
            points={points}
            color="#99abc9"
            lineWidth={1.1}
            transparent
            opacity={0.41}
            depthWrite={false}
          />
        ))}
        {worlds.map((p, i) => (
          <Giant key={i} position={p} id={i ? 'saturn' : 'jupiter'} />
        ))}
        <group ref={home} position={end}>
          <Marker size={0.009} color="#66cfff" />
        </group>
        <group ref={returnLine}>
          <Line points={[start, end]} color="#75d7ff" transparent opacity={0.63} lineWidth={1.3} />
        </group>
        <group ref={beam} name="Light return">
          <Marker size={0.014} color="#86e7ff" />
        </group>
      </group>
    </group>
  );
}
const surfaceVertex = `
 varying vec2 st;
 varying vec3 v,n;
 void main(){st=uv;n=normal;vec4 p=modelViewMatrix*vec4(position,1.);
 v=vec3(dot(modelViewMatrix[0].xyz,-p.xyz),dot(modelViewMatrix[1].xyz,-p.xyz),dot(modelViewMatrix[2].xyz,-p.xyz));
 gl_Position=projectionMatrix*p;}
`;
const surface = `
 varying vec2 st;
 varying vec3 v,n;
 uniform sampler2D globe,clouds,night;
 uniform vec3 sunlight;
 uniform bool earth;
 void main(){
 vec3 N=normalize(n),V=normalize(v);
 float mu=clamp(dot(N,V),0.,1.);
 float d=dot(N,sunlight);
 vec3 land=texture2D(globe,st).rgb;
 vec3 rgb=land*(.027+1.55*pow(max(0.,d),.68));
 if(earth){
 float ocean=smoothstep(.008,.07,land.b-land.r);
 float cloud=pow(texture2D(clouds,st).r,.53);
 float shadow=texture2D(clouds,st+vec2(.001,.0005)).r;
 float rim=pow(1.-mu,3.4);
 float scatter=smoothstep(-.25,.34,d);
 float reflection=pow(max(0.,dot(reflect(-sunlight,N),V)),100.);
 float lamps=texture2D(night,st).r;
 rgb*=1.-.56*shadow;
 rgb+=vec3(1.,.8,.59)*reflection*ocean*.85*scatter;
 rgb=mix(rgb,vec3(1.,.99,.98)*(.007+1.45*max(0.,d)),cloud);
 rgb+=vec3(.024,.17,.42)*scatter*(.17+.94*rim);
 rgb+=vec3(.3,.73,1.)*pow(1.-mu,7.)*smoothstep(-.32,.16,d);
 rgb+=vec3(1.,.52,.22)*lamps*(1.-smoothstep(-.2,.02,d))*(1.-.65*cloud)*1.35;
 }
 gl_FragColor=vec4(rgb,1.);
 #include <colorspace_fragment>
 }`;
function Ruler({ distance, direction }: { distance: number; direction: Vector3 }) {
  const { unit, count, first } = spacing(distance);
  const ref = useRef<InstancedMesh>(null!);
  useEffect(() => {
    const balls = ref.current;
    const transform = new Matrix4();
    for (let i = 0; i < count; i++) {
      const r = unit * earthRadius;
      transform
        .makeScale(r, r, r)
        .setPosition(direction.clone().multiplyScalar((first + i * earthRadius * 2 - distance / 2) * unit));
      balls.setMatrixAt(i, transform);
      balls.setColorAt(i, new Color((i + 1) % 5 === 0 ? '#ffc363' : '#90d4ff'));
    }
    balls.instanceMatrix.needsUpdate = true;
    if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
    balls.computeBoundingSphere();
  }, [count, first, unit, distance, direction]);
  return (
    <instancedMesh ref={ref} name="Earth diameters" args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 40, 24]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        vertexShader={`
 varying vec3 tint;varying vec3 n;
 void main(){
 tint=instanceColor;n=normalMatrix*normal;
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`}
        fragmentShader={`
 varying vec3 tint;varying vec3 n;
 void main(){
 float edge=pow(1.-abs(normalize(n).z),2.);
 gl_FragColor=vec4(tint,.15+.84*edge);
 #include <colorspace_fragment>
 }`}
      />
    </instancedMesh>
  );
}
function Home({ model, xr }: Props) {
  const data = model.data!;
  const root = useRef<Group>(null!);
  const earth = useRef<Group>(null!),
    moon = useRef<Group>(null!);
  const globe = usePlanetTexture('earth'),
    rock = usePlanetTexture('moon');
  const clouds = useTexturePath('/textures/2k/earth_clouds.jpg');
  const night = useTexturePath(earthNightMap.variants[0].path);
  const sun = data.earth.clone().negate().normalize();
  const earthOrientation = data.camera.clone().multiply(data.globe);
  const direction = useMemo(() => data.moon.clone().applyQuaternion(data.camera).normalize(), [data]);
  const distance = data.moon.length();
  const sideOn = new Quaternion().setFromUnitVectors(direction, new Vector3(-1, 0, 0));
  const comparison = useRef(model.ruler ? 1 : 0);
  const measure = useRef<Group>(null!);
  // Put the lunar prime meridian toward Earth and preserve approximate ecliptic north.
  const x = data.moon.clone().normalize().negate();
  const zAxis = x
    .clone()
    .cross(new Vector3(0, 1, 0))
    .normalize();
  const face = new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(x, zAxis.clone().cross(x), zAxis),
  );
  const a = direction.clone().setZ(0).normalize();
  useFrame((_, dt) => {
    const t = model.elapsed;
    root.current.visible = t > 39.6;
    if (!root.current.visible) return;
    const pair = smooth(t, 40, 46),
      near = smooth(t, 49, 61);
    const z = Math.min(xr ? 1.16 : 2.4, model.zoom);
    root.current.scale.setScalar(Math.max(0.00001, (0.1 + 0.9 * pair) * smooth(t, 39.6, 40.35) * z));
    root.current.rotation.set(model.pitch, model.target, 0);
    const progress = (comparison.current =
      model.reduced || t !== 48
        ? Number(model.ruler)
        : MathUtils.damp(comparison.current, Number(model.ruler), 9, dt));
    const amount = progress > 0.998 ? 1 : progress < 0.002 ? 0 : progress;
    root.current.quaternion.multiply(new Quaternion().slerp(sideOn, amount));
    measure.current.visible = amount === 1;
    earth.current.position.copy(a).multiplyScalar(-0.45 * (1 - near) * pair);
    earth.current.scale.setScalar(0.165 + 0.61 * near);
    moon.current.position
      .copy(direction)
      .multiplyScalar(1.05 + near * 2.9)
      .add(earth.current.position);
    moon.current.scale.setScalar(0.045 + 0.16 * near);
    const { unit } = spacing(distance);
    earth.current.position.lerp(direction.clone().multiplyScalar(-distance * 0.5 * unit), amount);
    moon.current.position.lerp(direction.clone().multiplyScalar(distance * 0.5 * unit), amount);
    earth.current.scale.lerp(new Vector3().setScalar(earthRadius * unit), amount);
    moon.current.scale.lerp(new Vector3().setScalar(moonRadius * unit), amount);
    moon.current.visible = near < 1;
    moon.current.scale.multiplyScalar(1 - smooth(near, 0.74, 1));
  });
  return (
    <group ref={root} name="Home system">
      <group ref={measure}>
        <Ruler distance={distance} direction={direction} />
      </group>
      <group ref={earth} quaternion={earthOrientation} name="Earth at emission">
        <mesh>
          <sphereGeometry args={[1, 192, 128]} />
          <shaderMaterial
            key={[globe?.uuid, clouds?.uuid, night?.uuid].join('/')}
            vertexShader={surfaceVertex}
            fragmentShader={surface}
            uniforms={{
              earth: { value: true },
              globe: { value: globe },
              clouds: { value: clouds },
              night: { value: night },
              sunlight: { value: sun.clone().applyQuaternion(data.globe.clone().invert()) },
            }}
          />
        </mesh>
      </group>
      <group ref={moon} name="Moon at emission" quaternion={data.camera.clone().multiply(face)}>
        <mesh>
          <sphereGeometry args={[1, 96, 64]} />
          <shaderMaterial
            key={rock?.uuid}
            vertexShader={surfaceVertex}
            fragmentShader={surface}
            uniforms={{
              earth: { value: false },
              globe: { value: rock },
              clouds: { value: null },
              night: { value: null },
              sunlight: { value: sun.clone().applyQuaternion(face.clone().invert()) },
            }}
          />
        </mesh>
      </group>
    </group>
  );
}
export function DotModel(props: Props) {
  const { model } = props;
  useSyncExternalStore(model.subscribe, model.snapshot);
  useEffect(() => {
    if (!model.data) void model.load();
  }, [model]);
  useFrame((_, dt) => model.advance(dt), -1);
  return (
    <>
      <Photo {...props} />
      {model.data && (
        <>
          <MapView {...props} />
          <Home {...props} />
        </>
      )}
    </>
  );
}
function frameCamera(camera: PerspectiveCamera, aspect: number) {
  camera.position.z = 3.22;
  camera.aspect = aspect;
  camera.zoom = Math.min(1, aspect);
  camera.updateProjectionMatrix();
}
export function DotLayer({ model }: { model: BlueDot }) {
  const scene = useMemo(() => new Scene(), []);
  const camera = useMemo(() => new PerspectiveCamera(36, 1, 0.01, 2000), []);
  useFrame(({ gl, size }) => {
    frameCamera(camera, size.width / size.height);
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(scene, camera);
  }, 10);
  return createPortal(
    <>
      <color attach="background" args={['#010309']} />
      <MilkyWay opacity={0.18} />
      <RealisticStarField sizeScale={0.94} />
      <DotModel model={model} />
    </>,
    scene,
  );
}

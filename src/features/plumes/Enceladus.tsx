import { useExposure } from './useExposure';
import { Observation } from './Observation';
import { Curtains } from './Curtains';
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import {
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
} from 'three';
import { usePlanetTexture, useRingTexture, useTexturePath } from '../../utils/textures';
import { RealisticStarField } from '../../components/scene/RealisticStarField';
import { ringFrames } from '../../data/ringBands';
import { crop, polarTexture, radius, separation, sourceSize } from './flight';
import { Jets, Comparison } from './Jets';
import type { Plumes } from './model';

const vert = `
 varying vec3 p;
 varying vec2 st;
 varying vec3 eye;
 void main(){
 p=position;
 st=uv;
 eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`;
const terrain = vert
  .replace(
    'void main()',
    `
 uniform sampler2D polar;
 uniform bool mapped;
 void main()`,
  )
  .replace(
    'st=uv;',
    `
 st=uv;
 if(mapped && position.y>.71){
  vec2 proj=vec2(position.x,-position.z)/(1.+position.y)*${sourceSize / 2 / crop}+.5;
  float value=textureLod(polar,proj,2.8).r;
  float local=textureLod(polar,proj,4.).r;
  float relief=clamp(value-local,-.19,.22)*.0045;
  p+=position*relief*smoothstep(.73,.86,position.y);
 }`,
  );
// In this south-up frame +Y points along Saturn's south pole. Keep the
// staged sunlight parallel across the moon, Saturn and its rings.
const sunlight = 'normalize(vec3(-.92,.35,-.44))';
const crust = `
 varying vec3 p,eye;
 uniform sampler2D polar,globe;
 uniform bool mapped,loaded;

 void main(){
  vec3 n=normalize(p);
  vec2 plane=n.xz/(1.+max(-.01,n.y));
  vec2 uv=vec2(plane.x,-plane.y)*${sourceSize / 2 / crop}+.5;
  float w=mapped?smoothstep(.68,.83,n.y):0.;
  float lon=atan(n.x,-n.z)/6.2831853;
  vec3 base=loaded?texture2D(globe,vec2(fract(lon),.5-asin(n.y)/3.141593)).rgb:vec3(.56);
  float gray=pow(texture2D(polar,uv).r,.4545);
  vec3 ice=mix(base,vec3(.53+1.28*(gray-.5)),w);
  vec3 sun=${sunlight};
  vec3 v=normalize(eye-n);
  float rim=pow(max(0.,1.-max(0.,dot(n,v))),3.);
  float light=dot(n,sun);
  float shade=.195+.12*max(0.,n.y)+1.21*smoothstep(-.13,.88,light);
  float striation=pow(max(.008,ice.r),1.6);
  vec3 col=mix(ice,vec3(striation),.33)*mix(vec3(.43,.64,.91),vec3(.97,.986,1.),smoothstep(-.21,.6,light))*shade;
  col+=vec3(.11,.20,.29)*rim*(.2+smoothstep(-.3,.21,light));
  vec3 facet=normalize(cross(dFdx(p),dFdy(p)));
  // The small-scale texture is illustrative and stays fixed in map space.
  vec2 seed=uv*6400.;
  vec2 i=floor(seed),f=fract(seed);
  vec4 r=fract(sin(mod(dot(i,vec2(41.33,17.21))+vec4(0.,41.33,17.21,58.54),6.283185))*734.54);
  float fine=mix(mix(r.x,r.y,f.x),mix(r.z,r.w,f.x),f.y);
  col*=1.+.19*w*(fine-.5)*(1.-smoothstep(.3,1.1,length(fwidth(seed))));
  col*=1.+.55*w*clamp(dot(facet-n,sun),-.59,.6);
  gl_FragColor=vec4(max(vec3(.003),col),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;

function Ice({ model, press }: { model: Plumes; press?: () => void }) {
  const polar = useTexturePath(polarTexture);
  const globe = usePlanetTexture('enceladus');
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      polar: { value: null },
      globe: { value: null },
      mapped: { value: false },
      loaded: { value: false },
    }),
    [],
  );
  useEffect(() => model.ready(!!polar), [model, polar]);
  useFrame(() => {
    const u = material.current!.uniforms;
    u.polar.value = polar;
    u.globe.value = globe;
    u.mapped.value = !!polar;
    u.loaded.value = !!globe;
  });
  return (
    <mesh
      name="Enceladus south pole"
      onPointerDown={(e) => {
        e.stopPropagation();
        press?.();
      }}
    >
      <sphereGeometry args={[1, 384, 224]} />
      <shaderMaterial ref={material} vertexShader={terrain} fragmentShader={crust} uniforms={uniforms} />
    </mesh>
  );
}
const sat = ringFrames.saturn;
const size = (sat.radius * 1000) / radius;
const ringCoordinate = `float ringU(float r) {
  return (r-${sat.inner / sat.radius})/${(sat.outer - sat.inner) / sat.radius};
}`;
function Saturn() {
  const map = usePlanetTexture('saturn'),
    rings = useRingTexture('saturn');
  const mat = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      mapSat: { value: null },
      loaded: { value: false },
      rings: { value: rings },
    }),
    [rings],
  );
  useFrame(() => {
    mat.current!.uniforms.mapSat.value = map;
    mat.current!.uniforms.loaded.value = !!map;
  });
  return (
    <group position-z={-separation} name="Saturn over Enceladus" scale={size}>
      <mesh scale-y={0.902} name="Saturn cloud tops">
        <sphereGeometry args={[1, 128, 80]} />
        <shaderMaterial
          ref={mat}
          vertexShader={vert}
          uniforms={uniforms}
          fragmentShader={`
    varying vec3 p;
    varying vec2 st;
    varying vec3 eye;
    uniform sampler2D mapSat, rings;
    ${ringCoordinate}
    uniform bool loaded;
    void main(){
     vec3 n=normalize(p/vec3(1.,.902,1.));
     vec3 sun=${sunlight};
     float day=dot(n,sun);
     // Trace a sunbeam from the oblate cloud tops to the equator. The
     // observer sees the rings edge-on, but the Sun sees their full width.
     vec3 cloud=p*vec3(1.,.902,1.);
     float t=-cloud.y/sun.y;
     float u=ringU(length(cloud.xz+t*sun.xz));
     float footprint=max(fwidth(u),.002);
     float density=texture2D(rings,vec2(u,.5),.35).a;
     float coverage=smoothstep(-footprint,footprint,u)*(1.-smoothstep(1.-footprint,1.+footprint,u));
     float transmission=1.-step(0.,t)*coverage*(1.-pow(1.-density,1./sun.y));
     vec3 belts=loaded?texture2D(mapSat,vec2(st.x,1.-st.y)).rgb:vec3(.71,.56,.35);
     float direct=1.65*pow(max(day,0.),.68)*transmission;
     float edge=1.-max(0.,dot(normalize(eye-p),normalize(p)));
     vec3 haze=vec3(.48,.37,.20)*pow(edge,3.)*smoothstep(-.25,.35,day);
     vec3 albedo=belts*vec3(.98,.84,.61)*(.022+direct)+haze*(.18+.82*transmission);
     gl_FragColor=vec4(albedo,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`}
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} raycast={() => {}}>
        <ringGeometry args={[sat.inner / sat.radius, sat.outer / sat.radius, 240]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          side={DoubleSide}
          forceSinglePass
          uniforms={{ rings: { value: rings } }}
          vertexShader={vert}
          fragmentShader={`
     varying vec3 p;uniform sampler2D rings;
     ${ringCoordinate}
     void main(){
       vec4 band=texture2D(rings,vec2(ringU(length(p.xy)),.5));
       // Rotate the ring mesh into planet space, then squash the light
       // ray into unit sphere coordinates to test Saturn's shadow.
       vec3 at=vec3(p.x,0.,-p.y);
       vec3 ray=normalize(${sunlight}/vec3(1.,.902,1.));
       float clearance=length(at+ray*max(0.,-dot(at,ray)));
       float lit=smoothstep(.99,1.01,clearance);
       gl_FragColor=vec4((.025+.70*lit)*band.rgb,band.a);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`}
        />
      </mesh>
    </group>
  );
}

// Rotate and translate the entire moon system around the eye, never the
// headset camera. Immersive flight keeps positional tracking in metres.
export function Enceladus({ model, press, xr = false }: { model: Plumes; press?: () => void; xr?: boolean }) {
  useSyncExternalStore(model.subscribe, model.snapshot);
  const image = useExposure(model);
  const root = useRef<Group>(null),
    rotation = useRef<Group>(null),
    space = useRef<Group>(null);
  useFrame(({ size }, dt) => {
    model.advance(dt);
    const f = model.blend;
    const aspect = xr ? 1 : size.width / size.height;
    const distance = 4.65 / Math.min(1, aspect + 0.18);
    const base = xr ? 0.305 : 1;
    const zoom = model.zoom;
    const scale = xr ? MathUtils.lerp(Math.min(1.6, zoom), 1, f) / ((1 - f) / base + f / 42) : 1;
    const offset = zoom > 1 ? Math.min(1, (zoom - 1) * 0.68) : 0;
    const center = MathUtils.lerp(0.42, 1, Math.max(offset, Math.min(1, (1 - zoom) * 4)));
    const orbit = xr ? 1.24 / (base * Math.min(zoom, 1.6)) : distance / zoom;
    const above = 1.032;
    const depth = 0.305 - 0.465 * model.crossing;
    // Follow the dipping horizon in a screen flyover. Never steer the headset.
    const dip = Math.acos(1 / Math.hypot(above, depth)) - Math.atan2(depth, above);
    // Ease off as the terrain falls away so the far limb stays in frame.
    const tilt = xr ? 0 : 0.115 * Math.tanh((dip - 0.172) / 0.115) * f;
    const vertical = orbit * Math.sin(model.pitch) + center;
    const forward = orbit * Math.cos(model.pitch);
    root.current!.scale.setScalar(scale);
    root.current!.position.z = xr ? 1.24 : 0;
    rotation.current!.rotation.set(model.pitch + tilt, model.target, 0, 'XYZ');
    const lateral = (1 - f) * forward;
    space.current!.position.set(
      lateral * Math.sin(model.target),
      -MathUtils.lerp(vertical, above, f),
      -lateral * Math.cos(model.target) - depth * f,
    );
    if (space.current!.position.lengthSq() < above ** 2) space.current!.position.setLength(above);
  }, -1);
  return (
    <>
      {image && <Observation image={image} xr={xr} press={press} />}
      <group ref={root} visible={!image} name="Enceladus plume system">
        <group ref={rotation}>
          {!xr && <RealisticStarField sizeScale={0.93} />}
          <group ref={space}>
            <Ice model={model} press={press} />
            <Curtains model={model} />
            <Jets model={model} />
            {model.compare && <Comparison model={model} />}
            {model.immersive && <Saturn />}
          </group>
        </group>
      </group>
    </>
  );
}
export function PlumeLayer({ model }: { model: Plumes }) {
  const scene = useMemo(() => new Scene(), []);
  const camera = useMemo(() => new PerspectiveCamera(42, 1, 0.002, 2200), []);
  useEffect(() => {
    const ray = new Raycaster();
    return model.bindPicker((x, y) => {
      const mesh = scene.getObjectByName(model.photo ? 'Enceladus observation' : 'Enceladus south pole') as
        | Mesh
        | undefined;
      if (!mesh) return;
      ray.setFromCamera(new Vector2(x, y), camera);
      const ice = ray.intersectObject(mesh, false)[0];
      if (!model.photo && model.view === 'pass') {
        const planet = scene.getObjectByName('Saturn cloud tops');
        const disk = planet && ray.intersectObject(planet, false)[0];
        if (disk && (!ice || disk.distance < ice.distance)) return 'saturn';
      }
      if (ice) return 'ice';
    });
  }, [scene, camera, model]);
  useFrame(({ gl, size }) => {
    const aspect = size.width / size.height;
    // Reserve a little sky beyond the ~29 degree disk even on phones.
    // Only widen the flyover lens. Pinch and wheel still adjust it.
    const framing = Math.min(0.88, aspect * 1.23);
    Object.assign(camera, {
      aspect,
      zoom: scene.getObjectByName('Enceladus observation')
        ? 1
        : MathUtils.lerp(1, model.zoom * framing, model.blend),
    });
    camera.updateProjectionMatrix();
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(scene, camera);
  }, 10);
  return createPortal(
    <>
      <color attach="background" args={['#01030a']} />
      <Enceladus model={model} />
    </>,
    scene,
  );
}

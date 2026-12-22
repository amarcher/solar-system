import { useMemo, useRef, useEffect } from 'react';
import { useFrame, createPortal } from '@react-three/fiber';
import {
  Color,
  Group,
  Vector3,
  Vector2,
  Raycaster,
  Quaternion,
  PerspectiveCamera,
  Scene,
  MathUtils,
  DoubleSide,
  AdditiveBlending,
  ShaderMaterial,
  Mesh,
} from 'three';
import { Line } from '@react-three/drei';
import { earthNightMap } from '../../data/textureManifest';
import { usePlanetTexture, useRingTexture, useTexturePath } from '../../utils/textures';
import { ringFrame } from '../../data/ringBands';
import { RealisticStarField } from '../../components/scene/RealisticStarField';
import { MilkyWay } from '../../components/scene/CelestialLayers';
import { RingHorizon } from './RingHorizon';
import { lunarGradient } from './lunarTide';
import { Seasons } from './model';

const up = new Vector3(0, 1, 0);
const bodyVertex = `
 varying vec3 p,n,v;
 varying vec2 tex;
 void main(){
   tex=uv;p=position;n=normal;
   vec4 eye=modelViewMatrix*vec4(position,1.);
   v=vec3(dot(modelViewMatrix[0].xyz,-eye.xyz),dot(modelViewMatrix[1].xyz,-eye.xyz),dot(modelViewMatrix[2].xyz,-eye.xyz));
   gl_Position=projectionMatrix*eye;
 }`;
const surface = `
 varying vec3 p,n,v;
 varying vec2 tex;
 uniform vec3 sunDir,tint;
 uniform sampler2D globe,bands,lights,clouds;
 uniform bool earth,weather;
 uniform bool city,iceGiant,ringed;
 uniform float innerR,outerR,spin;
 uniform bool mapped;
 void main(){
   vec3 N=normalize(n);
   vec2 uvSpin=vec2(fract(tex.x+spin),tex.y);
   // Differentiate before wrapping longitude so the texture seam stays narrow.
   vec2 dx=dFdx(tex),dy=dFdy(tex);
   vec3 base=mapped?textureGrad(globe,uvSpin,dx,dy).rgb:tint;
   if(iceGiant){
     // Illustrative zonal contrast and a soft haze around the sunward pole.
     float cap=smoothstep(.54,.95,n.y*sunDir.y);
     float bands=.018*sin(62.*n.y)+.012*sin(109.*n.y);
     base=mix(base*vec3(.69,.96,1.1),vec3(.81,.92,.94),cap*.54)+bands;
   }
   float light=dot(N,sunDir);
   float limb=pow(1.-max(0.,dot(N,normalize(v))),3.4);
   float incidence=sqrt(max(0.,light)) * (.81+.19*light);
   float k=-p.y/(abs(sunDir.y)<.00001?.00001:sunDir.y);
   float band=(length(p+k*sunDir)-innerR)/max(.01,outerR-innerR);
   // Explicit gradients keep a narrow moving shadow filtered at grazing angles.
   vec2 bandUV=vec2(band,.5);
   vec2 dxBand=dFdx(bandUV),dyBand=dFdy(bandUV);
   if(innerR>0.&&k>0.&&band>0.&&band<1.){
     float density=textureGrad(bands,bandUV,dxBand,dyBand).a;
     float opacity=ringed ? 1.-pow(max(0.,1.-density),1./max(.21,abs(sunDir.y))) : density;
     incidence*=1.-.84*opacity*smoothstep(.0,.007,abs(sunDir.y));
   }
   vec3 rgb=base*(vec3(.027,.046,.078)+1.32*incidence)+tint*limb*(.075+.64*incidence);
   float cover=0.;
   if(earth){
     // Composite the cloud coverage in the same lighting as the ground so
     // the moving bands also cross the bright tops of the cloud decks.
     if(weather)cover=smoothstep(.06,.94,sqrt(textureGrad(clouds,uvSpin,dx,dy).r));
     float water=smoothstep(.012,.09,base.b-max(base.r,base.g));
     float glint=pow(max(0.,dot(reflect(-sunDir,N),normalize(v))),82.);
     rgb+=vec3(.58,.61,.66)*glint*water*incidence;
     rgb=mix(rgb,vec3(.011,.017,.035)+vec3(.77,.83,.92)*incidence,.82*cover);
     rgb+=vec3(.08,.24,.52)*limb*(.14+smoothstep(-.18,.21,light));
   }
   if(city){
     float intensity=textureGrad(lights,uvSpin,dx,dy).r;
     rgb+=vec3(1.,.54,.19)*1.7*sqrt(intensity)*(1.-.58*cover)*(1.-smoothstep(-.23,.01,light));
   }
   gl_FragColor=vec4(rgb,1.);
   #include <colorspace_fragment>
 }`;
const ice = `
 varying vec3 p;
 uniform vec3 sunDir;
 uniform sampler2D bands;
 uniform float innerR,outerR,gain;
 uniform bool ringed;
 void main(){
   float radius=length(p);
   vec4 ice=texture2D(bands,vec2((radius-innerR)/(outerR-innerR),.5));
   vec3 q=vec3(p.x,0.,p.y);
   float dist=length(q+max(0.,-dot(q,sunDir))*sunDir);
   float edge=max(.015,fwidth(dist)*.65);
   float shade=smoothstep(1.-edge,1.+edge,dist);
   vec3 rgb=ice.rgb*(.26+shade*(.4+sqrt(abs(sunDir.y))));
   if(ringed){
     vec3 pearl=mix(ice.rgb,vec3(dot(ice.rgb,vec3(.3,.59,.11))),.6);
     rgb=pearl*(.14+shade*(.53+1.26*sqrt(abs(sunDir.y))));
     rgb+=vec3(.018,.052,.1)/max(1.,radius*radius);
   }
   if(gain>2.)rgb=mix(rgb,vec3(.60,.81,.98),.26*shade);
   gl_FragColor=vec4(rgb,min(1.,ice.a*gain));
   #include <colorspace_fragment>
 }`;
// Only the comparison changes the display pole. The ephemeris stays
// intact, including the slight departures from a fixed orbital plane.
function Globe({ model, press }: Props) {
  // Borrow Saturn's band radii in units of the host planet's radius.
  // Never add a ring system to Earth in the shared planetary catalogue.
  const pattern = model.ringed ? 'saturn' : model.world;
  const map = usePlanetTexture(model.world),
    bands = useRingTexture(pattern);
  const frame = ringFrame(pattern);
  const clouds = useTexturePath(model.world === 'earth' ? '/textures/2k/earth_clouds.jpg' : '');
  const lights = useTexturePath(model.world === 'earth' ? earthNightMap.variants[0].path : '');
  const globe = useRef<Group>(null),
    surfaceRef = useRef<ShaderMaterial>(null),
    ringRef = useRef<ShaderMaterial>(null);
  const params = useMemo(
    () => ({
      globe: { value: map },
      mapped: { value: !!map },
      earth: { value: model.world === 'earth' },
      weather: { value: !!clouds },
      clouds: { value: clouds },
      city: { value: !!lights },
      lights: { value: lights },
      ringed: { value: model.ringed },
      iceGiant: { value: model.world === 'uranus' },
      sunDir: { value: new Vector3() },
      bands: { value: bands ?? null },
      innerR: { value: frame ? frame.inner / frame.radius : 0 },
      outerR: { value: frame ? frame.outer / frame.radius : 0 },
      gain: { value: model.world === 'uranus' ? 32 : model.ringed ? 1.55 : 1.2 },
      spin: { value: 0 },
      tint: { value: new Color(model.world === 'saturn' ? '#ffca87' : '#72cef9') },
    }),
    [map, bands, frame, model.world, model.ringed, lights, clouds],
  );
  const inv = useMemo(() => new Quaternion(), []);
  const reference = useRef<Group>(null);
  const mix = useRef(Number(model.upright));
  const target = useMemo(() => new Quaternion(), []);
  const normal = useMemo(() => new Vector3(), []);
  useFrame((_, dt) => {
    if (!globe.current || !model.data) return;
    const { pole } = model.frame;
    const sunlight = model.frame.sunlight.clone();
    const axis = globe.current.quaternion.setFromUnitVectors(up, pole);
    if (reference.current) reference.current.quaternion.copy(axis);
    const delta = model.reduced ? 1 : Math.min(0.08, dt) / 0.72;
    mix.current = MathUtils.clamp(mix.current + (model.upright ? delta : -delta), 0, 1);
    if (mix.current > 0) {
      // Project the orbit normal perpendicular to the instantaneous radius.
      // Geographic north stays north. Uranus retains its retrograde spin.
      normal.copy(model.data.orbit.normal).projectOnPlane(sunlight).normalize();
      target.setFromUnitVectors(up, normal);
      axis.slerp(target, MathUtils.smoothstep(mix.current, 0, 1));
    }
    sunlight.applyQuaternion(inv.copy(globe.current.quaternion).invert());
    if (surfaceRef.current) {
      surfaceRef.current.uniforms.sunDir.value.copy(sunlight);
      surfaceRef.current.uniforms.spin.value = model.fraction * (model.world === 'uranus' ? 3 : -3);
    }
    ringRef.current?.uniforms.sunDir.value.copy(sunlight);
  });
  return (
    <>
      {model.upright && (
        <group ref={reference} name="Natural pole reference">
          <Line
            points={[
              [0, 1.01, 0],
              [0, 1.48, 0],
            ]}
            color="#addbff"
            lineWidth={2}
            dashed
            dashSize={0.065}
            gapSize={0.045}
            transparent
            opacity={0.88}
          />
          <mesh position-y={1.48}>
            <sphereGeometry args={[0.039, 16, 12]} />
            <meshBasicMaterial color="#addbff" toneMapped={false} />
          </mesh>
        </group>
      )}
      <group ref={globe} name="Seasonal axis">
        <mesh name="Seasonal planet">
          <sphereGeometry args={[1, 96, 64]} />
          <shaderMaterial
            key={[model.world, map?.uuid, lights?.uuid, clouds?.uuid, bands?.uuid].join('/')}
            ref={surfaceRef}
            vertexShader={bodyVertex}
            fragmentShader={surface}
            uniforms={params}
          />
        </mesh>
        {bands && (
          <mesh name="Seasonal rings" rotation-x={Math.PI / 2}>
            <ringGeometry args={[params.innerR.value, params.outerR.value, 256]} />
            <shaderMaterial
              key={bands.uuid}
              ref={ringRef}
              vertexShader={bodyVertex}
              fragmentShader={ice}
              side={DoubleSide}
              transparent
              depthWrite={false}
              uniforms={params}
            />
          </mesh>
        )}
        <Line
          points={[
            [0, -1.42, 0],
            [0, 1.48, 0],
          ]}
          color="#daeaff"
          transparent
          opacity={0.7}
          lineWidth={1.6}
        />
        <mesh position-y={1.48}>
          <Target index={6} radius={0.19} press={press} />
          <sphereGeometry args={[0.054, 16, 12]} />
          <meshBasicMaterial color="#ffbf5b" toneMapped={false} />
        </mesh>
      </group>
    </>
  );
}
type Props = { model: Seasons; press?: (index: number) => void };
function Target({ index, press, radius }: { index: number; press?: Props['press']; radius: number }) {
  return (
    <mesh
      userData={{ season: index }}
      name={'Season target ' + index}
      onPointerDown={
        press
          ? (event) => {
              event.stopPropagation();
              press(index);
            }
          : undefined
      }
    >
      <sphereGeometry args={[radius, 24, 16]} />
      <meshBasicMaterial visible={false} />
    </mesh>
  );
}
const meanGap = 1.24;
function LunarTide({ model, press }: Props) {
  const earth = usePlanetTexture('earth');
  const moon = usePlanetTexture('moon');
  const clouds = useTexturePath('/textures/2k/earth_clouds.jpg');
  const lights = useTexturePath(earthNightMap.variants[0].path);
  const pose = useRef<Group>(null);
  const satellite = useRef<Group>(null);
  const tide = useRef<Mesh>(null);
  const globe = useRef<ShaderMaterial>(null);
  const radius = 0.358;
  const layout = useRef<Group>(null);
  const guide = useRef<Group>(null);
  const shown = useRef(model.lunar!);
  const maps = useMemo(() => {
    const uniforms = (map: typeof earth, home: boolean) => ({
      globe: { value: map },
      mapped: { value: !!map },
      earth: { value: home },
      weather: { value: home && !!clouds },
      clouds: { value: home ? clouds : null },
      city: { value: home && !!lights },
      lights: { value: home ? lights : null },
      ringed: { value: false },
      iceGiant: { value: false },
      bands: { value: null },
      innerR: { value: 0 },
      outerR: { value: 0 },
      spin: { value: 0 },
      tint: { value: new Color(home ? '#72cef9' : '#bab7ad') },
      sunDir: { value: new Vector3(-0.72, 0.45, 0.53).normalize() },
    });
    return [uniforms(earth, true), uniforms(moon, false)];
  }, [earth, moon, clouds, lights]);
  useFrame(({ gl, size }, dt) => {
    if (!model.lunar || !pose.current || !satellite.current || !tide.current || !globe.current) return;
    model.advance(dt);
    shown.current =
      model.reduced || model.draggingMoon ? model.lunar : MathUtils.damp(shown.current, model.lunar, 12, dt);
    const strength = lunarGradient(shown.current);
    // Bodies are enlarged relative to their separation. The long axis of
    // the overlay grows linearly with the gradient. Earth stays spherical.
    tide.current.scale.set(1.006 + 0.043 * strength, 1.006, 1.006);
    satellite.current.position.x = (meanGap * shown.current) / 100;
    if (guide.current) {
      guide.current.position.x = radius * tide.current.scale.x;
      guide.current.scale.x = meanGap * 1.5 - guide.current.position.x;
    }
    globe.current.uniforms.spin.value = -0.44 - model.fraction * 2;
    pose.current.rotation.set(model.pitch, model.target, 0);
    const aspect = size.width / size.height;
    const vertical = !gl.xr.isPresenting && aspect < 0.82;
    if (layout.current) layout.current.rotation.z = vertical ? Math.PI / 2 : 0;
    const fit = vertical ? Math.min(2.25, 0.78 / aspect) : Math.max(1, aspect * 0.76);
    pose.current.scale.setScalar(
      gl.xr.isPresenting ? Math.min(1.4, model.zoom) : Math.min(2.15, fit) * model.zoom,
    );
  });
  return (
    <group ref={pose} name="Lunar tide">
      <group ref={layout}>
        <group position-x={-0.52}>
          <group scale={radius}>
            <Target index={8} radius={1} press={press} />
            <mesh name="Tide Earth">
              <sphereGeometry args={[1, 128, 80]} />
              <shaderMaterial
                ref={globe}
                key={[earth?.uuid, clouds?.uuid, lights?.uuid].join('/')}
                uniforms={maps[0]}
                vertexShader={bodyVertex}
                fragmentShader={surface}
              />
            </mesh>
            <mesh name="Lunar tidal envelope" ref={tide}>
              <sphereGeometry args={[1, 128, 80]} />
              <shaderMaterial
                transparent
                depthWrite={false}
                blending={AdditiveBlending}
                vertexShader={`varying float rim;
                void main(){
                  vec4 eye=modelViewMatrix*vec4(position,1.);
                  rim=1.-max(0.,dot(normalize(normalMatrix*normal),normalize(-eye.xyz)));
                  gl_Position=projectionMatrix*eye;
                }`}
                fragmentShader={`varying float rim;
                void main(){
                  gl_FragColor=vec4(mix(vec3(.01,.24,.65),vec3(.31,.95,1.),pow(rim,4.)),.78*rim*rim);
                  #include <colorspace_fragment>
                }`}
              />
            </mesh>
          </group>
          <group ref={guide}>
            <Line
              points={[
                [0, 0, 0],
                [1, 0, 0],
              ]}
              dashed
              dashSize={0.015}
              gapSize={0.015}
              color="#ffdd99"
              transparent
              opacity={0.52}
              lineWidth={1.2}
            />
          </group>
          {[0.5, 1, 1.5].map((d, i) => (
            <group key={d} position-x={meanGap * d}>
              <Target index={9 + i} radius={0.078} press={press} />
              <mesh>
                <sphereGeometry args={[0.011, 16, 12]} />
                <meshBasicMaterial color="#ffe2a1" toneMapped={false} />
              </mesh>
              <mesh>
                <ringGeometry args={[0.024, 0.027, 40]} />
                <meshBasicMaterial
                  color="#ffda91"
                  toneMapped={false}
                  transparent
                  opacity={0.8}
                  side={DoubleSide}
                />
              </mesh>
            </group>
          ))}
          <group ref={satellite} name="Tide Moon">
            <Target index={7} radius={0.134} press={press} />
            <mesh>
              <sphereGeometry args={[radius * 0.273, 96, 64]} />
              <shaderMaterial
                key={moon?.uuid}
                uniforms={maps[1]}
                vertexShader={bodyVertex}
                fragmentShader={surface}
              />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
function Year({ model, press }: Props) {
  const data = model.data!;
  const sunMap = usePlanetTexture('sun', { maxWidth: 1024 });
  const { orbit, dates } = data;
  const pose = useRef<Group>(null),
    system = useRef<Group>(null),
    planet = useRef<Group>(null);
  const halo = useRef<Mesh>(null);
  const follow = useRef(model.close ? 1 : 0);
  const points = useMemo(() => orbit.points.map((p) => p.clone().divideScalar(orbit.radius)), [orbit]);
  const angle = useMemo(() => {
    const flatten = new Quaternion().setFromUnitVectors(orbit.normal, up);
    const start = dates[0].position.clone().applyQuaternion(flatten);
    return new Quaternion().setFromAxisAngle(up, Math.atan2(start.z, start.x)).multiply(flatten);
  }, [orbit, dates]);
  const facing = useMemo(() => new Quaternion(), []);
  useFrame(({ camera, gl }, dt) => {
    if (!pose.current || !system.current || !planet.current) return;
    model.advance(dt);
    const p = model.frame.position.clone().divideScalar(orbit.radius);
    follow.current = model.reduced
      ? Number(model.close)
      : MathUtils.damp(follow.current, model.close ? 1 : 0, 5, dt);
    pose.current.rotation.set(model.pitch, model.target, 0, 'XYZ');
    system.current.quaternion.copy(angle);
    system.current.position.copy(p).applyQuaternion(angle).multiplyScalar(-follow.current);
    // Keep the enlarged Sun outside the visitor's head even when the
    // tilted orbit comes around to the near side in follow mode.
    const scale = model.zoom * (1 + follow.current * 1.55);
    pose.current.scale.setScalar(gl.xr.isPresenting ? Math.min(1.75, scale) : Math.min(3.35, scale));
    planet.current.scale.setScalar(
      (model.world === 'earth' ? 0.236 : 0.17) * (gl.xr.isPresenting ? scale / Math.min(1.75, scale) : 1),
    );
    planet.current.position.copy(p);
    if (halo.current) {
      const h = halo.current;
      h.parent!.getWorldQuaternion(facing).invert();
      h.quaternion.copy(facing);
      if (gl.xr.isPresenting) h.quaternion.multiply(camera.quaternion);
    }
  }, -1);
  return (
    <group ref={pose} name="Seasons">
      <group ref={system}>
        <Line points={points} color="#99caff" transparent opacity={0.43} lineWidth={1.45} />
        {dates.slice(0, 4).map(({ time, position }, index) => (
          <mesh key={time} position={position.clone().divideScalar(orbit.radius)}>
            <Target index={index} radius={0.077} press={press} />
            <sphereGeometry args={[0.016, 16, 12]} />
            <meshBasicMaterial toneMapped={false} color="#ffdfad" />
          </mesh>
        ))}
        <Target index={5} radius={0.11} press={press} />
        <mesh name="Seasonal Sun">
          <sphereGeometry args={[0.105, 64, 32]} />
          <shaderMaterial
            key={sunMap?.uuid ?? 'fallback'}
            uniforms={{ photo: { value: sunMap }, mapped: { value: !!sunMap } }}
            vertexShader={bodyVertex}
            fragmentShader={`varying vec3 n,v;varying vec2 tex; uniform bool mapped;uniform sampler2D photo;
             void main(){
               float g=mapped?texture2D(photo,tex).g:.4;
               float mu=max(0.,dot(normalize(n),normalize(v)));
               vec3 color=mix(vec3(1.,.32,.035),vec3(1.,.93,.63),clamp(.62*sqrt(mu)+.76*g,0.,1.));
               gl_FragColor=vec4(color,1.);
               #include <colorspace_fragment>
             }`}
          />
        </mesh>
        <mesh ref={halo}>
          <planeGeometry args={[1.65, 1.65]} />
          <shaderMaterial
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            vertexShader="varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
            fragmentShader={`
     varying vec2 v;
     void main(){float d=max(0.,length(v)-.0636);gl_FragColor=vec4(1.,.54,.13,(.70*exp(-45.*d)+.26*exp(-11.*d))*smoothstep(.049,.064,length(v)));
     #include <colorspace_fragment>
     }`}
          />
        </mesh>
        <group ref={planet} scale={model.world === 'earth' ? 0.244 : 0.172} name="Seasonal position">
          <Target index={4} radius={1.04} press={press} />
          <Globe key={model.world} model={model} press={press} />
        </group>
      </group>
    </group>
  );
}
export function SeasonModel({ model, press, room = false }: Props & { room?: boolean }) {
  useEffect(() => {
    if (!model.data) void model.start();
  }, [model]);
  if (model.data && model.lunar) return <LunarTide model={model} press={press} />;
  if (model.data && model.coast !== undefined) return <RingHorizon model={model} xr={!!press} room={room} />;
  return model.data ? <Year model={model} press={press} /> : null;
}
function frameCamera(camera: PerspectiveCamera, aspect: number) {
  camera.fov = 35;
  camera.aspect = aspect;
  camera.position.z = 4.55;
  camera.zoom = Math.min(1.18, aspect * 0.93);
  camera.updateProjectionMatrix();
}
function coastCamera(camera: PerspectiveCamera, aspect: number, zoom: number) {
  camera.position.set(0, 0, 0);
  camera.aspect = aspect;
  camera.zoom = zoom;
  camera.fov = aspect < 1 ? 92 : 74;
  camera.updateProjectionMatrix();
}
export function SeasonLayer({ model }: { model: Seasons }) {
  const scene = useMemo(() => new Scene(), []);
  const camera = useMemo(() => new PerspectiveCamera(35, 1, 0.05, 2000), []);
  useEffect(() => {
    const ray = new Raycaster();
    const lunarPoint = (x: number, y: number) => {
      const parent = scene.getObjectByName('Tide Moon')?.parent;
      if (!parent) return;
      ray.setFromCamera(new Vector2(x, y), camera);
      const start = parent.localToWorld(new Vector3());
      const end = parent.localToWorld(new Vector3(meanGap, 0, 0));
      if (Math.abs(ray.ray.direction.dot(end.clone().sub(start).normalize())) > 0.98) return;
      const point = new Vector3();
      ray.ray.distanceSqToSegment(start, end.clone().lerp(start, -1), undefined, point);
      return (100 * point.distanceTo(start)) / end.distanceTo(start);
    };
    return model.bindPicker((x, y) => {
      ray.setFromCamera(new Vector2(x, y), camera);
      const hits = ray.intersectObjects(scene.children, true);
      return hits.find((h) => h.object.userData.season !== undefined)?.object.userData.season;
    }, lunarPoint);
  }, [camera, model, scene]);
  useFrame(({ gl, size }) => {
    if (model.coast !== undefined) {
      coastCamera(camera, size.width / size.height, model.zoom);
    } else {
      frameCamera(camera, size.width / size.height);
    }
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(scene, camera);
  }, 10);
  return createPortal(
    <>
      <color attach="background" args={['#01040c']} />
      {model.coast === undefined && (
        <>
          <MilkyWay opacity={0.19} />
          <RealisticStarField sizeScale={0.9} />
        </>
      )}
      <SeasonModel model={model} />
    </>,
    scene,
  );
}

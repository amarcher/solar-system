import { useMemo, useRef, useEffect } from 'react';
import { useFrame, createPortal } from '@react-three/fiber';
import {
  Color,
  Group,
  Vector3,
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
import { usePlanetTexture, useRingTexture } from '../../utils/textures';
import { ringFrame } from '../../data/ringBands';
import { RealisticStarField } from '../../components/scene/RealisticStarField';
import { MilkyWay } from '../../components/scene/CelestialLayers';
import { Seasons } from './model';
import { geometry } from './orbit';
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
 uniform sampler2D globe,bands;
 uniform float innerR,outerR,spin;
 uniform bool mapped;
 void main(){
   vec3 N=normalize(n);
   vec3 base=mapped?texture2D(globe,vec2(fract(tex.x+spin),tex.y)).rgb:tint;
   float light=dot(N,sunDir);
   float limb=pow(1.-max(0.,dot(N,normalize(v))),3.4);
   float incidence=sqrt(max(0.,light));
   float k=-p.y/(abs(sunDir.y)<.00001?.00001:sunDir.y);
   float band=(length(p+k*sunDir)-innerR)/max(.01,outerR-innerR);
   if(innerR>0.&&k>0.&&band>0.&&band<1.)incidence*=1.-.84*texture2D(bands,vec2(band,.5)).a;
   vec3 rgb=base*(vec3(.044,.062,.09)+1.38*incidence)+tint*limb*(.08+.5*incidence);
   gl_FragColor=vec4(rgb,1.);
   #include <colorspace_fragment>
 }`;
const ice = `
 varying vec3 p;
 uniform vec3 sunDir;
 uniform sampler2D bands;
 uniform float innerR,outerR,gain;
 void main(){
   float radius=length(p);
   vec4 ice=texture2D(bands,vec2((radius-innerR)/(outerR-innerR),.5));
   vec3 q=vec3(p.x,0.,p.y);
   float dist=length(q+max(0.,-dot(q,sunDir))*sunDir);
   float edge=max(.015,fwidth(dist)*.65);
   float shade=smoothstep(1.-edge,1.+edge,dist);
   vec3 rgb=ice.rgb*(.26+shade*(.4+sqrt(abs(sunDir.y))));
   gl_FragColor=vec4(rgb,min(1.,ice.a*gain));
   #include <colorspace_fragment>
 }`;
function Globe({ model }: { model: Seasons }) {
  const map = usePlanetTexture(model.world),
    bands = useRingTexture(model.world);
  const frame = ringFrame(model.world);
  const globe = useRef<Group>(null),
    surfaceRef = useRef<ShaderMaterial>(null),
    ringRef = useRef<ShaderMaterial>(null);
  const params = useMemo(
    () => ({
      globe: { value: map },
      mapped: { value: !!map },
      sunDir: { value: new Vector3() },
      bands: { value: bands ?? null },
      innerR: { value: frame ? frame.inner / frame.radius : 0 },
      outerR: { value: frame ? frame.outer / frame.radius : 0 },
      gain: { value: model.world === 'uranus' ? 16 : 1.15 },
      spin: { value: 0 },
      tint: { value: new Color(model.world === 'saturn' ? '#ffca87' : '#72cef9') },
    }),
    [map, bands, frame, model.world],
  );
  const inv = useMemo(() => new Quaternion(), []);
  useFrame(() => {
    if (!globe.current || !model.data) return;
    const { pole, sunlight } = geometry(model.world, model.time);
    globe.current.quaternion.setFromUnitVectors(up, pole);
    sunlight.applyQuaternion(inv.copy(globe.current.quaternion).invert());
    if (surfaceRef.current) {
      surfaceRef.current.uniforms.sunDir.value.copy(sunlight);
      surfaceRef.current.uniforms.spin.value = model.fraction * (model.world === 'uranus' ? 3 : -3);
    }
    ringRef.current?.uniforms.sunDir.value.copy(sunlight);
  });
  return (
    <group ref={globe} name="Seasonal axis">
      <mesh name="Seasonal planet">
        <sphereGeometry args={[1, 96, 64]} />
        <shaderMaterial
          key={map?.uuid ?? model.world}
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
        <sphereGeometry args={[0.054, 16, 12]} />
        <meshBasicMaterial color="#ffbf5b" toneMapped={false} />
      </mesh>
    </group>
  );
}
function Year({ model }: { model: Seasons }) {
  const data = model.data!;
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
    const p = geometry(model.world, model.time).position.divideScalar(orbit.radius);
    follow.current = MathUtils.damp(follow.current, model.close ? 1 : 0, 5, dt);
    pose.current.rotation.set(model.pitch, model.target, 0, 'XYZ');
    system.current.quaternion.copy(angle);
    system.current.position.copy(p).applyQuaternion(angle).multiplyScalar(-follow.current);
    pose.current.scale.setScalar(model.zoom * (1 + follow.current * 1.6));
    planet.current.position.copy(p);
    if (halo.current) {
      const h = halo.current;
      h.parent!.getWorldQuaternion(facing).invert();
      h.quaternion.copy(facing);
      if (gl.xr.isPresenting) h.quaternion.multiply(camera.quaternion);
    }
  });
  return (
    <group ref={pose} name="Seasons">
      <group ref={system}>
        <Line points={points} color="#99caff" transparent opacity={0.43} lineWidth={1.45} />
        {dates.slice(0, 4).map(({ time, position }) => (
          <mesh key={time} position={position.clone().divideScalar(orbit.radius)}>
            <sphereGeometry args={[0.014, 16, 12]} />
            <meshBasicMaterial toneMapped={false} color="#ffdfad" />
          </mesh>
        ))}
        <mesh name="Seasonal Sun">
          <sphereGeometry args={[0.105, 64, 32]} />
          <meshBasicMaterial toneMapped={false} color="#ffefc9" />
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
     void main(){float d=max(0.,length(v)-.0636);gl_FragColor=vec4(1.,.54,.13,.62*exp(-45.*d)+.24*exp(-11.*d));
     #include <colorspace_fragment>
     }`}
          />
        </mesh>
        <group ref={planet} scale={model.world === 'earth' ? 0.244 : 0.172} name="Seasonal position">
          <Globe model={model} />
        </group>
      </group>
    </group>
  );
}
export function SeasonModel({ model }: { model: Seasons }) {
  useEffect(() => {
    if (!model.data) void model.start();
  }, [model]);
  return model.data ? <Year model={model} /> : null;
}
export function SeasonLayer({ model }: { model: Seasons }) {
  const scene = useMemo(() => new Scene(), []);
  const camera = useMemo(() => new PerspectiveCamera(35, 1, 0.05, 2000), []);
  useFrame(({ gl, size }) => {
    camera.aspect = size.width / size.height;
    camera.position.z = 4.55;
    camera.zoom = Math.min(1.3, camera.aspect * 0.91);
    camera.updateProjectionMatrix();
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(scene, camera);
  }, 10);
  return createPortal(
    <>
      <color attach="background" args={['#01040c']} />
      <MilkyWay opacity={0.38} />
      <RealisticStarField sizeScale={0.9} />
      <SeasonModel model={model} />
    </>,
    scene,
  );
}

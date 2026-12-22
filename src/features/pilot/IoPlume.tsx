import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  type Mesh,
  type ShaderMaterial,
  AdditiveBlending,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Float32BufferAttribute,
  Quaternion,
  Vector3,
} from 'three';
import { groundHeight, toSite } from './relief';
import { PlumePaths } from './PlumePaths';
import { eruption, ioPlainsSite, ioVent } from './ioEruption';

function grains() {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const seeds = new Float32Array(20000 * 4);
  let seed = 173;
  for (let i = 0; i < seeds.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    seeds[i] = seed / 4294967296;
  }
  geometry.setAttribute('grain', new InstancedBufferAttribute(seeds, 4));
  return geometry;
}

const vertexShader = /* glsl */ `
 attribute vec4 grain;
 uniform float cycles, apex, spread, density;
 varying vec2 offset;
 varying vec3 tint;
 void main(){
  float angle=6.2831853*grain.x;
  float speed=.99-.27*pow(grain.y,4.)+.018*sin(angle*7.);
  float age=fract(grain.z+cycles/speed);
  float lateral=spread*(.27+.73*sqrt(grain.w))*(1.+.08*sin(13.*angle));
  // t = age * 2v/g. Both distances are fractions of Io's radius.
  float h=4.*apex*speed*speed*age*(1.-age);
  float r=4.*apex*speed*age*lateral;
  vec3 pos=vec3(cos(angle)*r,h,sin(angle)*r);
  vec4 eye=modelViewMatrix*vec4(pos,1.);
  float scale=length(modelViewMatrix[0].xyz);
  float distanceToEye=length(eye.xyz)/scale;
  if(distanceToEye>.45 || distanceToEye<.001){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float fine=fract(grain.y*131.);
  float size=mix(.00045,.0032,fine*fine)*(.45+smoothstep(0.,.4,age));
  offset=position.xy;
  eye.xy+=offset*min(size*scale,.09*abs(eye.z));
  gl_Position=projectionMatrix*eye;
  float fade=smoothstep(.001,.01,distanceToEye)*(1.-smoothstep(.22,.45,distanceToEye));
  float flow=.74+.26*sin(56.*(age*speed-cycles)+2.*sin(angle*5.));
  float light=flow*fade*density*(1.-smoothstep(.64,1.,age))*smoothstep(0.,.022,age);
  tint=mix(vec3(1.,.37,.096),vec3(.55,.7,1.),smoothstep(.045,.24,age))*light;
 }
`;
const fragmentShader = /* glsl */ `
 varying vec2 offset;
 varying vec3 tint;
 void main(){
  float k=max(0.,1.-dot(offset,offset));
  gl_FragColor=vec4(tint,k*k*k);
 }
`;

export function IoPlume({ radius, paused, paths }: { radius: number; paused: boolean; paths?: boolean }) {
  const plume = useMemo(() => {
    const vent = ioVent();
    const height = groundHeight(toSite(vent, new Vector3()), 'io');
    const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vent);
    const right = vent.clone().cross(ioPlainsSite()).applyQuaternion(rotation.clone().invert());
    return {
      rotation,
      yaw: Math.atan2(-right.z, right.x),
      base: vent.multiplyScalar(1 + height - 0.0002),
      geometry: grains(),
      uniforms: {
        cycles: { value: 0 },
        apex: { value: eruption.apex },
        spread: { value: eruption.spread },
        density: { value: 0 },
      },
    };
  }, []);
  const mesh = useRef<Mesh<InstancedBufferGeometry, ShaderMaterial>>(null);
  useFrame(({ gl }, dt) => {
    if (!mesh.current) return;
    const { geometry, material } = mesh.current;
    const count = gl.xr.isPresenting ? 8000 : 20000;
    geometry.instanceCount = count;
    material.uniforms.density.value = 410 / count;
    if (!paused) material.uniforms.cycles.value += (Math.min(dt, 0.1) * 60) / eruption.flight;
  });
  const base = plume.base.clone().multiplyScalar(radius);
  return (
    <mesh
      ref={mesh}
      scale={radius}
      geometry={plume.geometry}
      position={base}
      quaternion={plume.rotation}
      userData={{ destination: { kind: 'moon', id: 'io', name: 'Io' } }}
      frustumCulled={false}
      renderOrder={5}
      raycast={() => {}}
    >
      <shaderMaterial
        uniforms={plume.uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
      {paths && <PlumePaths paused={paused} yaw={plume.yaw} />}
    </mesh>
  );
}

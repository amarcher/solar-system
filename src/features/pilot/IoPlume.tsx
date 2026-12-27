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
import { eruption, fountainSeeds, grainCount, stereoGrainCount, ioPlainsSite, ioVent } from './ioEruption';

function grains() {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const seeds = fountainSeeds();
  geometry.setAttribute('grain', new InstancedBufferAttribute(seeds, 4));
  return geometry;
}

const vertexShader = /* glsl */ `
 attribute vec4 grain;
 uniform float cycles, apex, spread, density;
 varying vec2 offset;
 varying vec3 tint;
 void main(){
  float angle=grain.x;
  // Share the launch speed between vertical and horizontal motion.
  float lateral=spread*grain.w;
  float speed=sqrt(grain.y*grain.y-lateral*lateral);
  float age=fract(grain.z+cycles/speed);
  // t = age * 2v/g. Both distances are fractions of Io's radius.
  float h=4.*apex*speed*speed*age*(1.-age);
  float r=4.*apex*speed*age*lateral;
  vec2 direction=vec2(cos(angle),sin(angle));
  vec3 pos=vec3(direction.x*r,h,direction.y*r);
  vec4 eye=modelViewMatrix*vec4(pos,1.);
  float scale=length(modelViewMatrix[0].xyz);
  float distanceToEye=length(eye.xyz)/scale;
  if(distanceToEye>.45 || distanceToEye<.001){ gl_Position=vec4(2.,2.,2.,1.); return; }
  // Stretch the light kernel along the projected velocity. A grain
  // slows vertically near its apex but keeps moving out from the vent.
  vec3 velocity=vec3(direction.x*lateral,speed*(1.-2.*age),direction.y*lateral);
  vec3 v=mat3(modelViewMatrix)*velocity/scale;
  vec2 axis=v.xy+v.z*eye.xy/max(.001*scale,-eye.z);
  float len=length(axis);
  axis=len>.0001 ? axis/len : vec2(1.,0.);
  float width=mix(.00060,.00180,smoothstep(.04,.6,age));
  vec2 size=vec2(width+.0040*len,width);
  offset=position.xy;
  eye.xy+=mat2(axis,vec2(-axis.y,axis.x))*(offset*min(size*scale,vec2(.09*abs(eye.z))));
  gl_Position=projectionMatrix*eye;
  float fade=smoothstep(.001,.01,distanceToEye)*(1.-smoothstep(.22,.45,distanceToEye));
  float emission=age*speed-cycles;
  float flow=.66+.23*sin(24.*emission+4.*sin(angle*3.))+.11*sin(56.*emission+angle*7.);
  float light=flow*fade*density*(1.-smoothstep(.67,.99,age))*smoothstep(.0,.05,age);
  tint=mix(vec3(1.,.28,.052),vec3(.51,.70,1.),smoothstep(.025,.16,age))*light;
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
    const count = gl.xr.isPresenting ? stereoGrainCount : grainCount;
    geometry.instanceCount = count;
    material.uniforms.density.value = 397 / count;
    if (!paused) material.uniforms.cycles.value += (Math.min(dt, 0.1) * 60) / eruption.flight;
  });
  const base = plume.base.clone().multiplyScalar(radius);
  return (
    <mesh
      ref={mesh}
      name="Io volcanic fountain"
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

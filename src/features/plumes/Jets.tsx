import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  FloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  RGBAFormat,
  ShaderMaterial,
  Vector3,
  Line,
  LineBasicMaterial,
} from 'three';
import { sources, trajectory, tests, launches, sample } from './flight';
import type { Plumes } from './model';

// Integrate once and share flight profiles across the cloud. Each grain
// interpolates two adjacent positions on its own arc in the vertex shader.
function jets() {
  const samples = 192,
    rows = 64,
    data = new Float32Array(samples * rows * 4);
  const times: number[] = [];
  for (let j = 0; j < rows; j++) {
    const shot = trajectory(78 + (j % 16) * 17, 0.035 + 0.087 * Math.floor(j / 16));
    times.push(shot.seconds);
    for (let i = 0; i < samples; i++) {
      const p = sample(shot.points, (shot.seconds * i) / (samples - 1), new Vector3());
      data.set([p.x, p.y, 0, 1], (j * samples + i) * 4);
    }
  }
  const table = new DataTexture(data, samples, rows, RGBAFormat, FloatType);
  table.needsUpdate = true;
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const origins: number[] = [],
    tangents: number[] = [],
    phase: number[] = [],
    style: number[] = [];
  let seed = 4193;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (const [index, n] of sources.entries()) {
    const a = new Vector3(1, 0, 0).cross(n).normalize(),
      b = a.clone().cross(n);
    const intensity = 0.18 + 0.82 * random() ** 2;
    const aim = random() * 6.283;
    for (let i = 0; i < 340; i++) {
      const fine = i >= 26;
      const az = aim + (random() - 0.5) * (fine ? 6.28 : 1.4);
      const v = a.clone().multiplyScalar(Math.cos(az)).addScaledVector(b, Math.sin(az));
      const row = Math.floor(random() * 16) + 16 * Math.floor(4 * random() ** 2);
      origins.push(...n.toArray());
      tangents.push(...v.toArray());
      phase.push((row + 0.5) / rows, random(), 180 / times[row], random());
      style.push(fine ? 1 : 0, intensity, index);
    }
  }
  g.instanceCount = phase.length / 4;
  g.setAttribute('origin', new InstancedBufferAttribute(new Float32Array(origins), 3));
  g.setAttribute('tangentDir', new InstancedBufferAttribute(new Float32Array(tangents), 3));
  g.setAttribute('flight', new InstancedBufferAttribute(new Float32Array(phase), 4));
  g.setAttribute('styleData', new InstancedBufferAttribute(new Float32Array(style), 3));
  return { g, table };
}
const vertex = `
attribute vec3 origin,tangentDir,styleData;
attribute vec4 flight;
uniform float elapsed;
uniform sampler2D table;
varying vec2 quad;
varying vec3 light;
void main(){
 float t=fract(flight.y+elapsed*flight.z);
 float k=t*191.;
 vec2 st=vec2((floor(k)+.5)/192.,flight.x);
 vec2 d=mix(texture2D(table,st).xy,texture2D(table,st+vec2(1./192.,0.)).xy,fract(k));
 vec3 p=origin*d.y+tangentDir*d.x;
 float h=max(0.,length(p)-1.);
 vec4 eye=modelViewMatrix*vec4(p,1.);
 float unit=length(modelViewMatrix[0].xyz);
 float dist=-eye.z/unit;
 float fine=styleData.x;
 float width=mix(.004+.076*min(1.,h),.000065+.00036*flight.w, fine);
 width*=.48+.8*flight.w;
 width=max(width,dist*.0014*fine);
 float alpha=styleData.y*mix(.024,.52,fine)*(.42+flight.w);
 alpha*=smoothstep(0.,.003,h)*(1.-smoothstep(.02,1.45,h))*smoothstep(.0,.055,dist);
 alpha*=mix(.5,1.,smoothstep(.0,.7,h)+.0);
 quad=position.xy;
 eye.xy+=quad*unit*width;
 gl_Position=projectionMatrix*eye;
 light=vec3(alpha,fine,flight.w);
}`;
const fragment = `
varying vec2 quad;
varying vec3 light;
uniform float intensity;
void main(){
 float d=dot(quad,quad);
 float a=exp(-4.9*d)*(1.-smoothstep(.63,1.,d));
 gl_FragColor=vec4(mix(vec3(.44,.73,1.),vec3(.97,1.,1.),light.y*.95+light.z*.04),light.x*a*intensity);
}`;
export function Jets({ model }: { model: Plumes }) {
  const cloud = useMemo(() => jets(), []);
  useEffect(
    () => () => {
      cloud.g.dispose();
      cloud.table.dispose();
    },
    [cloud],
  );
  const uniforms = useMemo(
    () => ({ table: { value: cloud.table }, elapsed: { value: 0 }, intensity: { value: 1 } }),
    [cloud],
  );
  const ref = useRef<ShaderMaterial>(null);
  useFrame(() => {
    ref.current!.uniforms.elapsed.value = model.time;
    ref.current!.uniforms.intensity.value = (model.compare ? 0.34 : 1) * (model.view === 'pole' ? 0.32 : 1);
  });
  return (
    <mesh geometry={cloud.g} name="Enceladus ice jets" frustumCulled={false} raycast={() => {}}>
      <shaderMaterial
        ref={ref}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </mesh>
  );
}
function Grain({ model, index }: { model: Plumes; index: number }) {
  const marker = useRef<Mesh>(null);
  const shot = tests[index],
    launch = launches[index];
  const line = useMemo(() => {
    const array = shot.points.map(([x, y]) => new Vector3(x, y, 0));
    return new Line(
      new BufferGeometry().setFromPoints(array),
      new LineBasicMaterial({ color: launch.color, transparent: true, opacity: 0.74 }),
    );
  }, [launch, shot]);
  useEffect(
    () => () => {
      line.material.dispose();
      line.geometry.dispose();
    },
    [line],
  );
  useFrame(() => {
    sample(shot.points, model.testTime, marker.current!.position);
    line.geometry.setDrawRange(0, Math.min(shot.points.length, 1 + Math.floor(model.testTime / 8)));
    marker.current!.visible = model.testTime <= shot.seconds || index === 0;
  });
  return (
    <group>
      <primitive object={line} raycast={() => {}} />
      <mesh ref={marker} name={launch.speed + ' m/s ice grain'} raycast={() => {}}>
        <sphereGeometry args={[0.025, 20, 16]} />
        <meshBasicMaterial color={launch.color} toneMapped={false} />
      </mesh>
    </group>
  );
}
export function Comparison({ model }: { model: Plumes }) {
  const orientation = useMemo(() => new Vector3(0, 1, 0), []);
  const start = sources[15];
  return (
    <group onUpdate={(g) => g.quaternion.setFromUnitVectors(orientation, start)}>
      <Grain index={0} model={model} />
      <Grain index={1} model={model} />
    </group>
  );
}

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import type { Descent } from './descent';

// Sample a few paths. Absorbed energy may be emitted in any direction.
// Place the explanatory paths around the visitor so they can look around.
function paths() {
  const vertices: number[] = [],
    timing: number[] = [],
    faces: number[] = [];
  function leg(a: Vector3, b: Vector3, offset: number, second: boolean) {
    const axis = b.clone().sub(a).normalize();
    const side = axis
      .clone()
      .cross(new Vector3(0, 0, 1))
      .normalize();
    const up = side.clone().cross(axis);
    const start = vertices.length / 3;
    for (let end = 0; end < 2; end++)
      for (let j = 0; j < 8; j++) {
        const angle = (j * Math.PI) / 4;
        const point = (end ? b : a)
          .clone()
          .addScaledVector(side, 0.024 * Math.cos(angle))
          .addScaledVector(up, 0.024 * Math.sin(angle));
        vertices.push(...point.toArray());
        timing.push(end, offset, Number(second));
        if (!end) {
          const i = start + j,
            l = start + ((j + 1) % 8);
          faces.push(i, l, i + 8, i + 8, l, l + 8);
        }
      }
  }
  for (let i = 0; i < 17; i++) {
    const a = ((i - 0.55) * Math.PI * 2) / 17;
    const at = (angle: number, y: number, d: number) =>
      new Vector3(Math.sin(angle) * d, y, -Math.cos(angle) * d);
    const start = at(a, -1.85, 3.7);
    const air = at(a + 0.055, 0.21 + 0.4 * Math.sin(i * 1.6), 4.6);
    const target = i % 2 === 0 ? at(a - 0.23, -1.86, 5.2) : at(a + 0.18, 3.8, 6);
    const delay = i * 0.38;
    leg(start, air, delay, false);
    leg(air, target, delay, true);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  g.setAttribute('timing', new Float32BufferAttribute(timing, 3));
  g.setIndex(faces);
  return g;
}

export function Heat({ model }: { model: Descent }) {
  const geometry = useMemo(() => paths(), []);
  const uniforms = useMemo(() => ({ clock: { value: 0 } }), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(() => {
    Object.assign(uniforms.clock, { value: model.heatTime });
  });
  return (
    <mesh geometry={geometry} name="Venus infrared paths" scale={0.001}>
      <shaderMaterial
        transparent
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
 attribute vec3 timing;
 varying vec3 path;
 void main(){
  path=timing;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_Position.z=gl_Position.w*(.91+.005*log(1.+length(position)*10.));
 }`}
        fragmentShader={`
 uniform float clock;
 varying vec3 path;
 void main(){
  float local=mod(clock+path.y,4.7);
  float phase=(local-2.1*path.z)/1.6;
  float tail=phase-path.x;
  float hot=smoothstep(-.03,.01,tail)*(1.-smoothstep(.02,.5,tail));
  vec3 ink=mix(vec3(1.,.24,.075),vec3(1.,.66,.29),path.z);
  float point=1.-smoothstep(.015,.072,abs(tail));
  gl_FragColor=vec4(mix(ink,vec3(1.,.95,.74),point),.16+.79*hot+.3*point);
 }`}
      />
    </mesh>
  );
}

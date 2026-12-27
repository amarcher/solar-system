import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Mesh, RingGeometry, ShaderMaterial } from 'three';
import { powerShare, type IoForcing } from './ioForcing';

// A view-facing scale outside the deformed moon. Like TideReference,
// construct the tangent plane per eye so the marks stay on the same limb.
const vertex = `
varying float along;
void main(){
  vec3 center = modelViewMatrix[3].xyz;
  float radius = length(modelViewMatrix[0].xyz);
  vec3 n = normalize(center);
  vec3 u = normalize(cross(n, abs(n.y) < .98 ? vec3(0,1,0) : vec3(1,0,0)));
  vec3 v = cross(u,n);
  float ratio = min(.99, radius / length(center));
  vec3 point = center * (1. - ratio*ratio)
    + radius * sqrt(1. - ratio*ratio) * (u*position.x + v*position.y);
  along = .5 + atan(position.x, position.y) / 1.6;
  gl_Position = projectionMatrix * vec4(point,1.);
}`;
const fragment = `
varying float along;
uniform float power;
void main(){
  float t = along;
  float edge = abs(fract(t*4.)-.5);
  float gap = smoothstep(.44,.48,edge);
  float lit = 1. - step(power,t);
  gl_FragColor = vec4(mix(vec3(.54,.68,.84),vec3(1.,.76,.35),lit),
    (1.-gap)*mix(.56,1.,lit));
}`;

export function IoPower({ clock, radius }: { clock: { ioForcing?: IoForcing }; radius: number }) {
  const ref = useRef<Mesh<RingGeometry, ShaderMaterial>>(null);
  const uniforms = useMemo(() => ({ power: { value: 1 } }), []);
  useFrame(() => {
    const state = clock.ioForcing;
    const meter = ref.current;
    if (!meter) return;
    meter.visible = !!state;
    if (state) meter.material.uniforms.power.value = powerShare(state.fraction);
  });
  return (
    <mesh ref={ref} name="Io tidal power" scale={radius} frustumCulled={false} renderOrder={13} raycast={() => {}}>
      <ringGeometry args={[1.36, 1.405, 96, 1, Math.PI / 2 - 0.8, 1.6]} />
      <shaderMaterial uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment}
        transparent depthTest={false} depthWrite={false} />
    </mesh>
  );
}

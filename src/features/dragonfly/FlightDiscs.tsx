import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, type Mesh, type ShaderMaterial } from 'three';
import { shafts, type RotorMotion } from './rotors';
import { rotorDiameter } from './parts';

// At speed the exposure covers several blade passages. Show their swept
// area with a soft tip and a denser root rather than strobing individual blades.
function discs() {
  const positions: number[] = [],
    uv: number[] = [];
  const r = rotorDiameter / 2;
  for (const { x, z, top, side } of shafts)
    for (const y of [top, 0.865]) {
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        positions.push(x + r * u, y, z + r * v);
        // Mirror the lower deck so the same angle drives opposite sweeps.
        uv.push(side * u, side * (y === top ? v : -v));
      }
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return geometry;
}
export function FlightDiscs({ motion }: { motion: RotorMotion }) {
  const mesh = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null);
  const geometry = useMemo(() => discs(), []);
  const uniforms = useMemo(() => ({ coverage: { value: 0 }, angle: { value: 0 } }), []);
  useFrame(() => {
    mesh.current!.visible = motion.thrust > 0;
    const u = mesh.current!.material.uniforms;
    u.coverage.value = motion.thrust;
    u.angle.value = motion.angle;
  });
  return (
    <mesh name="Rotor exposure" ref={mesh} geometry={geometry} raycast={() => {}} renderOrder={2}>
      <shaderMaterial
        transparent
        depthWrite={false}
        side={DoubleSide}
        uniforms={uniforms}
        vertexShader={`uniform float angle;
    varying vec2 at;
    void main(){
      float c=cos(angle), s=sin(angle);
      at=mat2(c,s,-s,c)*uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`}
        fragmentShader={`uniform float coverage;
    varying vec2 at;
    void main(){
      float r=length(at);
      float edge=max(fwidth(r),.024);
      float disk=(1.-smoothstep(1.-edge,1.+edge,r))*smoothstep(.11,.21,r);
      // Third harmonic of the blade angle. Average away directional
      // detail when a pixel spans the fan at grazing incidence.
      float x=clamp(at.x/max(r,.001),-1.,1.);
      float wave=x*(4.*x*x-3.);
      float resolved=1.-smoothstep(.08,.36,edge/max(r,.01));
      float sweep=mix(.5,.5+.5*wave,resolved);
      float density=.085/max(.28,r)+mix(.33,.19,coverage)*sweep*sweep;
      vec3 material=mix(vec3(.065,.049,.042),vec3(.57,.425,.28),smoothstep(.87,1.,r)*sweep);
      gl_FragColor=vec4(material,coverage*disk*density);
    }`}
      />
    </mesh>
  );
}

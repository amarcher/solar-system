import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, type Mesh, type ShaderMaterial } from 'three';
import { shafts } from './rotors';
import { rotorDiameter } from './parts';
import type { ScoutFlight } from './scout';

// At speed the exposure covers several blade passages. Show their swept
// area with a soft tip and a denser root rather than strobing individual blades.
function discs() {
  const positions: number[] = [],
    uv: number[] = [];
  const r = rotorDiameter / 2;
  for (const { x, z, top } of shafts)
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
        uv.push(u, v);
      }
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return geometry;
}
export function FlightDiscs({ flight }: { flight: ScoutFlight }) {
  const mesh = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null);
  const geometry = useMemo(() => discs(), []);
  const uniforms = useMemo(() => ({ coverage: { value: 0 } }), []);
  useFrame(() => {
    mesh.current!.visible = flight.blur > 0;
    mesh.current!.material.uniforms.coverage.value = flight.blur;
  });
  return (
    <mesh name="Rotor exposure" ref={mesh} geometry={geometry} raycast={() => {}} renderOrder={2}>
      <shaderMaterial
        transparent
        depthWrite={false}
        side={DoubleSide}
        uniforms={uniforms}
        vertexShader={`varying vec2 at;
    void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`uniform float coverage;
    varying vec2 at;
    void main(){
      float r=length(at);
      float edge=max(fwidth(r),.024);
      float disk=(1.-smoothstep(1.-edge,1.+edge,r))*smoothstep(.11,.21,r);
      float density=.116/max(.23,r)+.018*sin(43.*r);
      float tip=smoothstep(.83,.97,r);
      vec3 material=mix(vec3(.1,.067,.05),vec3(.66,.49,.32),tip);
      gl_FragColor=vec4(material,coverage*disk*(density+.13*tip));
    }`}
      />
    </mesh>
  );
}

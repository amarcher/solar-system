import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { fieldPoint, flattening } from './field';
import type { JupiterSection } from './jupiter';

function paths() {
  const xyz: number[] = [],
    track: number[] = [],
    indices: number[] = [];
  const count = 96;
  for (let j = 0; j < 8; j++) {
    const angle = (j * Math.PI) / 4 + 0.29;
    for (const shell of [1.16, 1.39, 1.67, 2.04]) {
      const end = Math.acos(Math.sqrt(0.93 / shell));
      for (let i = 0; i <= count; i++) {
        const a = ((2 * i) / count - 1) * end;
        const b = xyz.length / 3;
        for (const side of [-1, 1]) {
          xyz.push(...fieldPoint(shell + side * 0.018, angle, a));
          track.push(side, Math.abs(i / count - 0.5) * 2);
        }
        if (i) indices.push(b - 2, b - 1, b, b, b - 1, b + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  g.setAttribute('edge', new Float32BufferAttribute(track, 2));
  return g;
}

export function Dipole({ model }: { model: JupiterSection }) {
  const mesh = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null);
  const g = useMemo(() => paths(), []);
  const uniforms = useMemo(() => ({ amount: { value: 0 } }), []);
  useEffect(() => () => g.dispose(), [g]);
  useFrame(() => {
    mesh.current!.visible = !model.trace && model.field > 0.001;
    mesh.current!.material.uniforms.amount.value = model.field;
  });
  return (
    <mesh
      name="Illustrative magnetic field"
      scale-y={1 / flattening}
      geometry={g}
      ref={mesh}
      raycast={() => {}}
    >
      <shaderMaterial
        transparent
        depthWrite={false}
        uniforms={uniforms}
        side={DoubleSide}
        forceSinglePass
        vertexShader={`
 attribute vec2 edge;
 varying vec3 p;
 varying vec2 st;
 varying float limb;
 void main(){
  p=position;st=edge;
  vec3 eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  limb=length(cross(p,normalize(eye-p)));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`}
        fragmentShader={`
 varying vec3 p;
 varying vec2 st;
 varying float limb;
 uniform float amount;
 void main(){
  if(length(p/vec3(1.,.935,1.))<1.)discard;
  float edge=abs(st.x);
  float line=1.-smoothstep(.0,.29+min(.7,fwidth(edge)),edge);
  float alpha=(.15+.85*smoothstep(.91,1.08,limb))*amount;
  alpha*=smoothstep(-.02,.12,st.y+amount*1.14-1.);
  gl_FragColor=vec4(.35,.79,1.,alpha*(line*.75+.16*(1.-edge)));
 }`}
      />
    </mesh>
  );
}

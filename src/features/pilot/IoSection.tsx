import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, Matrix4, Vector3, type Group } from 'three';
import { useReducedMotion } from '../../hooks/useReducedMotion';

import type { ioSlice } from './ioInterior';
const fragment = `
varying vec2 cut;
uniform float activity, oval;
float hash(vec2 q){
 vec3 p=fract(q.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float rock(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
 float r=length(cut);
 if(r>1.)discard;
 vec2 p=cut;
 float grit=rock(p*94.)-.5;
 vec2 fold=vec2(rock(p*4.),rock(p*6.+5.))-.5;
 vec2 q=p+fold*.23;
 float stone=rock(q*9.)*.57+rock(q*19.)*.28+rock(q*45.)*.15;
 float shell=r+.025*(stone-.5)+.007*grit;
 float fissure=abs(rock(q*6.+3.*stone)-.52);
 float veins=1.-smoothstep(.012,.072+fwidth(fissure)*.32,fissure);
 float pockets=smoothstep(.33,.77,rock(q*5.+1.8*stone));
 // Keep the core lit. Only the illustrative flexing seams fade.
 float glow=pockets*(.2+veins)*(.08+.21*oval+1.34*activity);
 vec3 mantle=vec3(.043,.047,.036)*(.65+stone+grit*.58)+vec3(.32,.105,.016)*stone*stone;
 mantle+=vec3(1.6,.35,.034)*glow+vec3(.42,.61,.18)*glow*glow;
 vec3 core=mix(vec3(.055,.006,.002),vec3(1.,.25,.026),smoothstep(.23,.45,r)*(.75+.3*stone));
 core+=vec3(.28,.045,.003)*stone*stone;
 vec3 c=mix(core,mantle,smoothstep(.417,.432,shell));
 c=mix(c,vec3(.18,.125,.065)*(.32+stone+grit*.6),smoothstep(.91,.94,shell));
 c+=vec3(1.,.48,.12)*exp(-abs(shell-.425)*132.)*.47;
 c+=vec3(.64,.46,.21)*smoothstep(.98,1.,r);
 c*=.48+.52*smoothstep(0.,.13,abs(p.x));
 c*=mix(.82,1.,step(0.,p.x));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// Both faces share the moon's local space and its volume-preserving
// stretch. Face the opening toward the midpoint of the two eyes.
export function IoSection({ radius, slice }: { radius: number; slice: ReturnType<typeof ioSlice> }) {
  const ref = useRef<Group>(null);
  const reduced = useReducedMotion();
  const elapsed = useRef(0);
  const basis = useMemo(
    () => ({
      eye: new Vector3(),
      up: new Vector3(),
      right: new Vector3(),
      lastRight: new Vector3(),
      matrix: new Matrix4(),
    }),
    [],
  );
  const uniforms = useMemo(() => ({ activity: slice.activity, oval: slice.oval }), [slice]);
  useFrame(({ camera, gl }, dt) => {
    const group = ref.current,
      moon = group?.parent;
    if (!moon || !group) return;
    const eye = gl.xr.isPresenting ? gl.xr.getCamera() : camera;
    const { eye: front, up, right, lastRight, matrix } = basis;
    moon.updateWorldMatrix(true, false);
    matrix.copy(moon.matrixWorld).invert().multiply(eye.matrixWorld);
    front.setFromMatrixPosition(matrix).normalize();
    // Use the polar axis for the section, so rolling the headset does
    // not rotate the geology. Carry the previous tangent over a pole.
    if (front.lengthSq() < 0.5) return;
    up.set(0, 1, 0);
    right.crossVectors(up, front);
    if (right.lengthSq() < 0.015) {
      right.copy(lastRight).projectOnPlane(front);
      if (right.lengthSq() < 0.001) right.set(1, 0, 0).projectOnPlane(front);
    }
    right.normalize();
    if (right.dot(lastRight) < 0) right.negate();
    lastRight.copy(right);
    right.applyAxisAngle(front, -0.3);
    up.crossVectors(front, right);
    front.applyAxisAngle(up, 0.32);
    right.crossVectors(up, front);
    group.quaternion.setFromRotationMatrix(matrix.makeBasis(right, up, front));
    elapsed.current = Math.min(1, elapsed.current + dt * 1.6);
    const t = reduced ? 1 : elapsed.current;
    const angle = 0.635 * t * t * (3 - 2 * t);
    group.children[0].rotation.y = angle;
    group.children[1].rotation.y = -angle;
    slice.normalA.copy(front).multiplyScalar(Math.sin(angle)).addScaledVector(right, Math.cos(angle));
    slice.normalB.copy(front).multiplyScalar(Math.sin(angle)).addScaledVector(right, -Math.cos(angle));
  });
  return (
    <group ref={ref} name="Io mantle" scale={radius}>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position-z={0.5} rotation-y={Math.PI / 2} raycast={() => {}}>
            <planeGeometry args={[1, 2]} />
            <shaderMaterial
              uniforms={uniforms}
              side={DoubleSide}
              fragmentShader={fragment}
              vertexShader={`
          varying vec2 cut;
          void main(){
            cut=vec2(${side}. * (.5-position.x),position.y);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

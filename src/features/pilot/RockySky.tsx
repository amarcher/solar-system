import { BackSide, type Mesh } from 'three';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { LocalLight } from './localLight';
import { terrainReady } from './rockyWorld';

// The shell sits behind the terrain. Use the local vertical rather than
// screen altitude so the sky follows the horizon through rolls and pans.
export function RockySky({
  id,
  radius,
  lighting,
}: {
  id: 'mars' | 'venus';
  radius: number;
  lighting: LocalLight;
}) {
  const shell = useRef<Mesh>(null);
  const uniforms = useMemo(
    () => ({ sun: { value: lighting.sun }, radius: { value: radius }, venus: { value: id === 'venus' } }),
    [id, radius, lighting],
  );
  useFrame(() => {
    shell.current!.visible = terrainReady(id);
  });
  return (
    <mesh ref={shell} raycast={() => {}} renderOrder={4}>
      <sphereGeometry args={[radius * 1.4, 48, 32]} />
      <shaderMaterial
        side={BackSide}
        depthWrite={false}
        transparent
        uniforms={uniforms}
        vertexShader={`
 varying vec3 ray,eye;
 void main(){
  eye=cameraPosition-modelMatrix[3].xyz;
  ray=mat3(modelMatrix)*position-eye;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`}
        fragmentShader={`
 uniform vec3 sun;
 uniform float radius;
 uniform bool venus;
 varying vec3 ray,eye;
 void main(){
  float fade=1.-smoothstep(1.035,1.14,length(eye)/radius);
  vec3 d=normalize(ray),up=normalize(eye);
  float incidence=dot(up,sun);
  float h=max(0.,dot(d,up));
  float glow=pow(max(0.,dot(d,sun)),18.);
  vec3 horizon=venus?vec3(.99,.48,.094):vec3(.95,.52,.32);
  vec3 high=venus?vec3(.55,.18,.032):vec3(.29,.153,.126);
  vec3 sky=mix(high,horizon,exp(-h*3.6));
  sky+=glow*(venus?vec3(.4,.22,.074):vec3(.17,.28,.43));
  float day=smoothstep(-.19,.22,incidence);
  gl_FragColor=vec4(sky*(.012+day),fade*(venus?1.:.025+.975*day));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`}
      />
    </mesh>
  );
}

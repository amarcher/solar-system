import { BackSide, type Mesh } from 'three';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { LocalLight } from './localLight';
import { marsSky, useMarsWeather } from './marsSky';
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
  const tile = useMarsWeather(id === 'mars');
  const uniforms = useMemo(
    () => ({ sun: { value: lighting.sun }, radius: { value: radius }, weatherField: { value: tile } }),
    [tile, radius, lighting],
  );
  useFrame(() => {
    shell.current!.visible = terrainReady(id);
  });
  return (
    <mesh ref={shell} name={id === 'mars' ? 'Martian sky' : 'Venus sky'} raycast={() => {}} renderOrder={4}>
      <sphereGeometry args={[radius * 1.4, 48, 32]} />
      <shaderMaterial
        side={BackSide}
        depthWrite={false}
        transparent
        uniforms={uniforms}
        vertexShader={`
 varying vec3 ray,eye,localRay,localEye;
 void main(){
  eye=cameraPosition-modelMatrix[3].xyz;
  ray=mat3(modelMatrix)*position-eye;
  localEye=eye*mat3(modelMatrix);
  localRay=ray*mat3(modelMatrix);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`}
        fragmentShader={`
 uniform vec3 sun;
 uniform float radius;
 const bool venus=${id === 'venus'};
 varying vec3 ray,eye,localRay,localEye;
 ${id === 'mars' ? marsSky : ''}
 void main(){
  float fade=1.-smoothstep(1.035,1.14,length(eye)/radius);
  vec3 d=normalize(ray),up=normalize(eye);
  float incidence=dot(up,sun);
  vec3 sky;
  ${
    id === 'mars'
      ? `
  // Intersect the planet-fixed cloud shell in units of Mars radii.
  vec3 origin=normalize(localEye)*length(eye)/radius;
  vec3 direction=normalize(localRay);
  float b=dot(origin,direction);
  float cloudRadius=1.009;
  float distanceToLayer=sqrt(max(0.,b*b+cloudRadius*cloudRadius-dot(origin,origin)))-b;
  vec3 hit=origin+direction*max(0.,distanceToLayer);
  vec2 field=vec2(hit.x-.48*hit.z,hit.y+.37*hit.z)*188.;
  sky=martianSky(d,dot(d,up),sun,incidence,field);
  `
      : `
  float h=max(0.,dot(d,up));
  float glow=pow(max(0.,dot(d,sun)),18.);
  sky=mix(vec3(.55,.18,.032),vec3(.99,.48,.094),exp(-h*3.6));
  sky+=glow*vec3(.4,.22,.074);
  `
  }
  float day=smoothstep(-.19,.22,incidence);
  gl_FragColor=vec4(sky*(.012+day),fade*(venus?1.:.025+.975*day));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`}
      />
    </mesh>
  );
}

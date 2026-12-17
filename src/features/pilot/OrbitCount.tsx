import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Vector2, type Mesh, type ShaderMaterial } from 'three';
import { beats, type ResonantMoon } from './resonance';
import type { ResonanceClock } from './alignment';

// A camera-facing row below the projected limb. The eye-specific projection
// preserves the moon's disparity and keeps small counters legible at a distance.
const vertex = `
uniform vec2 viewport;
uniform bool stereo;
uniform float radius;
uniform bool focused;
varying vec2 local;
void main(){
  vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
  vec4 clip=projectionMatrix*eye;
  vec2 focal=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  vec2 unit=stereo ? .0028*focal : 2./viewport;
  local=position.xy*vec2(40.,12.);
  // In close-up leave the lower limb free for the headset nameplate.
  float side=focused ? 1. : -1.;
  float scale=focused ? 1.32 : 1.;
  clip.xy+=unit*clip.w*scale*(local+vec2(0.,side*7.));
  clip.y+=side*radius*focal.y;
  gl_Position=clip;
}`;
const fragment = `
varying vec2 local;
uniform vec3 tint;
uniform float completed;
uniform float turns;
void main(){
  float edge=100.;
  float filled=0.;
  for(int i=0;i<4;i++){
    float k=float(i);
    if(k>=turns)break;
    float d=length(local-vec2((k-.5*(turns-1.))*9.,0.));
    if(d<edge){
      edge=d;
      filled=step(k+.5,completed);
    }
  }
  float aa=clamp(fwidth(edge),.5,1.4);
  float rim=1.-smoothstep(2.9-aa*.5,2.9+aa*.5,edge);
  float hole=1.-smoothstep(1.25-aa*.5,1.25+aa*.5,edge);
  vec3 ink=mix(vec3(.009),tint,rim*(1.-hole*(1.-filled))*(.62+.38*filled));
  gl_FragColor=vec4(ink,1.-smoothstep(3.,4.4,edge));
  #include <colorspace_fragment>
}`;

export function OrbitCount({
  id,
  clock,
  radius,
  focused,
}: {
  focused: boolean;
  id: ResonantMoon;
  clock: ResonanceClock;
  radius: number;
}) {
  const row = useRef<Mesh<import('three').PlaneGeometry, ShaderMaterial>>(null);
  // Keep the compiled material’s uniform table stable through framing and
  // viewport changes. The renderer retains the table from the first draw.
  const uniforms = useMemo(
    () => ({
      tint: { value: new Color(beats[id].color) },
      viewport: { value: new Vector2() },
      stereo: { value: false },
      completed: { value: -1 },
      turns: { value: beats[id].turns },
      radius: { value: 0 },
      focused: { value: false },
    }),
    [id],
  );
  useFrame(({ size, gl }) => {
    if (!row.current) return;
    row.current.visible = clock.counting;
    if (!clock.counting) return;
    const u = row.current.material.uniforms;
    u.focused.value = focused;
    u.radius.value = radius * (1 + beats[id].bulge);
    u.viewport.value.set(size.width, size.height);
    u.stereo.value = gl.xr.isPresenting;
    u.completed.value = clock.completedOrbits(id);
  });
  return (
    <mesh ref={row} name={'Orbit count ' + id} frustumCulled={false} raycast={() => {}} renderOrder={5}>
      <planeGeometry />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

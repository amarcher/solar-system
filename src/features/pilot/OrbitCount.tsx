import type { Guides } from './resonanceGuides';
import { lapDial } from './lapDial';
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
uniform float turns;
uniform vec4 records[2];
varying vec2 local;
void main(){
  vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
  vec4 clip=projectionMatrix*eye;
  vec2 focal=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  vec2 unit=stereo ? .0028*focal : 2./viewport;
  local=position.xy*vec2(48.,12.);
  // In close-up leave the lower limb free for the headset nameplate.
  float side=focused ? 1. : -1.;
  float scale=focused ? 1.32 : 1.;
  clip.y+=side*(radius*focal.y+8.5*unit.y*clip.w*scale);
  // On small screens a moon can pass directly above a saved conjunction.
  // Leave the diamond visible and tappable without moving the orbit itself.
  if(!focused && !stereo && clip.w>0.){
    float shift=0.;
    for(int i=0;i<2;i++){
      if(records[i].w<.5)continue;
      vec4 mark=projectionMatrix*viewMatrix*vec4(records[i].xyz,1.);
      if(mark.w<=0.)continue;
      vec2 gap=(mark.xy/mark.w-clip.xy/clip.w)/unit;
      float span=5.5*(turns-1.)+6.*records[i].w;
      float overlap=1.-smoothstep(span,span+12.,abs(gap.x));
      // A row already above the mark should never slide down across it.
      shift=max(shift,overlap*smoothstep(-7.,-1.,gap.y)*(1.-smoothstep(5.,22.,gap.y)));
    }
    clip.y-=16.*shift*unit.y*clip.w;
  }
  clip.xy+=unit*clip.w*scale*local;
  gl_Position=clip;
}`;
const fragment = `
varying vec2 local;
uniform vec3 tint;
uniform float completed;
uniform float turns;
${lapDial}
void main(){
  float edge=100.;
  vec2 offset=vec2(0.);
  float index=0.;
  for(int i=0;i<4;i++){
    float k=float(i);
    if(k>=turns)break;
    vec2 delta=local-vec2((k-.5*(turns-1.))*11.,0.);
    float d=length(delta);
    if(d<edge){
      edge=d;
      offset=delta;
      index=k;
    }
  }
  float aa=clamp(fwidth(edge),.5,1.4);
  float rim=1.-smoothstep(4.-aa*.5,4.+aa*.5,edge);
  float strength=rim*lapInk(offset/4.,aa/4.,index);
  vec3 ink=mix(vec3(.004),tint,strength*strength);
  gl_FragColor=vec4(ink,1.-smoothstep(4.,5.5,edge));
  #include <colorspace_fragment>
}`;

export function OrbitCount({
  guides,
  id,
  clock,
  radius,
  focused,
}: {
  guides: Guides;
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
      records: { value: guides.records },
      tint: { value: new Color(beats[id].color) },
      viewport: { value: new Vector2() },
      stereo: { value: false },
      completed: { value: -1 },
      progress: { value: 0 },
      turns: { value: beats[id].turns },
      radius: { value: 0 },
      focused: { value: false },
    }),
    [id, guides],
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
    u.progress.value = clock.orbitProgress(id);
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

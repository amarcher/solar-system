import { bedTexture, settleBed } from './sandBed';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  InstancedBufferGeometry,
  InstancedBufferAttribute,
  Float32BufferAttribute,
  type DataTexture,
  type Mesh,
  type ShaderMaterial,
} from 'three';
import type { RotorDrive } from './useRotorDrive';
import { advanceWash, washPaths, washState } from './washField';

function geometry(paths: ReturnType<typeof washPaths>) {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const start: number[] = [],
    end: number[] = [],
    traits: number[] = [];
  for (const p of paths) {
    start.push(...p.start.toArray(), p.mid.y);
    end.push(...p.end.toArray(), p.size);
    traits.push(p.phase, p.seed, p.duration, Number(p.fine));
  }
  g.setAttribute('originPoint', new InstancedBufferAttribute(new Float32Array(start), 4));
  g.setAttribute('endPoint', new InstancedBufferAttribute(new Float32Array(end), 4));
  g.setAttribute('traits', new InstancedBufferAttribute(new Float32Array(traits), 4));
  return g;
}

const vertex = `
attribute vec4 originPoint,endPoint,traits;
uniform float seconds, strength;
varying vec2 uvWash;
varying vec3 tint;
varying float opacity, mist, eddy;
void main(){
  mist=traits.w;
  float phase=traits.x,seed=traits.y;
  float age=fract(phase+seconds/traits.z);
  float d=age*(1.4-.4*age);
  vec3 at=mix(originPoint.xyz,endPoint.xyz,d);
  at.y+=4.*d*(1.-d)*(originPoint.w-.5*(originPoint.y+endPoint.y));
  float threshold=mix(.10,.42,mist)+seed*.33;
  float flow=smoothstep(threshold,threshold+.22,strength);
  float hop=age<.66?age/.66:(age-.66)/.34;
  float height=4.*hop*(1.-hop)*(age<.66?.12:.032);
  float curl=sin(age*3.14159)*(.18+.32*seed)+.07*age;
  at.y+=.012+flow*mix(height*(.35+seed),curl,mist);
  float pulse=sin(6.*originPoint.x+4.*originPoint.z-seconds*3.);
  at.xz+=mist*age*.10*vec2(pulse,cos(7.*age+seed*13.));
  vec4 v=modelViewMatrix*vec4(at,1.);
  float radius=endPoint.w*mix(1.,.48+age,mist);
  float visibility=smoothstep(.45,1.6,-v.z)*(1.-smoothstep(10.,20.,-v.z));
  float alpha=flow*smoothstep(.0,.14,age)*(1.-smoothstep(.52,1.,age));
  opacity=visibility*alpha*mix(.42,.165+.05*pulse,mist);
  vec2 corner=position.xy;
  // Project the sweep along each track, so even small grains stretch
  // in their direction of travel instead of flickering between pixels.
  vec2 drift=(modelViewMatrix*vec4(endPoint.xyz-originPoint.xyz,0.)).xy;
  vec2 axis=normalize(drift+vec2(.00001));
  vec2 track=axis*corner.x*(radius+.008*length(drift))+vec2(-axis.y,axis.x)*corner.y*radius;
  v.xy+=mix(track,corner*radius*vec2(1.38,.57),mist);
  uvWash=corner;
  eddy=seed*19.+age*2.;
  tint=mix(vec3(.34,.185,.10),vec3(.86,.60,.35),.28+.62*seed+.09*pulse);
  gl_Position=projectionMatrix*v;
}`;
const fragment = `
varying vec2 uvWash;
varying vec3 tint;
varying float opacity, mist, eddy;
void main(){
  // Break the soft edges into uneven filaments. The distortion follows
  // each parcel through both eyes and stops when its clock stops.
  vec2 p=uvWash;
  if(mist>.5){
    p.y+=.16*sin(p.x*5.+eddy)+.065*sin(p.x*13.-eddy);
    p.x+=.12*sin(p.y*7.-eddy);
  }
  float r=dot(p,p);
  float soft=max(0.,1.-r);
  float profile=mix(smoothstep(0.,.85,soft),soft*soft*soft,mist);
  if(mist>.5)profile*=.89+.19*sin(14.*p.y+4.*p.x+eddy)+.09*sin(26.*p.y-7.*p.x-eddy);
  gl_FragColor=vec4(tint,opacity*profile);
}`;

export function Downwash({
  drive,
  bed,
}: {
  drive: RotorDrive;
  bed: {
    washMap: { value: DataTexture | null };
    washLevel: { value: number };
  };
}) {
  const mesh = useRef<Mesh<InstancedBufferGeometry, ShaderMaterial>>(null);
  const tracks = useMemo(washPaths, []);
  const paths = useMemo(() => geometry(tracks), [tracks]);
  const state = useMemo(() => washState(), []);
  const uniforms = useMemo(() => ({ seconds: { value: 0 }, strength: { value: 0 } }), []);
  useFrame((_, dt) => {
    const flight = drive.flight;
    if (flight?.wash) {
      Object.assign(state, flight.wash);
      flight.wash = undefined;
    }
    if (!drive.paused) advanceWash(state, dt, drive.motion.speed, flight?.height ?? 0);
    if (!drive.paused && state.strength > 0.1) {
      bed.washMap.value ??= bedTexture(tracks);
      bed.washLevel.value = settleBed(bed.washLevel.value, state.strength, dt);
    }
    if (!drive.marked && bed.washLevel.value > 0.05) drive.setMarked(true);
    const m = mesh.current!;
    m.visible = state.strength > 0.09;
    m.material.uniforms.strength.value = state.strength;
    m.material.uniforms.seconds.value = state.seconds;
  });
  return (
    <mesh
      ref={mesh}
      name="Rotor wash"
      geometry={paths}
      frustumCulled={false}
      raycast={() => {}}
      renderOrder={3}
    >
      <shaderMaterial
        transparent
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
      />
    </mesh>
  );
}

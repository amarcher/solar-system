import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, ShaderMaterial } from 'three';
import { plumeArcs, plumeCycle } from './ioEruption';

// A thin strip perpendicular to the tangent in the vertical plane of
// flight. One shared clock lets the shorter flight end first. Keep the
// overview and both eyes on the same trajectories throughout the loop.
const vertex = `
uniform float height, reach;
varying vec2 path;
void main(){
  float t=uv.x;
  vec2 p=vec2(reach*t,4.*height*t*(1.-t));
  vec2 normal=normalize(vec2(-4.*height*(1.-2.*t),reach));
  float across=2.*uv.y-1.;
  path=vec2(t,across);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p+normal*across*.0028,0.,1.);
}`;
const fragment = `
uniform float elapsed,flight,reach,height;
uniform vec3 tint;
varying vec2 path;
void main(){
  float t=path.x;
  float d=abs(path.y);
  float dt=elapsed/flight-t;
  float along=dt*length(vec2(reach,4.*height*(1.-2.*t)))/.0028;
  float aa=clamp(fwidth(path.y),.025,.65);
  float line=1.-smoothstep(.02,.065+aa,d);
  float dist=length(vec2(along,d));
  float head=1.-smoothstep(.07,.18+aa,dist);
  float halo=exp(-dist*4.)*(1.-smoothstep(.72,1.,dist));
  float tail=exp(-max(dt,0.)*14.)*smoothstep(-.01,.02,dt);
  float light=smoothstep(0.,.025,elapsed/flight)*(1.-smoothstep(.96,1.05,elapsed/flight));
  float mark=exp(-145.*abs(t-.5));
  float fade=smoothstep(0.,.04,t)*(1.-smoothstep(.77,1.,t));
  float alpha=fade*(.66*line+.18*exp(-d*5.)+.65*mark*(1.-smoothstep(.1,.56,d)));
  alpha+=light*(head+2.*halo+.8*tail*line);
  gl_FragColor=vec4(mix(tint,vec3(1.),head),min(1.,alpha));
  #include <colorspace_fragment>
}`;
// MoonLens draws the ground separately from the distorted sky. Mark each
// ribbon as part of Io so it shares the vent's projection and depth buffer.
const surface = { destination: { kind: 'moon', id: 'io', name: 'Io' } };
export function PlumePaths({ paused, yaw }: { paused: boolean; yaw: number }) {
  const clock = useRef(paused ? plumeArcs[0].flight * 0.5 : 0);
  const materials = useRef<(ShaderMaterial | null)[]>([]);
  const uniforms = useMemo(
    () =>
      plumeArcs.map((arc) => ({
        elapsed: { value: 0 },
        flight: { value: arc.flight },
        height: { value: arc.height },
        reach: { value: arc.range },
        tint: { value: new Color(arc.color) },
      })),
    [],
  );
  useFrame((_, dt) => {
    if (!paused) clock.current = (clock.current + Math.min(dt, 0.1) * 60) % plumeCycle;
    for (const material of materials.current) if (material) material.uniforms.elapsed.value = clock.current;
  });
  return (
    <group rotation-y={yaw}>
      {plumeArcs.map(({ name }, i) => (
        <mesh
          userData={surface}
          key={name}
          name={name + ' plume path'}
          raycast={() => {}}
          frustumCulled={false}
          renderOrder={6}
        >
          <planeGeometry args={[1, 1, 128, 1]} />
          <shaderMaterial
            ref={(m) => {
              materials.current[i] = m;
            }}
            uniforms={uniforms[i]}
            transparent
            depthWrite={false}
            side={DoubleSide}
            forceSinglePass
            vertexShader={vertex}
            fragmentShader={fragment}
          />
        </mesh>
      ))}
    </group>
  );
}

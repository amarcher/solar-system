import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Vector3, type Mesh, type ShaderMaterial } from 'three';
import { getMoonPosition, getPlanetPosition } from '../../utils/planetPositions';
import { relativePull } from './moonReading';
import { pullPairs, type PullPair } from './pullGuide';
import type { Guides } from './resonanceGuides';
import { lineupMoons } from './tideLayout';

// Each eye projects the companion independently. A partial rim remains
// readable even when the two enlarged disks leave no room for an arrow.
const vertex = `
uniform vec3 companion;
uniform float radius;
uniform float otherRadius;
varying vec2 p;
varying float facing;
varying float space;
void main(){
  vec3 center = (modelViewMatrix * vec4(0.,0.,0.,1.)).xyz;
  vec3 dest = (viewMatrix * vec4(companion,1.)).xyz;
  vec3 look = normalize(-center);
  vec3 span = cross(look, normalize(dest-center));
  facing = smoothstep(.015,.18,length(span));
  vec3 up = span / max(length(span),.00001);
  vec3 axis = cross(up,look);
  p = position.xy * 4.8;
  float scale = length(modelViewMatrix[0].xyz);
  // Angular centre separation in combined apparent radii. Withdraw
  // the chevrons before the two heads can cross on a close approach.
  space = length(normalize(center)-normalize(dest)) /
    (scale * (radius/length(center) + otherRadius/length(dest)));
  vec3 point = center + radius * scale * (axis*p.x + up*p.y);
  gl_Position = projectionMatrix * vec4(point,1.);
}`;
const fragment = `
varying vec2 p;
varying float facing;
varying float space;
uniform float force;
void main(){
  // Compress the dynamic range so weak attraction remains legible.
  float light = sqrt(force);
  float r = length(p);
  float rim = abs(r-1.16);
  float room = smoothstep(1.74,2.36,space);
  float wing = abs(p.x + abs(p.y) - mix(1.52,1.99,room));
  float arrow = max(wing*.707,abs(p.y)-.37);
  float aa = max(.015,fwidth(r)*.55);
  float line = .045+.046*light;
  float curve = smoothstep(.35,1.,p.x/max(r,.001));
  float core = max(curve*(1.-smoothstep(line-aa,line+aa,rim)),
                   room*(1.-smoothstep(line-aa,line+aa,arrow)));
  float halo = max(curve*exp(-8.*rim),room*exp(-8.*arrow));
  float alpha = (core*.85+halo*.45)*(.25+.75*light)*facing;
  alpha *= smoothstep(.88,1.25,space);
  gl_FragColor=vec4(mix(vec3(.02,.89,.68),vec3(.78,1.,.92),core*light),min(1.,alpha));
  #include <colorspace_fragment>
}`;

function Marker({ pair, end, guides }: { pair: PullPair; end: 0 | 1; guides: Guides }) {
  const id = pullPairs[pair][end];
  const other = pullPairs[pair][1 - end];
  const mesh = useRef<Mesh>(null);
  const ink = useRef<ShaderMaterial>(null);
  const { uniforms, offset } = useMemo(
    () => ({
      uniforms: {
        companion: { value: new Vector3() },
        radius: { value: 0 },
        otherRadius: { value: 0 },
        force: { value: 0 },
      },
      offset: new Vector3(),
    }),
    [],
  );
  const disk = guides.disks[lineupMoons.indexOf(id)];
  useFrame(() => {
    const m = mesh.current;
    if (!m || !ink.current) return;
    const values = ink.current.uniforms;
    const center = getPlanetPosition('jupiter'),
      here = getMoonPosition(id),
      there = getMoonPosition(other);
    m.visible = !!(center && here && there && disk.w);
    if (!center || !here || !there) return;
    m.position.subVectors(here, center);
    values.radius.value = disk.w;
    values.otherRadius.value = guides.disks[lineupMoons.indexOf(other)].w;
    values.companion.value.copy(there);
    values.force.value = relativePull(id, other, m.position.angleTo(offset.subVectors(there, center)));
  });
  return (
    <mesh ref={mesh} name={'Gravity toward ' + other} raycast={() => {}} frustumCulled={false}>
      <planeGeometry />
      <shaderMaterial
        ref={ink}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
export function PullGuide({ pair, guides }: { pair: PullPair; guides: Guides }) {
  return (
    <>
      <Marker pair={pair} end={0} guides={guides} />
      <Marker pair={pair} end={1} guides={guides} />
    </>
  );
}

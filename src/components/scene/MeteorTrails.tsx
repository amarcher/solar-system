import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  type Mesh,
  type ShaderMaterial,
  Vector3,
} from 'three';
import { radiant, type MeteorNight } from '../../astronomy/meteors';

// One batch of short arcs on great circles through the radiant. A single
// deterministic clock lets a pause or a rewind recover the same streaks.
function trails() {
  const vertices: number[] = [],
    events: number[] = [],
    shapes: number[] = [];
  let seed = 981;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 60; i++) {
    const a = 0.45 + i * 2.39996;
    const start = 0.07 + 0.37 * random();
    const length = 0.09 + 0.2 * random();
    const event = [i === 0 ? -0.34 : i * 0.87 + random() * 0.7, Math.cos(a), Math.sin(a), start];
    const shape = [length, 0.43 + 0.43 * random(), 0.55 + 0.45 * random(), random()];
    for (const [x, y] of [
      [0, -1],
      [0, 1],
      [1, -1],
      [1, -1],
      [0, 1],
      [1, 1],
    ]) {
      vertices.push(x, y, 0);
      events.push(...event);
      shapes.push(...shape);
    }
  }
  const g = new BufferGeometry();
  for (const [name, data, size] of [
    ['position', vertices, 3],
    ['flight', events, 4],
    ['shape', shapes, 4],
  ] as const)
    g.setAttribute(name, new Float32BufferAttribute(data, size));
  return g;
}

const vertex = `
  attribute vec4 flight,shape;
  uniform vec3 origin,across,up;
  uniform float seconds,darkness;
  varying vec2 coord;
  varying vec3 light;
  varying float altitude;
  void main(){
    float t=mod(seconds-flight.x,52.2)/shape.y;
    if(t>1.65){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 axis=across*flight.y+up*flight.z;
    vec3 normal=cross(origin,axis);
    float s=position.x*1.08-.04;
    float a=flight.w+s*shape.x;
    vec3 p=cos(a)*origin+sin(a)*axis+.009*position.y*normal;
    altitude=p.y;
    coord=vec2((min(t,1.)-s)*shape.x,position.y*.009);
    light=vec3(darkness*smoothstep(0.,.18,t)*(1.-smoothstep(.91,1.65,t))*shape.z,shape.w,s);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(130.*p,1.);
  }`;

const fragment = `
  varying vec2 coord;
  varying vec3 light;
  varying float altitude;
  void main(){
    float width=clamp(fwidth(coord.y)*.55,.00055,.002);
    float tail=exp(-max(coord.x,0.)*16.)*smoothstep(-width,0.,coord.x);
    float line=exp(-abs(coord.y)/width)*tail*smoothstep(0.,.11,light.z);
    float d=length(coord);
    float head=exp(-d/(width*1.35));
    float glow=exp(-abs(coord.y)*470.)*tail*smoothstep(-.04,.23,light.z);
    vec3 color=mix(vec3(.5,.9,1.),vec3(1.,.76,.48),light.y);
    vec3 radiance=color*(line*2.+glow*.24)+vec3(head*3.);
    gl_FragColor=vec4(radiance,light.x*smoothstep(.01,.11,altitude));
    #include <colorspace_fragment>
  }`;

export function MeteorTrails({
  night,
  clock,
  daylight,
}: {
  night: MeteorNight;
  clock: () => number;
  daylight: React.RefObject<number>;
}) {
  const ref = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null);
  const geometry = useMemo(() => trails(), []);
  const uniforms = useMemo(
    () => ({
      darkness: { value: 1 },
      seconds: { value: 0 },
      origin: { value: new Vector3() },
      across: { value: new Vector3() },
      up: { value: new Vector3() },
    }),
    [],
  );
  const last = useRef(-1);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const now = clock();
    const elapsed = (now - night.date.getTime()) / 1000;
    mesh.visible = elapsed >= 0 && elapsed < 3600;
    if (!mesh.visible) return;
    const u = mesh.material.uniforms;
    u.seconds.value = elapsed;
    u.darkness.value = (1 - daylight.current) ** 3;
    if (last.current !== Math.floor(now / 1000)) {
      last.current = Math.floor(now / 1000);
      const p = radiant(night.name, new Date(now), night.site);
      u.origin.value.copy(p.direction);
      u.across.value.copy(p.across);
      u.up.value.crossVectors(u.across.value, p.direction);
    }
  });
  return (
    <mesh
      ref={ref}
      name="Meteor shower"
      geometry={geometry}
      frustumCulled={false}
      renderOrder={-3}
      raycast={() => {}}
    >
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        side={DoubleSide}
        forceSinglePass
        toneMapped={false}
      />
    </mesh>
  );
}

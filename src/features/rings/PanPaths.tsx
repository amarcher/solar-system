import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { RingVisit } from './edge';
import { duration, encounters, encounterSteps, encounterTime, streamline } from './pan';

// Ribbon and moving grain sample the same integrated orbit. Keep the two
// solutions at matching times so the gravity switch also works while paused.
function pathGeometry(offset: number) {
  const dt = duration / encounterSteps;
  const start = -6;
  const index = (t: number) => Math.round((duration / 2 + t) / dt);
  const path = streamline(offset, true, encounterSteps).slice(index(start), index(8) + 1);
  const free = streamline(offset, false, encounterSteps).slice(index(start), index(8) + 1);
  const geometry = new BufferGeometry();
  const points = new Float32Array(path.length * 6);
  const straight = new Float32Array(points.length);
  const uv = new Float32Array(path.length * 4);
  const faces: number[] = [];
  for (let i = 0; i < path.length; i++) {
    const j = i * 2;
    for (const [orbit, buffer] of [
      [path, points],
      [free, straight],
    ] as const) {
      const { x, z, u, v } = orbit[i];
      const w = 8 / Math.hypot(u, v);
      buffer.set([x - v * w, 0, z + u * w, x + v * w, 0, z - u * w], 3 * j);
    }
    uv.set([start + i * dt, -1, start + i * dt, 1], 2 * j);
    if (i) faces.push(j - 2, j - 1, j, j - 1, j, j + 1);
  }
  geometry.setAttribute('position', new BufferAttribute(points, 3));
  geometry.setAttribute('straight', new BufferAttribute(straight, 3));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  return { geometry, path, free, dt, start };
}

const trail = `
varying vec2 track;
uniform vec3 tint;
uniform float clock, fade;
void main(){
  float age=clock-track.x;
  float d=abs(track.y);
  float core=1.-smoothstep(.05,.15+fwidth(d),d);
  float glow=exp(-4.*d)*(1.-smoothstep(.7,1.,d));
  float tail=exp(-max(age,0.)*.95)*smoothstep(-.04,.02,age)*fade;
  float ends=smoothstep(-6.,-4.8,track.x)*(1.-smoothstep(6.,8.,track.x));
  gl_FragColor=vec4(tint*(.85+2.*tail),ends*(.38+.62*tail)*(.84*core+.34*glow));
  #include <colorspace_fragment>
}`;
const grain = `
varying vec2 disk;
uniform vec3 tint;
uniform float fade;
void main(){
  float r=length(disk-.5)*2.;
  float inner=1.-smoothstep(.11,.19,r);
  float aura=exp(-r*4.)*(1.-smoothstep(.7,1.,r));
  gl_FragColor=vec4(mix(tint,vec3(1.),inner),fade*min(1.,inner+3.*aura));
  #include <colorspace_fragment>
}`;

export function PanPath({ view, pass }: { view: RingVisit; pass: (typeof encounters)[number] }) {
  const orbit = useMemo(() => pathGeometry(pass.offset), [pass]);
  useEffect(() => () => orbit.geometry.dispose(), [orbit]);
  const head = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null);
  const ribbon = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      tint: { value: new Color(pass.color) },
      pull: { value: 1 },
      clock: { value: 0 },
      fade: { value: 0 },
    }),
    [pass],
  );
  useFrame(() => {
    if (!head.current || !ribbon.current) return;
    const t = encounterTime(view.panTime - (view.traceStart ?? 0));
    const fade = Math.min(1, (t + 5) * 2, (7 - t) * 2);
    ribbon.current.uniforms.clock.value = t;
    ribbon.current.uniforms.pull.value = view.strength;
    ribbon.current.uniforms.fade.value = fade;
    head.current.material.uniforms.fade.value = fade;
    const slot = (t - orbit.start) / orbit.dt;
    const i = Math.floor(slot);
    const sample = (axis: 'x' | 'z') => {
      const value = (p: typeof orbit.path) => p[i][axis] + (p[i + 1][axis] - p[i][axis]) * (slot - i);
      const initial = value(orbit.free);
      return initial + view.strength * (value(orbit.path) - initial);
    };
    head.current.position.set(sample('x'), 0, sample('z'));
  });
  return (
    <group>
      <mesh name={pass.name + ' path'} geometry={orbit.geometry} frustumCulled={false} raycast={() => {}}>
        <shaderMaterial
          transparent
          ref={ribbon}
          side={DoubleSide}
          forceSinglePass
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={`attribute vec3 straight; uniform float pull; varying vec2 track;
        void main(){track=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(mix(straight,position,pull),1.);}`}
          fragmentShader={trail}
        />
      </mesh>
      <mesh name={pass.name + ' grain'} ref={head} renderOrder={2} raycast={() => {}}>
        <planeGeometry />
        <shaderMaterial
          transparent
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={`varying vec2 disk;
        void main(){
          disk=uv;
          vec4 p=modelViewMatrix[3];
          p.xy+=position.xy*length(modelMatrix[0].xyz)*38.;
          gl_Position=projectionMatrix*p;
        }`}
          fragmentShader={grain}
        />
      </mesh>
    </group>
  );
}

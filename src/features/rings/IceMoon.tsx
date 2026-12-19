import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Matrix4,
  type InstancedMesh,
  Group,
  IcosahedronGeometry,
  InstancedBufferGeometry,
  InstancedBufferAttribute,
  type Texture,
} from 'three';
import { ringFrames } from '../../data/ringBands';
import { decodeMoon, orbitRadii, type Breakup } from './breakup';

// One local rigid frame for every chunk. The illumination samples in
// the path file use this same sun direction, fixed for the comparison.
const light = 'const vec3 sun=vec3(-.8,.48,.36);';
const vertex = `
attribute vec3 center;
attribute vec2 exposure;
attribute float radius;
varying vec3 surface,rounded;
varying vec2 energy;
varying float seed;
void main(){
 seed=fract(radius*17.47);
 vec3 q=position;
 q*=vec3(.98+.11*sin(seed*58.),.91+.14*sin(seed*140.),1.);
 q*=1.+.137*cos(4.*q.z+5.*q.x+seed*8.)+.12*sin(q.y*6.-seed*44.);
 surface=q;
 rounded=normalize(q);
 energy=exposure;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(center+radius*q,1.);
}`;
const fragment = `
${light}
varying vec3 surface,rounded;
varying vec2 energy;
varying float seed;
float hash(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float ice(vec3 v){
 vec3 i=floor(v), f=fract(v);
 f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
   mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
   mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);
}
void main(){
 vec3 dx=dFdx(surface),dy=dFdy(surface);
 float pixel=max(length(dx),length(dy));
 vec3 n=normalize(mix(normalize(cross(dx,dy)),rounded,.44));
 vec3 p=surface+seed*17.;
 float frost=.62*ice(p*3.1)+.38*mix(ice(p*10.),.5,smoothstep(.03,.19,pixel));
 vec3 a=cross(dy,n),b=cross(n,dx);
 float det=max(dot(dx,a),.00000001);
 n=normalize(n-.066*(dFdx(frost)*a+dFdy(frost)*b)/det);
 float lit=max(0.,dot(n,sun));
 vec3 base=mix(vec3(.32,.31,.295),vec3(.85,.89,.96),seed);
 float crack=abs(ice(p*4.4)-.49);
 base*=.64+.36*smoothstep(.0,.073,crack+pixel*.28);
 vec3 glow=vec3(.091,.163,.256)*(.64+.36*n.y);
 vec3 energyIn=glow*(.11+energy.y*1.45)+vec3(1.95,1.6,1.24)*lit*energy.x;
 gl_FragColor=vec4(base*(.45+frost)*energyIn,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

function field(paths: ReturnType<typeof decodeMoon>) {
  const base = new IcosahedronGeometry(1, 2);
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', base.attributes.position);
  base.dispose();
  const centers = new InstancedBufferAttribute(new Float32Array(paths.count * 3), 3);
  const illumination = new InstancedBufferAttribute(new Float32Array(paths.count * 2), 2);
  g.setAttribute('center', centers);
  g.setAttribute('radius', new InstancedBufferAttribute(paths.radii, 1));
  g.setAttribute('exposure', illumination);
  g.instanceCount = paths.count;
  return {
    g,
    update(time: number, wide: boolean) {
      const extent = paths.sample(
        time,
        wide,
        centers.array as Float32Array,
        illumination.array as Float32Array,
      );
      centers.needsUpdate = illumination.needsUpdate = true;
      return extent;
    },
  };
}

// The same two blocks in both runs, selected on opposite radial faces.
// Beads show the preceding 48 simulated minutes in the rotating frame.
function Trails({ study, paths }: { study: Breakup; paths: ReturnType<typeof decodeMoon> }) {
  const inner = useRef<InstancedMesh>(null);
  const outer = useRef<InstancedMesh>(null);
  const m = useMemo(() => new Matrix4(), []);
  useFrame(() => {
    for (const [i, mesh] of [
      [591, inner.current!],
      [394, outer.current!],
    ] as const) {
      const scale = 1 / mesh.parent!.scale.x;
      for (let j = 0; j < 97; j++) {
        const age = 0.5 * j;
        const p = paths.fragment(i, Math.max(0, study.time - age), study.wide);
        const size =
          j === 0
            ? Math.max(paths.radii[i] * 0.65, scale * 0.019)
            : age > study.time
              ? 0
              : scale * 0.007 * (1 - age / 49);
        m.makeScale(size, size, size).setPosition(p.x, p.y, p.z);
        mesh.setMatrixAt(j, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <>
      {[0, 1].map((i) => (
        <instancedMesh
          key={i}
          ref={i ? outer : inner}
          name={i ? 'Outer fragment' : 'Inner fragment'}
          args={[undefined, undefined, 97]}
          frustumCulled={false}
          renderOrder={5}
          raycast={() => {}}
        >
          <sphereGeometry args={[1, 10, 8]} />
          <meshBasicMaterial
            color={i ? '#65caff' : '#ffb749'}
            depthTest={false}
            depthWrite={false}
            toneMapped={false}
            transparent
          />
        </instancedMesh>
      ))}
    </>
  );
}

function Swarm({
  study,
  paths,
  tabletop,
}: {
  study: Breakup;
  paths: ReturnType<typeof decodeMoon>;
  tabletop: boolean;
}) {
  const model = useMemo(() => field(paths), [paths]);
  useEffect(() => () => model.g.dispose(), [model]);
  const ref = useRef<Group>(null);
  useFrame(({ size, gl }) => {
    const extent = model.update(study.time, study.wide);
    const portrait = !gl.xr.isPresenting && size.width < size.height * 0.9;
    // Pull back with the debris, keeping its shape and relative scale.
    ref.current!.scale.setScalar((tabletop ? 0.37 : portrait ? 0.49 : 0.98) / Math.max(620, extent));
  });
  return (
    <group ref={ref}>
      {study.trails && <Trails study={study} paths={paths} />}
      <mesh name="Ice moon fragments" geometry={model.g} frustumCulled={false} raycast={() => {}}>
        <shaderMaterial vertexShader={vertex} fragmentShader={fragment} />
      </mesh>
    </group>
  );
}

export function IceMoon({
  study,
  tabletop,
  bands,
  tap,
}: {
  study: Breakup;
  tabletop: boolean;
  bands: Texture | null | undefined;
  tap?: () => void;
}) {
  const [paths, setPaths] = useState<ReturnType<typeof decodeMoon>>();
  const attempt = study.attempt;
  useEffect(() => {
    const controller = new AbortController();
    fetch('/models/ice-moon.bin', { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error('No ice moon');
        const data = decodeMoon(new Int16Array(await r.arrayBuffer()));
        if (!controller.signal.aborted) {
          setPaths(data);
          study.setStatus('ready');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) study.setStatus('failed');
      });
    return () => controller.abort();
  }, [study, attempt]);
  const frame = useRef<Group>(null);

  const uniforms = useMemo(() => ({ bands: { value: bands }, loaded: { value: !!bands } }), [bands]);
  useFrame(() => {
    frame.current!.rotation.set(study.tilt, study.yaw, -0.28, 'ZXY');
  });
  const radius = (ringFrames.saturn.radius / orbitRadii[Number(study.wide)]) * (tabletop ? 0.2 : 100);
  return (
    <group position={tabletop ? [0, -0.085, -1.14] : [0, 0, -2]} name="Tidal breakup" ref={frame}>
      <mesh
        name="Saturn above the ice moon"
        position-z={tabletop ? -0.62 : -100}
        scale={[radius, radius * 0.902, radius]}
        raycast={() => {}}
      >
        <sphereGeometry args={[1, 96, 64]} />
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={`
      varying vec3 n; varying vec2 st;
      void main(){n=normal;st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
     `}
          fragmentShader={`
      varying vec3 n;varying vec2 st;
      uniform sampler2D bands;uniform bool loaded;
      ${light}
      void main(){
        vec3 N=normalize(n);
        float d=dot(N,sun);
        float rim=pow(1.-clamp(dot(N,normalize(vec3(0,0,1)-N*${(ringFrames.saturn.radius / orbitRadii[Number(study.wide)]).toFixed(6)})),0.,1.),4.);
        vec3 cloud=loaded?texture2D(bands,st).rgb:vec3(.7,.52,.34);
        float latitude=st.y+.0007*sin(45.*st.x+11.*st.y);
        float streak=.053*sin(latitude*125.)+.037*sin(latitude*420.)+.015*sin(latitude*950.);
        cloud=pow(cloud,vec3(1.15))*(1.+streak);
        vec3 col=cloud*vec3(.94,.79,.59)*(.021+.88*smoothstep(-.13,1.,d));
        col+=vec3(.38,.29,.18)*rim*smoothstep(-.12,.52,d);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}
        />
      </mesh>
      {paths && <Swarm study={study} paths={paths} tabletop={tabletop} />}
      <mesh
        name="Compare ice orbits"
        onPointerDown={(e) => {
          e.stopPropagation();
          tap?.();
        }}
      >
        <sphereGeometry args={[tabletop ? 0.18 : 0.38, 18, 12]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  );
}

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Matrix4,
  Vector3,
  type Mesh,
  DoubleSide,
  type InstancedMesh,
  Group,
  IcosahedronGeometry,
  InstancedBufferGeometry,
  InstancedBufferAttribute,
  type Texture,
} from 'three';
import { ringFrames } from '../../data/ringBands';
import { Distance } from './DistanceBadge';
import { markers } from './fragmentDistance';
import { decodeMoon, orbitChart, orbitRadii, type Breakup } from './breakup';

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
function Trails({
  study,
  paths,
  wide,
}: {
  study: Breakup;
  wide: boolean;
  paths: ReturnType<typeof decodeMoon>;
}) {
  const inner = useRef<InstancedMesh>(null);
  const outer = useRef<InstancedMesh>(null);
  const m = useMemo(() => new Matrix4(), []);
  useFrame(() => {
    for (const [i, mesh] of [
      [markers[0], inner.current!],
      [markers[1], outer.current!],
    ] as const) {
      const scale = 1 / mesh.parent!.scale.x;
      for (let j = 0; j < 97; j++) {
        const age = 0.5 * j;
        const p = paths.fragment(i, Math.max(0, study.time - age), wide);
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

// Align the two local frames and magnify both piles together.
const chartScale = orbitChart.distanceScale;
const planetZ = -0.235 - orbitRadii[0] * chartScale;

function Orbits() {
  return (
    <group position-z={planetZ}>
      {orbitRadii.map((km) => {
        const radius = km * chartScale;
        return (
          <mesh key={km} name={'Orbit ' + km} rotation-x={Math.PI / 2} raycast={() => {}}>
            <ringGeometry args={[radius - 0.003, radius + 0.003, 256]} />
            <meshBasicMaterial
              transparent
              opacity={0.38}
              color="#9bc9ed"
              depthWrite={false}
              side={DoubleSide}
            />
          </mesh>
        );
      })}
    </group>
  );
}

// The shader places the instances, so the default raycast only sees a
// single unscaled block at the origin. Test the actual stream, including
// its ends. Add a small angular tolerance for distant ice in a headset.
function icePicker(): Mesh['raycast'] {
  const point = new Vector3();
  return function (this: Mesh, { ray, near, far }, hits) {
    const centers = this.geometry.getAttribute('center');
    const radii = this.geometry.getAttribute('radius');
    const scale = this.matrixWorld.getMaxScaleOnAxis();
    let nearest = Infinity;
    for (let i = 0; i < centers.count; i++) {
      point.fromBufferAttribute(centers, i).applyMatrix4(this.matrixWorld);
      const distance = point.distanceTo(ray.origin);
      if (distance >= nearest || distance < near || distance > far) continue;
      const reach = radii.getX(i) * scale + 0.024 * distance;
      if (ray.distanceSqToPoint(point) <= reach * reach) nearest = distance;
    }
    if (nearest !== Infinity)
      hits.push({ object: this, distance: nearest, point: ray.at(nearest, point.clone()) });
  };
}

function Swarm({
  study,
  paths,
  tabletop,
  tap,
}: {
  study: Breakup;
  paths: ReturnType<typeof decodeMoon>;
  tabletop: boolean;
  tap?: (wide?: boolean) => void;
}) {
  const paired = study.paired;
  const pick = useMemo(() => icePicker(), []);
  const models = useMemo(() => (paired ? [field(paths), field(paths)] : [field(paths)]), [paths, paired]);
  useEffect(() => () => models.forEach((model) => model.g.dispose()), [models]);
  const groups = useRef<(Group | null)[]>([]);
  useFrame(({ size, gl }) => {
    let extent = 0;
    for (const [i, model] of models.entries()) {
      extent = Math.max(extent, model.update(study.time, paired ? i === 1 : study.wide));
    }
    const portrait = !gl.xr.isPresenting && size.width < size.height * 0.9;
    const span = paired
      ? gl.xr.isPresenting
        ? 0.95
        : Math.min(1.12, ((portrait ? 1.38 : 0.99) * size.width) / size.height)
      : tabletop
        ? 0.37
        : portrait
          ? 0.49
          : 0.98;
    const scale = span / Math.max(paired ? span / orbitChart.maxIceScale : 620, extent);
    for (const group of groups.current) group?.scale.setScalar(scale);
  });
  return models.map((model, i) => {
    const wide = paired ? i === 1 : study.wide;
    return (
      <group key={i} position-z={paired ? planetZ + orbitRadii[i] * chartScale : 0}>
        {study.trails && <Distance study={study} paths={paths} wide={wide} tabletop={tabletop} />}
        <group
          ref={(group) => {
            groups.current[i] = group;
          }}
        >
          {study.trails && <Trails study={study} wide={wide} paths={paths} />}
          <mesh
            name={i ? 'Wide ice moon fragments' : 'Ice moon fragments'}
            geometry={model.g}
            frustumCulled={false}
            raycast={paired && tap ? pick : () => {}}
            onPointerDown={
              paired && tap
                ? (e) => {
                    e.stopPropagation();
                    tap(wide);
                  }
                : undefined
            }
          >
            <shaderMaterial vertexShader={vertex} fragmentShader={fragment} />
          </mesh>
        </group>
        {!paired && (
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
        )}
      </group>
    );
  });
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
  tap?: (wide?: boolean) => void;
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
          study.setStatus('ready', data.fragment);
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
    frame.current!.rotation.set(study.tilt, study.yaw, study.paired ? -0.13 : -0.28, 'ZXY');
  });
  const radius = study.paired
    ? orbitChart.saturnRadius
    : (ringFrames.saturn.radius / orbitRadii[Number(study.wide)]) * (tabletop ? 0.2 : 100);
  return (
    <group
      position={tabletop ? [0, -0.085, -1.14] : [0, 0, -2]}
      name="Tidal breakup"
      ref={frame}
      scale={study.paired && tabletop ? 0.39 : 1}
    >
      {study.paired && <Orbits />}
      <mesh
        name="Saturn above the ice moon"
        position-z={study.paired ? planetZ : tabletop ? -0.62 : -100}
        scale={[radius, radius * 0.902, radius]}
        raycast={() => {}}
      >
        <sphereGeometry args={[1, 96, 64]} />
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={`
      varying vec3 n; varying vec2 st; varying float facing;
      void main(){
        n=normal;
        st=uv;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        facing=dot(normalize(normalMatrix*normal),normalize(-eye.xyz));
        gl_Position=projectionMatrix*eye;
      }
     `}
          fragmentShader={`
      varying vec3 n;varying vec2 st; varying float facing;
      uniform sampler2D bands;uniform bool loaded;
      ${light}
      void main(){
        vec3 N=normalize(n);
        float d=dot(N,sun);
        float rim=pow(1.-clamp(facing,0.,1.),4.);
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
      {paths && <Swarm study={study} paths={paths} tabletop={tabletop} tap={tap} />}
    </group>
  );
}

import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  DoubleSide,
  Group,
  Mesh,
  ShaderMaterial,
  MathUtils,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import { grainMap } from './grainMap';
import type { RingVisit } from './edge';
import type { WaveView } from './pan';

// Local kilometres. The shape is illustrative. A co-rotating snapshot
// keeps the corrugations fixed while the Sun moves. See Cassini PIA11654.
function sheet(side: number) {
  const mesh = new PlaneGeometry(264, 1, 528, 36);
  const p = mesh.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const d = 85 * (p.getY(i) + 0.5) ** 2;
    const along = -side * x;
    const amplitude = MathUtils.smoothstep(along, -6, 11) * Math.exp(-Math.max(0, along - 15) / 135);
    const phase = along * 0.205 + 0.17 * Math.sin(along * 0.31);
    const z = 21 + 3.8 * amplitude * Math.cos(phase);
    const lip = (side < 0 ? 1.5 : 0.8) * amplitude * Math.sin(phase - 0.55);
    p.setXYZ(i, x, lip * Math.exp(-d / 4.5), side * (z + d));
    mesh.attributes.uv.setXY(i, d, lip);
  }
  mesh.computeVertexNormals();
  return mesh;
}

const vertex = `
varying vec3 p,n;
varying vec2 edge;
void main(){
  p=position; n=normal; edge=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const common = `
varying vec3 p,n;
uniform sampler2D grain;
uniform float slope;
float noiseAt(vec2 q){return texture2D(grain,q/512.).r;}
`;
const ice =
  common +
  `
varying vec2 edge;
void main(){
  float d=edge.x;
  // Sun in +z. On the far bank the maximum blocker of a ray along
  // this exponential profile is the lip or the receiver itself.
  float shade=0.;
  // A depressed near edge faces away from the Sun. The opposite lip
  // rises at most 0.8 km over a gap wider than 34 km, below the ray
  // from level ice even at the grazing setting.
  if (p.z>0.) shade=.8*smoothstep(.0,.05,-p.y/4.5-slope);
  if(p.z<0.){
    float clearance=edge.y-p.y-d*slope;
    float blur=.025+.002*d;
    shade=smoothstep(-blur,blur,clearance)*smoothstep(.0,.65,d);
    // Project the roughly 8 km moon onto the same receivers.
    float miss=length(vec2(p.x/1.15,(p.y-p.z*slope)*inversesqrt(1.+slope*slope)/.85));
    shade=max(shade,1.-smoothstep(3.8,4.2,miss));
  }
  float r=abs(p.z);
  float bands=noiseAt(vec2(.018*p.x, r*.48))*.28+noiseAt(vec2(.041*p.x,r*3.1))*.19
    +noiseAt(vec2(.12*p.x,6.*d))*.15;
  float grit=noiseAt(p.xz*6.)-.5;
  float strand=exp(-d*.14);
  float incidence=dot(normalize(n)*sign(n.y),normalize(vec3(0.,slope,1.)));
  float relief=clamp((incidence-slope)*5.,-.58,1.25);
  float brightness=(.22+bands+grit*.48+strand*.12+.1*sin(r*.76)+.064*cos(r*3.17))*(1.+relief*.65);
  vec3 col=mix(vec3(.68,.71,.76),vec3(1.,.91,.75),strand);
  col*=brightness*mix(1.,.048,shade);
  float fade=(1.-smoothstep(96.,131.,abs(p.x)))*(1.-smoothstep(57.,84.,d));
  gl_FragColor=vec4(col,fade*smoothstep(-.05,.28,d+.3*grit));
  #include <colorspace_fragment>
}`;

function satellite() {
  const mesh = new SphereGeometry(1, 96, 48);
  const v = new Vector3();
  const p = mesh.attributes.position;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const ridge = 0.075 * Math.exp(-Math.abs(v.y + 0.05 * v.x) * 13);
    const rock =
      0.037 * Math.sin(v.x * 9 + v.z * 5) * Math.cos(v.y * 11) + 0.019 * Math.sin(v.y * 22 + v.x * 13);
    v.multiplyScalar(4 * (1 + ridge + rock));
    p.setXYZ(i, 1.15 * v.x, 0.85 * v.y, v.z);
  }
  mesh.computeVertexNormals();
  return mesh;
}
const rock =
  common +
  `
void main(){
  float grain=noiseAt((p.xy+p.z*.36)*4.);
  float diffuse=max(0.,dot(normalize(n),normalize(vec3(0.,slope,1.))));
  gl_FragColor=vec4(vec3(.94,.83,.68)*(.055+diffuse)*(.6+.88*grain),1.);
  #include <colorspace_fragment>
}`;

export function DaphnisWaves({ view, waves, tap }: { view: RingVisit; waves: WaveView; tap?: () => void }) {
  const table = useRef<Group>(null);
  const { banks, moon, uniforms } = useMemo(
    () => ({
      banks: [sheet(-1), sheet(1)],
      moon: satellite(),
      uniforms: { grain: { value: grainMap() }, slope: { value: 0 } },
    }),
    [],
  );
  useEffect(
    () => () => {
      banks.forEach((b) => b.dispose());
      moon.dispose();
      uniforms.grain.value.dispose();
    },
    [banks, moon, uniforms],
  );
  useFrame((_, dt) => {
    const target = Math.tan(MathUtils.degToRad(waves.high ? 18 : 1.5));
    const group = table.current;
    if (!group) return;
    group.rotation.set(waves.tilt, waves.yaw, 0, 'XYZ');
    // The browser changes camera FOV. Headsets keep their own projections.
    if (tap) group.scale.setScalar((view.tabletop ? 0.008 : 0.016) * Math.min(1.45, waves.zoom));
    const slope = (group.children[0] as Mesh<PlaneGeometry, ShaderMaterial>).material.uniforms.slope;
    const next =
      view.reduced || !slope.value
        ? target
        : Math.exp(MathUtils.damp(Math.log(slope.value), Math.log(target), 4, dt));
    for (const body of group.children) {
      (body as Mesh<PlaneGeometry | SphereGeometry, ShaderMaterial>).material.uniforms.slope.value = next;
    }
  });
  return (
    <group
      ref={table}
      name="Keeler Gap"
      position={view.tabletop ? [0, -0.06, -1.18] : [0, 0, -2]}
      scale={view.tabletop ? 0.008 : 0.016}
    >
      {banks.map((geometry, i) => (
        <mesh key={i} geometry={geometry} raycast={() => {}}>
          <shaderMaterial
            uniforms={uniforms}
            vertexShader={vertex}
            fragmentShader={ice}
            side={DoubleSide}
            transparent
            forceSinglePass
            depthWrite={false}
          />
        </mesh>
      ))}
      <mesh
        geometry={moon}
        name="Daphnis"
        onPointerDown={(e) => {
          e.stopPropagation();
          tap?.();
        }}
      >
        <shaderMaterial uniforms={uniforms} vertexShader={vertex} fragmentShader={rock} />
      </mesh>
    </group>
  );
}

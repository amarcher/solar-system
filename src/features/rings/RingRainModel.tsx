import { useSaturnClouds } from './useSaturnClouds';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  type Texture,
} from 'three';
import { ringFrames } from '../../data/ringBands';
import { polarRadius, rainLatitude, type RingRain } from './rain';

const { radius, inner, outer } = ringFrames.saturn;
const common = `
const vec3 sun=vec3(-.815,.29,.501);
uniform sampler2D rings;
uniform float clock;
vec4 band(float r){
  float t=(r*${radius}.0-${inner}.0)/${outer - inner};
  return texture2D(rings,vec2(t,.5))*step(0.,t)*step(t,1.);
}`;
const surface = `
 varying vec3 eye;
 varying vec3 p;
 varying vec2 st;
 void main(){
  p=position;st=uv;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const globe =
  common +
  `
 varying vec3 p;
 varying vec2 st;
 uniform sampler2D bands;
 uniform bool loaded;
 varying vec3 eye;
 void main(){
   vec3 shape=vec3(1.,.902,1.);
   vec3 point=normalize(p)*shape;
   vec3 n=normalize(point/(shape*shape));
   vec3 v=normalize(eye*shape-point);
   float day=dot(n,sun);
   float shadow=band(length(point.xz-sun.xz*point.y/sun.y)).a*step(point.y,0.);
   float lat=st.y+.00055*sin(45.*st.x+clock*.018+28.*st.y);
   float stripes=.04*sin(lat*125.)+.029*sin(lat*405.)+.015*sin(lat*958.);
   vec3 albedo=loaded?texture2D(bands,vec2(fract(st.x-clock*.002),st.y)).rgb:vec3(.68,.53,.34);
   float rim=pow(1.-max(0.,dot(v,n)),3.);
   vec3 color=pow(albedo,vec3(1.21))*vec3(1.04,.89,.78)*(1.+stripes);
   color*=.014+1.5*smoothstep(-.14,.95,day)*(1.-.9*shadow);
   color+=vec3(.52,.41,.27)*rim*smoothstep(-.18,.6,day)*(1.-.74*shadow);
   gl_FragColor=vec4(color,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`;
const sheet =
  common +
  `
 varying vec3 p;
 void main(){
   vec3 at=vec3(p.x,0.,-p.y);
   float r=length(at);
   vec4 ice=band(r);
   vec3 ray=normalize(sun/vec3(1.,.902,1.));
   float shade=smoothstep(.989,1.011,length(at+ray*max(0.,-dot(ray,at))));
   float dust=sin(r*680.+.04*sin(atan(at.z,at.x)*8.))*(1.-smoothstep(.0001,.009,fwidth(r)));
   gl_FragColor=vec4(ice.rgb*(.095+shade*1.02)*(1.+.11*dust),min(1.,ice.a*1.22));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`;

// Each strand is a narrow ribbon with a feathered edge. A pulse travels
// from the equatorial crossing to the atmosphere in either hemisphere.
function streams() {
  const xyz: number[] = [],
    flow: number[] = [],
    indices: number[] = [];
  let seed = 45;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let j = 0; j < 216; j++) {
    const l = 1.26 + random() * 0.69;
    const phi = 2 * Math.PI * random(),
      sign = j % 2 ? 1 : -1;
    const end = rainLatitude(l),
      start = random(),
      speed = 0.14 + 0.19 * random();
    const width = 0.008 + 0.012 * random(),
      power = 0.32 + 0.68 * random();
    for (let i = 0; i <= 42; i++) {
      const t = i / 42,
        a = t * end,
        r = l * Math.cos(a) ** 2;
      const b = xyz.length / 3;
      for (const side of [-1, 1]) {
        const angle = phi + side * width;
        xyz.push(
          Math.sin(angle) * Math.cos(a) * r,
          Math.sin(a) * r * sign,
          Math.cos(angle) * Math.cos(a) * r,
        );
        flow.push(side, t, start, speed, power);
      }
      if (i) indices.push(b - 2, b - 1, b, b, b - 1, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  const tracks: number[] = [],
    intensity: number[] = [];
  for (let i = 0; i < flow.length; i += 5) {
    tracks.push(...flow.slice(i, i + 4));
    intensity.push(flow[i + 4]);
  }
  g.setAttribute('pathData', new Float32BufferAttribute(tracks, 4));
  g.setAttribute('power', new Float32BufferAttribute(intensity, 1));
  g.setIndex(indices);
  return g;
}
const water = `
 varying vec4 track;
 varying float flux;
 uniform float clock;
 void main(){
   float u=track.y;
   float phase=fract(track.z+clock*track.w);
   float t=phase*phase*1.55;
   float tip=exp(-abs(u-t)*54.);
   float trail=exp(-max(0.,t-u)*6.)*smoothstep(-.02,0.,t-u);
   float profile=1.-smoothstep(.0,1.,abs(track.x));
   float beam=(.062+trail*.72+tip*1.25)*flux;
   gl_FragColor=vec4(vec3(.055,.54,1.)+tip*.45,profile*beam*smoothstep(.0,.085,u));
 }`;
export function RingRainModel({
  model,
  bands,
  rings,
  tabletop,
  tap,
}: {
  model: RingRain;
  bands: Texture | null;
  rings?: Texture;
  tabletop: boolean;
  tap?: () => void;
}) {
  const frame = useRef<Group>(null);
  const paths = useMemo(() => streams(), []);
  useEffect(() => () => paths.dispose(), [paths]);
  const clouds = useSaturnClouds(bands);
  const uniforms = useMemo(
    () => ({ clock: { value: 0 }, ...clouds, rings: { value: rings } }),
    [clouds, rings],
  );
  useFrame(({ size, gl }) => {
    const g = frame.current!;
    g.rotation.set(model.tilt, model.yaw, -0.17, 'ZXY');
    const portrait = !gl.xr.isPresenting && size.width / size.height < 0.9;
    g.scale.setScalar(
      tabletop
        ? 0.22
        : portrait
          ? (0.746 * size.width) / size.height
          : 0.62 * Math.min(1, size.width / size.height),
    );
    g.children.forEach((obj) => {
      const mat = (obj as import('three').Mesh<BufferGeometry, import('three').ShaderMaterial>).material;
      mat.uniforms.clock.value = model.seconds;
    });
  });
  return (
    <group ref={frame} name="Saturn ring rain" position={tabletop ? [0, -0.08, -1.24] : [0, 0, -2.55]}>
      <mesh
        scale-y={polarRadius}
        name="Saturn under ring rain"
        onPointerDown={(e) => {
          e.stopPropagation();
          tap?.();
        }}
      >
        <sphereGeometry args={[1, 128, 80]} />
        <shaderMaterial uniforms={uniforms} vertexShader={surface} fragmentShader={globe} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} renderOrder={1} raycast={() => {}}>
        <ringGeometry args={[inner / radius, outer / radius, 320]} />
        <shaderMaterial
          transparent
          forceSinglePass
          side={DoubleSide}
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={surface}
          fragmentShader={sheet}
        />
      </mesh>
      <mesh name="Charged grains" geometry={paths} visible={model.visible} renderOrder={2} raycast={() => {}}>
        <shaderMaterial
          transparent
          forceSinglePass
          side={DoubleSide}
          blending={AdditiveBlending}
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={`
      attribute vec4 pathData;attribute float power;varying vec4 track;varying float flux;
      void main(){track=pathData;flux=power;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
          fragmentShader={water}
        />
      </mesh>
    </group>
  );
}

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, BufferGeometry, Float32BufferAttribute, type Group } from 'three';
import { marsSky, useMarsWeather } from '../features/pilot/marsSky';
import { altitude, row, metresPerUnit, type MelasFlight } from './melasFlight';

// Preserve every measured cell across the selectable region. A coarser
// skirt extends into the surrounding MOLA crop beyond the dust horizon.
function axis(count: number) {
  const result = [];
  for (let i = -112; i < count + 112;) {
    result.push(i);
    i += i < -8 || i >= count + 8 ? 4 : 1;
  }
  return result;
}
function flightMesh(grid: DataView, col: number) {
  const x = axis(256),
    z = axis(192),
    n = x.length;
  const pos = [],
    tri = [],
    light = [];
  for (const [j, v] of z.entries())
    for (const [i, u] of x.entries()) {
      const h = altitude(grid, u, v);
      pos.push(u * col, h, v * row);
      // Sample along the solar bearing for a soft terrain shadow and
      // estimate ambient exposure to the surrounding slopes.
      let slope = 0,
        shade = 0;
      for (let r = 1; r <= 48; r += r < 12 ? 1 : 3) {
        if (v - r < -128) break;
        slope = Math.max(slope, (altitude(grid, u + r, v - r) - h) / (r * 650));
      }
      for (const k of [-8, 8])
        for (const l of [-8, 8]) shade += Math.max(0, altitude(grid, u + k, v + l) - h);
      light.push(slope, Math.min(1, shade / 8000));
      const a = j * n + i;
      if (i && j) tri.push(a - n - 1, a - 1, a - n, a - n, a - 1, a);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('exposure', new Float32BufferAttribute(light, 2));
  g.setIndex(tri);
  g.computeVertexNormals();
  return g;
}

const sky = `
vec3 horizon=vec3(.96,.693,.491);
vec3 atmosphere(vec3 ray){
 float h=max(0.,ray.y);
 float sun=max(dot(ray,normalize(vec3(.71,.37,-.72))),0.);
 vec3 air=mix(horizon,vec3(.41,.302,.281),1.-exp(-h*3.3));
 air+=vec3(.18,.23,.31)*pow(sun,12.)+vec3(.28,.31,.37)*pow(sun,140.);
 return air+vec3(.6,.54,.49)*smoothstep(.99985,.99996,sun);
}
`;
const vertex = `
attribute vec2 exposure;
varying vec2 shadow;
varying vec3 point,face,ray;
uniform vec3 eye;
void main(){
 point=position;
 face=normal;
 shadow=exposure;
 ray=position-eye;
 vec3 p=position;
 p.y-=dot(ray.xz,ray.xz)/6780000.;
 gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.));
}`;
const fragment =
  sky +
  `
varying vec3 point,face,ray;
varying vec2 shadow;
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
 float dist=length(ray);
 vec3 normal=normalize(face);
 vec3 sun=normalize(vec3(.71,.37,-.72));
 vec2 p=point.xz;
 float mottling=noise2(p*.00043);
 float slope=1.-normal.y;
 float rock=smoothstep(.013,.13,slope+.04*(mottling-.5));
 float pixel=max(length(dFdx(p)),length(dFdy(p)));
 float chips=(noise2(p*.069)-.5)*(1.-smoothstep(4.,15.,pixel));
 float grain=noise2(p*.004)+.5*noise2(p*.017)+.25*(.5+chips);
 float ripple=dot(p,vec2(.078,.054))+grain*9.+mottling*11.+noise2(p*.016)*4.;
 float drift=(1.-rock)*(1.-smoothstep(12.,46.,pixel))*smoothstep(.25,.75,mottling);
 float ridge=sin(ripple+.62*sin(ripple));
 vec2 rough=vec2(chips,noise2(p.yx*.048)-.5)*(1.-smoothstep(4.,18.,pixel));
 normal=normalize(normal+vec3(.10*rough.x,0.,.10*rough.y)+drift*.06*ridge*vec3(.81,0.,.58));
 float bed=point.y+64.*mottling+16.*grain;
 float band=noise2(vec2(bed*.007,bed*.0004+.9*grain));
 float detail=1.-smoothstep(30.,140.,fwidth(bed));
 float seam=rock*(band-.5)*detail;
 vec3 dust=mix(vec3(.68,.402,.24),vec3(.89,.625,.417),mottling);
 vec3 basalt=mix(vec3(.38,.204,.144),vec3(.704,.433,.301),noise2(vec2(bed*.0016,p.x*.00014)));
 vec3 albedo=mix(dust,basalt,rock)*(1.+.28*(grain-.875)+.32*seam+.16*chips+.06*drift*ridge);
 float direct=max(0.,dot(normal,sun))*(1.-smoothstep(.29,.44,shadow.x));
 vec3 c=albedo*(vec3(.49,.45,.44)*(1.-.52*shadow.y)+vec3(1.12,1.06,.96)*direct);
 vec3 air=atmosphere(normalize(ray));
 float haze=1.-exp(-dist*.000026)*(1.-smoothstep(27000.,45000.,dist));
 gl_FragColor=vec4(mix(c,air,haze),1.);
}`;

export function MelasFlightView({ flight, arrived }: { flight: MelasFlight; arrived: () => void }) {
  const terrain = useRef<Group>(null);
  const mesh = useMemo(() => flightMesh(flight.grid, flight.col), [flight.grid, flight.col]);
  const tile = useMarsWeather();
  const skyUniforms = useMemo(
    () => ({ eye: { value: flight.eye }, weatherField: { value: tile } }),
    [flight, tile],
  );
  const uniforms = useMemo(() => ({ eye: { value: flight.eye } }), [flight]);
  useEffect(() => () => mesh.dispose(), [mesh]);
  useFrame((_, dt) => {
    if (flight.advance(dt)) arrived();
    terrain.current!.position.copy(flight.eye).multiplyScalar(-1 / metresPerUnit);
  });
  return (
    <group position={flight.anchor} rotation-y={flight.yaw}>
      <mesh raycast={() => {}} frustumCulled={false} renderOrder={1} name="Martian sky">
        <sphereGeometry args={[380, 48, 24]} />
        <shaderMaterial
          side={BackSide}
          depthWrite={false}
          toneMapped={false}
          uniforms={skyUniforms}
          vertexShader={`varying vec3 dir;void main(){
            dir=position;
            gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);
          }`}
          fragmentShader={
            marsSky +
            `
            uniform vec3 eye;
            varying vec3 dir;
            void main(){
              vec3 d=normalize(dir);
              vec3 sun=normalize(vec3(.71,.37,-.72));
              float h=max(0.,d.y);
              float height=max(10000.,31000.-eye.y);
              float range=2.*height/(sqrt(h*h+2.*height/3389500.)+h);
              vec2 field=(eye.xz+d.xz*range)/18000.;
              vec3 sky=martianSky(d,d.y,sun,sun.y,field);
              // The canyon renderer writes display colors directly.
              vec3 tint=sky*vec3(1.01,.925,.753);
              gl_FragColor=vec4(sqrt(max(tint,vec3(0.))),1.);
            }`
          }
        />
      </mesh>
      <group ref={terrain} scale={1 / metresPerUnit}>
        <mesh
          name={flight.olympus ? 'Olympus flight' : 'Melas flight'}
          geometry={mesh}
          userData={{ flight }}
          raycast={() => {}}
          frustumCulled={false}
        >
          <shaderMaterial
            vertexShader={vertex}
            fragmentShader={fragment}
            uniforms={uniforms}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

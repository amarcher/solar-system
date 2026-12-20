import { useMemo, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, Float32BufferAttribute, Vector3, DoubleSide, BackSide, MathUtils } from 'three';
import { loadedEngine } from '../astronomy/AstronomyService';
import { floorSite, elevation, lunarRadius } from '../features/pilot/tycho';
import { tychoSky } from '../features/pilot/tychoSky';
import { maximum, type LunarShadow } from './lunarShadow';

const east = new Vector3().crossVectors(new Vector3(0, 1, 0), floorSite).normalize();
const north = new Vector3().crossVectors(floorSite, east);
function local(v: Vector3) {
  return new Vector3(v.dot(east), v.dot(floorSite), -v.dot(north));
}
function relief() {
  const positions: number[] = [],
    indices: number[] = [];
  const eye = lunarRadius + elevation(floorSite)!.meters + 6;
  const spokes = 256;
  for (let i = 0; i <= 144; i++) {
    const a = (52000 * (i / 144) ** 2) / lunarRadius;
    for (let j = 0; j < spokes; j++) {
      const az = (2 * Math.PI * j) / spokes;
      const v = floorSite
        .clone()
        .multiplyScalar(Math.cos(a))
        .addScaledVector(east, Math.sin(a) * Math.sin(az))
        .addScaledVector(north, Math.sin(a) * Math.cos(az));
      const p = local(v).multiplyScalar(lunarRadius + elevation(v)!.meters);
      positions.push(p.x, p.y - eye, p.z);
      if (i) {
        const k = i * spokes + j,
          l = i * spokes + ((j + 1) % spokes);
        indices.push(k - spokes, l, k, k - spokes, l - spokes, l);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
const vertex = `
varying vec3 p,n;
void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const common = `
varying vec3 p,n;
uniform vec3 sun,earth,direction;
uniform float sunlight,sr,er;`;
const sky =
  common +
  `
void main(){
 vec3 ray=normalize(p);
 float s=length(ray-sun),e=length(ray-earth);
 float aa=max(fwidth(e),.0002);
 vec3 red=vec3(1.,.16,.025);
 vec3 glow=vec3(1.,.77,.45)*(.4*exp(-18.*s)+1.8*exp(-60.*s))*sunlight;
 vec3 solar=vec3(1.,.92,.78)*(1.-smoothstep(sr-aa,sr+aa,s));
 vec3 limb=red*(.87*exp(-240.*abs(e-er))+.12*exp(-45.*abs(e-er)));
 gl_FragColor=vec4(limb+(glow+solar)*smoothstep(er-aa,er+aa,e),1.);
 #include <colorspace_fragment>
}`;
const ground =
  common +
  `
float hash(vec2 v){vec3 t=fract(v.xyx*.1031);t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);}
float grain(vec2 v){
 vec2 f=fract(v),i=floor(v);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
 float dust=.62+.22*grain(p.xz*.02)+.17*grain(p.xz*.4)+.1*grain(p.xz*4.);
 float slope=max(0.,dot(normalize(n),direction));
 vec3 light=mix(vec3(.084,.019,.007),vec3(.44,.42,.4),sqrt(sunlight));
 gl_FragColor=vec4(dust*light*(.09+slope),1.);
 #include <colorspace_fragment>
}`;
export function Crater({ model }: { model: LunarShadow }) {
  const terrain = useMemo(() => relief(), []);
  useEffect(() => () => terrain.dispose(), [terrain]);
  const skyMaterial = useRef<import('three').ShaderMaterial>(null);
  const floorMaterial = useRef<import('three').ShaderMaterial>(null);
  const { yaw, u } = useMemo(
    () => ({
      yaw: MathUtils.degToRad(tychoSky(loadedEngine(), maximum).earth.azimuth),
      u: {
        sun: { value: new Vector3() },
        direction: { value: new Vector3() },
        earth: { value: new Vector3() },
        sr: { value: 0 },
        er: { value: 0 },
        sunlight: { value: 0 },
      },
    }),
    [],
  );
  useFrame(() => {
    const { sun, earth, sunlight } = tychoSky(loadedEngine(), model.time);
    const a = u.earth.value.copy(local(earth.direction)),
      b = u.sun.value.copy(local(sun.direction));
    // Magnify the pair on the sky only. Keep the physical Sun for the terrain.
    u.direction.value.copy(b);
    const angle = a.angleTo(b) * 8;
    b.projectOnPlane(a).normalize().multiplyScalar(Math.sin(angle)).addScaledVector(a, Math.cos(angle));
    const disk = skyMaterial.current!.uniforms;
    disk.er.value = 2 * Math.sin(4 * earth.radius);
    disk.sr.value = 2 * Math.sin(4 * sun.radius);
    disk.sunlight.value = floorMaterial.current!.uniforms.sunlight.value = sunlight;
  });
  return (
    <group rotation-y={yaw}>
      <mesh name="Tycho floor" geometry={terrain}>
        <shaderMaterial ref={floorMaterial} side={DoubleSide} uniforms={u} vertexShader={vertex} fragmentShader={ground} />
      </mesh>
      <mesh name="Tycho eclipse" renderOrder={-100}>
        <sphereGeometry args={[90000, 48, 32]} />
        <shaderMaterial
          ref={skyMaterial} depthWrite={false}
          side={BackSide}
          uniforms={u}
          vertexShader={vertex}
          fragmentShader={sky}
        />
      </mesh>
    </group>
  );
}

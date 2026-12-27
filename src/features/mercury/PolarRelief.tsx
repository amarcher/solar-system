import { RealisticStarField } from '../../components/scene/RealisticStarField';
import { useTexturePath } from '../../utils/textures';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdditiveBlending,
  DataArrayTexture,
  DoubleSide,
  BufferAttribute,
  BufferGeometry,
  Sphere,
  Group,
  LinearFilter,
  Mesh,
  RedFormat,
  ShaderMaterial,
  Vector3,
} from 'three';
import { polarMesh, type PolarMesh } from './polarMesh';
import type { Dawn } from './dawn';
import { frames, polarSun, readPolar, size, threeDayTurn } from './polar';

type Relief = Pick<ReturnType<typeof readPolar>, 'light' | 'cold'> & PolarMesh;
const cache = new Map<boolean, Relief>();
const loading = new Map<boolean, Promise<Relief>>();
function load(lunar: boolean, xr: boolean) {
  // An immediate return to the site can overlap the first mesh build.
  const pending = loading.get(lunar);
  if (pending) return pending;
  const request = fetchMap(lunar, xr).finally(() => loading.delete(lunar));
  loading.set(lunar, request);
  return request;
}
async function fetchMap(lunar: boolean, xr: boolean) {
  const res = await fetch(lunar ? '/terrain/shackleton.bin' : '/terrain/prokofiev.bin');
  if (!res.ok || !res.body) throw Error('Missing polar terrain');
  const raw = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const { height, cold, light } = readPolar(raw);
  const terrain = { cold, light, ...(await polarMesh(height, lunar, size, xr)) };
  cache.set(lunar, terrain);
  return terrain;
}
function createMap(data: Relief) {
  const relief = new BufferGeometry();
  relief.setAttribute('position', new BufferAttribute(data.position, 3));
  relief.setAttribute('normal', new BufferAttribute(data.normal, 3));
  relief.setIndex(new BufferAttribute(data.index, 1));
  relief.setAttribute('cold', new BufferAttribute(data.cold, 1, true));
  // Bound the entire square including the largest possible int16 height
  // in either projection, without scanning 103,041 vertices at first draw.
  relief.boundingSphere = new Sphere(new Vector3(), 2.5);
  const light = new DataArrayTexture(data.light, size, size, frames);
  light.format = RedFormat;
  light.minFilter = light.magFilter = LinearFilter;
  light.needsUpdate = true;
  return { relief, light };
}
const vertex = `
attribute float cold;
varying vec3 p,slope;
varying float trapped;
void main(){
 p=position;
 slope=normal;
 trapped=cold;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const surface = `
uniform highp sampler2DArray atlas;
uniform float frame,mark,scaleSlope;
uniform vec3 sun;
varying vec3 p,slope;
varying float trapped;
float grain(vec2 uv){
 vec3 p3=fract(vec3(uv.xyx)*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 v){
 vec2 f=fract(v),i=floor(v);
 f=f*f*(3.-2.*f);
 return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);
}
void main(){
 float d=length(p.xz);
 if(d>1.)discard;
 vec2 uv=(p.xz*.5+.5)*(320./321.)+.5/321.;
 float a=floor(frame);
 float visible=mix(texture(atlas,vec3(uv,a)).r,texture(atlas,vec3(uv,mod(a+1.,96.))).r,fract(frame));
 vec3 normal=normalize(slope);
 vec3 physical=normalize(normal*vec3(scaleSlope,1.,scaleSlope));
 float sunlit=visible*sqrt(max(dot(physical,sun),0.)*4.);
 float fill=.5+.5*dot(normal,normalize(vec3(-.55,.32,.8)));
 float textureValue=.62+.23*noise(p.xz*36.)+.23*noise(p.xz*149.)+.19*noise(p.xz*420.);
 vec3 rock=vec3(.07,.084,.113)*pow(fill,2.)*clamp(.74+p.y*4.,.25,1.)+vec3(.71,.63,.54)*sunlit;
 vec3 blue=vec3(.04,.34,.66)*(.33+fill*.77);
 vec3 col=mix(rock,blue,smoothstep(.14,.85,trapped)*mark)*textureValue;
 col*=1.-smoothstep(.88,1.,d);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const glow = `
varying vec2 st;
void main(){
 float r=length(st);
 vec3 sunlight=vec3(1.,.59,.19)*(.48*exp(-5.*r)+.8*exp(-19.*r));
 sunlight+=vec3(1.,.97,.85)*(1.-smoothstep(.103,.131,r));
 gl_FragColor=vec4(sunlight,1.-smoothstep(.64,1.,r));
 #include <colorspace_fragment>
}`;
function Terrain({ data, model, xr }: { data: Relief; model: Dawn; xr: boolean }) {
  const { relief, light } = useMemo(() => createMap(data), [data]);
  const uniforms = useMemo(
    () => ({
      scaleSlope: { value: model.lunar ? 1 : 0.25 },
      atlas: { value: light },
      frame: { value: 0 },
      mark: { value: 0 },
      sun: { value: new Vector3() },
    }),
    [light, model.lunar],
  );
  const map = useRef<Group>(null),
    arc = useRef<Group>(null),
    path = useRef<Mesh>(null),
    disc = useRef<Mesh>(null),
    shader = useRef<ShaderMaterial>(null);
  useEffect(() => {
    model.ready();
    return () => {
      relief.dispose();
      light.dispose();
    };
  }, [model, relief, light]);
  useFrame((_, dt) => {
    const site = model.polar;
    if (!site) return;
    model.tick(dt);
    if (arc.current) {
      arc.current.visible = !!site.interval;
      if (site.interval) {
        arc.current.rotation.y = Math.PI / 2 - site.interval.start * Math.PI / 180;
        path.current!.geometry.setDrawRange(0, 6 * Math.round(64 * site.interval.progress));
      }
    }
    const { east, up, south, frame } = polarSun(site.angle, model.lunar);
    const u = shader.current!.uniforms;
    u.frame.value = frame;
    u.mark.value = site.cold ? 1 : 0;
    u.sun.value.set(east, up, south);
    map.current!.rotation.set(model.pitch, model.target, 0, 'XYZ');
    map.current!.scale.setScalar(xr ? 0.51 * model.zoom : 1);
    disc.current!.position.set(east, up, south).multiplyScalar(1.105);
  });
  return (
    <group
      ref={map}
      position={xr ? [0, -0.08, -1.35] : [0, 0, 0]}
      name={model.lunar ? 'Shackleton relief' : 'Prokofiev relief'}
    >
      <mesh geometry={relief} name={model.lunar ? 'Lunar polar shadows' : 'Mercury polar shadows'}>
        <shaderMaterial
          ref={shader}
          vertexShader={vertex}
          fragmentShader={surface}
          uniforms={uniforms}
          side={DoubleSide}
        />
      </mesh>
      <mesh
        position-y={model.lunar ? 1.105 * Math.sin(Math.PI / 120) : 0}
        rotation-x={Math.PI / 2 - (model.lunar ? 0 : 4.23 * Math.PI) / 180}
      >
        <ringGeometry args={[1.103, 1.106, 256]} />
        <meshBasicMaterial color="#efc584" transparent opacity={0.37} side={DoubleSide} depthWrite={false} />
      </mesh>
      {model.lunar && (
        <group ref={arc} name="Three days of sunlight" position-y={1.105 * Math.sin(Math.PI / 120)} visible={false}>
          <mesh ref={path} rotation-x={Math.PI / 2}>
            <ringGeometry args={[1.095, 1.114, 64, 1, 0, threeDayTurn * Math.PI / 180]} />
            <meshBasicMaterial color="#ffc46b" side={DoubleSide} toneMapped={false} />
          </mesh>
          <mesh position-x={1.105} rotation-x={Math.PI / 2}>
            <ringGeometry args={[0.023, 0.035, 32]} />
            <meshBasicMaterial color="#ffe1af" side={DoubleSide} toneMapped={false} />
          </mesh>
        </group>
      )}
      <mesh ref={disc} name="Polar Sun" frustumCulled={false}>
        <planeGeometry args={[0.46, 0.46]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          vertexShader={`
 varying vec2 st;
 void main(){
 st=uv*2.-1.;
 vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
 center.xy+=position.xy*length(modelViewMatrix[0].xyz);
 gl_Position=projectionMatrix*center;
 }`}
          fragmentShader={glow}
        />
      </mesh>
    </group>
  );
}
export function PolarRelief({ model, xr }: { model: Dawn; xr: boolean }) {
  return <PolarMap key={String(model.lunar)} model={model} xr={xr} />;
}
function PolarMap({ model, xr }: { model: Dawn; xr: boolean }) {
  const [data, setData] = useState(() => cache.get(model.lunar));
  useEffect(() => {
    let alive = true;
    if (!data)
      void load(model.lunar, xr)
        .then((v) => {
          if (alive) setData(v);
        })
        .catch(() => {
          if (alive && model.polar) {
            model.polar.failed = true;
            model.paused = true;
            model.notes = true;
            model.changed();
          }
        });
    return () => {
      alive = false;
    };
  }, [data, model, xr]);
  return (
    <>
      {!xr && (
        <>
          <color attach="background" args={['#02050b']} />
          <RealisticStarField sizeScale={0.88} />
        </>
      )}
      {data ? <Terrain model={model} data={data} xr={xr} /> : <Preview lunar={model.lunar} xr={xr} />}
    </>
  );
}
function Preview({ xr, lunar }: { xr: boolean; lunar: boolean }) {
  const map = useTexturePath(lunar ? '/scenes/shackleton.webp' : '/scenes/prokofiev.jpg');
  return map ? (
    <mesh
      position-z={xr ? -1.35 : 0}
      scale={xr ? 0.51 : 1}
      name={lunar ? 'Shackleton preview' : 'Prokofiev preview'}
    >
      <planeGeometry args={[2.8, 2.1]} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  ) : null;
}

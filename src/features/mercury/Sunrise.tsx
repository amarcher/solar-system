import { PolarRelief } from './PolarRelief';
import { useSyncExternalStore } from 'react';
import { Scope } from '../interior/Scope';
import { createPortal, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import { BackSide, PerspectiveCamera, Scene, Vector3 } from 'three';
import { loadTerrain, terrainReady } from '../pilot/rockyWorld';
import { solar, type Dawn } from './dawn';
import { ridge } from './ridge';

const common = `
uniform vec3 sun;
uniform float angle, radius, light;
varying vec3 ray;
float hash(vec2 a){
 vec3 p=fract(a.xyx*vec3(.1031,.11369,.13787));
 p+=dot(p,p.yzx+19.19);
 return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec3 flare(vec3 dir){
 float r=length(dir-sun)/radius;
 return light*(vec3(1.,.79,.47)*.52*exp(-.8*r)+vec3(.9,.65,.42)*.18*exp(-r*.19));
}
`;
const sky =
  common +
  `
void main(){
 vec3 dir=normalize(ray);
 float r=length(dir-sun)/radius;
 float aa=max(.0001,fwidth(r));
 float disc=1.-smoothstep(1.-aa,1.+aa,r);
 float emission=1.-.42*(1.-sqrt(max(0.,1.-r*r)));
 vec3 color=vec3(.002,.004,.009)+flare(dir)+light*vec3(.88,.60,.3)*exp(-max(0.,r-1.)*10.);
 color+=disc*vec3(1.65,1.44,1.24)*emission;
 gl_FragColor=vec4(color,1.);
}`;
const rock =
  common +
  `
varying vec3 slope,point;
varying float rim;
// Filter the small impact rims in surface space, including at grazing angles.
vec2 pits(vec2 q){
 vec2 cell=floor(q);
 vec2 delta=fract(q)-.5-.23*(vec2(hash(cell+7.),hash(cell+4.))-.5);
 float scale=.07+.245*pow(hash(cell+15.),3.);
 float r=length(delta)/scale;
 float fade=1.-smoothstep(.12,.9,length(fwidth(q))/scale);
 float ring=exp(-25.*(r-1.)*(r-1.));
 float bowl=1.-smoothstep(.35,1.,r);
 float gradient=.39*ring*(1.-r)*9.+.36*bowl;
 return fade*vec2(ring*.4-bowl*.53,gradient*delta.y/max(.001,length(delta)));
}
float grain(vec2 q){
 float mask=1.-smoothstep(.25,1.,length(fwidth(q)));
 return (noise(q)-.5)*mask;
}
void main(){
 vec3 N=normalize(slope);
 vec2 q=point.xz+point.y*vec2(.7,.25);
 float chips=.37*grain(q*11.)+.31*grain(q*36.)+.34*grain(q*140.)+.4*grain(q*510.)+.33*grain(q*2200.)+.28*grain(q*6500.);
 vec3 v=normalize(ray);
 float dent=clamp(.94+chips*1.7, .18,2.);
 vec2 p=point.xz+vec2(.007,.009)*grain(point.xz*43.);
 vec2 impact=pits(p*2.45)+pits(p*13.)+.8*pits(p*68.);
 dent*=max(.28,1.+impact.x);
 float incidence=dot(N,sun)+impact.y+.16*grain(q*74.);
 float visible=smoothstep(-radius,radius,angle-rim);
 float day=sqrt(max(0.,incidence+.008))*visible;
 float rimLight=pow(1.-clamp(dot(-v,N),0.,1.),3.);
 float dust=.64+.52*noise(q*.8)+.28*grain(q*7.)+.22*noise(q*.13);
 float ambient=(.026+.115*max(0.,N.y)+.035*rimLight)*(.76+.34*light);
 vec3 color=(vec3(.72,.76,.88)*ambient+day*vec3(1.1,.99,.83)*1.25)*dent*dust;
 gl_FragColor=vec4(color+flare(v)*.29,1.);
}`;
const vertex = `
varying vec3 ray;
vec4 projectLocal(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 ray=mat3(transpose(modelViewMatrix))*p.xyz;
 return projectionMatrix*p;
}`;
function Landscape({ model, xr }: { model: Dawn; xr: boolean }) {
  const { g, skyline } = useMemo(() => ridge(), []);
  const uniforms = useMemo(
    () => ({
      sun: { value: new Vector3() },
      light: { value: 0 },
      angle: { value: 0 },
      radius: { value: 0.015 },
    }),
    [],
  );
  useEffect(() => {
    model.ready();
    return () => g.dispose();
  }, [g, model]);
  useFrame((_, dt) => {
    model.tick(dt);
    const { altitude, radius } = solar(model.day, model.circular);
    uniforms.sun.value.set(0, Math.sin(altitude), -Math.cos(altitude));
    Object.assign(uniforms.angle, { value: altitude });
    Object.assign(uniforms.radius, { value: radius });
    const exposed = Math.max(0, Math.min(1, (altitude + radius - skyline) / (2 * radius)));
    Object.assign(uniforms.light, { value: Math.sqrt(exposed) });
  });
  const ground = (
    <group name="Mercury dawn landscape">
      <mesh name="Mercury solar disk" renderOrder={-10}>
        <sphereGeometry args={[180, 64, 32]} />
        <shaderMaterial
          side={BackSide}
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={vertex + 'void main(){gl_Position=projectLocal();}'}
          fragmentShader={sky}
        />
      </mesh>
      <mesh geometry={g} name="MESSENGER ridge">
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={
            vertex +
            `
 attribute float horizon;
 varying float rim;
 varying vec3 slope,point;
 void main(){
  rim=horizon;slope=normal;point=position;
  gl_Position=projectLocal();
 }`
          }
          fragmentShader={rock}
        />
      </mesh>
    </group>
  );
  if (!xr) return ground;
  return (
    <>
      {!model.room && <group scale={1000}>{ground}</group>}
      {(model.room || model.scope) && (
        <Scope name="Mercury telescope" fov={10} pitch={-0.012}>
          {ground}
        </Scope>
      )}
    </>
  );
}
export function Sunrise({ model, xr = false }: { model: Dawn; xr?: boolean }) {
  const polar = useSyncExternalStore(model.subscribe, () => !!model.polar);
  if (polar) return <PolarRelief model={model} xr={xr} />;
  return <Equator model={model} xr={xr} />;
}
function Equator({ model, xr }: { model: Dawn; xr: boolean }) {
  const [ready, setReady] = useState(() => terrainReady('mercury'));
  useEffect(() => {
    if (!ready) void loadTerrain('mercury').then(() => setReady(true));
  }, [ready]);
  return ready ? <Landscape model={model} xr={xr} /> : null;
}
export function SunriseLayer({ model }: { model: Dawn }) {
  const scene = useMemo(() => new Scene(), []);
  const camera = useMemo(() => new PerspectiveCamera(11, 1, 0.00015, 220), []);
  useFrame(({ gl, size, scene: orbit, camera: orbitCamera }) => {
    // This pass owns the canvas even before the terrain commits.
    if (!model.loaded && !model.polar?.failed) {
      gl.setRenderTarget(null);
      gl.render(orbit, orbitCamera);
      return;
    }
    const aspect = size.width / size.height;
    Object.assign(camera, {
      aspect,
      zoom: model.zoom * (model.polar ? Math.min(1, aspect) : 1),
      fov: model.polar ? 35 : 11,
      far: model.polar ? 2000 : 220,
      near: model.polar ? 0.1 : 0.00015,
    });
    camera.position.setZ(model.polar ? 4.32 : 0);
    camera.rotation.set(model.polar ? 0 : model.pitch, model.polar ? 0 : model.target, 0, 'YXZ');
    camera.updateProjectionMatrix();
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(scene, camera);
  }, 10);
  return createPortal(<Sunrise model={model} />, scene);
}

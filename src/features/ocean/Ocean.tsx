import { createPortal, useFrame } from '@react-three/fiber';
import { useMemo, useEffect, useRef } from 'react';
import {
  BackSide,
  BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  LinearMipMapLinearFilter,
  MathUtils,
  PerspectiveCamera,
  RedFormat,
  RepeatWrapping,
  Scene,
  Quaternion,
  Vector3,
} from 'three';
import { geology, generator } from './geology';
import { oceanGeometry, type OceanData } from './prepare';
import { Cryobot } from './Cryobot';
import { probeZ, type Dive, type Sea } from './dive';

function grain() {
  const random = generator(1234);
  const t = new DataTexture(
    Uint8Array.from({ length: 65536 }, () => random() * 256),
    256,
    256,
    RedFormat,
  );
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipMapLinearFilter;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const water = `
uniform float lamp;
uniform bool europa;
uniform vec3 tint;
vec3 haze(vec3 dir){
 if(europa){
   vec3 ray=normalize(dir);
   return tint*(.104+.064*ray.y);
 }
 float cone=pow(max(0.,dot(normalize(dir),normalize(vec3(.16,.4,-1.)))),4.);
 return tint*(.085+.24*cone+.08*normalize(dir).y);
}`;
const vertexShader = `
varying float forwardDepth;
varying vec3 p,v,n;
void main(){
 p=position;
 n=normal;
 vec4 mv=modelViewMatrix*vec4(position,1.);
 forwardDepth=-mv.z;
 v=mat3(transpose(modelViewMatrix))*mv.xyz;
 gl_Position=projectionMatrix*mv;
}`;
const fragmentShader =
  water +
  `
uniform sampler2D tex;
uniform float nose,probeZ;
varying float forwardDepth;
varying vec3 p,v,n;
float noise(vec2 q){return texture2D(tex,q/256.).r;}
float vein(vec2 q){return abs(noise(q)-.5);}
void main(){
 bool ice=p.y>-10.;
 vec2 q=p.xz+vec2(.17,.48)*p.y;
 if(!ice)q+=vec2(.68,-.36)*p.y;
 // Distort the grain in object space to break up stretched lines on steep faces.
 if(europa && !ice) q+=.33*vec2(noise(p.xy*2.6),noise(p.zy*2.9));
 float m=noise(q*1.3)+.45*noise(q*4.)+.24*noise(q*12.)+.11*noise(q*32.);
 float grain=noise(q*240.)-.5;
 float r=vein(q*.45+vec2(.24*m,-.23*m))+.14*vein(q*4.);
 float seam=1.-smoothstep(.005,.042+min(.08,fwidth(r)),r);
 float l=length(v);
 vec3 eye=-v/l;
 vec3 normal=normalize(n);
 float crust=grain*.15+noise(q*49.)*.32+noise(q*15.)*.45+m*.5;
 vec3 bump=normalize(vec3(dFdx(crust),dFdy(crust),.38));
 float light=max(.0,dot(normal,normalize(eye+vec3(.63,ice?-.18:.28,.14))));
 float ao=ice?clamp((7.-p.y)*.25,.16,1.):.45+.55*smoothstep(-35.,-31.,p.y);
 float gloss=pow(max(0.,dot(eye,normal)+bump.x*.11),13.);
 vec3 base=ice?
 mix(tint*.29,vec3(.88,.98,1.),smoothstep(.48,1.6,m))*(.48+crust*.65+seam*.76):
 mix(vec3(.095,.11,.13),vec3(.74,.59,.43),smoothstep(.54,1.48,m+.43*grain))*(.36+crust*.84);
 float beam=1./(1.+.026*l*l);
 vec3 lit=(base*(.19+1.82*light)*(.77+.43*bump.y)+gloss*.21)*ao*beam*1.78;
 if(europa){
   // A broad pool from the probe and a brighter core where it points.
   // View-space depth accommodates asymmetric stereo projections.
   float aim=max(0.,forwardDepth/l);
   float core=pow(aim,16.);
   vec3 transmission=exp(-vec3(.075,.032,.013)*max(0.,l-2.));
   if(ice){
     // Embedded strata and fractures stay anchored in ice space in both eyes.
     float level=p.y+.14*p.x+.06*p.z+.21*noise(p.xz*.64)+.05*m;
     float bands=noise(vec2(level*9.,level*2.))-.5;
     float frost=smoothstep(.45,1.42,m+.38*bands+.24*grain);
     vec3 iceColor=mix(vec3(.065,.35,.57),vec3(.76,.95,1.),frost);
     float scatter=.31+.69*light;
     float depth=1.-.93*smoothstep(4.2,7.8,p.y);
     float glint=pow(max(0.,dot(eye,normal)),24.);
     lit=beam*depth*(iceColor*scatter*(2.6+bands+grain*.5+seam*1.3)+.45*glint);
   }
   lit*=transmission*(.46+1.16*core+.55*pow(aim,4.));
   lit=lit/(1.+.52*lit);
   if(ice && nose>0.){
     vec3 delta=p-vec3(0.,nose+.45,probeZ);
     float radius=length(delta.xz);
     float pool=exp(-1.42*dot(delta,delta));
     // The passage opens only where the nose has reached this patch of ice.
     float melted=smoothstep(-.06,.23,p.y-nose);
     float rim=exp(-19.*abs(radius-.4))*melted;
     lit+=vec3(.36,.84,1.)*(pool*(1.2+.7*m)+rim*.54);
     lit*=1.-.86*melted*(1.-smoothstep(.34,.41,radius));
   }
   lit+=tint*(.12*core*(1.-exp(-.24*l)));
 }
 float fog=smoothstep(3.,24.,l);
 vec3 glow=europa?tint*.21*pow(max(0.,forwardDepth/l),9.):vec3(0.);
 gl_FragColor=vec4(lamp*mix(lit+haze(v)*.46,haze(v)+glow,fog),1.);
}`;
function drift({ mouths }: ReturnType<typeof geology>, vents: boolean) {
  const rand = generator(3242);
  const p: number[] = [],
    a: number[] = [];
  for (let i = 0; i < 3200; i++) {
    p.push(rand() * 32 - 16, rand() * 47 - 37, rand() * 32 - 16);
    a.push(rand(), rand(), 0);
  }
  // Fold loose sheets of suspended material through the water column.
  // Keep them in world space, so the probe passes through them in either direction.
  if (!vents) {
    for (let layer = 0; layer < 6; layer++) {
      for (let i = 0; i < 950; i++) {
        const x = rand() * 26 - 13;
        const stream = i % 3;
        const z = -8 + stream * 6 + 1.7 * Math.sin(x * .52 + layer) + (rand() + rand() - 1) * 1.9;
        const phase = layer * 7 + .38 * x + .36 * z;
        const bend = 1.5 * Math.sin(phase) + .65 * Math.cos(.42 * z - phase);
        const spread = (rand() + rand() - 1) * (.46 + .3 * Math.cos(phase * 2));
        p.push(x, -4 - layer * 4.9 + bend + spread, z);
        a.push(rand(), rand(), i % 4 === 0 ? -2 : -1);
      }
    }
    for (let i = 0; i < 190; i++) {
      p.push(0, 5.32, probeZ);
      a.push(rand(), rand(), -3);
    }
  }
  if (vents)
    for (const mouth of mouths)
      for (let i = 0; i < 155; i++) {
        p.push(...mouth.toArray());
        a.push(rand(), rand(), 1);
      }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setAttribute('seed', new Float32BufferAttribute(a, 3));
  return g;
}
const particles = `
attribute vec3 seed;
uniform float time, pixels, nose;
uniform bool europa;
varying vec3 dust;
void main(){
 vec3 p=position;
 float t=fract(seed.x+time*.104);
 float width=.011+.032*seed.y;
 float alpha=.42;
 if(seed.z< -2.5){
   // Flecks displaced from the melt front. Drive them from the same clock as the hull.
   float age=(5.44-nose)*.52-seed.x;
   float angle=seed.y*62.;
   p.xz+=vec2(sin(angle),cos(angle))*(.37+age*(.3+seed.y));
   p.y-=age*(.6+1.8*fract(seed.y*29.));
   width=.014+.037*seed.y;
   alpha=.52*smoothstep(0.,.16,age)*(1.-smoothstep(.42,1.,age));
 }else if(seed.z<0.){
   float wave=p.x*.46+p.z*.28+time*.32;
   p.xz+=vec2(.54*sin(wave),.37*cos(wave*.7));
   p.y+=.28*sin(wave+seed.y);
   bool mist=seed.z< -1.5;
   width=mist ? .47+seed.x*.64 : .012+.041*seed.y;
   alpha=mist ? .027 : .36;
 }else if(seed.z>.5){
 float angle=seed.y*62.+t*4.;
 p.y+=t*8.;
 p.xz+=vec2(sin(angle),cos(angle))*(.05+t*.55)+vec2(t*t*2.,.13*sin(t*16.));
 width=(.39+t*2.28)*(.62+.76*fract(seed.y*35.));
 alpha=.168*(1.-smoothstep(.1,.92,t));
 }else{
 p.x+=sin(seed.x*23.+time*.17)*.7;
 p.y+=.35*cos(time*.23+seed.y*26.);
 }
 vec4 mv=modelViewMatrix*vec4(p,1.);
 float l=length(mv.xyz);
 if(europa){
   float beam=pow(max(0.,-mv.z/max(.001,l)),9.);
   alpha*=.58+1.9*beam;
   width*=1.3;
 }
 dust=vec3(alpha*smoothstep(.35,2.,l)*(1.-smoothstep(6.,17.,l)),max(0.,seed.z),seed.y);
 gl_PointSize=clamp(width*pixels*projectionMatrix[1][1]/max(.2,-mv.z),1.,165.);
 gl_Position=projectionMatrix*mv;
}`;
type OceanProps = { model: Dive; cache?: ReadonlyMap<Sea, OceanData> };
export function Ocean({ model, cache, xr = false, viewCamera }: OceanProps & { xr?: boolean; viewCamera?: PerspectiveCamera }) {
  const root = useRef<Group>(null);
  const sea = model.body;
  const listener = useMemo(() => ({ ear: new Vector3(), right: new Vector3(), rotation: new Quaternion() }), []);
  const { result, snow, uniforms, mouths } = useMemo(() => {
    const geo = oceanGeometry(sea, cache?.get(sea));
    return {
      result: geo.result,
      mouths: sea === 'enceladus' ? geo.mouths : [],
      snow: drift(geo, sea === 'enceladus'),
      uniforms: {
        europa: { value: sea === 'europa' },
        lamp: { value: 1 },
        nose: { value: 0 },
        probeZ: { value: probeZ },
        time: { value: 0 },
        pixels: { value: 600 },
        tex: { value: grain() },
        tint: { value: sea === 'europa' ? [0.15, 0.57, 0.94] : [0.12, 0.67, 0.72] },
      },
    };
  }, [sea, cache]);
  useEffect(
    () => () => {
      result.dispose();
      snow.dispose();
      uniforms.tex.value.dispose();
    },
    [result, snow, uniforms],
  );
  useFrame(({ gl }, delta) => {
    const dt = Math.min(delta, 0.08);
    const viewport = xr ? gl.xr.getCamera().cameras[0]?.viewport : undefined;
    if (!model.paused && !model.reduced) Object.assign(uniforms.time, { value: uniforms.time.value + dt });
    Object.assign(uniforms.pixels, { value: (viewport?.w ?? gl.domElement.height) * 0.5 });
    Object.assign(uniforms.lamp, {
      value: MathUtils.damp(uniforms.lamp.value, model.light ? 1 : 0.018, 14, dt),
    });
    const pos = root.current!.position;
    pos.y = model.advanceDepth(dt);
    Object.assign(uniforms.nose, { value: model.advanceProbe(dt) });
    if (model.sound?.enabled) {
      const { ear, right, rotation } = listener;
      const camera = viewCamera ?? gl.xr.getCamera();
      const world = root.current!;
      world.worldToLocal(camera.getWorldPosition(ear));
      right.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      right.applyQuaternion(world.getWorldQuaternion(rotation).invert());
      const visibility = xr && gl.xr.getSession()?.visibilityState;
      model.sound.render(!!visibility && visibility !== 'visible', pos.y / 31, ear, right, mouths);
    }
  });
  return (
    <group name={model.title} ref={root}>
      <mesh>
        <sphereGeometry args={[68, 32, 18]} />
        <shaderMaterial
          side={BackSide}
          uniforms={uniforms}
          vertexShader={vertexShader}
          fragmentShader={water + `
            varying vec3 v;
            varying float forwardDepth;
            void main(){
              vec3 glow=europa?tint*.21*pow(max(0.,forwardDepth/length(v)),9.):vec3(0.);
              gl_FragColor=vec4(lamp*(haze(v)+glow),1.);
            }`}
        />
      </mesh>
      <mesh geometry={result}>
        <shaderMaterial vertexShader={vertexShader} fragmentShader={fragmentShader} uniforms={uniforms} />
      </mesh>
      <points geometry={snow} frustumCulled={false}>
        <shaderMaterial
          transparent
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={particles}
          fragmentShader={
            water +
            `
 varying vec3 dust;
 void main(){
 float r=length(gl_PointCoord-.5)*2.;
 gl_FragColor=vec4(lamp*mix(vec3(.61,.85,1.),vec3(.54,.66,.65),dust.y),dust.x*(1.-smoothstep(.0,1.,r)));
 }`
          }
        />
      </points>
      {model.probeStage !== 'hidden' && <Cryobot nose={uniforms.nose} lamp={uniforms.lamp} />}
    </group>
  );
}
export function OceanLayer({ model, cache }: OceanProps) {
  const scene = useMemo(() => new Scene(), []);
  const camera = useMemo(() => new PerspectiveCamera(67, 1, 0.04, 130), []);
  const pitch = useRef(model.pitch);
  useFrame(({ gl, size }, delta) => {
    Object.assign(camera, { aspect: size.width / size.height, zoom: model.zoom });
    pitch.current = model.reduced || model.paused
      ? model.pitch
      : MathUtils.damp(pitch.current, model.pitch, 10, Math.min(delta, 0.08));
    if (Math.abs(pitch.current - model.pitch) < 0.0001) pitch.current = model.pitch;
    camera.rotation.set(pitch.current, model.target, 0, 'YXZ');
    camera.updateProjectionMatrix();
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(scene, camera);
  }, 10);
  return createPortal(<Ocean viewCamera={camera} model={model} cache={cache} />, scene);
}

import { Footprint } from './FootprintModel';
import { Aurora } from './Aurora';
import { spin, satellites, colors, type Satellite } from './footprint';
import { Dipole } from './Dipole';
import { flattening } from './field';
import { useMemo, useRef, useEffect, useSyncExternalStore } from 'react';
import { createPortal, useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  Color,
  Scene,
  PerspectiveCamera,
  Vector2,
  Vector3,
  Group,
  DoubleSide,
  Raycaster,
  SphereGeometry,
  Mesh,
  ShaderMaterial,
} from 'three';
import { jupiterCloudMap } from '../../data/textureManifest';
import { usePlanetTexture, useTexturePath } from '../../utils/textures';
import { RealisticStarField } from '../../components/scene/RealisticStarField';
import { region, type JupiterSection, type Layer } from './jupiter';

const slice = `uniform float seconds;
uniform float sideSign;
uniform float mark;
varying vec2 x;
float lattice(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
float noise2d(vec2 p){
 vec2 a=floor(p),b=fract(p);
 b=b*b*(3.-2.*b);
 return mix(mix(lattice(a),lattice(a+vec2(1.,0.)),b.x),mix(lattice(a+vec2(0.,1.)),lattice(a+1.),b.x),b.y);
}
float gas(vec2 p){
 float f=0.,w=.55;
 for(int i=0;i<5;i++){
   f+=w*(noise2d(p)-.5);w*=.52;
   p=mat2(1.61,1.25,-1.25,1.61)*p+vec2(17.5,14.6);
 }
 return f;
}
void main(){
 float t=seconds*.027;
 float r=length(x);
 vec2 rot=vec2(sideSign,1.)*mat2(cos(t),sin(t),-sin(t),cos(t))*x;
 float swirl=gas(5.*rot+gas(rot*8.+t)*2.);
 float turbulent=gas((rot+swirl*.06)*23.+vec2(t,0.));
 float d=r+swirl*.12+turbulent*.062;
 float outer=smoothstep(.4,1.,r);
 float radial=gas(vec2(r*85.+swirl*2.,rot.y*6.+t));
 float inner=1.-smoothstep(.13,.57,d);
 float metal=1.-smoothstep(.48,.81,d+.054*radial);
 vec3 fluid=mix(vec3(.055,.122,.17),vec3(.005,.024,.067),smoothstep(.56,.91,d));
 vec3 deep=mix(vec3(.021,.065,.148),vec3(.22,.477,.57),.41+.95*swirl+.9*turbulent);
 vec3 color=mix(fluid,deep,metal);
 vec3 center=mix(vec3(.73,.235,.036),vec3(1.92,.89,.22),1.-smoothstep(.02,.39,d));
 color=mix(color,center,inner);
 color*=.98+1.33*turbulent+.92*radial*outer;
 float lit=clamp(.5-.34*x.x+.24*x.y,0.,1.);
 float dist=1.-r;
 color+=vec3(1.,.51,.2)*(.25+lit)*exp(-dist*25.)*(.9+radial);
 color+=vec3(1.,.8,.56)*exp(-dist*160.)*(.2+lit);
 color*=mix(.44+.45*exp(-3.*r),1.,step(0.,sideSign));
 if(mark>0.){
   float d=abs(r-mark);
   color*=.33+.69*(1.-smoothstep(.035,.28,d));
   color+=vec3(.14,.56,.78)*exp(-d*21.);
 }
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const vertex = `varying vec2 x;
void main(){
 x=position.xy;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const atmosphere = `
varying vec3 p;
varying vec2 mapUV;
uniform sampler2D clouds;
uniform bool polarFill;
uniform vec3 north[3],south[3],tint[3];
uniform vec3 magnetic;
uniform int count;
uniform float trace;
uniform bool ready;
uniform float seconds;
void main(){
  vec3 n=normalize(p);
  float lit=max(0.,dot(n,normalize(vec3(-.5,.46,.71))));
  vec2 st=vec2(fract(mapUV.x-seconds*.002),mapUV.y);
  vec3 col=ready?texture2D(clouds,st).rgb:vec3(.56,.36,.19)*(.89+.11*sin(69.*st.y));
  // OPAL has black rows at both poles. Fade into reflected neighboring
  // bands well before the missing data, then soften the longitude seam.
  float edge=min(st.y,1.-st.y);
  if(polarFill && edge<.099){
    float band=.071+abs(.071-edge)*.72;
    vec2 sampleUV=vec2(st.x,st.y<.5?band:1.-band);
    vec3 cap=texture2D(clouds,sampleUV).rgb;
    cap=mix(vec3(.36,.28,.18),cap,smoothstep(0.,.065,edge));
    col=mix(cap,col,smoothstep(.066,.099,edge));
  }
  col*=.045+lit*1.12;
  if(trace>0.){
    float polar=abs(dot(normalize(n*vec3(1.,${flattening},1.)),magnetic));
    float oval=length(cross(normalize(n*vec3(1.,${flattening},1.)),magnetic));
    col*=1.-.52*smoothstep(.74,.99,polar)*trace;
    col+=vec3(.008,.08,.18)*exp(-32.*abs(oval-.18))*trace;
    for(int i=0;i<3;i++){
    if(i>=count)break;
    vec3 spot=n.y>0.?north[i]:south[i];
    vec3 delta=n-spot;
    float r=dot(delta,delta);
    float trail=dot(delta,normalize(cross(spot,vec3(0.,1.,0.))));
    float width=length(vec2(delta.y*2.,dot(delta,spot)*3.));
    float tail=exp(-36.*width-9.*abs(trail))*smoothstep(-.02,.04,trail);
    col+=trace*(tint[i]*(exp(-520.*r)+tail*.9+.42*exp(-94.*r))+vec3(.72,1.,1.)*exp(-2600.*r));
    }
  }
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const shellVertex = `
varying vec3 p;
varying vec2 mapUV;
void main(){
 p=position;
 mapUV=uv;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
// Deform the actual shell so pointer hits and stereo silhouettes agree.
// UVs keep their longitude as a wedge opens. No new buffers per frame.
const width = 144,
  height = 80,
  middle = 1.68;
function spread(g: SphereGeometry, left: number, right: number) {
  const { position, uv } = g.attributes;
  for (let i = 0; i <= width; i++) {
    const a = right + ((Math.PI * 2 + left - right) * i) / width;
    const u = -Math.cos(a),
      v = Math.sin(a);
    for (let j = 0; j <= height; j++) {
      const index = j * (width + 1) + i;
      const y = position.getY(index),
        r = Math.sqrt(Math.max(0, 1 - y * y));
      position.setXYZ(index, r * u, y, r * v);
      uv.setX(index, a / (2 * Math.PI));
    }
  }
  position.needsUpdate = uv.needsUpdate = true;
}
const surface = 'Jupiter cloud shell';
function sectionAt(object: import('three').Object3D, point: import('three').Vector3) {
  return object.name === surface ? 'skin' : region(object.worldToLocal(point.clone()).length());
}
export function JupiterModel({
  model,
  press,
}: {
  model: JupiterSection;
  press?: (hit: Layer | 'skin' | Satellite) => void;
}) {
  const trace = useSyncExternalStore(model.subscribe, () => model.footprint);
  const shown = useMemo(() => (trace === 'all' ? satellites : trace ? [trace] : []), [trace]);
  const group = useRef<Group>(null),
    skin = useRef<Mesh<SphereGeometry>>(null);
  const previous = useRef(-1);
  const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const opal = useTexturePath(save || !navigator.onLine ? '' : jupiterCloudMap.variants[0].path);
  const fallback = usePlanetTexture('jupiter');
  const map = opal ?? fallback;
  useEffect(() => {
    model.reportMap(opal ? 'Hubble OPAL 2019' : fallback ? 'illustrative Jupiter map' : 'illustrated bands');
  }, [opal, fallback, model]);
  const shell = useMemo(
    () => ({
      trace: { value: 0 },
      count: { value: 0 },
      magnetic: { value: new Vector3() },
      tint: { value: satellites.map(() => new Color()) },
      north: { value: satellites.map(() => new Vector3()) },
      south: { value: satellites.map(() => new Vector3()) },
      polarFill: { value: false },
      clouds: { value: null },
      ready: { value: false },
      seconds: { value: 0 },
    }),
    [],
  );
  const faces = useMemo(
    () => [1, -1].map((side) => ({ mark: { value: 0 }, sideSign: { value: side }, seconds: { value: 0 } })),
    [],
  );
  const hit = (e: ThreeEvent<PointerEvent>) => {
    if (!e.object.visible) return;
    e.stopPropagation();
    press?.(sectionAt(e.object, e.point));
  };
  useFrame((_, dt) => {
    model.advance(dt);
    const frame = group.current!,
      a = model.opening * 0.821;
    frame.rotation.set(model.elevation, model.rotation, -0.135, 'ZXY');
    const size = press && model.trace ? Math.min(1.22, model.zoom) * (1 - 0.21 * model.polar) : 1;
    frame.scale.set(size, size * flattening, size);
    if (a !== previous.current) {
      const left = middle - a,
        right = middle + a;
      spread(skin.current!.geometry, left, right);
      for (let i = 0; i < 2; i++) {
        const part = frame.children[i + 1];
        part.visible = a > 0.001;
        part.rotation.y = (i ? right : left) - Math.PI;
      }
      previous.current = a;
    }
    const bands = (skin.current!.material as ShaderMaterial).uniforms;
    bands.clouds.value = map;
    bands.polarFill.value = !!opal;
    bands.ready.value = !!map;
    bands.seconds.value = model.seconds;
    bands.trace.value = model.path ? 1 - model.opening : 0;
    if (model.path && model.paths) {
      bands.magnetic.value.copy(model.path.axis);
      bands.count.value = shown.length;
      for (let i = 0; i < shown.length; i++) {
        const id = shown[i],
          path = model.paths[id];
        bands.north.value[i].copy(path.north);
        bands.south.value[i].copy(path.south);
        bands.tint.value[i].setHex(colors[id]);
      }
      bands.seconds.value = model.started + ((model.seconds - model.started) * spin) / (0.002 * 2 * Math.PI);
    }
    for (let i = 1; i <= 2; i++) {
      const mat = (frame.children[i] as Mesh<SphereGeometry, ShaderMaterial>).material;
      mat.uniforms.seconds.value = model.seconds;
      mat.uniforms.mark.value = model.layer ? { core: 0.125, metal: 0.56, clouds: 0.91 }[model.layer] : 0;
    }
  }, -1);
  return (
    <group name="Jupiter cutaway" ref={group} scale-y={flattening}>
      <mesh name={surface} ref={skin} onPointerDown={hit}>
        <sphereGeometry args={[1, width, height]} />
        <shaderMaterial uniforms={shell} vertexShader={shellVertex} fragmentShader={atmosphere} />
      </mesh>
      {faces.map((uniforms, i) => (
        <mesh key={i} name={'Jupiter section ' + i} onPointerDown={hit}>
          <circleGeometry args={[1, height, -Math.PI / 2, Math.PI]} />
          <shaderMaterial
            side={DoubleSide}
            uniforms={uniforms}
            vertexShader={vertex}
            fragmentShader={slice}
          />
        </mesh>
      ))}
      <Dipole model={model} />
      {trace && (
        <>
          <Aurora model={model} hemisphere={1} />
          <Aurora model={model} hemisphere={-1} />
        </>
      )}
      {shown.map((id) => (
        <Footprint key={id} model={model} id={id} press={press} />
      ))}
    </group>
  );
}

function frameCamera(camera: PerspectiveCamera, aspect: number, model: JupiterSection) {
  camera.aspect = aspect;
  camera.position.z = 4.25;
  camera.zoom = (Math.min(1, camera.aspect) * model.zoom) / (1 + (aspect < 1.4 ? 0.76 : 0.34) * model.field);
  // Leave room for Ganymede at the near-side tangent on narrow screens.
  if (model.trace) camera.zoom = Math.min(camera.zoom, aspect * 0.48 * model.zoom);
  camera.zoom += (Math.min(1, aspect) * 0.485 * model.zoom - camera.zoom) * model.polar;
  camera.updateProjectionMatrix();
}
export function JupiterLayer({ model }: { model: JupiterSection }) {
  const scene = useMemo(() => new Scene(), []);
  const camera = useMemo(() => new PerspectiveCamera(35, 1, 0.1, 2000), []);
  useEffect(() => {
    const ray = new Raycaster();
    return model.bindPicker((x, y) => {
      const globe = scene.getObjectByName('Jupiter cutaway');
      if (!globe) return;
      ray.setFromCamera(new Vector2(x, y), camera);
      const targets = globe.children.filter((o) => o.visible && o instanceof Mesh);
      if (model.trace)
        for (const id of satellites) {
          const moon = globe.getObjectByName(id);
          if (moon) targets.push(moon);
        }
      const hit = ray.intersectObjects(targets, false)[0];
      if (hit) return satellites.find((id) => id === hit.object.name) ?? sectionAt(hit.object, hit.point);
    });
  }, [scene, camera, model]);
  useFrame(({ gl, size }) => {
    frameCamera(camera, size.width / size.height, model);
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(scene, camera);
  }, 10);
  return createPortal(
    <>
      <color attach="background" args={['#01040b']} />
      <RealisticStarField sizeScale={0.93} />
      <JupiterModel model={model} />
    </>,
    scene,
  );
}

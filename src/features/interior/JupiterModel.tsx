import { Dipole } from './Dipole';
import { flattening } from './field';
import { useMemo, useRef, useEffect } from 'react';
import { createPortal, useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  Scene,
  PerspectiveCamera,
  Vector2,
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
uniform bool ready;
uniform float seconds;
void main(){
  vec3 n=normalize(p);
  float lit=max(0.,dot(n,normalize(vec3(-.5,.46,.71))));
  vec2 st=vec2(fract(mapUV.x-seconds*.002),mapUV.y);
  vec3 col=ready?texture2D(clouds,st).rgb:vec3(.56,.36,.19)*(.89+.11*sin(69.*st.y));
  col*=.045+lit*1.12;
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
  press?: (hit: Layer | 'skin') => void;
}) {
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
    () => ({ clouds: { value: null }, ready: { value: false }, seconds: { value: 0 } }),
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
    frame.rotation.set(model.pitch, 0, -0.135, 'ZXY');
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
    bands.ready.value = !!map;
    bands.seconds.value = model.seconds;
    for (let i = 1; i <= 2; i++) {
      const mat = (frame.children[i] as Mesh<SphereGeometry, ShaderMaterial>).material;
      mat.uniforms.seconds.value = model.seconds;
      mat.uniforms.mark.value = model.layer ? { core: 0.125, metal: 0.56, clouds: 0.91 }[model.layer] : 0;
    }
  });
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
    </group>
  );
}

function frameCamera(camera: PerspectiveCamera, aspect: number, model: JupiterSection) {
  camera.aspect = aspect;
  camera.position.z = 4.25;
  camera.zoom = (Math.min(1, camera.aspect) * model.zoom) / (1 + (aspect < 1.4 ? 0.76 : 0.34) * model.field);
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
      const hit = ray.intersectObjects(globe.children, false).find((i) => i.object.visible);
      if (hit) return sectionAt(hit.object, hit.point);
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

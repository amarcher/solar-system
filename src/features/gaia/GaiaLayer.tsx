import { createPortal, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  type ShaderMaterial,
  AdditiveBlending,
  DoubleSide,
  InstancedBufferGeometry,
  InstancedBufferAttribute,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  Vector2,
} from 'three';
import { stars } from './projection';
import type { StarDance } from './model';

const sky = `
varying vec2 field;
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float dust(vec2 p) {
 vec2 a=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
float pin(vec2 p){
 vec2 cell=floor(p);
 vec2 q=fract(p)-.2-.6*vec2(hash(cell),hash(cell+11.));
 return pow(hash(cell+33.),7.)*exp(-dot(q,q)*310.);
}
void main(){
 vec2 p=field;
 float haze=.48*dust(p*6.)+.27*dust(p*13.)+.16*dust(p*28.)+.09*dust(p*68.);
 float band=exp(-8.*pow(abs(p.y-.46*p.x+.22*haze),2.));
 vec3 space=vec3(.008,.014,.031)+vec3(.12,.18,.28)*band*haze*haze;
 space+=vec3(.75,.85,1.)*(.8*pin(p*52.)+.38*pin(p*112.));
 gl_FragColor=vec4(space,1.);
}`;

const vertex = `
attribute vec4 originDrift, annual, style;
uniform vec2 motion;
uniform float year, aspect, zoom;
uniform vec2 focus;
varying vec2 local;
varying vec3 tint;
varying float intensity;
vec2 at(float t){
 float a=1.745329252+6.28318530718*t;
 return originDrift.xy+motion.x*(t-2.)*originDrift.zw+motion.y*(annual.xy*cos(a)+annual.zw*sin(a));
}
void main(){
 float hero=style.w;
 float size=1.+hero*.55;
 float span=min(1.,aspect);
 vec2 units=vec2(span/aspect,span);
 local=position.xy*2.;
 tint=style.xyz;
 intensity=mix(1.,hero,zoom*.94);
 #ifdef TRAIL
   float age=(1.-uv.x)*min(year,motion.x==0.?1.:2.);
   float time=year-age;
   vec2 tangent=at(time+.002)-at(time-.002);
   vec2 side=vec2(-tangent.y,tangent.x)/max(.000001,length(tangent));
   vec2 pos=at(time);
   vec2 offset=side*local.y*.009*size;
   intensity*=pow(uv.x,1.35)*min(1.,year*12.);
 #else
   vec2 pos=at(year);
   vec2 offset=local*.068*size;
 #endif
 vec2 plane=(pos-focus*zoom)*mix(.143,.282,zoom)+offset;
 #if defined(ROOM) || defined(DOME)
   #ifdef ROOM
     float r=1.62;
     vec2 angle=plane*.43;
   #else
     float r=110.;
     vec2 angle=plane*.55;
   #endif
   vec3 xyz=r*vec3(sin(angle.x)*cos(angle.y),sin(angle.y),-cos(angle.x)*cos(angle.y));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(xyz,1.);
   #ifdef ROOM
     intensity*=1.-smoothstep(.94,1.,max(abs(angle.y)/.43,abs(angle.x)/.8));
   #else
     intensity*=1.-smoothstep(1.1,1.4,max(abs(angle.y),abs(angle.x)));
   #endif
 #else
   gl_Position=vec4(plane*units,0.,1.);
 #endif
}`;

const fragment = `
varying vec2 local;
varying vec3 tint;
varying float intensity;
void main(){
 #ifdef TRAIL
   float d=abs(local.y);
   vec3 light=tint*(.9*exp(-55.*d*d)+.22*exp(-5.*d*d));
 #else
   float d=length(local);
   vec3 light=tint*(.66*exp(-d*6.)+1.4*exp(-d*d*190.));
   light+=vec3(.8)*exp(-d*d*500.);
   light+=.24*tint*exp(-d*4.-min(abs(local.x),abs(local.y))*105.);
 #endif
 gl_FragColor=vec4(light*intensity,1.);
}`;

function geometry(segments: number) {
  const plane = new PlaneGeometry(1, 1, segments);
  const mesh = new InstancedBufferGeometry();
  mesh.index = plane.index;
  mesh.attributes = plane.attributes;
  mesh.instanceCount = stars.length;
  const attribute = (name: string, values: number[]) =>
    mesh.setAttribute(name, new InstancedBufferAttribute(new Float32Array(values), 4));
  attribute(
    'originDrift',
    stars.flatMap((s) => [...s.start, ...s.drift]),
  );
  attribute(
    'annual',
    stars.flatMap((s) => [...s.cos, ...s.sin]),
  );
  attribute(
    'style',
    stars.flatMap(({ magnitude, color }, i) => {
      const warmth = Math.min(1, Math.max(0, (color - 0.45) / 2.3));
      const l = Math.min(1, Math.max(0.48, 1.2 - magnitude * 0.035));
      return i === 0
        ? [1, 0.72, 0.32, 1]
        : [(0.48 + 0.52 * warmth) * l, (0.8 - 0.24 * warmth) * l, (1 - 0.62 * warmth) * l, 0];
    }),
  );
  return mesh;
}

export function GaiaLayer({
  view,
  room = false,
  immersive = false,
  select,
}: {
  view: StarDance;
  room?: boolean;
  immersive?: boolean;
  select?: () => void;
}) {
  const scene = useMemo(() => (room ? null : new Scene()), [room]);
  const camera = useMemo(() => new OrthographicCamera(-1, 1, 1, -1, 0, 2), []);
  const uniforms = useMemo(
    () => ({
      year: { value: 0 },
      aspect: { value: 1 },
      zoom: { value: 0 },
      motion: { value: new Vector2() },
      focus: { value: new Vector2() },
    }),
    [],
  );
  const meshes = useMemo(() => [geometry(144), geometry(1)], []);
  const trail = useRef<ShaderMaterial>(null);
  useFrame(
    ({ gl, size }, dt) => {
      if (!trail.current) return;
      const uniforms = trail.current.uniforms;
      view.tick(dt);
      uniforms.year.value = view.time;
      uniforms.aspect.value = size.width / size.height;
      uniforms.motion.value.set(Number(view.mode !== 1), Number(view.mode !== 2));
      uniforms.zoom.value +=
        (Number(view.solo) - uniforms.zoom.value) * (view.reduced ? 1 : 1 - Math.exp(-6 * dt));
      const star = stars[0];
      const t = uniforms.motion.value.x;
      uniforms.focus.value.set(star.start[0] + t * star.drift[0], star.start[1] + t * star.drift[1]);
      if (!scene) return;
      gl.setRenderTarget(null);
      gl.clear();
      gl.render(scene, camera);
    },
    room ? 0 : 10,
  );
  const flags = immersive ? { DOME: 1 } : room ? { ROOM: 1 } : {};
  const layer = (
    <group>
      <mesh
        name="Gaia sky"
        frustumCulled={false}
        renderOrder={-2}
        onPointerDown={(e) => {
          if (select) {
            e.stopPropagation();
            select();
          }
        }}
      >
        {immersive ? (
          <sphereGeometry args={[120, 96, 48, Math.PI / 2]} />
        ) : room ? (
          <cylinderGeometry args={[1.65, 1.65, 1.56, 64, 1, true, Math.PI - 0.82, 1.64]} />
        ) : (
          <planeGeometry args={[2, 2]} />
        )}
        <shaderMaterial
          side={DoubleSide}
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={`
        varying vec2 field;
        uniform float aspect;
        void main(){
          field=${immersive ? '(uv-.5)*vec2(-5.71,2.856)' : room ? '(uv-.5)*vec2(-1.9,1.)' : '(uv-.5)*vec2(aspect,1.)/min(aspect,1.)'};
          gl_Position=${room ? 'projectionMatrix*modelViewMatrix*vec4(position,1.)' : 'vec4(position.xy,0.,1.)'};
        }`}
          fragmentShader={sky}
        />
      </mesh>
      {meshes.map((mesh, i) => (
        <mesh
          key={i}
          name={i ? 'Gaia stars' : 'Gaia trails'}
          geometry={mesh}
          frustumCulled={false}
          raycast={() => {}}
        >
          <shaderMaterial
            ref={i ? undefined : trail}
            key={String(immersive)}
            uniforms={uniforms}
            defines={i ? flags : { ...flags, TRAIL: 1 }}
            side={DoubleSide}
            forceSinglePass
            transparent
            blending={AdditiveBlending}
            depthWrite={false}
            vertexShader={vertex}
            fragmentShader={fragment}
          />
        </mesh>
      ))}
    </group>
  );
  return scene ? createPortal(layer, scene) : layer;
}

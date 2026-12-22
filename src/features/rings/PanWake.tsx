import { grainMap } from './grainMap';
import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { PanPath } from './PanPaths';
import { encounters, streamline, halfGap, steps, duration } from './pan';
import type { RingVisit } from './edge';

// Render thin stream tubes in Pan's frame. Both sides share one integration.
// Time-of-flight is interpolated across the mesh to advect the tracer grains.
function makeBelt() {
  const lanes = 84;
  const segments = steps / 2;
  const vertices = (segments + 1) * (lanes + 1);
  const position = new Float32Array(vertices * 3);
  const tracks = new Float32Array(vertices * 3);
  const indices = [];
  for (let i = 0; i <= lanes; i++) {
    const distance = halfGap + i * 1.65 + i * i * 0.084;
    const path = streamline(-distance);
    for (let j = 0; j <= segments; j++) {
      const k = i * (segments + 1) + j;
      const p = path[j * 2];
      const t = duration * (j / segments - 0.5);
      position.set([p.x / 6, 0, p.z], 3 * k);
      tracks.set([distance, t, (1.5 * distance * t) / 6], 3 * k);
      if (i && j) indices.push(k - segments - 2, k - 1, k, k - segments - 2, k, k - segments - 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('track', new BufferAttribute(tracks, 3));
  g.setIndex(indices);
  return g;
}

const beltVertex = `
attribute vec3 track;
uniform float pull, tracing;
varying vec3 lane;varying float radial;
void main(){
  vec3 p=position;
  p.z=-track.x+pull*(position.z+track.x)*19./(1.+.18*max(track.y,0.));
  p.x=mix(track.z,position.x,pull);
  if(tracing>.5){
    p.z=mix(-track.x,position.z,pull);
    p.x*=6.;
  }
  radial=-p.z;
  lane=vec3(track.xy,p.x/(1.+5.*tracing));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;

const beltFragment = `
uniform float elapsed, side, tracing;
varying vec3 lane;varying float radial;
uniform sampler2D grain;
float rough(vec2 p){return texture2D(grain,p/512.).r;}
void main(){
  float d=max(0.,lane.x-161.);
  float time=lane.y-elapsed*.84;
  float line=rough(vec2(.15*time,d*.56));
  float bands=.28+.4*line+.3*rough(vec2(.07*time,d*.063));
  float glow=exp(-d*.025);
  float density=abs(dFdx(lane.x)*dFdy(lane.z)-dFdy(lane.x)*dFdx(lane.z));
  float area=abs(dFdx(radial)*dFdy(lane.z)-dFdy(radial)*dFdx(lane.z));
  float compression=clamp(density/max(area,1e-6),.55,2.2);
  vec3 ice;
  if(tracing>.5){
    // Uncompressed lanes need finer ice texture. Move individual clusters
    // with the local flow and filter subpixel grains before they shimmer.
    vec2 flecks=vec2(time*85.,d*.34);
    float gravel=rough(flecks);
    float glint=rough(flecks*2.1);
    float lit=.18+.9*gravel*gravel+1.3*glint*glint;
    vec3 rock=mix(vec3(.69,.57,.45),vec3(.4,.49,.62),smoothstep(0.,180.,d));
    ice=rock*lit*(.17+.5*bands)*compression;
    ice+=rock*(.08*glow+.45*exp(-d*.28))*lit;
  }else{
    vec3 hue=side>0.?vec3(1.,.42,.078):vec3(.075,.51,1.);
    float drift=rough(vec2(.72*time,d*.2));
    vec2 cell=vec2(time*15.,d*.42);
    float fleck=rough(cell+drift*2.5);
    float dust=rough(cell*2.79);
    vec3 tint=mix(vec3(.62,.54,.445),vec3(.16,.19,.24),smoothstep(0.,350.,d));
    ice=tint*bands*(.1+.85*fleck*fleck+.96*dust*dust);
    ice*=compression;
    ice+=hue*(.23*glow+.97*exp(-d*.42))*(.45+fleck);
    // Bright grains leave short tapered tails along each streamline.
    float tracer=exp(-.36*abs(d-10.))+.43*exp(-.28*abs(d-72.));
    float tip=fract(-time*.27+step(42.,d)*.5+.02)-.02;
    float pulse=exp(-max(0.,tip)*13.)*smoothstep(-.02,0.,tip);
    // Tag matching groups of grains on the same integrated edge lane.
    // Their heads travel at exactly the texture drift rate. The opposite
    // belt is rotated by pi, so the two tags meet abreast of Pan.
    float along=mod(time+3.4+6.,12.)-6.;
    vec2 delta=vec2(42.75*along,d-10.);
    float core=length(delta);
    float aa=clamp(fwidth(core),.6,3.);
    float tag=1.-smoothstep(7.-aa,7.+aa,core);
    float tail=exp(-abs(delta.y)*.16+min(delta.x,0.)*.016)*(1.-smoothstep(0.,9.,delta.x));
    ice+=hue*tracer*(.38+2.*pulse);
    ice*=1.-.82*exp(-abs(core-11.)*.25);
    ice+=hue*(tail*5.+1.8*exp(-core*.065))+vec3(6.)*tag;
    ice+=hue*glow*pow(fleck,6.)*1.45;
  }
  float fade=(1.-smoothstep(710.,954.,abs(lane.z)))*(1.-smoothstep(195.,680.,d));
  gl_FragColor=vec4(ice,fade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Sculpt the broad equatorial skirt seen in Cassini's 2017 close approach.
// A rendering of the shape, not a surveyed surface.
function shape() {
  const g = new SphereGeometry(1, 128, 96);
  const p = g.attributes.position;
  const n = new Vector3();
  for (let i = 0; i < p.count; i++) {
    n.fromBufferAttribute(p, i);
    const { x, y, z } = n;
    const rim = Math.exp(-Math.abs(y + 0.035 * Math.sin(5 * x + 2 * z)) * 10);
    const rock =
      1 +
      0.045 * Math.cos(x * 7 + z * 4) * Math.sin(y * 6 + 1) +
      0.016 * Math.sin(19 * x + 9 * y) * Math.cos(24 * z) +
      0.007 * Math.sin(39 * x - 60 * z + 21 * y);
    p.setXYZ(i, x * (rock + 0.4 * rim), 0.83 * y * rock, z * (1.13 * rock + 0.37 * rim));
  }
  g.computeVertexNormals();
  return g;
}

const moonFragment = `
varying vec3 p,n,eyeNormal;
uniform float pull, focus;
float hash(vec3 q){
  q=fract(q*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float noise(vec3 q){
  vec3 f=fract(q),i=floor(q);
  f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);
}
void main(){
  float dust=.48*noise(p*8.)+.32*noise(p*25.)+.2*noise(p*75.);
  vec3 norm=normalize(n+vec3(noise(p*32.),noise(p*34.),noise(p*39.))*.19-.095);
  float light=max(0.,dot(norm,normalize(vec3(-.84,.62,.06))));
  float rim=pow(1.-abs(normalize(eyeNormal).z),3.);
  vec3 rock=vec3(.072,.083,.109)+vec3(1.5,1.18,.84)*light;
  rock*=.31+1.21*dust;
  rock*=1.-.6*exp(-abs(p.y-.12)*19.);
  rock+=vec3(.14,.11,.08)*smoothstep(1.1,1.4,length(p.xz));
  gl_FragColor=vec4(mix(vec3(.013,.019,.029)+rim*vec3(.24,.34,.48),rock,pull)+focus*vec3(.45,.32,.12)*rim,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function PanWake({ view, tap }: { view: RingVisit; tap?: () => void }) {
  const belt = useMemo(() => makeBelt(), []);
  const moon = useMemo(() => shape(), []);
  const grain = useMemo(() => grainMap(), []);
  useEffect(
    () => () => {
      belt.dispose();
      moon.dispose();
      grain.dispose();
    },
    [belt, moon, grain],
  );
  const table = useRef<Group>(null);
  const focus = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ elapsed: { value: 0 }, tracing: { value: 0 }, pull: { value: 1 }, focus: { value: 0 } }), []);
  useFrame(({size,gl}) => {
    const group = table.current;
    if (!group) return;
    const aspect=size.width/size.height;
    const scale=view.tabletop ? .00113 : .0021;
    const narrow=!gl.xr.isPresenting && aspect<.9;
    const enlarge=view.tabletop ? 2.6 : gl.xr.isPresenting ? 2.8 : narrow ? Math.min(2.8,aspect*5.6) : Math.min(2.8,2.65*aspect);
    group.scale.setScalar(scale * (view.tracing ? enlarge : 1));
    const portrait=view.tracing && narrow && !view.tabletop;
    group.rotation.set(view.tilt, view.yaw, portrait ? -1.08 : 0, 'ZXY');
    for (const child of group.children) {
      const mat = (child as import('three').Mesh<BufferGeometry, ShaderMaterial>).material;
      if (!mat) continue;
      mat.uniforms.tracing.value = Number(view.tracing);
      mat.uniforms.pull.value = view.strength;
      mat.uniforms.elapsed.value = view.panTime;
    }
  });
  return (
    <group
      name="Pan and the Encke wakes"
      position={view.tabletop ? [0, -0.06, -1.18] : [0, 0, -2]}
      scale={view.tabletop ? 0.00113 : 0.0021}
      ref={table}
    >
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          name={side > 0 ? 'Inner wake' : 'Outer wake'}
          geometry={belt}
          rotation-y={side > 0 ? 0 : Math.PI}
          frustumCulled={false}
          raycast={() => {}}
        >
          <shaderMaterial
            transparent
            depthWrite={false}
            side={DoubleSide}
            forceSinglePass
            uniforms={{ ...uniforms, grain: { value: grain }, side: { value: side } }}
            vertexShader={beltVertex}
            fragmentShader={beltFragment}
          />
        </mesh>
      ))}
      {view.tracing && encounters.map(pass=><PanPath view={view} pass={pass} key={pass.name}/>)}
      <mesh
        name="Pan"
        geometry={moon}
        scale={view.tracing ? 12 : 55}
        onPointerMove={() => {
          if (focus.current) focus.current.uniforms.focus.value = 1;
        }}
        onPointerOut={() => {
          if (focus.current) focus.current.uniforms.focus.value = 0;
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          tap?.();
        }}
      >
        <shaderMaterial
          ref={focus}
          uniforms={uniforms}
          vertexShader="varying vec3 p,n,eyeNormal;void main(){p=position;n=normal;eyeNormal=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          fragmentShader={moonFragment}
        />
      </mesh>
    </group>
  );
}

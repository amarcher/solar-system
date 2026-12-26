import { anchorInFront } from './arPlacement';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Vector3, Vector4, type Group, type Mesh, type ShaderMaterial } from 'three';
import type { ResonanceClock } from '../features/pilot/alignment';
import { flexPeak } from '../features/pilot/flexMap';
import { displayEccentricity, beats, conjunctionStrength, type ResonantMoon } from '../features/pilot/resonance';
import { gradientArc, gradientRadius, gradientWidth, insetDistance, insetMoons, insetPairs, insetRadius, insetSize } from '../features/pilot/orbitInset';
import { relativeTide } from '../features/pilot/moonReading';
import { usePlanetTexture } from '../utils/textures';

type Target = ResonantMoon | 'jupiter';
const targets = [...insetMoons, 'jupiter'] as const;
const vertex = `
varying vec2 point;
void main(){
  point = position.xy;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

// Coordinates match the web diagram, with +Y up. The camera sees one
// plane in the room, never a separate head-locked overlay in each eye.
const fragment = `
varying vec2 point;
uniform sampler2D clouds;
uniform bool loaded;
uniform vec4 moon[3]; // xy center, ellipse offset, stretch
uniform vec3 tint[3], sizes, axes, sweep[3];
uniform int focus, source, hover;
uniform float arcWidth;
uniform vec2 links;
uniform float tide;
uniform vec2 gradientLimits;
uniform vec3 peak;
float line(vec2 a,vec2 b,float width,float aa){
  vec2 ab=b-a;
  float t=clamp(dot(point-a,ab)/max(.01,dot(ab,ab)),0.,1.);
  return 1.-smoothstep(width,width+aa,length(point-a-t*ab));
}
void main(){
  float r=length(point);
  float aa=max(.35,length(fwidth(point))*.63);
  vec3 gold=vec3(1.,.62,.19),mint=vec3(.085,1.,.65);
  vec3 ink=vec3(.002,.005,.014);
  float alpha=.82*(1.-smoothstep(70.,87.,r));
  for(int i=0;i<3;i++){
    // The apsides in this staged model lie on the horizontal axis.
    float a=axes[i], c=moon[i].z;
    vec2 p=point-vec2(c,0.);
    p.y*=a/sqrt(a*a-c*c);
    if(i==0 && peak.z>.0) {
      // The ellipse scaled to a circle gives cos(E) and sin(E).
      vec2 cs=p/max(length(p),.01);
      float e=-c/a;
      float d=1.-e*cs.x;
      float rate=e*cs.y/(${displayEccentricity('io')}*d*d*d*d*d);
      float width=3.8*min(1.,rate*rate);
      float band=1.-smoothstep(width,width+aa,abs(length(p)-a));
      vec2 delta=abs(vec2(point.x,abs(point.y))-peak.xy);
      float diamond=1.-smoothstep(4.,4.+aa,delta.x+delta.y);
      ink+=peak.z*(vec3(.93,.13,.025)*band+vec3(.85,.8,.55)*diamond);
      alpha=max(alpha,peak.z*max(diamond,band));
    }
    float path=1.-smoothstep(.23,.23+aa,abs(length(p)-a));
    ink+=tint[i]*path*(i==hover?1.55:i==focus?.84:.44);
    alpha=max(alpha,path);
    if(sweep[i].z<1.){
      float inside=step(sweep[i].z,dot(point,sweep[i].xy)/max(r,.1));
      float arc=inside*(1.-smoothstep(1.15,1.15+aa,abs(length(p)-a)));
      ink+=tint[i]*arc*1.65;
      alpha=max(alpha,arc);
    }
  }
  ink+=gold*(.64*line(vec2(0.),moon[focus].xy,.3,aa)
    +links.x*line(moon[0].xy,moon[1].xy,.95,aa)
    +links.y*line(moon[1].xy,moon[2].xy,.95,aa));
  if(source>=0 && source<3)ink+=mint*tide*line(moon[focus].xy,moon[source].xy,.78,aa);
  if(source>=0 && source<3){
    vec2 axis=normalize(moon[focus].xy-moon[source].xy);
    for(int j=0;j<2;j++){
      vec2 q=point-moon[j==0?focus:source].xy;
      float radius=length(q);
      float end=gradientLimits[j]*radius-dot(q,j==0?axis:-axis);
      float edge=max(abs(radius-${gradientRadius.toFixed(1)})-.5*arcWidth,end);
      float band=1.-smoothstep(-aa,aa,edge);
      float outline=1.-smoothstep(1.1-aa,1.1+aa,edge);
      ink=mix(ink,vec3(.002,.007,.014),outline)+mint*band;
      alpha=max(alpha,outline);
    }
  }
  vec3 jupiter=loaded?texture2D(clouds,point/vec2(64.,32.)+vec2(.56,.5)).rgb:vec3(.65,.47,.34);
  for(int i=0;i<4;i++){
    vec2 delta=point;
    float radius=16.;
    vec3 color=jupiter;
    if(i<3){
      vec2 axis=normalize(moon[i].xy);
      vec2 q=point-moon[i].xy;
      delta=vec2(dot(q,axis)/moon[i].w,dot(q,vec2(-axis.y,axis.x))*sqrt(moon[i].w));
      radius=sizes[i];
      color=tint[i];
    }
    float edge=length(delta)-radius;
    float fill=1.-smoothstep(-aa,aa,edge);
    float shine=clamp(.82+dot(delta/radius,vec2(-.33,.45)),.25,1.);
    ink=mix(ink,color*shine,fill);
    if(i==hover || i==focus || i==source){
      float rim=1.-smoothstep(.35,.35+aa,abs(edge-(i==hover?2.9:1.)));
      ink+=rim*(i==hover?vec3(1.):i==source?mint:gold);
      alpha=max(alpha,rim);
    }
    alpha=max(alpha,fill);
  }
  gl_FragColor=vec4(ink,alpha);
  #include <colorspace_fragment>
}`;

// Place the chart once in tracking space beside the visitor. The parent
// carries the surface through its orbit, while head turns leave the map still.
export function SurfaceOrbitMap({head, heading, ...props}: {
  clock: ResonanceClock;
  focus: ResonantMoon;
  source?: ResonantMoon;
  head: () => Vector3;
  heading: () => Vector3;
  press: (id: Target, map: Group) => void;
}) {
  const anchor = useRef<Vector3 | undefined>(undefined);
  return <TideMap {...props} surface interior={false} peak={()=>{}} head={head}
    anchor={() => anchor.current ??= anchorInFront(head(), heading(), {distance: 1.65, drop: .82})} />;
}

export function TideMap({clock,focus,source,head,anchor,press,interior,peak,surface}:{
  surface?: boolean;
  interior:boolean; peak:(leg:'inbound'|'outbound')=>void;
  clock:ResonanceClock; focus:ResonantMoon; source?:Target;
  head:(out:Vector3)=>Vector3; anchor:()=>Vector3|undefined; press:(id:Target,map:Group)=>void;
}) {
  const map=useRef<Group>(null);
  const ink=useRef<ShaderMaterial>(null);
  const hits=useRef<(Mesh|null)[]>([]);
  const diamonds=useRef<(Mesh|null)[]>([]);
  const hovered=useRef(-1);
  const texture=usePlanetTexture('jupiter');
  const state=useMemo(()=>({
    last:new Vector3(Infinity,0,0), viewer:new Vector3(), across:new Vector3(),
    uniforms:{
      gradientLimits:{value:[1,1]},
      peak:{value:new Vector3()},clouds:{value:texture}, loaded:{value:!!texture},
      tint:{value:insetMoons.map(id=>new Color(beats[id].color))},
      sizes:{value:insetMoons.map(id=>insetSize[id])},
      axes:{value:insetMoons.map(id=>insetRadius[id])},
      sweep:{value:insetMoons.map(()=>new Vector3(0,0,1))},
      moon:{value:insetMoons.map(()=>new Vector4())},
      arcWidth:{value:2.4},focus:{value:0},source:{value:-1},hover:{value:-1},links:{value:[0,0]},tide:{value:0},
    },
  }),[texture]);
  useFrame(()=>{
    const group=map.current, mat=ink.current;
    if (!group || !mat) return;
    const at=anchor();
    group.visible=!!at;
    group.pointerEvents=at?'auto':'none';
    if (!at) return;
    const {last,viewer,across}=state;
    if (!last.equals(at)) {
      last.copy(at);
      head(viewer);
      across.subVectors(at,viewer).setY(0).normalize();
      across.set(-across.z,0,across.x);
      group.position.copy(at).lerp(viewer,.24).addScaledVector(across,.69);
      group.position.y+=.39;
      group.lookAt(group.parent!.localToWorld(viewer));
    }
    const u=mat.uniforms;
    const figures=clock.figures;
    if(interior){
      const p=flexPeak(figures.io.eccentricity);
      u.peak.value.set(p.x,p.y,Math.min(1,4*p.power));
      diamonds.current.forEach((m,i)=>{
        if(!m)return;
        m.position.set(p.x,i===0?p.y:-p.y,0);
        m.pointerEvents=p.power>=.01?'auto':'none';
      });
    }else u.peak.value.z=0;
    u.focus.value=insetMoons.indexOf(focus);
    u.source.value=source?targets.indexOf(source):-1;
    u.hover.value=hovered.current;
    for (let i=0;i<3;i++) {
      const id=insetMoons[i];
      const {angle,eccentricity:e,stretch}=figures[id];
      const d=insetDistance(id,angle,e);
      const x=d*Math.cos(angle), y=d*Math.sin(angle);
      u.moon.value[i].set(x,y,-insetRadius[id]*e*Math.cos(beats[id].peri),stretch);
      const half = clock.mapSweep(id)/2;
      if (half) u.sweep.value[i].set(Math.cos(angle-half),Math.sin(angle-half),Math.cos(half));
      else u.sweep.value[i].z=1;
      hits.current[i]?.position.set(x,y,.1);
    }
    for(let i=0;i<2;i++){
      const [a,b]=insetPairs[i];
      const gap=figures[a].angle-figures[b].angle;
      u.links.value[i]=conjunctionStrength(Math.abs(Math.atan2(Math.sin(gap),Math.cos(gap))));
    }
    if(source && source!=='jupiter'){
      u.gradientLimits.value[0]=Math.cos(gradientArc(focus,source)/2);
      u.gradientLimits.value[1]=Math.cos(gradientArc(source,focus)/2);
      const strength=relativeTide(focus,source,figures[source].angle-figures[focus].angle);
      u.tide.value=.42+.58*Math.sqrt(strength);
      u.arcWidth.value=surface?gradientWidth(strength):2.4;
    }
  });
  return <group name="Tide map" ref={map} scale={.0035}>
    <mesh renderOrder={116} raycast={()=>{}}>
      <planeGeometry args={[180,180]}/>
      <shaderMaterial key={texture?.uuid} ref={ink} uniforms={state.uniforms} transparent
        depthWrite={false} toneMapped={false} vertexShader={vertex} fragmentShader={fragment}/>
    </mesh>
    {interior && (['outbound','inbound'] as const).map((leg,i)=><mesh key={leg} name={'Io flex '+leg}
      ref={m=>{diamonds.current[i]=m;}}
      onPointerDown={e=>{e.stopPropagation();peak(leg);}}>
      <circleGeometry args={[7,24]}/>
      <meshBasicMaterial visible={false}/>
    </mesh>)}
    {targets.map((id,i)=><mesh key={id} name={'Tide dot '+id} ref={m=>{hits.current[i]=m;}}
      onPointerMove={e=>{e.stopPropagation();hovered.current=i;}}
      onPointerOut={()=>{if(hovered.current===i)hovered.current=-1;}}
      onPointerDown={e=>{e.stopPropagation();if(map.current)press(id,map.current);}}>
      <circleGeometry args={[id==='jupiter'?16:9,24]}/>
      <meshBasicMaterial visible={false}/>
    </mesh>)}
  </group>;
}

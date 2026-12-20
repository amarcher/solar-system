import { RoomTarget, ScreenTarget, type ComparisonAction } from './ComparisonTarget';
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, DoubleSide, type Group, type Mesh, type ShaderMaterial, Vector2, Vector3 } from 'three';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { usePlanetTexture, useTexturePath, useLunarSlopes, useRingTexture } from '../../utils/textures';
import { ringFrame } from '../../data/ringBands';
import { DistanceBeam } from './DistanceBeam';
import { DistanceFrame } from './moonDistance';
import { type DiameterPair } from '../../voice/diameterPair';

const vertex = `
uniform vec2 fit;
uniform vec3 placement;
varying vec3 local;
void main() {
  local = position;
  #ifdef ROOM
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  #else
    // Orthographic on a screen so both apparent diameters use the same
    // pixel scale, even in a wide-angle orbit view.
    gl_Position = vec4((position.xy * placement.z + placement.xy) * fit, -position.z*.1, 1.);
  #endif
}`;

// The comparison uses the same viewing plane for both bodies. The room
// mesh also rotates in 3D so either eye can see behind the planet.
const illumination = `
const vec3 lightDir = normalize(vec3(-.60,.39,.89));
#ifdef BANDS
  uniform sampler2D bands;
  uniform vec2 bounds;
  uniform vec2 pole;
  vec4 bandAt(float r) {
    float u = (r-bounds.x)/(bounds.y-bounds.x);
    return texture2D(bands,vec2(clamp(u,0.,1.),.5))*step(0.,u)*step(u,1.);
  }
#endif
`;

const bandVertex = `
uniform vec2 fit, pole;
uniform vec3 placement;
varying vec3 point;
void main() {
  point = vec3(position.x,position.y*pole.y,-position.y*pole.x);
  #ifdef ROOM
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  #else
    gl_Position = vec4((point.xy*placement.z+placement.xy)*fit,0.,1.);
  #endif
}`;

const bandFragment = `
${illumination}
varying vec3 point;
void main() {
  #ifndef ROOM
    // Screen portraits have no depth buffer. Hide the far arc behind the disk.
    if(point.z < 0. && dot(point.xy,point.xy)<1.) discard;
  #endif
  vec4 sampleBand=bandAt(length(point));
  float approach=max(0.,-dot(point,lightDir));
  float clearance=length(point+lightDir*approach);
  float sunlit=smoothstep(.98,1.02,clearance);
  float incidence=abs(dot(pole,lightDir.yz));
  vec3 ice=sampleBand.rgb*(.07+sunlit*(.72+.72*incidence));
  // Keep Uranus's fine lines legible at phone and headset sizes.
  float alpha=1.-pow(1.-sampleBand.a,bounds.x>1.5 ? 14. : 2.4);
  gl_FragColor=vec4(ice,alpha);
  #include <colorspace_fragment>
}`;

const fragment = `
${illumination}
varying vec3 local;
uniform sampler2D surfaceMap;
#ifdef LUNAR_SLOPES
uniform sampler2D slopes;
#endif
uniform sampler2D clouds;
uniform bool cloudCover;
uniform vec3 base;
uniform bool mapped;
uniform float phase, turn;
uniform vec3 glow;
void main() {
  vec3 n = normalize(local);
  vec3 axis = n;
  #ifdef BANDS
    axis.yz = vec2(dot(n.yz,pole),dot(n.yz,vec2(-pole.y,pole.x)));
  #endif
  vec2 uv = vec2(fract(.5-atan(axis.z,axis.x)*.159154943 + phase + turn), .5+asin(clamp(axis.y,-1.,1.))*.318309886);
  // Longitude jumps by a full turn at the map seam. Keep that jump out
  // of the mip footprint, especially where a tipped pole faces the viewer.
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= round(dx.x);
  dy.x -= round(dy.x);
  vec3 rock = mapped ? textureGrad(surfaceMap,uv,dx,dy).rgb : base;
  if (cloudCover) rock = mix(rock,vec3(.96),.82*textureGrad(clouds,uv,dx,dy).r);
  vec3 facing = n;
  #ifdef LUNAR_SLOPES
    vec3 east = vec3(n.z,0.,-n.x)/max(length(n.xz),.0001);
    vec3 slope = textureGrad(slopes,uv,dx,dy).rgb*2.-1.;
    facing = normalize(n*slope.z+2.5*(east*slope.x+cross(n,east)*slope.y));
  #endif
  float sun = dot(facing,lightDir);
  #ifdef BANDS
    // Trace from the surface toward the same light used for the ice.
    float incidence=dot(pole,lightDir.yz);
    float along=-dot(n.yz,pole)*sign(incidence)/max(.001,abs(incidence));
    float opacity=bandAt(length(n+along*lightDir)).a;
    sun*=1.-step(0.,along)*min(.94,opacity*1.45);
  #endif
  vec3 lit = rock*(.026+1.04*pow(max(sun,0.),.65));
  lit += glow*pow(1.-abs(n.z),3.)*(.08+.65*max(sun,0.));
  // Roll off the brightest cloud bands before the screen bloom pass.
  gl_FragColor = vec4(lit/(1.+.31*lit),1.);
  #include <colorspace_fragment>
}`;

function Portrait({index,room,frame,display,select}: ComparisonAction & {index:number;room:boolean;frame:DistanceFrame}) {
  const {body, radius} = frame.items[index];
  const globe=useRef<Mesh>(null);
  const material = useRef<ShaderMaterial>(null);
  const map = usePlanetTexture(body.id);
  const bands = useRingTexture(body.id);
  const limits = ringFrame(body.id);
  const ring = useRef<Mesh>(null);
  const ice = useRef<ShaderMaterial>(null);
  const relief = useLunarSlopes(body.id==='moon');
  const clouds = useTexturePath(body.id==='earth'?'/textures/2k/earth_clouds.jpg':'');
  const reducedMotion = useReducedMotion();
  const uniforms = useMemo(()=>({
    bands:{value:bands},pole:{value:new Vector2(1,0)},
    bounds:{value:limits ? new Vector2(limits.inner/limits.radius,limits.outer/limits.radius) : new Vector2()},
    placement:{value:new Vector3(0,0,radius)}, fit:{value:new Vector2()},
    clouds:{value:clouds}, cloudCover:{value:!!clouds},
    slopes:{value:relief},surfaceMap:{value:map}, mapped:{value:!!map},
    base:{value:new Color('color' in body ? body.color : '#beb6a6')},
    glow:{value:new Color(body.id==='earth'?'#57baff':body.id==='titan'?'#ffc071':'#818992')},
    turn:{value:0}, phase:{value:body.id==='earth' ? .22 : body.id==='jupiter' ? .09 : 0},
  }),[body,map,clouds,radius,relief,limits,bands]);
  useFrame(({size},dt)=>{
    // Slow display turn, independent of simulation time and physical spin.
    if (!material.current) return;
    if (!reducedMotion) material.current.uniforms.phase.value += Math.min(dt,.05)*.006;
    material.current.uniforms.turn.value=display.rotation(body.id);
    const x = frame.items[index].x;
    if (globe.current) globe.current.position.x=x;
    if (ring.current && ice.current) {
      const opening=display.opening(body.id);
      ring.current.rotation.x=opening-Math.PI/2;
      const pole=material.current.uniforms.pole.value.set(Math.cos(opening),Math.sin(opening));
      ice.current.uniforms.pole.value.copy(pole);
      ice.current.uniforms.placement.value.set(x*Math.cos(frame.angle),x*Math.sin(frame.angle),radius);
      ice.current.uniforms.fit.value.set(frame.scale/size.width,frame.scale/size.height);
    }
    if (room) return;
    material.current.uniforms.placement.value.set(x*Math.cos(frame.angle),x*Math.sin(frame.angle),radius);
    const scale=frame.scale;
    material.current.uniforms.fit.value.set(scale/size.width,scale/size.height);
  });
  return <mesh ref={globe} name={'Diameter '+body.id} scale={radius}
    renderOrder={301} frustumCulled={false} raycast={()=>{}}>
    <sphereGeometry args={[1,96,64]}/>
    <shaderMaterial key={`${map?.uuid}-${clouds?.uuid}-${relief?.uuid}`} ref={material} uniforms={uniforms} defines={{...(room?{ROOM:1}:{}),...(relief?{LUNAR_SLOPES:1}:{}),...(bands?{BANDS:1}:{})}}
      transparent={!room} depthTest={room} depthWrite={room} toneMapped={false}
      vertexShader={vertex} fragmentShader={fragment}/>
    {limits && bands && <mesh ref={ring} name={'Comparison rings '+body.id}
      frustumCulled={false} renderOrder={302}
      onPointerMove={room ? e=>{e.stopPropagation();display.pointers.aim(e.pointerId,body.id);} : undefined}
      onPointerOut={room ? e=>display.pointers.leave(e.pointerId,body.id) : undefined}
      onPointerDown={room ? e=>{e.stopPropagation();select(body);} : undefined}>
      <ringGeometry args={[limits.inner/limits.radius,limits.outer/limits.radius,256]}/>
      {/* Rebind both programs on cold map arrival so the renderer reads
          the same updated pole vector when the visitor tips the globe. */}
      <shaderMaterial key={map?.uuid} ref={ice} uniforms={uniforms} defines={{BANDS:1,...(room?{ROOM:1}:{})}}
        side={DoubleSide} forceSinglePass transparent depthTest={room} depthWrite={false}
        toneMapped={false} vertexShader={bandVertex} fragmentShader={bandFragment}/>
    </mesh>}
  </mesh>;
}

// Keep the two centers in one plane in the room, anchored once at arm's
// length. Moving the head then gives normal stereo parallax.
export function DiameterView({pair,room=false,display,select}: ComparisonAction & {
  pair:DiameterPair; room?:boolean;
}) {
  const {close,toggleDistance:toggle}=display;
  const Target=room?RoomTarget:ScreenTarget;
  const group=useRef<Group>(null);
  const {gl,camera}=useThree();
  const {a,b,spaced} = pair;
  const reduced=useReducedMotion();
  const frame=useMemo(()=>new DistanceFrame({a,b}),[a,b]);
  useFrame(({size},dt)=>{
    frame.update(!!spaced,reduced,dt,room ? 1 : size.width,room ? 1 : size.height);
    if(room && group.current)group.current.scale.setScalar(Math.min(.19,.52/frame.span));
  },-1);
  useLayoutEffect(()=>{
    if(room || !toggle || !frame.ruler)return;
    const root=gl.domElement.closest('[data-solar-canvas]');
    if(!root)return;
    const button=document.createElement('button');
    button.className='diameter-spacing';
    button.setAttribute('aria-label',spaced?'Bring worlds together':'Show orbital distance');
    button.title=button.getAttribute('aria-label')!;
    button.textContent=spaced?'→←':'←→';
    button.onclick=toggle;
    root.append(button);
    return ()=>button.remove();
  },[room,toggle,frame,gl,spaced]);
  useLayoutEffect(()=>{
    if (room) {
      const rig=group.current!;
      const eyes=gl.xr.getCamera().cameras;
      const head=eyes.length===2 ? eyes[0].position.clone().lerp(eyes[1].position,.5) : camera.position;
      const forward=new Vector3(0,0,-1).applyQuaternion(camera.quaternion);
      const yaw=Math.atan2(-forward.x,-forward.z);
      rig.rotation.y=yaw;
      rig.position.set(0,-.04,-.9).applyQuaternion(rig.quaternion).add(head);
      rig.scale.setScalar(.19);
      return;
    }
    const root=gl.domElement.closest('[data-solar-canvas]');
    if (!root) return;
    const exit=document.createElement('button');
    exit.className='diameter-return';
    exit.setAttribute('aria-label','Return to orbits');
    exit.textContent='‹';
    exit.onclick=close;
    const escape=(event:KeyboardEvent)=>{
      if(event.key!=='Escape')return;
      event.stopPropagation();
      event.preventDefault();
      close();
    };
    window.addEventListener('keydown',escape,true);
    root.append(exit);
    return ()=>{
      window.removeEventListener('keydown',escape,true);
      exit.remove();
    };
  },[room,gl,camera,close]);
  return <group ref={group} name="Relative diameters">
    {!room && <mesh frustumCulled={false} renderOrder={300} raycast={()=>{}}>
      <planeGeometry args={[2,2]}/>
      <shaderMaterial transparent depthTest={false} depthWrite={false} side={DoubleSide} forceSinglePass
        vertexShader="void main(){gl_Position=vec4(position.xy,0.,1.);}"
        fragmentShader={`
          void main(){
            vec2 p=gl_FragCoord.xy/6.;
            float seed=fract(sin(dot(floor(p),vec2(71.1,39.7)))*18413.);
            vec2 center=.2+.6*fract(vec2(seed*271.,seed*733.));
            float star=smoothstep(.989,1.,seed)*(1.-smoothstep(0.,.23,length(fract(p)-center)));
            gl_FragColor=vec4(vec3(.00045,.0008,.0026)+star*vec3(.21,.28,.39),1.);
            #include <colorspace_fragment>
          }`}/>
    </mesh>}
    {frame.ruler && <DistanceBeam frame={frame} room={room}/>}
    {frame.items.map((item,index)=><Portrait key={item.body.id} index={index} frame={frame} room={room} display={display} select={select}/>)}
    {frame.items.map((item,index)=><Target key={'hit-'+item.body.id} index={index}
      frame={frame} display={display} select={select}/>)}
  </group>;
}

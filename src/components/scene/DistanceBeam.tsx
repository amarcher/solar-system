import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { type Mesh, type ShaderMaterial, Vector2 } from 'three';
import type { DistanceFrame } from './moonDistance';

// A soft reference line behind the bodies. The locator rings and light
// pulse stay legible even when a moon shrinks to a few pixels.
const vertex = `
uniform vec2 extent;
uniform float tilt, fitY;
varying vec2 p;
void main(){
  p = position.xy;
  #ifdef ROOM
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  #else
    vec2 axis=vec2(cos(tilt),sin(tilt));
    vec2 loc=axis*(p.x+extent.x) + vec2(-axis.y,axis.x)*p.y;
    gl_Position=vec4(loc*vec2(extent.y,fitY),0.,1.);
  #endif
}`;
const fragment = `
varying vec2 p;
uniform float marker, direction, fade, unit;
uniform vec2 limits;
void main(){
  float u = p.x+.5;
  float y = abs(p.y)/unit;
  float end = abs(abs(p.x)-.5);
  float r = length(vec2(end,p.y))/unit;
  float radius = p.x<0. ? limits.x : limits.y;
  float locator = max(radius/unit+5.,9.);
  float halo = (1.-smoothstep(.3,1.4,abs(r-locator)))*(1.-smoothstep(.23,.265,locator*unit));
  float line = (1.-smoothstep(.2,1.,y))*step(0.,u)*step(u,1.);
  // Count from the planet's center. Fade the scale out when the
  // divisions are too close together to resolve at this display size.
  float spacing=2.*max(limits.x,limits.y);
  float count=(limits.x>limits.y ? u : 1.-u)/spacing;
  float tick=floor(count+.5);
  float h=mod(tick,5.)<.5 ? 6. : 3.;
  float rule=(1.-smoothstep(.2,1.,abs(count-tick)*spacing/unit))*(1.-smoothstep(h-1.,h,y));
  rule*=smoothstep(8.,15.,spacing/unit)*step(1.,tick)*smoothstep(11.,17.,end/unit)*step(0.,u)*step(u,1.);
  float d = (marker-u)*direction;
  float glow = length(vec2(u-marker,p.y))/unit;
  float trail = exp(-max(0.,d)*18.-y*.7)*step(0.,d)*abs(direction);
  float light = exp(-glow*.21)*abs(direction);
  vec3 tint = mix(vec3(1.,.54,.13), vec3(1.,.94,.72),smoothstep(.0,.75,light));
  float alpha = .33*line+.52*rule+.48*halo+trail+light*1.6;
  gl_FragColor = vec4(tint,fade*min(1.,alpha));
  #include <colorspace_fragment>
}`;

export function DistanceBeam({frame,room}:{frame:DistanceFrame;room:boolean}) {
  const ref = useRef<Mesh>(null);
  const material = useRef<ShaderMaterial>(null);
  const uniforms=useMemo(()=>({
    extent:{value:new Vector2()},fitY:{value:1},tilt:{value:0},
    limits:{value:new Vector2()},marker:{value:0},direction:{value:0},fade:{value:0},unit:{value:1},
  }),[]);
  useFrame(({size})=>{
    if(!ref.current || !material.current)return;
    const u=material.current.uniforms;
    const [a,b]=frame.items;
    const d=frame.distance;
    ref.current.visible=frame.fade>0;
    if(!ref.current.visible)return;
    ref.current.position.x=(a.x+b.x)/2;
    ref.current.scale.setScalar(d);
    u.extent.value.set(ref.current.position.x/d,d*frame.scale/size.width);
    u.fitY.value=d*frame.scale/size.height;
    u.limits.value.set(a.radius/d,b.radius/d);
    u.unit.value=room ? .0014/(d*ref.current.parent!.scale.x) : 2/(d*frame.scale);
    u.tilt.value=frame.angle;
    u.fade.value=frame.fade;
    u.marker.value=frame.pulse;
    u.direction.value=frame.direction;
  });
  return <mesh name="Light travel time" ref={ref} frustumCulled={false} renderOrder={300.5} raycast={()=>{}}>
    <planeGeometry args={[1.55,.58]}/>
    <shaderMaterial ref={material} uniforms={uniforms} defines={room?{ROOM:1}:{}}
      vertexShader={vertex} fragmentShader={fragment}
      transparent depthTest={room} depthWrite={false} toneMapped={false}/>
  </mesh>;
}

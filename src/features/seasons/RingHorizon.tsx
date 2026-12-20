import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Vector3, type Mesh, type ShaderMaterial } from 'three';
import { Scope } from '../interior/Scope';
import { useRingTexture } from '../../utils/textures';
import { ringFrames } from '../../data/ringBands';
import { sunsetFrame } from './ringCoast';
import type { Seasons } from './model';

// The landscape is a distant panorama. Drop translation so a turn or
// a step never gives the rings artificial parallax between the eyes.
const vertex = `
 varying vec3 ray;
 void main(){
   ray=position;
   gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);
   gl_Position.z=gl_Position.w*.99999;
 }`;
const fragment = `
 varying vec3 ray;
 uniform vec3 pole,sun;
 uniform float innerR,outerR,seconds;
 uniform sampler2D bands;

 float hash(vec2 p){
   vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
   a+=dot(a,a.yzx+33.33);
   return fract((a.x+a.y)*a.z);
 }
 float noise(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float fbm(vec2 p){
   return .53*noise(p)+.27*noise(2.08*p)+.13*noise(4.13*p)+.07*noise(8.25*p);
 }
 vec3 light(vec3 d){
   float h=max(0.,d.y);
   float dist=length(d-sun);
   float glow=exp(-dist*2.5);
   vec3 zenith=vec3(.045,.105,.228);
   vec3 dusk=mix(zenith,vec3(.51,.46,.59),exp(-3.5*h));
   dusk=mix(dusk,vec3(.94,.535,.34),exp(-13.*h));
   dusk+=vec3(.6,.28,.04)*glow*exp(-3.*h);
   // Intersect a ray from the site with the equatorial plane, then
   // test the ray from that particle to the Sun against the unit Earth.
   float slope=dot(d,pole);
   float t=pole.y/max(.0001,-slope);
   vec3 q=vec3(0.,1.,0.)+t*d;
   float r=length(q);
   float u=(r-innerR)/(outerR-innerR);
   float footprint=fwidth(u);
   float cover=0.;
   vec3 color=vec3(.99,.87,.70);
   if(pole.y<.00001){
     cover=.98*(1.-smoothstep(.0015,.003+fwidth(slope),abs(slope)));
   }else if(slope<0. && u>0. && u<1.){
     vec4 ice=textureLod(bands,vec2(u,.5),max(0.,log2(max(.0001,footprint)*3000.)));
     float shadow=length(q+max(0.,-dot(q,sun))*sun);
     float lit=smoothstep(.988,1.012,shadow);
     float phase=abs(dot(pole,sun));
     color=mix(vec3(.035,.046,.082),sqrt(ice.rgb)*vec3(1.29,1.32,1.4)*(.55+.9*sqrt(phase)),lit);
     cover=1.-pow(max(.001,1.-ice.a),1.35/max(.18,-slope));
   }
   dusk=mix(dusk,color,cover*(.97-.86*exp(-h*9.)));
   dusk+=vec3(1.,.65,.2)*(.37*exp(-dist*8.)+.86*exp(-dist*38.));
   return mix(dusk,vec3(1.,1.,.89),1.-smoothstep(.006,.009,dist));
 }
 void main(){
   vec3 d=normalize(ray);
   float h=d.y;
   vec2 ground=normalize(d.xz+vec2(.00001));
   // Two shorelines at different distances, fixed in azimuth.
   vec2 coast=ground*vec2(6.,7.);
   float headland=smoothstep(.15,.98,abs(ground.x+.05));
   float ridge=.006+headland*(.012+.155*fbm(coast*2.1))+ .018*fbm(coast*4.);
   float nearRidge=headland*(.02+.093*fbm(coast+8.))-.012;
   vec3 col;
   if(h>=0.){
     col=light(d);
     vec2 p=d.xz/(h+.06)*vec2(1.8,5.);
     float mist=fbm(p+fbm(p*.61));
     float wisp=smoothstep(.47,.84,mist)*smoothstep(.02,.21,h)*(1.-smoothstep(.3,.86,h));
     col=mix(col,vec3(.79,.55,.47)+.14*mist,wisp*.61);
   }else{
     // A low swell breaks up the reflected sky. Fade high frequencies
     // as the projected water approaches the horizon.
     float depth=-h;
     vec2 p=ground/(depth+.012);
     float ripple=fbm(p*vec2(2.8,6.)+seconds*vec2(.095,.29));
     float wave=(ripple-.5)*smoothstep(.0,.16,depth);
     vec3 reflected=normalize(vec3(d.x+wave*.085,depth+wave*.24,d.z));
     vec3 sky=light(reflected);
     float glitter=exp(-length(ground-sun.xz)*19.)*smoothstep(.4,.77,ripple);
     col=mix(sky*.70,vec3(.028,.068,.125),smoothstep(0.,.69,depth)*.87);
     col+=wave*.15+vec3(1.,.6,.19)*glitter;
   }
   float haze=exp(-length(ground-sun.xz)*2.);
   float edge=max(.0004,fwidth(h));
   vec3 farLand=vec3(.245,.196,.249)+vec3(.42,.2,.05)*haze;
   col=mix(col,farLand,1.-smoothstep(ridge-edge,ridge+edge,abs(h)));
   col=mix(col,vec3(.075,.075,.122)+vec3(.13,.06,.02)*haze,1.-smoothstep(nearRidge-edge,nearRidge+edge,abs(h)));
   gl_FragColor=vec4(col,1.);
 }`;
function Sky({ model, xr }: { model: Seasons; xr: boolean }) {
  const bands = useRingTexture('saturn');
  const material = useRef<ShaderMaterial>(null);
  const dome = useRef<Mesh>(null);
  const uniforms = useMemo(() => {
    const ring = ringFrames.saturn;
    return {
      bands: { value: bands },
      pole: { value: new Vector3() },
      sun: { value: new Vector3() },
      innerR: { value: ring.inner / ring.radius },
      outerR: { value: ring.outer / ring.radius },
      seconds: { value: 0 },
    };
  }, [bands]);
  useFrame((_, dt) => {
    if (!material.current || !dome.current || model.coast === undefined) return;
    model.advance(dt);
    const u = material.current.uniforms;
    sunsetFrame(model.coast, model.upright ? 0 : model.frame.latitude, u.pole.value, u.sun.value);
    if (!model.paused && !model.reduced) u.seconds.value += Math.min(0.075, dt);
    dome.current.rotation.set(
      xr ? 0 : -model.pitch,
      xr ? (model.coast === 0 ? 1.36 : 0.37) : -model.target,
      0,
      'XYZ',
    );
  }, -1);
  return (
    <mesh ref={dome} name="Ringed Earth sunset" frustumCulled={false} renderOrder={-20} raycast={() => {}}>
      <sphereGeometry args={[10, 48, 32]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
        side={BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}
export function RingHorizon({
  model,
  room = false,
  xr = false,
}: {
  model: Seasons;
  room?: boolean;
  xr?: boolean;
}) {
  const sky = <Sky model={model} xr={xr} />;
  return room ? (
    <Scope name="Ring sky window" fov={91} pitch={0.29}>
      {sky}
    </Scope>
  ) : (
    sky
  );
}

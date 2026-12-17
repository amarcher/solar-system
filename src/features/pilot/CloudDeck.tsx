import { useMemo, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, DataTexture, LinearFilter, Mesh, RedFormat, RepeatWrapping, Vector3 } from 'three';
import type { LocalLight } from './localLight';

// Ray march a shallow, curved layer in the rotating planet's coordinates.
// The regular planet texture remains visible until the last part of descent.
const fragment = `
uniform sampler2D field;
uniform vec3 eye, sun;
uniform float seconds,opacity;
varying vec3 point;
float noise(vec2 p){return texture2D(field,(p+.5)/256.).r;}
float billows(vec2 p){
 mat2 m=mat2(1.62,1.21,-1.21,1.62);
 float a=.53*noise(p);
 p=m*p;a+=.26*noise(p);
 p=m*p;a+=.13*noise(p);
 p=m*p;a+=.065*noise(p);
 return a+.032*noise(m*p);
}
vec2 wind(vec2 uv){
 uv.x+=seconds*(.044+.037*sin(uv.y*1.3));
 vec2 warp=vec2(noise(uv*.73),noise(uv*.91+8.))-.5;
 return (uv+warp*.84)*vec2(1.8,2.9);
}
void main(){
 vec3 dir=normalize(point-eye);
 vec3 vertical=normalize(eye);
 float h=dot(dir,vertical);
 float solar=dot(sun,vertical);
 float day=smoothstep(-.23,.32,solar);
 float dusk=exp(-abs(solar)*6.);
 float scatter=pow(max(0.,dot(dir,sun)),9.);
 vec3 gold=vec3(1.,.39,.115);
 vec3 sky=mix(vec3(.02,.026,.068),vec3(.42,.31,.27),day)+gold*(.65*dusk+.32*scatter);
 sky+=gold*pow(max(dot(dir,sun),0.),30.)*.66;
 vec3 haze=sky*exp(-max(-.11,h)*3.2);
 float alpha=clamp((.68+day*.32)*exp(-max(0.,h)*3.6),0.,1.);
 vec3 rgb=haze;
 float base=length(eye)-1.;
 if(h<-.025 || base<.022){
  vec3 east=normalize(cross(abs(vertical.y)>.98?vec3(1,0,0):vec3(0,1,0),vertical));
  vec3 pole=cross(vertical,east);
  vec2 flow=vec2(dot(dir,east),dot(dir,pole));
  vec2 beam=vec2(dot(sun,east),dot(sun,pole));

  sky=haze;
  float farT=min(.24,(base+.003)/max(-h,.01)*1.23);
  float start=max(0.,(base-.022)/max(.01,-h));
  vec2 offset=vec2(-atan(vertical.z,vertical.x),asin(clamp(vertical.y,-1.,1.)))*43.;
  if(h<-.025){
  // Find the first bank, then bisect its silhouette to avoid visible slices.
  float lo=start;
  float hi=farT;
  float hit=0.;
  for(int i=1;i<=20;i++){
   float t=mix(start,farT,float(i)/20.);
   float altitude=length(eye+dir*t)-1.;
   float d=billows(wind(flow*t*43.+offset))-altitude*48.;
   if(d>0.){hi=t;hit=1.;break;}
   lo=t;
  }
  if(hit>.5){
   for(int i=0;i<6;i++){
    float t=(lo+hi)*.5;
    float height=billows(wind(flow*t*43.+offset));
    if(height>(length(eye+dir*t)-1.)*48.)hi=t;
    else lo=t;
   }
   vec2 uv=flow*hi*43.+offset;
   vec2 p=wind(uv);
   float height=billows(p);
   float shade=.6*billows(p+.19*beam)+.4*billows(p+.53*beam);
   float lit=smoothstep(-.22,.28,height-shade+.10*solar);
   float belt=noise(vec2(uv.x*.14,uv.y*.6));
   vec3 baseColor=mix(vec3(.21,.064,.024),vec3(1.,.85,.63),smoothstep(.14,.87,belt*.38+height*.62));
   vec3 light=vec3(.075,.097,.18)+day*vec3(1.65,1.38,1.14)*(.13+lit)+gold*dusk*(.14+lit);
   rgb=mix(sky,baseColor*light,exp(-hi*5.8)*smoothstep(.001,.007,hi)*smoothstep(.025,.12,-h));
  }
  alpha=mix(alpha,1.,smoothstep(.025,.09,-h));
  }
  // Inside the weather layer, integrate extinction along the entire
  // sightline so banks slide past the sides and overhead as well.
  if(base<.022){
   float weight=1.-smoothstep(.016,.022,base);
   float visibility=1.;
   vec3 scatterColor=vec3(0.);
   for(int i=0;i<18;i++){
    float t=(float(i)+.5)*.0024;
    vec3 samplePos=eye+dir*t;
    float z=length(samplePos)-1.;
    if(z>.022 && h>0.)break;
    vec2 q=wind(flow*t*43.+offset);
    float a=billows(q+z*vec2(16.,-28.));
    float density=smoothstep(-.09,.15,a-z*48.);
    if(density>.002){
     float lit=smoothstep(-.2,.35,a-billows(q+.35*beam)+solar*.16);
     vec3 tint=mix(vec3(.44,.22,.14),vec3(1.,.91,.74),smoothstep(.004,.016,z));
     vec3 value=tint*(vec3(.09,.11,.21)+day*(.31+lit)+gold*dusk*(.27+lit));
     float absorb=density*.19;
     scatterColor+=visibility*absorb*value;
     visibility*=1.-absorb;
    }
   }
   float cover=weight*(1.-visibility);
   float total=cover+(1.-cover)*alpha;
   rgb=(weight*scatterColor+rgb*alpha*(1.-cover))/max(.001,total);
   alpha=total;
  }
 }
 gl_FragColor=vec4(rgb,alpha*opacity);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
export function CloudDeck({
  radius,
  lighting,
  paused,
}: {
  radius: number;
  lighting: LocalLight;
  paused: boolean;
}) {
  const mesh = useRef<Mesh>(null);
  const uniforms = useMemo(() => {
    const pixels = new Uint8Array(256 * 256);
    let seed = 934;
    for (let i = 0; i < pixels.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      pixels[i] = seed >>> 24;
    }
    const field = new DataTexture(pixels, 256, 256, RedFormat);
    field.magFilter = field.minFilter = LinearFilter;
    field.wrapS = field.wrapT = RepeatWrapping;
    field.needsUpdate = true;
    return {
      field: { value: field },
      eye: { value: new Vector3() },
      sun: { value: new Vector3() },
      seconds: { value: 0 },
      opacity: { value: 0 },
    };
  }, []);
  useEffect(() => () => uniforms.field.value.dispose(), [uniforms]);
  useFrame(({ camera }, dt) => {
    const m = mesh.current;
    if (!m) return;
    const eye = m.worldToLocal(uniforms.eye.value.copy(camera.position)).divideScalar(radius);
    m.visible = eye.length() < 1.09;
    if (!m.visible) return;
    m.worldToLocal(uniforms.sun.value.copy(camera.position).add(lighting.sun))
      .addScaledVector(eye, -radius)
      .normalize();
    const material = m.material as import('three').ShaderMaterial;
    material.uniforms.opacity.value = Math.max(0, Math.min(1, (1.09 - eye.length()) / 0.057));
    if (!paused) material.uniforms.seconds.value += dt;
  });
  return (
    <mesh ref={mesh} renderOrder={20}>
      <sphereGeometry args={[radius * 1.25, 48, 32]} />
      <shaderMaterial
        side={BackSide}
        transparent
        depthWrite={false}
        depthTest={false}
        uniforms={uniforms}
        vertexShader="varying vec3 point;void main(){point=normalize(position)*1.25;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
        fragmentShader={fragment}
      />
    </mesh>
  );
}

import { jovianClouds, jovianField } from './jovianClouds';
import { useMemo, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Data3DTexture, LinearFilter, Matrix3, Matrix4, Mesh, Vector4, RedFormat, RepeatWrapping, Vector3 } from 'three';
import { weather, type CloudWorld } from './cloudWorld';
import type { LocalLight } from './localLight';

// Ray march a shallow, curved layer in the rotating planet's coordinates.
// The regular planet texture remains visible until the last part of descent.
const fragment = `
uniform highp sampler3D field;
uniform vec3 eye, sun, air, gold, deep, highCloud;
uniform float seconds,opacity,bands,scale,warp,shear,hazeRate;
varying vec3 point;
float noise(vec3 p){return texture(field,p/64.).r;}
float billows(vec3 p){
 float a=.53*noise(p);
 p=p.yzx*2.04;a+=.26*noise(p);
 p=p.zxy*2.09;a+=.13*noise(p);
 p=p.yzx*2.03;a+=.065*noise(p);
 return a+.032*noise(p*2.11);
}
// Advect a Cartesian field around the spin axis. Sampling the sphere
// directly avoids a longitude seam and a heading flip above either pole.
vec3 wind(vec3 position){
 vec3 p=normalize(position);
 float angle=seconds*.00073*shear*(1.+.69*sin(p.y*46.));
 p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
 p*=scale;
 float curl=noise(p*.34)-.5;
 p.y=p.y*bands+warp*(curl+.35*(noise(p*.77)-.5));
 p.xz+=warp*vec2(curl,noise(p*.45+12.)-.5);
 return p;
}
#ifdef NEPTUNE
// Voyager 2 saw elevated clouds casting shadows on deeper bands (PIA02220).
// Sample a separate wind field on concentric shells. Both the view and
// the light ray use the same moving field. Heights and shear are exaggerated.
const float frostRadius=1.033;
float ice(vec3 position){
 vec3 p=normalize(position);
 float angle=seconds*.0035*(1.+.28*sin(p.y*35.));
 p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
 vec3 q=p*vec3(43.,172.,43.);
 q.y+=1.52*noise(p*34.)+.72*noise(p*96.)+.26*noise(p*260.);
 float broad=noise(q*.44);
 float folds=noise(q);
 float fine=noise(q*2.18)+.46*noise(q*4.41);
 float lace=noise(q*8.8)+.4*noise(q*17.);
 float mass=smoothstep(.49,.75,.34*broad+.39*folds+.19*fine);
 return mass*(.46+.64*lace);
}
float upperBank(vec3 origin,vec3 ray,float limit){
 float b=dot(origin,ray);
 float r2=dot(origin,origin);
 float depth=0.;
 for(int i=0;i<5;i++){
  float offset=float(i)-2.;
  float radius=frostRadius+.00014*offset;
  float d=b*b+radius*radius-r2;
  if(d<=0.)continue;
  float root=sqrt(d);
  float t=-b+(r2<radius*radius ? root : -root);
  if(t<=0. || t>limit)continue;
  float fade=smoothstep(0.,.016,t)*smoothstep(0.,.055,root)*(1.-smoothstep(.085,.206,t));
  depth+=ice(origin+t*ray)*fade*(.29-.045*offset*offset);
 }
 return depth;
}
#endif
void main(){
 vec3 dir=normalize(point-eye);
 vec3 vertical=normalize(eye);
 float h=dot(dir,vertical);
 float solar=dot(sun,vertical);
 float day=smoothstep(-.23,.32,solar);
 float dusk=exp(-abs(solar)*6.);
 float scatter=pow(max(0.,dot(dir,sun)),9.);

 vec3 sky=mix(vec3(.02,.026,.068),air,day)+gold*(.65*dusk+.32*scatter);
 sky+=gold*pow(max(dot(dir,sun),0.),30.)*.66;
 vec3 haze=sky*exp(-max(-.11,h)*3.2);
 float alpha=clamp((.68+day*.32)*exp(-max(0.,h)*hazeRate),0.,1.);
 vec3 rgb=haze;
 #ifdef NEPTUNE
 float deckDistance=.22;
 float sunlight=1.;
 #endif
 float base=length(eye)-1.;
 if(h<-.025 || base<.018){
  vec3 beam=sun-vertical*solar;
  beam.y*=bands;
  sky=haze;
  float farT=min(.24,(base+.003)/max(-h,.01)*1.23);
  float start=min(farT,max(0.,(base-.016)/max(.01,-h)));

  if(h<-.025){
  // Find the first bank, then bisect its silhouette to avoid visible slices.
  float lo=start;
  float hi=farT;
  float hit=0.;
  for(int i=1;i<=20;i++){
   float u=float(i)/20.;
   float t=mix(start,farT,u*(.4+.6*u));
   float altitude=length(eye+dir*t)-1.;
   float d=billows(wind(eye+dir*t))-altitude*64.;
   if(d>0.){hi=t;hit=1.;break;}
   lo=t;
  }
  if(hit>.5){
   for(int i=0;i<6;i++){
    float t=(lo+hi)*.5;
    float height=billows(wind(eye+dir*t));
    if(height>(length(eye+dir*t)-1.)*64.)hi=t;
    else lo=t;
   }
   vec3 p=wind(eye+dir*hi);
   float height=billows(p);
   float fine=1.-smoothstep(.018,.08,hi);
   // Deep banks scatter light into their shadow side. A fine, curved
   // veil breaks up the smooth close slopes as we skim the tops.
   float wisps=billows(3.4*p+vec3(4.,-7.,5.)*height);
   // Use a narrow frequency range here. Higher octaves cross several
   // cells per frame during a fast flight and sparkle in the foreground.
   vec3 curl=7.*p+vec3(-2.,1.5,3.)*wisps;
   float tuft=noise(curl)-.5;
   float lace=noise(curl*1.85+vec3(1.5,-1.,.8)*tuft)-.5;
   height+=.155*(wisps-.5)+fine*(.074*tuft+.023*lace);
   float shade=.6*billows(p+.19*beam)+.4*billows(p+.53*beam);
   float lit=smoothstep(-.16,.26,height-shade+.10*solar);
   // Shadow from the next upstream bank, attenuated in thinner vapour.
   float obstruction=billows(wind(eye+dir*hi+.007*sun))-height-.45*solar;
   lit*=1.-.58*smoothstep(.03,.31,obstruction);
   float belt=noise(p*vec3(.054,.24,.054));
   float crest=smoothstep(.19,.82,belt*.38+height*.62);
   #ifdef NEPTUNE
     deckDistance=hi;
     vec3 bank=eye+dir*hi;
     float angle=dot(sun,normalize(bank));
     if(angle>0.){
       float b=dot(bank,sun);
       float reach=-b+sqrt(b*b+frostRadius*frostRadius-dot(bank,bank));
       float shadow=ice(bank+sun*reach)*smoothstep(.0,.18,angle);
       sunlight=1.-.86*shadow;
       lit*=sunlight;
     }
     crest=.32*crest+.68*smoothstep(.59,.8,.74*height+.26*belt);
   #endif
   vec3 baseColor=mix(deep,highCloud,crest);
   vec3 light=vec3(.075,.097,.18)+day*mix(vec3(1.39,1.51,1.68),vec3(1.65,1.38,1.14),gold.r)*(.15+.87*lit)+gold*dusk*(.08+.63*lit);
   rgb=mix(sky,baseColor*light*(.70+.45*wisps+fine*(.135*tuft+.035*lace)),exp(-hi*5.8)*smoothstep(.0003,.0025,hi)*smoothstep(.025,.12,-h));
  }
  alpha=mix(alpha,1.,smoothstep(.025,.09,-h));
  }
  // Inside the weather layer, integrate extinction along the entire
  // sightline so banks slide past the sides and overhead as well.
  if(base<.018){
   // Let a sunlit fringe veil a distant silhouette before entering the
   // bank. Tie every sample to the moving wind field so a held view is still.
   float weight=1.-smoothstep(.010,.018,base);
   float visibility=1.;
   vec3 scatterColor=vec3(0.);
   for(int i=0;i<18;i++){
    float t=(float(i)+.5)*.0024;
    vec3 samplePos=eye+dir*t;
    float z=length(samplePos)-1.;
    if(z>.016 && h>0.)break;
    vec3 q=wind(eye+dir*t);
    float a=billows(q+z*vec3(16.,-28.,15.));
    float wisp=noise(6.*q+vec3(2.,-3.,4.)*a)-.5;
    float density=smoothstep(-.13,.15,a+.055*wisp-z*64.);
    if(density>.002){
     float lit=smoothstep(-.2,.35,a-billows(q+.35*beam)+solar*.16);
     #ifdef NEPTUNE
      // Nearby vapour shares the bank's shadow as it approaches the
      // deck. Keep the ambient fill and overhead ice independently lit.
      lit*=mix(1.,sunlight,smoothstep(.25,1.,t/deckDistance));
     #endif
     vec3 tint=mix(deep,highCloud,smoothstep(.002,.012,z));
     vec3 value=tint*(vec3(.09,.11,.21)+day*(.31+lit)+gold*dusk*(.27+lit));
     float absorb=density*.215;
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
 #ifdef NEPTUNE
 float veil=upperBank(eye,dir,deckDistance)*smoothstep(.015,.175,abs(h));
 vec3 frost=mix(vec3(.036,.058,.118),vec3(.69,.83,1.),day);
 frost*=.62+.38*veil+.21*scatter;
 float cover=1.-exp(-veil*2.3);
 float total=cover+alpha*(1.-cover);
 rgb=mix(rgb*alpha,frost,cover)/max(total,.001);
 alpha=total;
 #endif
 gl_FragColor=vec4(rgb,alpha*opacity);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
function cloudField() {
  const pixels = new Uint8Array(64 ** 3);
  let seed = 934;
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  const field = new Data3DTexture(pixels, 64, 64, 64);
  field.format = RedFormat;
  field.magFilter = field.minFilter = LinearFilter;
  field.wrapS = field.wrapT = field.wrapR = RepeatWrapping;
  field.needsUpdate = true;
  return field;
}

export function CloudDeck({
  sound, moving, lightning,
  world,
  radius,
  lighting,
  paused,
}: {
  sound?: import('./cloudSound').CloudSound;
  lightning?: import('./lightning').JovianLightning;
  moving?: boolean;
  world: CloudWorld;
  radius: number;
  lighting: LocalLight;
  paused: boolean;
}) {
  const mesh = useRef<Mesh>(null);
  const listener = useMemo(()=>({rotation:new Matrix3(), relative:new Matrix4()}),[]);
  const defines = useMemo(() => (world === 'neptune' ? { NEPTUNE: 1 } : {}), [world]);
  const uniforms = useMemo(() => {
    const profile = weather[world];
    return {
      field: { value: world === 'jupiter' ? jovianField() : cloudField() },
      air: { value: new Vector3().fromArray(profile.sky) },
      gold: { value: new Vector3().fromArray(profile.dusk) },
      deep: { value: new Vector3().fromArray(profile.deep) },
      highCloud: { value: new Vector3().fromArray(profile.high) },
      hazeRate: { value: profile.haze },
      bands: { value: profile.bands },
      scale: { value: profile.scale },
      warp: { value: profile.warp },
      shear: { value: profile.shear },
      eye: { value: new Vector3() },
      sun: { value: new Vector3() },
      seconds: { value: 0 },
      storm: { value: new Vector4(0,0,0,0) },
      opacity: { value: 0 },
    };
  }, [world]);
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
    if (!lightning) material.uniforms.storm.value.setW(0);
    if (sound || lightning) {
      listener.relative.copy(m.matrixWorld).invert().multiply(camera.matrixWorld);
      listener.rotation.setFromMatrix4(listener.relative.extractRotation(listener.relative));
      lightning?.sample(material.uniforms.storm.value,eye,listener.rotation,material.uniforms.seconds.value,paused);
      sound?.render(false,world,eye,material.uniforms.seconds.value,uniforms.field.value.image.data as Uint8Array,listener.rotation,!!moving);
    }
  });
  return (
    <mesh name={'weather-' + world} ref={mesh} renderOrder={20} raycast={() => {}}>
      <sphereGeometry args={[radius * 1.25, 48, 32]} />
      <shaderMaterial
        defines={defines}
        side={BackSide}
        transparent
        depthWrite={false}
        depthTest={false}
        uniforms={uniforms}
        vertexShader="varying vec3 point;void main(){point=normalize(position)*1.25;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
        fragmentShader={world === 'jupiter' ? jovianClouds : fragment}
      />
    </mesh>
  );
}

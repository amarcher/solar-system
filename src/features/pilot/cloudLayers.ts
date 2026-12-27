import { Data3DTexture, LinearFilter, RedFormat, RepeatWrapping, Vector3 } from 'three';
import { weather, type CloudWorld } from './cloudWorld';
import { jovianField } from './jovianClouds';

// Ray march a shallow, curved layer in the rotating planet's coordinates.
// The regular planet texture remains visible until the last part of descent.
export const cloudLayers = `
uniform highp sampler3D field;
uniform vec3 eye, sun, air, gold, deep, highCloud;
uniform float seconds,opacity,bands,scale,warp,shear,hazeRate;
varying vec3 point;
#ifdef TRACKED
uniform mat3 skyFrame;
varying vec3 offset;
#endif
#if defined(SATURN) || defined(URANUS)
uniform sampler2D ringBands;
uniform vec2 ringWindow;
#ifdef SATURN
// Follow direct sunlight from the actual bank to the equatorial plane.
// The ring map's alpha is illustrative. An explicit mip integrates fine
// ringlets even in divergent ray-march branches without blurring the gap.
float ringTransmission(vec3 bank){
 float elevation=abs(sun.y);
 if(bank.y*sun.y>=0. || elevation<.002)return 1.;
 vec3 hit=bank-sun*(bank.y/sun.y);
 float u=(length(hit)-ringWindow.x)/(ringWindow.y-ringWindow.x);
 if(u<0. || u>1.)return 1.;
 float density=textureLod(ringBands,vec2(u,.5),4.).a;
 float direct=smoothstep(.0,.10,dot(normalize(bank),sun))*smoothstep(.002,.035,elevation);
 return 1.-direct*(1.-pow(max(.001,1.-density),1./max(.32,elevation)));
}
#endif
#ifdef TRACKED
// Intersect the equator in planet radii. The nearby cloud field uses
// exaggerated eye separation, but the rings are effectively at infinity.
vec3 ringSky(vec3 sky,vec3 ray,float h){
 float t=-eye.y*sign(ray.y)/max(.00001,abs(ray.y));
 vec3 q=eye+t*ray;
 float u=(length(q)-ringWindow.x)/(ringWindow.y-ringWindow.x);
 // Filter before masking to keep texture derivatives valid at the edges.
 vec4 ice=texture2D(ringBands,vec2(u,.5));
 float coverage=smoothstep(.01,.22,h)*smoothstep(.0,.006,abs(eye.y));
 if(t<=0. || u<0. || u>1.)return sky;
 float clearance=length(q+max(0.,-dot(q,sun))*sun);
 float lit=smoothstep(.988,1.012,clearance);
 #ifdef URANUS
 // Brighten the dark strands. Integrate over the projected
 // pixel first, then boost contrast so subpixel strands survive both eyes.
 float face=smoothstep(-.01,.01,eye.y*sun.y);
 vec3 color=mix(vec3(.003,.009,.018),vec3(.51,.65,.69),lit*(.68+.32*face));
 float opacity=1.-exp(-10.*ice.a);
 #else
 float face=mix(.32,1.,smoothstep(-.01,.01,eye.y*sun.y));
 vec3 color=mix(vec3(.035,.046,.082),sqrt(ice.rgb)*vec3(1.25,1.2,1.13)*face,lit);
 float opacity=1.-pow(max(.001,1.-ice.a),1.15/max(.18,abs(ray.y)));
 #endif
 return mix(sky,color,coverage*opacity);
}
#endif
#endif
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
 #ifdef TRACKED
 // Break up the undersides close overhead. These strands advect with the
 // same field that intercepts sunlight on its way to the low deck.
 vec3 filaments=q*vec3(12.,21.,12.)+vec3(1.,4.,-2.)*fine;
 float detail=noise(filaments)+.46*noise(filaments*1.86+lace);
 lace+=.64*(detail-.73);
 #endif
 float mass=smoothstep(.49,.75,.34*broad+.39*folds+.19*fine);
 return mass*max(0.,.46+.64*lace);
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
 #ifdef TRACKED
 vec3 origin=eye+skyFrame*offset*.000055;
 vec3 dir=skyFrame*normalize(point-offset);
 #else
 vec3 origin=eye;
 vec3 dir=normalize(point-origin);
 #endif
 vec3 vertical=normalize(origin);
 float h=dot(dir,vertical);
 float solar=dot(sun,vertical);
 float day=smoothstep(-.23,.32,solar);
 float dusk=exp(-abs(solar)*6.);
 float scatter=pow(max(0.,dot(dir,sun)),9.);

 vec3 sky=mix(vec3(.02,.026,.068),air,day)+gold*(.65*dusk+.32*scatter);
 sky+=gold*pow(max(dot(dir,sun),0.),30.)*.66;
 vec3 haze=sky*exp(-max(-.11,h)*3.2);
 float alpha=clamp((.68+day*.32)*exp(-max(0.,h)*hazeRate),0.,1.);
 #if defined(TRACKED) || defined(SOLAR_GLINT)
 float glare=1.-clamp(dot(dir,sun),0.,1.);
 vec3 glint=vec3(1.,.94,.84)*(.21*exp(-glare*650.)+1.9*exp(-glare*48000.));
 #endif
 #ifdef TRACKED
 // No sky mesh behind this offscreen pass. Keep a deep blue zenith
 // and a small, softened glint so the distant Sun survives sampling.
 vec3 zenith=mix(vec3(.002,.005,.015),air*.17,day);
 haze=mix(zenith,haze,alpha);
 haze+=glint;
 #if defined(SATURN) || defined(URANUS)
 haze=ringSky(haze,dir,h);
 #endif
 alpha=1.;
 #elif defined(SOLAR_GLINT)
 // In the web view the rings and stars are already behind this layer.
 // Keep the glint on the lighting ray, behind all foreground clouds.
 float disk=smoothstep(.0,.6,glint.r)*smoothstep(-.01,.015,h);
 alpha=mix(alpha,1.,disk);
 haze+=glint;
 #endif
 vec3 rgb=haze;
 #ifdef SATURN
 float overhead=ringTransmission(origin);
 float bankLight=overhead;
 float bankDistance=.04;
 #endif
 #ifdef NEPTUNE
 float deckDistance=.22;
 float sunlight=1.;
 #endif
 float base=length(origin)-1.;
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
   float altitude=length(origin+dir*t)-1.;
   float d=billows(wind(origin+dir*t))-altitude*64.;
   if(d>0.){hi=t;hit=1.;break;}
   lo=t;
  }
  if(hit>.5){
   for(int i=0;i<6;i++){
    float t=(lo+hi)*.5;
    float height=billows(wind(origin+dir*t));
    if(height>(length(origin+dir*t)-1.)*64.)hi=t;
    else lo=t;
   }
   vec3 p=wind(origin+dir*hi);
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
   float obstruction=billows(wind(origin+dir*hi+.007*sun))-height-.45*solar;
   lit*=1.-.58*smoothstep(.03,.31,obstruction);
   float belt=noise(p*vec3(.054,.24,.054));
   float crest=smoothstep(.19,.82,belt*.38+height*.62);
   #ifdef NEPTUNE
     deckDistance=hi;
     vec3 bank=origin+dir*hi;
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
   #ifdef TRACKED
   // Soften the hard edge of the first ray intersection with illuminated
   // wisps attached to the wind field. No per-frame sampling jitter.
   float fleece=.58*wisps+.42*tuft;
   lit=clamp(lit+.38*fine*(fleece-.29),0.,1.);
   crest=clamp(crest+.27*fine*(fleece-.29),0.,1.);
   #endif
   vec3 baseColor=mix(deep,highCloud,crest);
   vec3 light=vec3(.075,.097,.18)+day*mix(vec3(1.39,1.51,1.68),vec3(1.65,1.38,1.14),gold.r)*(.15+.87*lit)+gold*dusk*(.08+.63*lit);
   #ifdef SATURN
   bankDistance=hi;
   bankLight=ringTransmission(origin+dir*hi);
   // A cool diffuse fill remains even beneath the dense B ring.
   vec3 fill=mix(vec3(.115,.17,.3),vec3(1.),bankLight);
   light*=fill;
   // Haze between the eye and the cloud also sits in the shadow.
   // Fade toward the horizon so the far sky remains continuous.
   sky*=mix(vec3(1.),mix(fill,vec3(1.),.25),smoothstep(.04,.24,-h));
   #endif
   rgb=mix(sky,baseColor*light*(.70+.45*wisps+fine*(.135*tuft+.035*lace)),exp(-hi*5.8)*smoothstep(.0003,.0025,hi)*smoothstep(.025,.12,-h));
   #ifdef SATURN
   // At grazing incidence the finite cloud march resolves isolated tips.
   // Let the shadowed banks and intervening mist converge on the same sky.
   rgb=mix(rgb,haze,smoothstep(.055,.164,hi));
   #endif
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
    vec3 samplePos=origin+dir*t;
    float z=length(samplePos)-1.;
    if(z>.016 && h>0.)break;
    vec3 q=wind(origin+dir*t);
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
     #ifdef SATURN
     // Approximate the short vapour path without a texture lookup per step.
     float incident=mix(overhead,bankLight,smoothstep(0.,max(.001,bankDistance),t));
     value*=mix(vec3(.22,.29,.44),vec3(1.),incident);
     #endif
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
 float veil=upperBank(origin,dir,deckDistance)*smoothstep(.015,.175,abs(h));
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

export function cloudUniforms(world: CloudWorld) {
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
  };
}

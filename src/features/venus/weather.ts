import { DataTexture, LinearFilter, RepeatWrapping, RGFormat } from 'three';
import { sequence } from './terrain';

// Two neighboring slices of a periodic 3D noise volume per texel.
export function turbulence() {
  const rand = sequence(145);
  const data = new Uint8Array(256 * 256 * 2);
  for (let i = 0; i < 65536; i++) data[2 * i] = rand() * 256;
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++)
      data[(y * 256 + x) * 2 + 1] = data[(((y + 17) & 255) * 256 + ((x + 37) & 255)) * 2];
  const map = new DataTexture(data, 256, 256, RGFormat);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const vertex = `
varying vec3 ray,p,n;
void main(){
 p=position;
 n=normal;
 vec4 mv=modelViewMatrix*vec4(position,1.);
 ray=mat3(transpose(modelViewMatrix))*mv.xyz/dot(modelViewMatrix[0].xyz,modelViewMatrix[0].xyz);
 gl_Position=projectionMatrix*mv;
 #ifdef GROUND
 // Distant hills and nearby slabs share a kilometre-based depth range.
 gl_Position.z=gl_Position.w*(.91+.005*log(1.+length(ray)*10000.));
 #else
 gl_Position.z=gl_Position.w;
 #endif
}`;
const common = `
uniform sampler2D tex;
uniform float height,travel;
varying vec3 ray,p,n;
float noise(vec3 q){
 vec3 i=floor(q),f=fract(q);
 f=f*f*(3.-2.*f);
 vec2 uv=i.xy+vec2(37.,17.)*i.z+f.xy;
 vec2 pair=texture2D(tex,(uv+.5)/256.).rg;
 return mix(pair.x,pair.y,f.z);
}
const vec3 sun=vec3(-.424,.305,-.852);
vec3 amber(vec3 dir){
 float high=smoothstep(.0,45.,height);
 float glow=pow(max(0.,dot(dir,sun)),4.);
 return mix(vec3(.87,.49,.176),vec3(.84,.64,.42),high)+vec3(.092,.129,.087)*glow+
 vec3(.11,.12,.095)*dir.y;
}`;
export const sky =
  common +
  `
float density(vec3 pos){
 vec3 q=vec3(pos.x*.16,pos.z*.16,pos.y*.32);
 q+=noise(q*.45)*.53;
 float m=noise(q)*.49+noise(2.19*q)*.23+noise(5.7*q)*.13+noise(13.3*q)*.085+noise(33.*q)*.045+noise(75.*q)*.02;
 float edge=min(69.5-pos.y,pos.y-45.);
 float spread=clamp(edge*.25,-1.,.42);
 return smoothstep(.34,.78,m+spread)*(.52+m);
}
void main(){
 vec3 d=normalize(ray);
 vec3 light=amber(d);
 float upper=smoothstep(54.,76.,height);
 float s=max(0.,dot(d,sun));
 vec3 clear=mix(vec3(.91,.754,.56),vec3(.066,.082,.14),smoothstep(-.018,.5,d.y));
 clear+=vec3(.45,.32,.16)*pow(s,28.)+vec3(1.35,1.2,.78)*pow(s,770.);
 vec3 air=mix(light,clear,upper);
 if(height<22.){gl_FragColor=vec4(air,1.);return;}
 float dist=0.;
 if(height>73. && d.y<-.001)dist=(height-73.)/-d.y;
 if(height<41. && d.y>.001)dist=(41.-height)/d.y;
 vec3 base=vec3(travel*.39,height,travel*.083);
 float trans=1.;
 vec3 sum=vec3(0.);
 if((height<=73.||d.y<0.)&&(height>=41.||d.y>0.)){
  for(int i=0;i<28;i++){
   vec3 point=base+d*dist;
   point.y+=dist*dist*dot(d.xz,d.xz)/12104.;
   float den=density(point);
   float stepSize=.26+.027*float(i)+.037*dist;
   if(den>.002){
    float lit=clamp(.32+1.23*(den-density(point+sun*1.65))+.044*(point.y-68.),0.,1.);
    vec3 shade=mix(vec3(.23,.173,.143),vec3(1.03,.882,.632),lit);
    float wisps=noise(point*.58)+.43*noise(point*1.21)+.23*noise(point*3.26)+.09*noise(point*9.8);
    shade=mix(light*(.29+.26*den+.38*wisps),shade,smoothstep(58.,69.,point.y));
    shade+=pow(s,7.)*vec3(.14,.12,.088);
    float alpha=1.-exp(-den*stepSize*1.07);
    sum+=trans*alpha*mix(shade,air,1.-exp(-.012*dist));
    trans*=1.-alpha;
   }
   if(trans<.015)break;
   dist+=stepSize;
  }
 }
 vec3 color=sum+air*trans;
 // Closer billows in optically thick layers. Keep their pattern fixed in the air.
 float cloud=smoothstep(40.,48.,height)*(1.-smoothstep(62.,69.,height));
 if(cloud>0.){
  vec3 q=base*.57+d*1.87;
  float mist=noise(q)*.51+.29*noise(q*2.6)+.13*noise(q*6.7)+.07*noise(q*18.1);
  vec3 veil=mix(vec3(.38,.292,.214),vec3(1.02,.875,.614),smoothstep(.21,.76,mist));
  color=mix(color,veil+.23*pow(s,5.),cloud*.65);
 }
 color=mix(air,color,smoothstep(22.,42.,height));
 gl_FragColor=vec4(color,1.);
}`;
export const ground =
  common +
  `
float detail(vec3 q){
 float filterWidth=length(fwidth(q));
 return (noise(q)-.5)*(1.-smoothstep(.28,1.2,filterWidth));
}
void main(){
 vec3 dir=normalize(ray);
 vec3 normal=normalize(n);
 float l=length(ray);
 float grit=detail(p*3.)*.43+detail(p*17.)*.36+detail(p*72.)*.31+detail(p*310.)*.26+
 detail(p*1330.)*.31+detail(p*5400.)*.23+detail(p*21000.)*.26+detail(p*72000.)*.28;
 float layer=detail(vec3(p.xz*780.,p.y*44000.))*.25;
 float bright=clamp(.44+.46*dot(normal,sun)+.22*normal.y+grit*.59,0.,1.);
 float patina=smoothstep(-.4,.32,grit+layer);
 vec3 surface=mix(vec3(.28,.135,.063),vec3(.786,.49,.253),patina)*(.29+.96*bright);
 float haze=1.-exp(-l*(.049+.23/(1.+height*1.5)));
 haze=max(haze,smoothstep(19.,38.,height));
 gl_FragColor=vec4(mix(surface,amber(dir),haze),1.);
}`;

import { flightClock } from '../../ar/flightClock';
import { browserGrid, TitanVisibility } from './titanVisibility';
import {marineLiquid, marineRock, marineSky, marineSkyColor, marineTerrain, reflectedShore} from './stereoKraken';
import { ScoutFrame } from '../dragonfly/scoutFrame';
import {pad,parkedPose,scoutDuration} from '../dragonfly/scout';
import {ScoutGuide} from '../dragonfly/FlightPath';
import {bedWidth} from '../dragonfly/sandBed';
import {Downwash} from '../dragonfly/Downwash';
import {FlightDiscs} from '../dragonfly/FlightDiscs';
import type {RotorDrive} from '../dragonfly/useRotorDrive';
import { DetectorPath } from '../dragonfly/DetectorPath';
import { SamplePath } from '../dragonfly/SamplePath';
import { RotorPaths } from '../dragonfly/RotorPaths';
import {windowFragment, type ShoreWindow} from './aperture';
import { rainBands } from './rainBands';
import { rainfall, type Shower } from './titanRain';
import { mistAmount } from './titanMist';
import { craftContact } from '../dragonfly/contact';
import { partIds, type CraftPart } from '../dragonfly/parts';
import { finishFragment, finishVertex } from '../dragonfly/finish';
import { seaSun } from './seaLight';
import { InspectionCamera, type Inspection } from '../dragonfly/inspection';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { prepareCoast } from './useCoast';
import { coastline, photographic, width, length as coastLength } from './kraken';
import { TextureLoader, ImageBitmapLoader, Texture, DataTexture, RGBAFormat, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';
import { TitanGridGeometry } from './titanGrid';
import { createPortal, extend, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  Scene,
  ShaderMaterial, type Camera, type WebGLRenderer,
  type Group,
  Vector3, Vector4, AlwaysDepth, LessEqualDepth,
  RedFormat,
  Mesh,
  type BufferGeometry,
  Raycaster,
  Vector2,
  PerspectiveCamera,
  DoubleSide,
  MathUtils,
  BufferAttribute, InstancedBufferAttribute,
  IcosahedronGeometry, PlaneGeometry,
  InstancedBufferGeometry,
} from 'three';
import { duneHit, type DuneSite } from './dragonflyReturn';
import { swells, titanFloor, lander, duneHeight } from './titan';
import type { Cruise } from './flight';

const common = `
uniform bool mare;
uniform bool photographic;
uniform sampler2D landerShade;
uniform float parked;
// Vehicle centre XZ, skid clearance, lift power.
uniform vec4 craftPose;
uniform float scoutTime;
const vec2 landing = vec2(${lander.x},${lander.z});
uniform sampler2D coast;
const vec2 coastSize=vec2(${width}.,${coastLength}.);
float shore(vec2 p){
 vec2 rg=textureLod(coast,.5+(p+.5)/coastSize,0.).rg;
 return dot(rg,vec2(256.,1.))*(255./1024.)-20.;
}
// Group each pair of nonnegative spline weights into one filtered
// lookup. Keep the cheaper base field for broad reflections and shadows.
float bankVertex(vec2 p){
 vec2 cell=floor(p),u=p-cell;
 vec2 a=(1.-u)*(1.-u)*(1.-u)/6.;
 vec2 b=(4.-6.*u*u+3.*u*u*u)/6.;
 vec2 d=u*u*u/6.;
 vec2 lower=a+b;
 vec2 lo=cell-a/lower;
 vec2 hi=cell+1.+d/(1.-lower);
 float base=mix(mix(shore(hi),shore(vec2(lo.x,hi.y)),lower.x),
                mix(shore(vec2(hi.x,lo.y)),shore(lo),lower.x),lower.y);
 float chip=textureLod(coast,.5+(p*4.+.5)/coastSize,0.).b-.5;
 return base+.088*chip;
}
uniform float seconds, rain;
uniform vec2 travel;
uniform float rise;
// The ground sweeps radially during a vertical landing. Bound the
// shallow-angle projection as the view approaches the skyline.
vec2 duneTravel(vec3 surface){
 vec3 ray=surface-cameraPosition;
 return travel+ray.xz*rise/max(.45*length(ray),-ray.y);
}
uniform vec2 gridCenter;
uniform float alpha;
uniform float mist;
uniform float lowMist;
varying vec3 point;
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 f=fract(p);f=f*f*(3.-2.*f);
 vec2 i=floor(p);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
const vec3 horizon=vec3(1.,.708,.394);
#define sun (mare ? normalize(vec3(${seaSun.join(',')})) : normalize(vec3(-.52,.25,-.83)))
float sizeAt(vec2 k) {
 float patchiness=smoothstep(.19,.68,noise(k*.17));
 if(!mare){
   float drift=noise(k*vec2(.18,.082)+15.);
   return (.026+.46*pow(hash(k+23.),6.))*(.23+.77*smoothstep(.21,.65,drift));
 }
 return (.017+.27*pow(hash(k+23.),5.))*(.27+.73*patchiness);
}
// The same quarter-metre triangles under the stones and the liquid.
// Return the interpolated elevation and the slope of this triangle.
vec2 bankSurface(vec2 grid,vec2 uv){
 float lo=bankVertex(grid),hi=bankVertex(grid+.25);
 float side=bankVertex(grid+(uv.x>uv.y?vec2(.25,0.):vec2(0.,.25)));
 float anchor=lo*(1.-max(uv.x,uv.y))+hi*min(uv.x,uv.y)+side*abs(uv.x-uv.y);
 float slope=4.*length(vec2(side-lo,hi-side));
 return vec2(anchor,slope);
}
vec2 bankStone(vec2 k,vec2 uv,float radius){
 vec2 surface=bankSurface(k+floor(uv*4.)*.25,fract(uv*4.));
 float anchor=surface.x,slope=surface.y;
 // A broken apron of fallen slabs. Let part of each block project
 // out of the slope and the rest intersect the same triangle as its
 // contact shadow. On a steep bank one cell can span the full wash.
 float band=1.-smoothstep(.18,.77,abs(anchor+.22));
 float steep=smoothstep(.28,1.22,slope);
 float pocket=smoothstep(.22,.73,noise((k+uv)*.39+31.));
 float mass=hash(k+31.);
 float debris=.13+(.13+.24*steep)*pocket+(.35+.12*steep)*mass*mass;
 float scree=radius*(1.-smoothstep(.38,.85,slope));
 radius=mix(scree,min(.78,debris),band);
 return vec2(anchor,radius);
}
float height(vec2 p){
 float x=p.x,z=p.y;
 if(mare){
   if(photographic)return shore(p);
   float inlet=.035*x+.009*z+.45*sin(.043*z)-.46;
   return 6.2*sin(inlet)+2.7*cos(.035*z-.014*x)+1.4*sin(.069*x+.023*z)+.6*sin(.18*x-.07*z)
     +.27*sin(.27*x+.16*z)+.075*cos(.62*z-.23*x)-1.3;
 }
 // Match duneHeight, including the rounded crest and asymmetric flanks.
 float along=.011*x-.026*z;
 float a=.029*x+.015*z+2.74+.46*sin(along)+.14*sin(2.47*along+.011*x)+.05*sin(5.3*along+.043*x);
 float flank=sqrt(.5049-.5*cos(a))-.07;
 float ridge=max(0.,1.-flank*(1.18+.35*sin(a)));
 float amplitude=16.+3.9*sin(.015*z+.013*x)+1.8*sin(along*1.83);
 float base=1.28*sin(.037*z-.013*x)+.32*sin(.124*x+.031*z)+.18*cos(.16*z)+.085*sin(.33*x-.21*z);
 float swell=.5+.5*cos(.034*z-.012*x-.39+.4*sin(.03*x+.015*z));
 float bend=sin(1.56*along+.43*a);
 float phase=3.62*a+1.75*bend+.46*sin(4.2*along-a);
 float apron=.5+.5*cos(phase);
 float spread=(1.-ridge)*(1.6+1.22*sin(.87*a-along));
 float spur=spread*apron*apron*apron*smoothstep(144.,1024.,dot(p,p));
 return base+amplitude*pow(ridge,1.42)+2.9*swell*swell+spur;
}
// Project gaps in an imagined cloud deck along the incident light.
// In this frame every point on a sunbeam has the same coordinates, so
// the light on a ridge and in the haze above it stays fixed during flight.
vec2 duneColumn(vec3 p){
 vec2 q=p.xz-p.y*(sun.xz/sun.y);
 return vec2(dot(q,vec2(.85,-.53)),dot(q,vec2(.53,.85)))*vec2(.024,.009);
}
float duneGap(vec2 q){
 return smoothstep(.23,.81,noise(q+vec2(1.7,3.2)));
}
// Mean extinction in a shallow layer. Low valleys fill before distant
// summits. The series at zero slope avoids a horizontal seam.
float duneExtinction(float eye, float bed){
 vec2 altitude=max(vec2(eye,bed)+1.,0.)*.215;
 float span=abs(altitude.x-altitude.y);
 float density=exp(-min(altitude.x,altitude.y))*
   (span<.001?1.-.5*span:(1.-exp(-span))/span);
 return .0034+.018*density;
}
// Estimate the angular height of the skyline toward the Sun. A broad
// source in the haze keeps the lee slopes lit by diffuse skylight.
float duneLight(vec3 pos){
 vec2 toward=normalize(sun.xz);
 float horizonSlope=0.;
 float span=4.;
 for(int i=0;i<9;i++){
   float elevation=height(pos.xz+toward*span)-pos.y;
   horizonSlope=max(horizonSlope,elevation/span);
   span*=1.49;
 }
 return 1.-smoothstep(.045,.43,horizonSlope);
}
mat2 stoneTurn(vec2 k){
 float phi=hash(k+39.)*6.283;
 return mat2(cos(phi),sin(phi),-sin(phi),cos(phi));
}
vec3 stoneAxes(vec2 k){
 return vec3(1.,.36+hash(k+17.)*.48,.68+hash(k+8.)*.36);
}
// Wind-scoured patches break up the slip faces. Return relief and the
// derivative along the prevailing wind for the filtered normal at distance.
vec2 sandWave(vec2 p) {
 float t=dot(p,vec2(7.84,3.62)) + 3.1*sin(.81*p.y-.29*p.x) + 1.65*sin(dot(p,vec2(.92,.58)))
   + 3.8*noise(p*.69)+1.35*noise(p*1.43);
 float strength=.023*smoothstep(.24,.79,noise(p*.38)+.28*noise(p*1.22));
 strength*=.42+.68*noise(p*vec2(.75,.32)+2.7);
 return strength*vec2(sin(t)+.21*sin(2.*t+.8),cos(t)+.42*cos(2.*t+.8));
}
// Distance to the flat runs of the printable model's two landing skids.
// Express the contact patch in lander coordinates, in metres. The ends
// curl up beyond the measured x = ±.733, z = -1.073 through .588 rails.
float skidGap(vec2 p){
 vec2 q=p-landing;
 float c=cos(${lander.yaw}),s=sin(${lander.yaw});
 vec2 local=mat2(c,s,-s,c)*q;
 return length(vec2(abs(local.x)-.733,local.y-clamp(local.y,-1.073,.588)))-.086;
}
float duneSurface(vec2 p){
 float d=distance(p,gridCenter);
 float bed=height(p)+(d<14. ? sandWave(p).x*(1.-smoothstep(9.,14.,d)) : 0.);
 vec2 delta=p-landing;
 if(parked>0. && dot(delta,delta)<3.){
   // Flatten the ripples into the sloped skid plane. The narrow lip of
   // displaced sand is illustrative, like the surrounding wind field.
   float gap=skidGap(p);
   float plane=${duneHeight(lander.x, lander.z) - 0.024}+dot(delta,vec2(.025,.14));
   float pressed=1.-smoothstep(.055,.24,gap);
   float lip=1.-smoothstep(0.,.12,abs(gap-.15));
   bed=mix(bed,plane+.012,parked*pressed)+.009*parked*lip;
 }
 return bed;
}
// The near grid uses the same diagonal as Three's PlaneGeometry.
float embeddedHeight(vec2 p){
 vec2 cell=floor(p*8.)*.125;
 vec2 uv=fract(p*8.);
 vec2 edge=uv.x>uv.y?vec2(.125,0.):vec2(0.,.125);
 return (1.-max(uv.x,uv.y))*duneSurface(cell)+min(uv.x,uv.y)*duneSurface(cell+.125)
    +abs(uv.x-uv.y)*duneSurface(cell+edge);
}
float stoneRadius(vec2 k,vec2 p){
 float size=sizeAt(k);
 float reach=12.+37.*smoothstep(.038,.29,size)+4.*hash(k+94.);
 size*=smoothstep(1.6,2.25,distance(p,landing));
 return size*(1.-smoothstep(reach*.57,reach,distance(p,gridCenter)));
}
// Centimetre gravel gathers in streaks between the bare ripples.
vec3 gravelAt(vec2 k){
 vec2 jitter=vec2(hash(k+71.),hash(k+21.));
 vec2 p=(k+.21+.58*jitter)*.25;
 float gravelBed=noise(p*vec2(.85,1.37)+36.)+.36*noise(p*4.2);
 float r=(.012+.047*pow(hash(k+38.),2.))*smoothstep(.38,.76,gravelBed);
 r*=1.-smoothstep(4.8,8.,distance(p,gridCenter));
 // Keep the same cleared patch for the gravel meshes and their shadows.
 r*=mix(1.,smoothstep(.018,.11,skidGap(p)),parked);
 return vec3(p,r);
}
// A curved cloud deck limits foreshortening near the horizon. The same
// coordinates drive broad reflected light and the finer direct sky.
vec2 cloudLayer(vec3 v){
 vec2 p=v.xz/(sqrt(v.y*v.y+.055)+max(v.y,0.));
 return p*vec2(1.85,2.88);
}
vec2 cloudWarp(vec2 p){
 return p+.62*vec2(noise(p*.82),noise(p*.54+54.));
}
float cloudBase(vec2 p){
 return noise(p)+.5*noise(p*2.17);
}
// A finite, illustrative cloud height gives the moving eye parallax.
// Keep the deck in the coast frame for both eyes and reflected rays.
// The prevailing wind carries the upper layer more slowly across the
// field of view than the nearby wisps.
vec2 deckAt(vec3 origin,vec3 ray){
 vec2 drift=vec2(-.38,.925)*(seconds*2.4);
 return cloudLayer(ray)*(1.-origin.y/1600.)
       +(origin.xz-drift)*vec2(1.85,2.88)/3200.;
}
float cloudShade(vec3 pos){
 // Filter away individual wisps in the broad solar penumbra.
 vec2 uv=cloudWarp(deckAt(pos,sun));
 float cover=smoothstep(.68,1.48,cloudBase(uv)+.265);
 return .39*(1.-exp(-1.52*cover/(.65+sun.y)));
}
// Broad sunlight through haze. Trace the same shore for rock and liquid,
// widening the penumbra with distance from the receiving surface.
float coastalLight(vec3 pos){
 float shadow=0.;
 float reach=1.4;
 for(int i=0;i<9;i++){
   vec3 q=pos+sun*reach;
   float width=.45+.16*reach;
   shadow=max(shadow,smoothstep(-width,width,shore(q.xz)-q.y-.28));
   reach*=1.72;
 }
 return (1.-shadow)*(1.-cloudShade(pos));
}
// A thin film outlasts the crest. Use only resolved long waves for the
// moving damp margin so small ripples do not flash on distant cliffs.
// Reconstruct the last 2.4 seconds from the wave phases. This keeps
// drainage independent of frame rate, pause duration and stereo eye.
vec4 wash(vec2 p,float d){
 vec4 level=vec4(0.);
 ${swells
   .slice(0, 3)
   .map(
     ({ x, z, phase, omega, amplitude }) => `{
   vec2 k=vec2(${x},${z});
   float a=dot(p,k)-seconds*${omega}+${phase};
   level+=${amplitude}*sin(a+vec4(0.,.8,1.6,2.4)*${omega})*(1.-smoothstep(26.,90.,length(k)*d));
 }`,
   )
   .join('\n')}
 return level;
}
// One light distribution for the visible sky and its reflection.
// Henyey-Greenstein phase divided by its forward value. Two broad
// lobes stand in for light scattered through the haze. The widths,
// color and contrast are artistic choices, not retrieved optical data.
float forwardLight(float cosine,float g){
 float a=(1.-g)*(1.-g);
 float k=a/(a+2.*g*max(0.,1.-cosine));
 return k*sqrt(k);
}
vec3 polarLight(vec3 v){
 float h=clamp(v.y,0.,1.);
 float c=dot(v,sun);
 float edge=exp(-h*6.);
 vec3 zenith=vec3(.35,.201,.130);
 vec3 sky=mix(zenith,vec3(.85,.637,.399),.37+.63*edge);
 sky+=vec3(.178,.148,.104)*forwardLight(c,.43);
 sky+=vec3(.137,.152,.145)*forwardLight(c,.76);
 return sky;
}
vec3 polarHaze(vec3 ray){
 float c=dot(ray,sun);
 return vec3(.743,.526,.334)+vec3(.307,.3,.222)*forwardLight(c,.47);
}
float bedDepth(vec3 q){
 return q.y+dot(q.xz,vec2(.093,-.065))+.85*noise(q.xz*.23)+.21*noise(q.xz*.86);
}
// Broad, pale outcrops interrupt the dark, finer beds. Sample this same
// world-space field in reflections, omitting the unresolved cracks.
float outcrop(vec3 q,float depth){
 vec2 uv=q.xz*mat2(.21,-.12,.12,.21)+depth*vec2(.13,.44);
 float body=noise(uv);
 float lens=noise(uv*2.7+body*.47);
 return smoothstep(.42,.82,body+.52*(lens-.5));
}
vec3 rockTint(float pale){
 return mix(vec3(.76,.72,.69),vec3(1.52,1.69,1.89),pale);
}
vec3 slabColor(float seed){
 return mix(vec3(.19,.147,.119),vec3(.6,.446,.33),fract(seed*53.));
}
vec3 wetRock(vec3 base,vec3 face,float grain,float d,float light){
 if(point.y>1.2)return base;
 vec4 tide=wash(point.xz,d);
 // Capillary streaks follow the stone. Slight variations in drainage
 // leave darker trails on the receding side of a wave.
 float closeUp=1.-smoothstep(12.,30.,d);
 float channel=noise(point.xz*6.3+vec2(.4,-.22)*point.y);
 float retain=clamp(grain+.84*closeUp*(channel-.5),0.,1.);
 vec3 recent=tide.yzw-vec3(.8,1.6,2.4)*mix(.095,.018,retain);
 float mark=max(tide.x,max(recent.x,max(recent.y,recent.z)));
 float line=mix(.09+.61*tide.x,.055+mark,closeUp)+.13*(retain-.5);
 float wet=1.-smoothstep(line,line+.21,point.y);
 float drain=closeUp*smoothstep(.01,.13,mark-tide.x);
 float damp=1.-smoothstep(.18,.91,point.y+.18*grain);
 vec3 eye=normalize(cameraPosition-point);
 float edge=1.-clamp(dot(face,eye),0.,1.);
 vec3 ray=reflect(-eye,face);
 float sheen=pow(max(0.,dot(ray,sun)),12.);
 // Upward facets see the bright sky. Downward ones face dark liquid.
 vec3 incident=mix(vec3(.16,.107,.078),polarLight(ray),smoothstep(-.3,.28,ray.y));
 float gloss=wet*(1.-.46*drain)*(1.+.65*closeUp*(retain-.5));
 return base*(1.-.38*damp-.29*wet)
   +gloss*incident*(.074+.18*edge*edge+.18*sheen*light);
}
// Broken banks of low mist. Keep the field fixed to the coastline for
// both eyes, including the return path from a cliff to the liquid.
float seaMist(vec3 q){
 vec2 uv=vec2(.84*q.x+.54*q.z,.84*q.z-.54*q.x)*vec2(.009,.022);
 float bank=noise(uv+vec2(8.2,3.1));
 float fold=noise(uv*2.2+bank);
 float vapor=smoothstep(.32,.94,bank+.41*(fold-.5));
 return vapor*exp(-max(q.y,0.)*mix(.71,.21,vapor));
}
// A headland can cast a soft shadow through the fog in front of it.
// Use wider footprints for the distant blockers to keep the shadow
// continuous as both eyes move. Only the directional light is lost.
float mistShadow(vec3 q){
 float blocked=0.;
 float reach=5.;
 for(int i=0;i<5;i++){
   vec3 probe=q+sun*reach;
   vec2 uv=.5+(probe.xz+.5)/coastSize;
   vec2 rg=textureLod(coast,uv,1.+float(i)*.54).rg;
   float ridge=dot(rg,vec2(256.,1.))*(255./1024.)-20.;
   float softness=1.2+.145*reach;
   blocked=max(blocked,smoothstep(-softness,softness,ridge-probe.y));
   reach*=2.1;
 }
 return blocked;
}
// A second, moving layer curls above the sheltered surface mist. The
// lower edge dips to flight height. Drift follows the same wind and
// simulation clock as the sea. Shapes and optical depths are illustrative.
float driftingDepth(vec3 origin, vec3 ray, float reach){
 if(lowMist<=0. || reach<.01 || (origin.y>24. && ray.y>=0.))return 0.;
 const vec2 wind=vec2(-.38,.925);
 vec2 offset=origin.xz-wind*(seconds*1.24);
 vec2 side=vec2(wind.y,-wind.x);
 float depth=0.;
 // Integrate finite segments near the observer. Truncate the last
 // segment at the actual surface so mist behind a ridge can't veil it.
 float start=0.;
 for(int i=0;i<6;i++){
   float end=min(reach,start+10.+4.*float(i));
   vec3 q=ray*((start+end)*.5);
   vec2 p=offset+q.xz;
   vec2 uv=vec2(dot(p,wind)*.011,dot(p,side)*.019);
   float bank=noise(uv+37.8);
   float curl=noise(uv*1.93+bank*.65+vec2(.012*seconds,4.2));
   float strength=smoothstep(.48,.87,bank+.36*(curl-.5));
   float mid=4.5+6.*curl-1.7*strength;
   // Broaden the profile for steep rays crossing a thin layer between
   // sample centers. Preserve integrated density as the footprint grows.
   float width=1.4+2.1*strength;
   float dy=ray.y*(end-start);
   float variance=width*width+dy*dy/12.;
   float y=origin.y+q.y-mid;
   depth+=(end-start)*strength*width*inversesqrt(variance)*exp(-.5*y*y/variance);
   if(end>=reach) break;
   start=end;
 }
 return .0128*depth*lowMist;
}
// Return transmittance and the fraction of scattered light in shade.
// Integrate along the same path for direct and reflected terrain.
vec2 coastalAir(vec3 a,vec3 b){
 float distanceM=length(b-a);
 vec2 heights=max(vec2(a.y,b.y),vec2(0.))*.18;
 float span=abs(heights.x-heights.y);
 float meanDensity=exp(-min(heights.x,heights.y))*
   (span<.001 ? 1.-.5*span : (1.-exp(-span))/span);
 // Three-point Gauss quadrature, fading into a uniform layer beyond
 // the range where these samples can resolve individual folds.
 vec3 q0=mix(a,b,.112702),q1=mix(a,b,.5),q2=mix(a,b,.887298);
 vec3 pockets=vec3(seaMist(q0),seaMist(q1),seaMist(q2));
 pockets=mix(pockets,vec3(.22*meanDensity),smoothstep(86.,240.,distanceM));
 vec3 weights=vec3(.277778,.444444,.277778);
 float background=.00295+.00345*meanDensity;
 vec3 density=background+.024*pockets*lowMist;
 float depth=distanceM*dot(weights,density)
   +driftingDepth(a,(b-a)/max(.001,distanceM),distanceM);
 // Weight nearby scattering more strongly as the far bank disappears.
 float shade=0.;
 if(distanceM>2. && distanceM<350.){
   vec3 visibility=weights*density*exp(-depth*vec3(.112702,.5,.887298));
   vec3 shadow=vec3(mistShadow(q0),mistShadow(q1),mistShadow(q2));
   shade=dot(shadow,visibility)/max(.00001,dot(visibility,vec3(1.)));
   shade*=smoothstep(2.,6.,distanceM)*(1.-smoothstep(125.,350.,distanceM));
 }
 // Cloud shade reaches the mist even where there is no nearby cliff.
 // Sample the visible part of the path, weighted toward the eye in fog.
 float cloud=cloudShade(mix(a,b,1./(2.+.7*depth)));
 shade+=cloud*(1.-shade)*.46;
 return vec2(exp(-depth),shade);
}
vec3 throughMist(vec3 color,vec3 ray,vec2 path){
 vec3 air=polarHaze(ray);
 float directional=.28+.27*forwardLight(dot(ray,sun),.52);
 air*=1.-path.y*directional*vec3(1.,1.,.87);
 return mix(air,color,path.x);
}
// Broad cloud features survive the rough reflection. Keep fine ribbons
// in the direct sky only, where they do not shimmer on moving waves.
// Slant paths through a shallow layer. The incoming ray samples the
// deck above the visible base, displaced toward the Sun. This makes
// illuminated edges change sides across the sky without a camera light.
vec3 cloudLight(vec3 v,float layer){
 vec2 p=deckAt(cameraPosition,v);
 vec2 base=cloudWarp(p);
 vec2 slope=cloudLayer(sun);
 vec2 upper=cloudWarp(p+.058*slope);
 float body=cloudBase(base);
 float shadow=cloudBase(upper);
 vec2 folds=base*4.71+.65*vec2(body,shadow);
 float vapor=body+.25*noise(folds)+.13*noise(folds*2.19)+.065*noise(folds*4.83);
 vec2 curl=folds*vec2(1.74,2.63)+1.55*vapor;
 vapor+=.045*noise(curl*3.07)+.024*noise(curl*6.1);
 // Wind shears the fine edges more strongly than the broad deck.
 vec2 wisps=base*vec2(9.,17.)+vec2(2.5*noise(folds),3.*vapor);
 float billows=abs(2.*noise(wisps)-1.)+.5*abs(2.*noise(2.31*wisps)-1.);
 vapor+=.15*(.75-billows);
 float coverage=smoothstep(.68,1.48,vapor);
 float overhead=smoothstep(.5,1.22,shadow+.22*noise(upper*4.71));
 float mu=dot(v,sun);
 float path=1.52/(.65+max(v.y,0.));
 float transmission=exp(-path*coverage);
 float diffuse=exp(-1.65*overhead);
 float edge=4.*coverage*(1.-coverage);
 vec3 clear=polarLight(v);
 vec3 deck=clear*vec3(.55,.50,.49)+vec3(.30,.24,.15)*diffuse;
 deck+=vec3(.19,.164,.108)*diffuse*edge*(.33+forwardLight(mu,.51));
 deck+=vec3(.052,.043,.031)*(.75-billows);
 vec3 sky=mix(clear,deck,(1.-transmission)*layer);
 // Even a thick cloud receives diffuse light from the surrounding haze.
 float beam=.12+.88*transmission;
 sky+=vec3(.38,.365,.32)*forwardLight(mu,.91)*beam;
 sky+=vec3(.20,.18,.14)*forwardLight(mu,.974)*beam;
 return sky;
}
vec3 duneHaze(vec3 v){
 float mu=dot(v,sun);
 return vec3(.72,.465,.271)+vec3(.275,.28,.234)*forwardLight(mu,.46)
      +vec3(.063,.082,.072)*forwardLight(mu,.76);
}
// Use the same soft shadow for sediment, gravel and boulders. The
// contact term is local to the skids and fades above the receiving bed.
float landingLight(vec2 p, float direct, float elevation){
 vec2 delta=p-craftPose.xy;
 float h=craftPose.z;
 vec2 uv=.5+delta/12.;
 if(parked<=0.)return 1.;
 bool inside=max(abs(uv.x-.5),abs(uv.y-.5))<.5;
 if(!inside && h==0.)return 1.;
 float shade=inside?texture2D(landerShade,uv).r:0.;
 if(h>0.){
   // The overhead sky occlusion stays under the vehicle. Sunlight casts
   // a softer shadow downrange. Retain the original mask at touchdown.
   vec2 shadowDelta=delta+sun.xz*(h/sun.y);
   float penumbra=1.45+.54*h;
   float air=.31*exp(-dot(delta,delta)/(1.5+h*h)) / (1.+.8*h)
       +.26*direct*exp(-dot(shadowDelta,shadowDelta)/(penumbra*penumbra))/(1.+.62*h);
   shade=mix(shade,air,smoothstep(0.,.85,h));
 }
 float contact=(1.-smoothstep(-.04,.14,skidGap(p)))*(1.-smoothstep(.0,.19,h));
 float transmission=max(.16,1.-shade*mix(.64,1.08,direct));
 transmission*=1.-.66*contact*(1.-smoothstep(.015,.14,elevation));
 return mix(1.,transmission,parked);
}
${rainBands}
vec3 stormLight(vec3 c,vec3 ray,float distanceToEye){
 if(rain<=0.)return c;
 float depth=1.-exp(-distanceToEye*.013);
 vec3 veil=vec3(.42,.263,.159)+vec3(.19,.17,.135)*pow(max(dot(ray,sun),0.),5.);
 vec3 wet=mix(c*vec3(.59,.66,.72),veil,.36*depth);
 return mix(c,wet,rain);
}
vec4 atmosphere(vec3 color, float fog){
 vec3 v=normalize(point-cameraPosition);
 if(!mare){
   vec3 air=duneHaze(v);
   float d=length(point-cameraPosition);
   float depth=d*duneExtinction(cameraPosition.y,point.y);
   vec2 a=duneColumn(cameraPosition), b=duneColumn(point);
   float gap=duneGap(b);
   float shaft=duneGap(mix(a,b,.36));
   // Average out distant bands across long slant paths. Rays close to
   // the Sun sample a much narrower column than rays across the light.
   float coherence=1.-smoothstep(.5,3.8,length(b-a));
   float beam=mix(.5,.66*shaft+.34*gap,coherence);
   float forward=forwardLight(dot(v,sun),.59);
   vec3 glow=vec3(.52,.46,.31)*forward;
   vec3 scattered=air*vec3(.84,.82,.85)+glow*(.21+beam);
   scattered+=vec3(.47,.37,.21)*(beam-.42);
   color*=mix(vec3(.77,.84,.96),vec3(1.17,1.14,1.08),gap);
   // Broad skylight still reaches shadowed sand. Lift only the toe
   // of the response and leave the contact under the skids intact.
   color+=vec3(.029,.026,.025)*smoothstep(.01,.09,color.r)*(1.-smoothstep(.09,.35,color.r));
   vec3 film=mix(scattered,color,exp(-depth));
   film=mix(film,air,smoothstep(1.15,3.4,depth));
   return vec4(mix(film,air,mist)+.006*(hash(v.xy*1536.)-.5),alpha);
 }
 vec3 air=horizon + vec3(.25,.23,.17)*pow(max(dot(v,sun),0.),8.);
 if(mare && photographic){
   air=polarHaze(v);
   vec2 path=coastalAir(cameraPosition,point);
   vec3 film=throughMist(color,v,path);
   film=stormLight(film,v,distance(cameraPosition,point));
   film=rainBands(film,cameraPosition,v,distance(cameraPosition,point),0.);
   // Diffuse sky light scatters in the shallow sea mist. Preserve the
   // illuminated foot of the cliffs beneath the darker rain deck.
   if(rain>0.)film+=rain*lowMist*vec3(.174,.134,.091)*(1.-path.x)*exp(-max(point.y,0.)*.56);
   return vec4(mix(film,air,mist)+.009*(hash(v.xy*1280.)-.5),alpha);
 }
 return vec4(mix(stormLight(mix(color,air,fog),v,distance(point,cameraPosition)),horizon,mist)+.012*(hash(point.xz*45.)-.5),alpha);
}
`;
const sky = `
varying vec3 point;
void main(){
 point=position+cameraPosition;
 gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
 #ifdef FAR_SKY
 gl_Position.z=gl_Position.w;
 #endif
}`;
const skyColor =
  common +
  `
${windowFragment}
void main(){
 if(outsideShore())return;
 vec3 v=normalize(point-cameraPosition);
 float h=max(0.,v.y),s=max(0.,dot(v,sun));
 if(!mare){
   // Two wind-sheared layers in direction space. A soft pool of light
   // shines through thinner gaps, with no hard solar disc in the haze.
   vec2 p=v.xz/(h+.24);
   vec2 broad=p*vec2(1.24,3.6);
   vec2 warp=vec2(noise(broad*.72+24.),noise(broad*.54));
   vec2 q=broad+.86*warp;
   float veil=cloudBase(q)+.25*noise(q*4.55)+.115*noise(q*9.41);
   vec2 w=p*vec2(4.5,25.)+warp*3.6;
   w.y+=.86*noise(w*.53+veil);
   float streak=noise(w)+.42*noise(w*2.4+veil)+.17*noise(w*5.41);
   float depth=smoothstep(.52,1.53,veil+.24*(streak-.8));
   float diffuse=forwardLight(s,.59);
   float beam=exp(-1.54*depth);
   vec3 air=duneHaze(v);
   vec3 c=mix(air,vec3(.41,.222,.159),1.-exp(-2.9*h));
   c+=vec3(.115,.102,.071)*diffuse;
   c+=vec3(.15,.121,.091)*(.43-depth)+vec3(.048,.044,.031)*(streak-.8);
   c+=vec3(.23,.22,.16)*forwardLight(s,.84)*beam;
   c+=vec3(.285,.27,.21)*forwardLight(s,.956)*beam;
   c=mix(air,c,smoothstep(.0,.19,h));
   vec3 high=max(c-.88,vec3(0.));
   c+=high/(1.+high/.12)-high;
   gl_FragColor=vec4(mix(c,air,mist)+.007*(hash(v.xy*1536.)-.5),alpha);
   return;
 }
 if(mare && photographic){
   float layer=smoothstep(.01,.15,h);
   vec3 sky=cloudLight(v,layer);
   float airPath=driftingDepth(cameraPosition,v,120.);
   vec3 film=mix(polarHaze(v),sky,layer*exp(-airPath)*(1.-mist));
   if(rain>0.){
     vec2 uv=v.xz/(h+.16)*3.+seconds*vec2(.015,-.034);
     float cloud=noise(uv)+.48*noise(uv*2.15)+.22*noise(uv*5.4);
     vec3 deck=vec3(.135,.09,.065)+cloud*vec3(.24,.168,.117);
     film=mix(stormLight(film,v,300.),deck,rain*smoothstep(.02,.54,h)*.82);
     film=rainBands(film,cameraPosition,v,500.,0.);
   }
   // Roll off the brightest clouds before the red channel clips.
   vec3 high=max(film-.86,vec3(0.));
   film+=high/(1.+high/.14)-high;
   gl_FragColor=vec4(film+.009*(hash(v.xy*1280.)-.5),alpha);
   return;
 }
 vec2 p=v.xz/(h+.14);
 float n=noise(p*2.)+.46*noise(p*5.)+.19*noise(p*15.)+.09*noise(p*38.);
 vec3 c=mix(horizon,vec3(.54,.257,.104),sqrt(h))+.11*(n-.72)*smoothstep(.0,.23,h);
 c+=vec3(.4,.375,.235)*pow(s,6.)+vec3(.25,.27,.22)*pow(s,68.);
 gl_FragColor=atmosphere(c,1.-smoothstep(.0,.08,h));
}`;
const terrain =
  common +
  `
#ifdef XR_DUNES
varying float stoneLight;
flat varying vec4 chipShadow;
// Sample only the fixed 12.5 cm knots. Both eyes interpolate the same
// footprint and the shadows stay on the sand when the terrain recenters.
float cobbleLight(vec2 p, float direct){
 vec2 cell=floor(p);
 float reach=1.-smoothstep(2.8,3.5,distance(p,gridCenter));
 if(reach<=0.)return 1.;
 float shade=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec2 k=cell+vec2(float(i),float(j));
   vec2 center=k+vec2(hash(k),hash(k+13.));
   vec2 offset=p-center;
   float d2=dot(offset,offset);
   if(d2>=1.)continue;
   float r=stoneRadius(k,center);
   // Fade stones too small for this grid rather than snapping a dark
   // spot to the nearest knot. Smaller gravel uses a separate footprint.
   if(r<.046 || d2>16.*r*r)continue;
   vec3 axes=stoneAxes(k);
   mat2 turn=stoneTurn(k);
   vec2 q=(offset*turn)/axes.xz;
   vec2 light=(sun.xz*turn)/axes.xz;
   float slope=sun.y/axes.y;
   float along=max(0.,-dot(q,light)/(dot(light,light)+slope*slope));
   vec3 nearest=vec3(q+along*light,along*slope);
   float contact=1.-smoothstep(.53,2.6,dot(q,q)/(r*r));
   float umbra=1.-smoothstep(.32,1.95,dot(nearest,nearest)/(r*r));
   float fade=smoothstep(.046,.13,r)*(1.-smoothstep(.49,1.,d2));
   fade*=1.-smoothstep(9.,16.,d2/(r*r));
   shade=max(shade,fade*(.55*contact+.39*direct*umbra));
 }
 return 1.-shade*reach;
}
#endif
varying float sunlit;
void main(){
 sunlit=1.;
 #ifdef XR_DUNES
 stoneLight=1.;
 chipShadow=vec4(0.);
 #endif
 vec2 q=position.xy*2.;
 vec2 p=gridCenter+q*(15.+740.*q*q);
 if(!mare){
   // Keep all near knots fixed in world space. Change resolution only
   // outside the displaced ripple band, with a continuous far horizon.
   #ifdef XR_DUNES
   // Preserve the 12.5 cm knots underfoot and at Dragonfly's skids.
   // Widen the outer cells gradually to reach the same hazy skyline.
   vec2 grid=round(q*64.);
   vec2 g=abs(grid);
   vec2 rim=max(g-32.,0.)/32.;
   vec2 origin=mix(floor(gridCenter*2.)*.5,gridCenter,smoothstep(34.,46.,g));
   vec2 reach=g*.125+rim*rim*(32.+rim*rim*660.);
   #else
   vec2 grid=round(q*192.);
   vec2 g=abs(grid);
   vec2 rim=max(g-120.,0.)/72.;
   vec2 origin=mix(floor(gridCenter*2.)*.5,gridCenter,smoothstep(119.,132.,g));
   vec2 reach=g*.125+.375*max(g-120.,0.)+rim*rim*(235.+rim*420.);
   #endif
   p=origin+sign(grid)*reach;
   point=vec3(p.x,duneSurface(p),p.y);
   sunlit=duneLight(point);
   #ifdef XR_DUNES
   stoneLight=cobbleLight(p,sunlit);
   // PlaneGeometry ends both triangles at the upper right vertex.
   // Its flat output describes the quad half a step down and left.
   // Each 25 cm gravel cell spans exactly four of these quads.
   // Include the half-metre grid snap and one quad of padding.
   if(max(g.x,g.y)<=29.){
     vec3 chip=gravelAt(floor((p-.0625)*4.));
     float r=chip.z*(1.-smoothstep(1.8,3.,distance(chip.xy,gridCenter)));
     if(r>=.003){
       // Fit even an off-centre shadow inside the gravel cell.
       vec2 edge=abs(fract(chip.xy*4.)-.5);
       float limit=.125-.25*max(edge.x,edge.y);
       float width=min(1.52*r,limit-.26*r);
       chipShadow=vec4(chip.xy-sun.xz*(.26*r),r,1./(width*width));
     }
   }
   #endif
   gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
   return;
 }else if(photographic && mare){
    // Keep the inner 26 m on quarter-metre knots, then use whole
    // metres. In the outer band follow the eye continuously and filter
    // heights to the widening vertex footprint to keep distant ridges calm.
    vec2 grid=round(q*192.);
    vec2 g=abs(grid);
    vec2 reach=g*.25+max(g-104.,0.)*.75;
    vec2 rim=max(g-144.,0.)/48.;
    vec2 center=mix(floor(gridCenter),gridCenter,smoothstep(134.,145.,g));
    p=center+sign(grid)*(reach+rim*rim*rim*638.);
    float span=max(rim.x,rim.y);
    // Filter below a full cell width to retain the headland silhouettes.
    // 39.875 is the derivative of the cubic stretch at the outer edge.
    float lod=.64*log2(1.+39.875*span*span);
    vec2 coarse=textureLod(coast,.5+(p+.5)/coastSize,lod).rg;
    float farHeight=dot(coarse,vec2(256.,1.))*(255./1024.)-20.;
    point=vec3(p.x,mix(bankVertex(p),farHeight,smoothstep(.0,.25,span)),p.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    return;
 }
 point=vec3(p.x,height(p),p.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;
// Keep the dune palette, lee light, skid shadow and altitude fog in stereo.
// Filter wind ripples and grit by pixel footprint instead of tracing nearby
// stones and their shadows for every fragment in both eyes.
const surveyRing = `
uniform bool survey;
// Project a one-metre radius on the actual dunes and stones beneath the
// height ruler. Anti-alias the far side at grazing angles in each eye.
vec3 surveyRing(vec3 color,vec2 p){
 if(!survey || parked<=0.)return color;
 float r=length(p-craftPose.xy);
 float aa=max(.008,.55*fwidth(r));
 float rim=abs(r-1.);
 float strength=smoothstep(.3,1.4,craftPose.z)*(1.-smoothstep(.12,.65,aa));
 float coverage=1.-smoothstep(.018,.018+aa,rim);
 float halo=1.-smoothstep(.03,.14+aa,rim);
 return mix(color,vec3(1.,.68,.23),strength*(.8*coverage+.17*halo));
}
`;
const sandTraces = surveyRing + `
uniform sampler2D washMap;
uniform float washLevel;
uniform bool originalBed;
// In the interdune lanes, streams of darker grains wrap around patches
// of bright exposed ground. Work in metres so both eyes and all terrain
// resolutions see the same branches. Fade detail before it undersamples.
vec3 windBeds(vec2 p, float footprint){
 vec2 crossAxis=vec2(.8944,.4472);
 vec2 g=vec2(dot(p,crossAxis),dot(p,vec2(-crossAxis.y,crossAxis.x)));
 float turn=noise(g*vec2(.032,.045)+18.);
 float scatter=noise(g*vec2(.118,.063)+turn*2.);
 float lobe=noise(g*vec2(.047,.019)+turn*1.48+.32*scatter);
 float channel=lobe+.18*scatter;
 float edge=smoothstep(.56,.72,channel);
 float dunes=smoothstep(1.,11.,point.y);
 // A broad streak survives the flight. Narrow traces on the bank
 // dissolve into it when the exposure spans several adjacent ridges.
 float stripe=(channel-.55)*57.+1.9*noise(g*.35);
 float limit=max(fwidth(stripe),footprint*8.);
 float seam=cos(stripe)*(1.-smoothstep(.45,3.6,limit));
 #ifndef XR_DUNES
 float filament=2.86*stripe+6.*noise(g*vec2(.31,1.26));
 seam+=.62*cos(filament)*(1.-smoothstep(1.,4.,max(fwidth(filament),footprint*28.)));
 #endif
 float crust=smoothstep(.36,.57,channel)*(1.-smoothstep(.59,.82,channel));
 vec3 tint=mix(vec3(.79,.75,.76),vec3(1.29,1.36,1.41),edge);
 tint+=crust*seam*vec3(.14,.16,.19);
 return mix(vec3(1.),tint,(.89-.32*dunes)*(1.-smoothstep(.8,8.,footprint)));
}
vec3 shiftedSand(vec2 p, float footprint, float fleck){
 if(washLevel<=0. || originalBed)return vec3(1.);
 vec2 uv=.5+(p-landing)/${bedWidth}.;
 if(max(abs(uv.x-.5),abs(uv.y-.5))>=.5)return vec3(1.);
 // The map covers the pad in world metres. Explicit mip levels preserve
 // narrow streaks without shimmering as the eye moves along the ground.
 float lod=max(0.,log2(max(.001,footprint*256./${bedWidth}.)));
 float deposit=(textureLod(washMap,uv,lod).r-128./255.)*2.;
 float density=washLevel*(1.-smoothstep(.08,.25,footprint));
 return vec3(1.)+density*deposit*(1.+.42*fleck)*
   (deposit<0.?vec3(.46,.43,.39):vec3(.63,.7,.76));
}
`;
const headsetSand = common + sandTraces + `
varying float sunlit, stoneLight;
flat varying vec4 chipShadow;
void main(){
 vec2 p=point.xz;
 float d=length(point-cameraPosition);
 vec3 n=normalize(cross(dFdx(point),dFdy(point)));
 if(n.y<0.)n=-n;
 float drift=noise(p*.097)+.4*noise(p*.39);
 float band=noise(p*vec2(.059,.39)+drift*2.);
 float f=dot(p,vec2(7.84,3.62))+3.1*sin(.81*p.y-.29*p.x)+1.65*sin(dot(p,vec2(.92,.58)))+3.8*noise(p*.69);
 float sweep=(1.-smoothstep(.32,2.,fwidth(f)))*(1.-smoothstep(4.,28.,d));
 float rib=cos(f)*sweep;
 n=normalize(n-vec3(.094,0.,.043)*rib);
 float shade=clamp(.59+1.13*dot(n,sun),.34,1.26);
 vec3 c=mix(vec3(.19,.098,.067),vec3(.55,.345,.19),clamp(.4+.37*(drift-.65)+.25*(band-.5)-.023*point.y,0.,1.));
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 float fleck=(noise(p*33.)-.5)*(1.-smoothstep(.013,.065,footprint));
 float grain=(noise(p*110.)-.5)*(1.-smoothstep(.004,.017,footprint));
 if(chipShadow.z>0.){
   vec2 q=p-chipShadow.xy;
   float cover=1.-smoothstep(.18,1.,dot(q,q)*chipShadow.w);
   c*=1.-.64*cover*(1.-smoothstep(.35,1.,footprint/chipShadow.z));
 }
 c*=stoneLight*shade*(.81+.27*drift+.39*fleck+.57*grain+.16*(noise(p*3.2)-.5));
 c*=windBeds(p,footprint)*shiftedSand(p,footprint,fleck);
 c*=mix(vec3(.92,.89,.87),vec3(1.12,1.15,1.17),smoothstep(.29,.72,band));
 c*=mix(vec3(.64,.69,.77),vec3(1.),sunlit)*landingLight(p,sunlit,0.);
 c=surveyRing(c,p);
 gl_FragColor=atmosphere(c,0.);
}
`;
const sand =
  common + sandTraces +
  `
varying float sunlit;
uniform sampler2D fracturedRock;
uniform bool rockReady;
// The two fields use different scales and
// projections so a ledge breaks into smaller plates as it wears away.
vec3 plateMaterial(vec3 q, vec3 w, float lod){
 vec3 a=textureLod(fracturedRock,q.zy+vec2(.34,.71),lod).rgb;
 vec3 b=textureLod(fracturedRock,q.xz,lod).rgb;
 vec3 c=textureLod(fracturedRock,q.xy+vec2(.57,.12),lod).rgb;
 return a*w.x+b*w.y+c*w.z;
}
// Angular fracture faces and finer chips. Blend projections on steep
// slopes to avoid dragging one planar texture down vertical surfaces.
float brokenFace(vec2 uv){
 // Tilt and shear successive octaves to avoid axis-aligned contours.
 mat2 turn=mat2(1.61,1.23,-1.23,1.61);
 vec2 p=vec2(uv.x+.27*uv.y,uv.y*1.56-.38*uv.x)*2.5;
 vec2 warp=vec2(noise(p*.47),noise(p*.82+51.));
 p+=.82*warp;
 float bed=noise(p);
 p=turn*p;
 float flake=noise(p+bed*.49);
 p=turn*p;
 float chip=noise(p);
 float grit=noise(turn*p);
 float cut=abs(bed+.33*flake+.19*chip+.08*grit-.79);
 float split=1.-smoothstep(.01,.077,cut);
 return .12+.31*bed+.23*flake+.21*chip+.13*grit-.23*split;
}

${windowFragment}
void main(){
 if(outsideShore())return;
 vec2 p=point.xz;
 float d=length(point-cameraPosition);
 float s=noise(p*.21)+.51*noise(p*.56)+.3*noise(p*2.7)+.16*noise(p*7.);
 float f=dot(p,vec2(12.,8.))+s*4.+noise(p*.7)*4.;
 float ripple=sin(f)*(1.-smoothstep(.4,2.,fwidth(f)));
 float grit=(noise(p*46.)-.5)*(1.-smoothstep(6.,23.,d));
 vec3 n=normalize(cross(dFdx(point),dFdy(point)));
 if(n.y<0.)n=-n;
 float a=dot(n,sun);
 float light=clamp(.44+.92*a,.25,1.26);
 vec3 c=mix(vec3(.235,.097,.056),vec3(.73,.43,.21),clamp(.42+.3*(s-.9)+.22*noise(p*.048)-.025*point.y,0.,1.));
 c*=light*(1.+.097*ripple+.33*grit+.17*(noise(p*14.)-.5));
 if(!mare){
   // Sample fixed world-space slopes. Limit the ripple and grain bands
   // by their pixel footprint so a moving camera cannot strobe them.
   vec2 stepX=vec2(.28,0.);
   vec2 slope=vec2(height(p-stepX)-height(p+stepX),height(p-stepX.yx)-height(p+stepX.yx));
   vec3 face=normalize(vec3(slope.x,.56,slope.y));
   float bank=smoothstep(.07,.31,length(face.xz));
   float drift=noise(p*.063+.19*s)+.35*noise(p*.25);
   vec2 sw=sandWave(p);
   float footprint=max(length(dFdx(p)),length(dFdy(p)));
   // Average ripples swept across the exposure, keeping ridges running
   // parallel to the flight path. Slow approaches retain the fine grains.
   vec2 motion=duneTravel(point);
   float blur=smoothstep(.06,.74,length(motion));
   float across=abs(dot(motion,vec2(7.84,3.62)));
   float swept=(1.-smoothstep(.04,.21,footprint))*(1.-.86*smoothstep(.6,5.6,across));
   float fine=max(footprint,.32*length(motion));
   swept*=1.-.29*blur;
   // Rounded windward faces broken up by cross-cutting wind streaks.
   float crosswind=noise(p*vec2(2.6,.77)+drift*2.);
   if(parked>0. && distance(p,landing)<1.72){
     float gap=skidGap(p);
     float press=parked*(1.-smoothstep(.055,.24,gap));
     face=mix(face,normalize(vec3(-.025,1.,-.14)),press);
     swept*=1.-press;
   }
   face=normalize(face-vec3(7.84,0.,3.62)*sw.y*swept*(.62+.58*crosswind));
   face.xz+=vec2(.07,-.13)*(crosswind-.5)*swept;
   float grains=(noise(p*110.)-.5)*(1.-smoothstep(.004,.017,fine));
   float fleck=(noise(p*33.)-.5)*(1.-smoothstep(.013,.065,fine));
   float band=noise(p*vec2(.059,.39)+drift*2.);
   vec3 sediment=mix(vec3(.19,.098,.067),vec3(.55,.345,.19),
      clamp(.4+.37*(drift-.65)+.19*(band-.5)+.23*(s-.82)-.028*point.y,0.,1.));
   float shade=clamp(.59+1.13*dot(face,sun),.34,1.26);
   float crust=mix(noise(p*3.2+s*.42),.5,.65*blur);
   float bed=smoothstep(.23,.7,noise(p*.092+drift)+.18*(crust-.5));
   sediment*=mix(.74,1.16,bed);
   // Follow the long ridges and break the sand into fans on their flanks.
   // Roll off the narrower streaks where the ground is seen edge-on.
   vec2 wind=vec2(.908,.419);
   vec2 uv=vec2(dot(p,wind),dot(p,vec2(-wind.y,wind.x)));
   vec2 flow=uv*vec2(.058,.42);
   flow.y+=1.52*noise(uv*.09)+.32*noise(uv*.29);
   float fan=noise(flow)+.46*noise(flow*2.5);
   float line=noise(flow*vec2(4.6,6.3)+fan);
   float resolvedLine=(line-.5)*(1.-smoothstep(.1,.44,fine));
   float strata=(fan-.73)*.68+resolvedLine*.42;
   float flank=bank*(1.-smoothstep(.75,2.4,fine));
   sediment*=1.+flank*strata;
   // Coarser ribbons of pale grains remain resolved in a fast pass,
   // even as individual ripples blend into the bed.
   float stream=smoothstep(.54,.92,fan+.18*resolvedLine);
   sediment*=mix(vec3(.92,.89,.87),vec3(1.12,1.15,1.17),stream);
   // Forward scattering along the crest lifts the darkest silhouettes.
   vec3 view=normalize(point-cameraPosition);
   float grazing=1.-smoothstep(.02,.31,abs(dot(view,face)));
   float scatter=grazing*forwardLight(dot(view,sun),.57);
   sediment+=vec3(.46,.31,.155)*scatter*(.32+.68*bank);
   float lee=sw.x*swept;
   // A mix of darker grains, irregular pale inclusions and low ridges.
   float gritBand=noise(p*vec2(12.,19.)+.49*s)-.5;
   c=sediment*shade*(1.+lee*2.2+.39*fleck+.57*grains+.18*(crust-.5)+.27*gritBand*(1.-smoothstep(.022,.11,fine)));
   c*=windBeds(p,fine)*shiftedSand(p,fine,fleck);
   if(d<12.){
     vec2 key=floor(p*4.);
     vec3 pebble=gravelAt(key);
     vec2 offset=p-pebble.xy;
     float fade=1.-smoothstep(.008,.05,footprint);
     vec2 footprintUV=((offset+sun.xz*.24*pebble.z)*stoneTurn(key))/stoneAxes(key).xz;
     float occlusion=1.-smoothstep(.72,1.48,length(footprintUV)/max(.00001,pebble.z));
     c*=1.-.58*fade*occlusion;
     // Tiny chips live below the scale of the instanced pebbles.
     vec2 uv=p*17.;
     vec2 cell=floor(uv);
     vec2 jitter=vec2(hash(cell+16.),hash(cell+66.));
     vec2 chip=fract(uv)-.21-.58*jitter;
     float edge=length(chip*vec2(1.,1.34))/(.04+.15*hash(cell+72.));
     float show=(1.-smoothstep(.002,.015,fine))*smoothstep(.16,.77,crust);
     c*=1.-.42*show*(1.-smoothstep(.75,1.45,edge));
     c+=vec3(.27,.19,.13)*show*(.61+dot(chip,sun.xz))*(1.-smoothstep(.24,1.,edge));
   }
 }
 float ao=1.;
 float shadow=1.;
 float driftTail=0.;
 vec2 cell=floor(p);
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec2 k=cell+vec2(float(i),float(j));
   vec2 offset=vec2(hash(k),hash(k+13.));
   vec2 delta=p-k-offset;
   float r;
   if(mare && photographic){
     if(d>25. || dot(delta,delta)>1.)continue;
     r=bankStone(k,offset,sizeAt(k)).y;
     if(r<.001)continue;
   }else {
     r=sizeAt(k);
     if(!mare){
       if(d>55. || dot(delta,delta)>1.6)continue;
       r=stoneRadius(k,k+offset);
       if(r<.001)continue;
     }
   }
   if(mare) {
     if(photographic){
       vec2 axes=stoneAxes(k).xz;
       mat2 turn=stoneTurn(k);
       vec2 local=(delta*turn)/axes;
       // Soft directional contact beneath the flattened bank slabs.
       // Taper within the searched cells, including on the dark side.
       vec2 lightDir=(sun.xz*turn)/axes;
       float up=sun.y/(stoneAxes(k).y*(1.-.28*smoothstep(.09,.48,r)));
       float t=max(0.,-dot(local,lightDir)/(dot(lightDir,lightDir)+up*up));
       float projected=length(vec3(local+t*lightDir,t*up))/r;
       float penumbra=.23+.45*t/r;
       float umbra=1.-smoothstep(1.-penumbra,1.+penumbra,projected);
       shadow=min(shadow,1.-umbra*(1.-smoothstep(.58,1.,length(delta))));
       float contact=smoothstep(.64,1.48,length(local)/r);
       ao=min(ao,mix(contact,1.,smoothstep(.82,1.,length(delta))));
     }else ao=min(ao,smoothstep(.68,1.7,length(delta)/r));
   }
   else {
     // Project the same rotated ellipsoid as the visible stone. Limit
     // the penumbra to the cell neighborhood before a sample drops out.
     vec3 axes=stoneAxes(k);
     mat2 turn=stoneTurn(k);
     vec2 local=(delta*turn)/(r*axes.xz);
     float edge=length(local);
     ao=min(ao,smoothstep(.77,1.27,edge));
     vec2 lightDir=(sun.xz*turn)/axes.xz;
     float vertical=sun.y/axes.y;
     float along=max(0.,-dot(local,lightDir)/(dot(lightDir,lightDir)+vertical*vertical));
     float reach=along*vertical;
     vec2 crossSection=local+along*lightDir;
     float silhouette=length(vec3(crossSection,reach));
     float soft=.16+.67*reach;
     float fade=1.-smoothstep(.72,1.,length(delta));
     shadow=min(shadow,1.-fade*(1.-smoothstep(1.-soft,1.+soft,silhouette)));
     // Sheltered streaks of finer sand taper downwind of larger blocks.
     vec2 wind=vec2(.908,.419);
     float trail=dot(delta,wind)/r;
     float width=abs(dot(delta,vec2(-wind.y,wind.x)))/r;
     float shelter=fade*smoothstep(.05,.21,r)*smoothstep(.35,1.,trail);
     float taper=.17+.28*hash(k+62.);
     driftTail=max(driftTail,shelter*(1.-smoothstep(.18,1.08,width+taper*(trail-1.))));
   }
 }
 if(mare && photographic){
   float fissure=noise(p*.39+point.y*.34)+.4*noise(p*1.1);
   // Follow tilted beds through the whole bank. Warping their depth
   // varies the spacing without seams between steep and level patches.
   float cavity=textureLod(coast,.5+(p+.5)/coastSize,0.).a;
   float baseDepth=bedDepth(point);
   float pale=outcrop(point,baseDepth);
   float depth=baseDepth+.23*fissure;
   float layer=depth*1.31+.81*noise(vec2(depth*1.11,1.7))+.073*noise(p*5.);
   float section=fract(layer);
   float seam=min(section,1.-section);
   float width=max(.018,fwidth(layer));
   float split=(1.-smoothstep(.008,.045+width,seam))*(1.-smoothstep(.05,.25,width));
   float lip=smoothstep(.02,.09,section)*(1.-smoothstep(.09,.23,section));
   float strata=noise(vec2(depth*3.3,.71))-.5;
   // Derive shading from the fixed coast, not from camera-relative
   // triangles. Small facets stay attached to the rock during the pass.
   vec2 dx=vec2(.7,0.);
   vec2 fall=vec2(shore(p-dx)-shore(p+dx),shore(p-dx.yx)-shore(p+dx.yx));
   vec3 face=normalize(vec3(fall.x,1.4,fall.y));
   vec3 weights=pow(abs(face),vec3(4.));
   weights/=dot(weights,vec3(1.));
   // Avoid evaluating three projections for the submerged bed and the
   // distant coast. Detail has already faded out before these bounds.
   float relief=.5;
   float footprint=max(length(dFdx(point)),length(dFdy(point)));
   vec3 stone=vec3(.5,.78,.5);
   float material=rockReady ? (1.-smoothstep(38.,75.,d))*smoothstep(-.45,.05,point.y) : 0.;
   if(material>0.){
     vec3 strataUV=vec3(p.x,baseDepth,p.y);
     // Resolve the larger shapes in flight. Give fine chips a wider
     // footprint over a moving exposure to suppress pixel-scale flashes.
     float filterWidth=max(footprint,.055*length(travel));
     float lod=log2(max(1.,filterWidth*1024./12.));
     vec3 block=plateMaterial(strataUV/12.,weights,lod);
     vec3 debris=plateMaterial((strataUV.zyx+vec3(.2*baseDepth,0.,-.11*baseDepth))/4.7,weights.zyx,lod+1.35);
     stone=mix(block,debris,.25+.35*pale);
     relief=mix(.5,stone.r,material);
   }else if(!rockReady && d<75. && point.y>-.5){
     relief=dot(weights,vec3(brokenFace(point.zy),brokenFace(point.xz),brokenFace(point.xy)));
   }
   float resolved=(1.-smoothstep(.028,.19,footprint))*(1.-smoothstep(35.,70.,d));
   float detail=resolved/(1.+2.4*length(travel));
   float bedding=resolved*(1.-smoothstep(.68,.96,face.y));
   float exposure=bedding/(1.+.85*length(travel));
   // Weathering breaks up each lip along its length.
   float erosion=noise(p*.94+point.y*.53)+.42*noise(p*2.3+point.y);
   float ledges=(lip*.23-split*.31)*smoothstep(.39,1.18,erosion);
   // Oblique joints cross several beds. Irregular spacing and partial
   // burial leave intact slabs between the more fractured exposures.
   vec2 joints=mat2(.58,.24,-.32,.49)*p+point.y*vec2(.17,-.22);
   vec2 warp=vec2(noise(joints*.73),noise(joints.yx*.86+14.));
   joints+=.92*warp+.094*erosion+.095*(relief-.5);
   vec2 gap=abs(fract(joints)-.5);
   vec2 blur=max(fwidth(joints),vec2(.004));
   vec2 cuts=(1.-smoothstep(vec2(0.),vec2(.012)+blur,gap))
             *(1.-smoothstep(vec2(.014),vec2(.08),blur));
   float crack=dot(cuts,smoothstep(vec2(.24),vec2(.78),warp));
   crack=min(1.,crack)*smoothstep(.43,.93,erosion)*exposure;
   relief=mix(.5,relief,.6+.68*pale)+ledges*bedding-.17*crack;
   // Screen derivatives give a surface gradient in the tangent plane.
   // Use it only for lighting, preserving the terrain and flight heights.
   vec3 tx=dFdx(point),ty=dFdy(point);
   vec3 a1=cross(ty,face),a2=cross(face,tx);
   float det=dot(tx,a1);
   vec3 gradient=(dFdx(relief)*a1+dFdy(relief)*a2)*sign(det)/max(1.e-8,abs(det));
   vec3 bedNormal=face;
   face=normalize(face-mix(.064,.042,material)*detail*gradient);
   float grain=noise(p*2.1+.34*point.y);
   float shade=clamp(.40+.37*dot(face,sun)+.14*face.y+.11*(grain-.5),.2,1.);
   float ridge=1.-abs(2.*noise(p*.36+fissure*.32)-1.);
   shade*=.72+.26*ridge+.14*noise(p*1.6);
   float chips=1.-smoothstep(.12,.58,relief);
   c=mix(vec3(.175,.127,.094),vec3(.48,.324,.208),.3+.36*fissure+.68*strata*bedding);
   c*=shade*(.75+.32*s+.16*grit*detail);
   c*=1.+detail*(.16-.58*chips+.44*(relief-.5));
   c*=1.+exposure*(.56*ledges+.17*strata);
   c*=mix(vec3(1.),rockTint(mix(pale,.5+.56*(pale-.5),material)),1.-smoothstep(42.,95.,d))*(1.-.26*crack);
   // Occlusion falls into fine cracks. Vary the tint across adjacent
   // fragments, leaving the broader formation visible through the haze.
   float veins=stone.b-.5;
   c*=mix(vec3(1.),(1.+.93*veins+.81*(stone.g-.78))*vec3(1.-.19*veins,1.,1.+.31*veins),material);
   // Loose sediment collects on sheltered ledges above the damp margin.
   float ledge=smoothstep(.64,.93,bedNormal.y)*(1.-smoothstep(.36,1.9,point.y));
   float deposit=smoothstep(.24,.73,grain+.18*(s-.9))*ledge;
   c=mix(c,vec3(.42,.269,.164)*shade*(.9+.35*detail*grit),deposit*.69);
   float direct=coastalLight(point);
   c*=.72+.28*direct*shadow;
   // Skylight reaches the top of a ledge more readily than its recess.
   float sheltered=cavity*(1.-smoothstep(37.,86.,d));
   c*=1.-.52*sheltered;
   c*=1.+.31*exposure*(face.y-.45);
   // Darken exposed seams where liquid lingers above the wash.
   float soak=exposure*smoothstep(.07,.33,point.y)*(1.-smoothstep(.35,.92,point.y));
   c*=1.-.26*soak*split;
   c=wetRock(c,normalize(mix(bedNormal,face,.36)),grain+.44*soak*split,d,direct);
 }else if(mare)c*=mix(vec3(.36,.34,.33),vec3(.82,.87,.91),smoothstep(.02,.62,point.y));
 if(!mare){
   c*=mix(vec3(.64,.69,.77),vec3(1.),sunlit);
   c*=landingLight(p,sunlit,0.);
   c=surveyRing(c,p);
   c*=1.+driftTail*smoothstep(.46,1.44,s)*vec3(.34,.39,.37);
   float exposure=smoothstep(.09,.77,length(duneTravel(point)));
   c*=1.-(.42-.13*exposure)*sunlit*(1.-shadow);
   ao=mix(.31,1.,ao);
 }
 c*=mix(mare && photographic?.63:.29,1.,max(ao,mare?smoothstep(17.,24.,d):smoothstep(25.,46.,d)));
 gl_FragColor=atmosphere(c,1.-exp(-d*.006));
}`;
const stones =
  common +
  `
attribute vec2 cell;
varying vec3 N;
varying float seed;
void main(){
 vec2 k=floor(gridCenter)+cell;
 vec2 p=k+vec2(hash(k),hash(k+13.));
 #if defined(XR_SEA) && !defined(TALUS)
 // Deeply submerged blocks cannot reach the surface even at low tide.
 if(shore(p)<-2.5){gl_Position=vec4(2.,2.,2.,1.);return;}
 #endif
 #ifdef GRAVEL
 k=floor(gridCenter*4.)+cell;
 vec3 chip=gravelAt(k);
 if(chip.z<.003){gl_Position=vec4(2.,2.,2.,1.);return;}
 p=chip.xy;
 #endif
 #ifdef TALUS
 // Denser cells only at the edge of the liquid. Reject most instances
 // with a single low-resolution fetch before reconstructing the bed.
 k=floor(gridCenter*2.5)+cell;
 p=(k+vec2(hash(k),hash(k+13.)))*.4;
 if(abs(shore(p))>.94){gl_Position=vec4(2.,2.,2.,1.);return;}
 #endif
 seed=hash(k+23.);
 float r=sizeAt(k)*(1.-smoothstep(18.,24.,distance(p,gridCenter)));
 vec3 dim=stoneAxes(k);
 vec3 q=position*(.96+.08*hash(k+floor(position.xz*4.)));
 if(!mare){
   mat2 turn=stoneTurn(k);
   #ifdef GRAVEL
   r=chip.z;
   #ifdef XR_DUNES
   r*=1.-smoothstep(1.8,3.,distance(p,gridCenter));
   #endif
   #else
   r=stoneRadius(k,p);
   // Hand off to a coarser shell inside each nearby stone. Both meshes
   // have the same anchor, orientation and material through the overlap.
   float range=distance(p,gridCenter);
   #ifdef XR_DUNES
   #ifdef DISTANT
   r*=smoothstep(3.,4.,range)*(1.-smoothstep(13.,19.,range));
   #else
   r*=1.-smoothstep(4.,6.,range);
   #endif
   #elif defined(DISTANT)
   r*=smoothstep(13.,18.,range);
   #else
   r*=1.-smoothstep(18.,24.,range);
   #endif
   #endif
   if(r<.002){gl_Position=vec4(2.,2.,2.,1.);return;}
   // Round cobbles, broken plates and sloping caps share the same
   // footprint. Key the wear to the cell so it persists across both LODs.
   float wear=hash(k+63.);
   float block=smoothstep(.15,.84,wear);
   vec3 plane=vec3(hash(k+54.)-.5,.93,hash(k+12.)-.5);
   vec3 edge=abs(position);
   float box=max(max(edge.x,edge.y),edge.z);
   float shell=mix(1.,min(1.28,.91/box),block);
   float cut=.54+.44*hash(k+28.);
   shell=min(shell,cut/max(.1,dot(plane,position)));
   float chipNoise=hash(k+floor(position.xz*4.)+floor(position.y*5.)*17.);
   q=position*shell*(.94+.11*chipNoise);
   q.xz*=1.-.16*q.y+.08*sin(q.y*4.+wear*14.);
   q.x+=.33*(wear-.5)*q.y;
   q*=dim;
   q.xz=turn*q.xz;
   q.y+=.14*q.x;
   N=normal/dim;
   N.xz=turn*N.xz;
   N.x-=.14*N.y;
   float anchor=distance(p,gridCenter)<14.5?embeddedHeight(p):height(p);
   point=vec3(p.x,anchor+r*.025,p.y)+q*r;
 }else{
   float anchor=height(p)+r*.12;
   if(photographic){
     #ifdef TALUS
     vec2 rock=bankSurface(floor(p*4.)*.25,fract(p*4.));
     anchor=rock.x;
     float pockets=smoothstep(.25,.68,noise(p*.39+31.));
     float washBand=1.-smoothstep(.13,.53,abs(anchor+.035));
     #ifdef XR_SEA
     r=(.05+.21*seed*seed)*(.4+.6*pockets)*washBand*(1.-smoothstep(5.,7.5,distance(p,gridCenter)));
     #else
     r=(.05+.21*seed*seed)*(.4+.6*pockets)*washBand*(1.-smoothstep(10.,15.,distance(p,gridCenter)));
     #endif
     #else
     vec2 rock=bankStone(k,p-k,sizeAt(k));
     anchor=rock.x;
     #ifdef XR_SEA
     r=rock.y*(1.-smoothstep(8.,11.5,distance(p,gridCenter)));
     #else
     r=rock.y*(1.-smoothstep(18.,24.,distance(p,gridCenter)));
     #endif
     #endif
     if(r<.008){gl_Position=vec4(2.,2.,2.,1.);return;}
     float phi=hash(k+39.)*6.283;
     mat2 turn=mat2(cos(phi),sin(phi),-sin(phi),cos(phi));
     // Intersect a softened box with the shell. Each plate has its own
     // rake and chipped shoulders, with the centre embedded in the bank.
     float slab=smoothstep(.09,.48,r);
     float corner=max(max(abs(q.x),abs(q.z)),abs(q.y));
     q*=mix(1.,min(1.32,.92/max(.01,corner)),slab);
     q.y*=1.-.28*slab;
     q.xz+=slab*vec2(.23,-.34)*q.y;
     q.y+=slab*(.26*(seed-.5)*q.x+.28*(hash(k+72.)-.5)*q.z);
     q.xz*=1.-.14*q.y;
     q*=dim;
     q.xz=turn*q.xz;
     point=vec3(p.x,anchor,p.y)+q*r;
     N=normal/dim;
     N.xz=turn*N.xz;
   }else{
     point=vec3(p.x,anchor,p.y)+q*dim*r;
     N=normal/dim;
   }
 }
 gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;
const stoneColor =
  common + surveyRing +
  `
varying vec3 N;
varying float seed;
${windowFragment}
void main(){
 if(outsideShore())return;
 vec3 n=normalize(N);
 vec3 c=mix(vec3(.38,.207,.112),vec3(.81,.567,.329),fract(seed*53.));
 c*=.52+.44*dot(n,sun)+.18*n.y+.22*(noise((point.xz+point.y*.61)*90.)-.5);
 if(!mare){
   vec2 uv=point.xz+point.y*vec2(.68,-.93);
   float mottling=noise(uv*8.)+.48*noise(uv*24.);
   float elevation=point.y-height(point.xz);
   float sand=1.-smoothstep(0.,.125,elevation);
   // Slightly chipped, wind-polished surfaces. Smooth the finer pits
   // over the projected pixel size as each rock recedes.
   float sweep=smoothstep(.04,.65,length(duneTravel(point)));
   float resolved=(1.-smoothstep(.008,.042,max(length(dFdx(uv)),length(dFdy(uv)))))*(1.-.67*sweep);
   // Flat fractures catch the sky independently of the rounded shell.
   // Let the smoothed normals take over as facets become sub-pixel.
   vec3 facet=normalize(cross(dFdx(point),dFdy(point)));
   n=normalize(mix(n,facet,.57*resolved));
   n=normalize(n+.19*resolved*vec3(noise(uv*20.)-.5,noise(uv*12.)-.5,noise(uv*26.+8.)-.5));
   float veins=abs(noise(uv*5.+mottling*.41)-.48);
   float pits=mix(.5,noise(uv*47.),resolved);
   float light=clamp(.495+.44*dot(n,sun)+.22*n.y,.17,1.2);
   float strata=abs(noise(vec2(uv.x*4.,point.y*37.+uv.y*5.)+mottling*.63)-.48);
   light*=1.-.32*resolved*(1.-smoothstep(.015,.094,strata));
   light*=.71+.26*smoothstep(.0,.084,veins)+.17*pits;
   c=mix(vec3(.245,.159,.113),vec3(.81,.618,.416),fract(seed*53.));
   c*=light*(.63+.51*mottling)*(1.-.3*sand);
   float direct=duneLight(point);
   c*=mix(vec3(.64,.69,.77),vec3(1.),direct);
   // Small, fast-moving highlights mix with the surrounding sand over
   // the exposure. Leave the silhouettes and larger stone faces intact.
   float fineStone=smoothstep(3.,17.,length(point-cameraPosition));
   c=mix(c,vec3(.28,.155,.09),sweep*(.16+.29*fineStone));
   c*=1.-.23*sand;
   c+=vec3(.087,.061,.034)*pow(max(0.,1.-abs(dot(n,normalize(cameraPosition-point)))),3.)*max(n.y,0.);
   c*=landingLight(point.xz,direct,elevation);
   c=surveyRing(c,point.xz);
 }else if(photographic){
   float direct=coastalLight(point);
   vec2 uv=point.xz+point.y*vec2(.42,-.87);
   float span=max(length(dFdx(uv)),length(dFdy(uv)));
   float sharp=(1.-smoothstep(.012,.058,span))/(1.+2.*length(travel));
   float mottling=noise(uv*7.)+.42*mix(.5,noise(uv*22.),sharp);
   float pits=mix(.5,noise(uv*41.),sharp);
   vec3 facet=normalize(cross(dFdx(point),dFdy(point)));
   vec3 flake=vec3(noise(uv*19.),noise(uv*14.+23.),noise(uv*30.+13.))-.5;
   n=normalize(mix(n,facet,.49)+.27*sharp*flake);
   float vein=abs(noise(uv*3.4+mottling*.35)-.47);
   float cleft=(1.-smoothstep(.008,.083,vein))*sharp;
   float underside=smoothstep(-.18,.67,n.y);
   float base=clamp((point.y-bankVertex(point.xz))*4.,0.,1.);
   float light=clamp(.46+.38*dot(n,sun)+.19*n.y,.22,1.);
   c=slabColor(seed);
   c*=light*(.53+.54*mottling+.18*pits-.35*cleft);
   c*=(.64+.36*base)*(.72+.28*underside);
   c+=vec3(.071,.051,.042)*underside*base;
   c*=1.+sharp*(.38*(pits-.5)+.17*(noise(uv*83.)-.5));
   c=wetRock(c*(.68+.32*direct),n,mottling,length(point-cameraPosition),direct);
 }
 gl_FragColor=atmosphere(c,1.-exp(-length(point-cameraPosition)*.006));
}`;

export type TitanView = {
  duneSite?: (x: number, y: number) => DuneSite | undefined;
  pathTime?: (x:number,y:number)=>number|undefined;
  pick?: (x: number, y: number) => boolean | CraftPart;
  reportDragonfly?: (ready: boolean) => void;
  inspection?: Inspection;
  instant?: boolean;
  descending?: boolean;
  mare?: boolean;
  paused?: boolean;
  amount: number;
  yaw: number;
  pitch: number;
  field: number;
  cruise?: Cruise;
};
type TrackedSite = {
  drive?:RotorDrive;
  eye?:PerspectiveCamera;
  shower?: Shower;
  window?:ShoreWindow;
  passage?:{view:import('../rings/edge').RingVisit;direction:Vector3};
  part?: CraftPart;
  onVehicle?: (ready: boolean) => void;
  selectable?: boolean;
  anchor: { x: number; z: number; speed: number; course: Vector3 };
  mare: boolean;
  paused: boolean;
  clock: { value: number };
};
const nominalExposure = 0.046;

function useTitanResources(native?: TrackedSite) {
  const stereo = !!native;
  // The sky and terrain keep their compiled materials when the site changes.
  // Keep uniform objects stable too, even when a new wave clock is supplied.
  const uniforms = useMemo(
    () => ({
      aperture: { value:new Vector4(0,0,0,-1) },
      photographic: { value: photographic },
      landerShade: { value: null as DataTexture | null },
      washMap: { value: null as DataTexture | null },
      washLevel: { value: 0 },
      originalBed: { value: false },
      parked: { value: 0 },
      survey:{value:false},
      craftPose:{value:new Vector4(pad.x,pad.z,0,0)},
      scoutTime:{value:0},
      craftFocus: { value: 0 },
      coast: { value: null as DataTexture | null },
      fracturedRock: { value: null as Texture | null },
      rockReady: { value: false },
      gridCenter: { value: new Vector2() },
      travel: { value: new Vector2() },
      waveExposure: { value: 1 },
      rise: { value: 0 },
      mare: { value: false },
      seconds: { value: 0 },
      alpha: { value: stereo ? 1 : 0 },
      mist: { value: 0 },
      lowMist: { value: 1 },
      rain: { value: 0 },
    }),
    [stereo],
  );
  useEffect(
    () => () => {
      const rock = uniforms.fracturedRock.value;
      rock?.dispose();
      if (typeof ImageBitmap !== 'undefined' && rock?.image instanceof ImageBitmap) rock.image.close();
      uniforms.fracturedRock.value = null;
      uniforms.rockReady.value = false;
      uniforms.washMap.value?.dispose();
      uniforms.washMap.value = null;
      uniforms.washLevel.value = 0;
      uniforms.coast.value?.dispose();
      uniforms.coast.value = null;
    },
    [uniforms],
  );
  const dome = useRef<Mesh>(null);
  const bed = useRef<Mesh>(null);
  const water = useRef<Mesh>(null);
  const rainMesh=useRef<Mesh>(null);
  const drops=useMemo(()=>dropGeometry(stereo && photographic),[stereo]);
  const dry = useRef<Group>(null);
  const wet = useRef<Group>(null);
  const rocks = useMemo(() => stereo ? stoneField(7, 1) : stoneField(25, 2), [stereo]);
  const talus = useMemo(() => stoneField(stereo && photographic ? 20 : 38, 0), [stereo]);
  const bank = useMemo(() => stoneField(stereo && photographic ? 13 : 25, 1), [stereo]);
  const distant = useMemo(() => stoneField(stereo ? 20 : 54, 0), [stereo]);
  const gravel = useMemo(() => stereo ? stoneField(13, 0) : stoneField(33, 1), [stereo]);
  const cull = useMemo(() => {
    if (!stereo) return;
    const mask = new TitanVisibility();
    return {
      mask,
      dome: mask.sky(),
      bed: mask.grid(),
      water: mask.grid(),
      rocks: mask.field(rocks, 'rocks'),
      gravel: mask.field(gravel, 'gravel'),
      distant: mask.field(distant, 'distant'),
      bank: mask.field(bank, 'bank'),
      talus: mask.field(talus, 'talus'),
    };
  }, [stereo, rocks, gravel, distant, bank, talus]);
  const siteStep = useMemo(() => flightClock(), []);
  useFrame(({ gl, camera }, delta, frame) => {
    if (!native) return;
    const dt = siteStep(frame, delta);
    if(native.passage){
      const {view,direction}=native.passage;
      uniforms.aperture.value.set(direction.x,direction.y,direction.z,2+view.opening);
    }else if(native.window) native.window.update(uniforms.aperture.value,dt);
    else uniforms.aperture.value.setW(-1);
    const { x, z, speed, course } = native.anchor;
    if (cull) {
      camera.parent?.updateWorldMatrix(true, false);
      cull.mask.update(gl.xr.getCamera().cameras, camera.parent?.matrixWorld,
        native.mare && photographic ? coastline() : undefined);
      cull.bed(bed.current?.geometry, x, z);
      if (native.mare && photographic) {
        cull.dome(dome.current?.geometry);
        cull.water(water.current?.geometry, x, z);
        cull.bank(x, z);
        cull.talus(x, z);
      } else if (!native.mare) {
        cull.rocks(x, z);
        cull.gravel(x, z);
        cull.distant(x, z);
      }
    }
    updateSite(uniforms, x, z, native.mare, native.paused ? 0 : dt, native.clock, native.part, native.shower, true, native.drive?.before);
    if(rainMesh.current)rainMesh.current.visible=uniforms.rain.value>0;
    // Share the simulated translation between both eyes. Head rotation,
    // IPD and re-anchoring after a site change must never blur the waves.
    const sweep = native.mare ? speed * nominalExposure : 0;
    uniforms.travel.value.set(sweep * course.x, sweep * course.z);
  });
  return { uniforms, rocks, gravel, distant, dome, bed, water, dry, wet, bank, talus, drops, rainMesh };
}
function stoneField(radius: number, detail: number) {
  const geo = new InstancedBufferGeometry();
  // WebGL runs the embedding calculation once per shared vertex.
  // Spherical UVs would split the seam even though we shade in world space.
  const shell = new IcosahedronGeometry(1, detail);
  // Smooth even the coarse shell, which has flat face normals by default.
  shell.setAttribute('normal', shell.attributes.position);
  shell.deleteAttribute('uv');
  const b = mergeVertices(shell);
  geo.setIndex(b.index);
  geo.setAttribute('position', b.attributes.position);
  geo.setAttribute('normal', b.attributes.normal);
  const cells = [];
  for (let x = -radius; x <= radius; x++) {
    for (let z = -radius; z <= radius; z++) {
      if (Math.hypot(x, z) < radius + 1) cells.push(x, z);
    }
  }
  geo.setAttribute('cell', new InstancedBufferAttribute(new Float32Array(cells), 2));
  geo.instanceCount = cells.length / 2;
  return geo;
}
type Resources = ReturnType<typeof useTitanResources>;
function updateSite(
  uniforms: Resources['uniforms'],
  x: number,
  z: number,
  mare: boolean,
  delta: number,
  clock?: TrackedSite['clock'],
  part?: CraftPart,
  shower?: Shower,
  stereo = false,
  originalBed = false,
) {
  uniforms.originalBed.value = originalBed;
  uniforms.craftFocus.value = part ? partIds[part] : 0;
  uniforms.gridCenter.value.set(x, z);
  uniforms.mare.value = mare;
  uniforms.rain.value=mare?rainfall(shower,clock?.value ?? 0):0;
  if (!mare) return;
  uniforms.lowMist.value = mistAmount(clock);
  uniforms.seconds.value = (clock?.value ?? uniforms.seconds.value) + Math.min(0.1, delta);
  // The normal filter assumes 46 ms of travel. At low frame rates the
  // camera can skip farther than that in one frame. Adapt only the water
  // reflections, limiting the effect of a single stalled frame.
  if (delta > 0) {
    const exposure = uniforms.waveExposure;
    const target = Math.max(1, Math.min(delta, 0.1) / nominalExposure);
    exposure.value += MathUtils.clamp(target - exposure.value, -0.25, 0.25) * 0.24;
  }
  if (clock) clock.value = uniforms.seconds.value;
  if (photographic && !uniforms.coast.value) {
    const map = new DataTexture(coastline(), width, coastLength, RGBAFormat);
    map.wrapS = map.wrapT = RepeatWrapping;
    map.magFilter = LinearFilter;
    map.minFilter = LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    uniforms.coast.value = map;
    // The procedural fallback keeps offline visits usable. Never load
    // the coast material for a flight over the dunes alone.
    const path = '/scenes/kraken-rock.webp';
    const bitmap = stereo && typeof createImageBitmap === 'function';
    const rock = bitmap ? new Texture() : new TextureLoader().load(path, texture => {
      if (uniforms.fracturedRock.value === texture) uniforms.rockReady.value = true;
    });
    if (bitmap) {
      // Decode before the first upload. ImageBitmap ignores Texture.flipY.
      rock.flipY = false;
      new ImageBitmapLoader().setOptions({ imageOrientation: 'flipY' }).load(path, image => {
        if (uniforms.fracturedRock.value !== rock) return image.close();
        rock.image = image;
        rock.needsUpdate = true;
        uniforms.rockReady.value = true;
      });
    }
    rock.wrapS = rock.wrapT = RepeatWrapping;
    uniforms.fracturedRock.value = rock;
  }
}
const ignoreRaycast = () => {};
const vehicleVertex =
  common + finishVertex +
  `
varying vec3 N;
varying vec3 finish;
void main(){
  point=(modelMatrix*vec4(position,1.)).xyz;
  N=mat3(modelMatrix)*normal;
  readCoating();
  finish=color.rgb;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;
const vehicleFragment =
  common + finishFragment +
  `
varying vec3 N;
varying vec3 finish;
void main(){
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
  vec3 v=normalize(cameraPosition-point);
  vec4 paint=surfaceFinish(n,point,finish);
  float ao=coating.b<.5?1.:coating.g;
  float lit=coating.b<.5?1.:coating.r;
  vec3 r=reflect(-v,n);
  vec3 sky=mix(vec3(.27,.154,.09),vec3(.92,.72,.51),.5+.5*n.y);
  float direct=max(dot(n,sun),0.)*lit;
  float gloss=1.-paint.a;
  float glint=pow(max(0.,dot(n,normalize(v+sun))),mix(9.,74.,gloss))*lit;
  float rim=pow(1.-clamp(dot(v,n),0.,1.),4.);
  // A broad orange sky above, dark dunes below, muted through haze.
  vec3 reflection=mix(vec3(.135,.076,.042),duneHaze(r),smoothstep(-.29,.33,r.y));
  vec3 c=pow(max(paint.rgb,.001),vec3(.74))*(sky+vec3(.65,.53,.38)*direct);
  c+=ao*(reflection*(.28*gloss*gloss+.24*rim)+vec3(1.,.83,.62)*gloss*.38*glint);
  c=1.16*c/(1.+.32*c);
  gl_FragColor=atmosphere(identify(c,dot(n,v)),0.);
  gl_FragColor.a*=parked;
}`;
function Dragonfly({
  uniforms,
  native,
  onVehicle,
  selectable, drive,eye,
}: Pick<TrackedSite, 'onVehicle' | 'selectable' | 'drive' | 'eye'> & { uniforms: Resources['uniforms']; native: boolean }) {
  const vehicle = useRef<Mesh>(null);
  const load = useRef<() => void>(() => {});
  useEffect(() => {
    const mesh = vehicle.current!;
    let disposed = false;
    let geometry: BufferGeometry | undefined;
    const controller = new AbortController();
    load.current = () => {
      load.current = () => {};
      Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js').then(({ GLTFLoader }) =>
          new GLTFLoader().loadAsync('/models/dragonfly.glb'),
        ),
        fetch('/models/dragonfly-shadow.bin', { signal: controller.signal })
          .then(async (response) => (response.ok ? new Uint8Array(await response.arrayBuffer()) : null))
          .catch(() => null),
      ])
        .then(([asset, mask]) => {
          const body = asset.scene.children[0] as Mesh;
          geometry = body.geometry;
          if (!Array.isArray(body.material)) body.material.dispose();
          if (disposed) {
            geometry.dispose();
            return;
          }
          const valid = mask?.length === 256 * 256;
          const shade = new DataTexture(
            valid ? mask : new Uint8Array(1),
            valid ? 256 : 1,
            valid ? 256 : 1,
            RedFormat,
          );
          shade.minFilter = LinearMipmapLinearFilter;
          shade.magFilter = LinearFilter;
          shade.generateMipmaps = true;
          shade.needsUpdate = true;
          uniforms.landerShade.value = shade;
          mesh.geometry.dispose();
          mesh.geometry = geometry;
          mesh.visible = true;
          onVehicle?.(true);
        })
        .catch(() => {
          /* The landscape is usable without the optional model. */
        });
    };
    return () => {
      disposed = true;
      onVehicle?.(false);
      controller.abort();
      geometry?.dispose();
      uniforms.landerShade.value?.dispose();
      uniforms.landerShade.value = null;
      uniforms.parked.value = 0;
    };
  }, [uniforms, onVehicle]);
  // In VR the tracked origin at -1 must use this frame’s aircraft pose.
  const scoutStep = useMemo(() => flightClock(), []);
  useFrame(({ gl }, delta, frame) => {
    const dt = native ? scoutStep(frame, delta) : delta;
    if (uniforms.mare.value || uniforms.alpha.value === 0) return;
    load.current();
    if (!vehicle.current?.visible)return;
    uniforms.parked.value = Math.min(1, uniforms.parked.value + Math.max(0, delta) * 2.5);
    const flight=drive?.flight;
    if (!native || gl.xr.getSession()?.visibilityState === 'visible') drive?.advance(dt);
    uniforms.survey.value=!!flight?.guide;
    const position=flight?.position??pad;
    vehicle.current.position.copy(position);
    vehicle.current.quaternion.copy(flight?.rotation??parkedPose);
    uniforms.craftPose.value.set(position.x,position.z,flight?.height??0,flight?.blur??0);
    uniforms.scoutTime.value=flight?.seconds??0;
  }, native ? -1.25 : -1);
  return (
    <mesh
      ref={vehicle}
      name="Dragonfly LV"
      raycast={selectable ? Mesh.prototype.raycast : ignoreRaycast}
      visible={false}
      position={pad}
      quaternion={parkedPose}
      renderOrder={1}
    >
      {drive?.sampling && <SamplePath paused={drive.paused} eye={eye} />}
      {drive?.detecting && <DetectorPath paused={drive.paused} eye={eye} />}
      <RotorPaths drive={drive} eye={eye} focus={uniforms.craftFocus} />
      {drive?.flight && <FlightDiscs motion={drive.motion} />}
      <shaderMaterial
        vertexColors
        uniforms={uniforms}
        vertexShader={vehicleVertex}
        fragmentShader={vehicleFragment}
        side={DoubleSide}
        transparent={!native}
      />
    </mesh>
  );
}
const TitanGrid = extend(TitanGridGeometry);

function TitanMeshes({
  uniforms,
  rocks,
  gravel,
  distant,
  dome,
  bed,
  water,
  dry,
  wet,
  bank,
  talus, drops, rainMesh,
  native = false,
  overlay = false,
  mare = false,
  onVehicle,
  selectable, drive,eye,
}: Resources & Pick<TrackedSite, 'onVehicle' | 'selectable' | 'drive' | 'eye'> & { native?: boolean; mare?: boolean; overlay?: boolean }) {
  const stereoSea = native && mare && photographic;
  const sea = stereoSea ? seaPrograms : undefined;
  const dunes = native && !mare;
  // After opaque terrain, skip sky shading under the landscape. Portals
  // still need to reset depth inside the window before drawing the shore.
  const skyLast = native && !overlay;
  const duneDefines = dunes ? xrDunes : {};
  return (
    <>
      <mesh ref={dome} raycast={ignoreRaycast} renderOrder={overlay?-15:skyLast?2:-2} frustumCulled={false}>
        <sphereGeometry args={stereoSea ? [420,144,88] : [native ? 420 : 1800, 48, 32]} />
        <shaderMaterial
          uniforms={uniforms}
          key={`${stereoSea ? 'sea-sky' : 'sky'}-${skyLast}`}
          defines={skyLast ? farSky : {}}
          vertexShader={sea?.sky.vertexShader ?? sky}
          fragmentShader={sea?.sky.fragmentShader ?? skyColor}
          transparent={!native || overlay}
          side={DoubleSide}
          // During the handoff, the sky resets depth outside the hole.
          // Inside, discarded fragments leave the ring depth intact.
          depthWrite={overlay}
          depthFunc={overlay ? AlwaysDepth : LessEqualDepth}
        />
      </mesh>
      <mesh ref={bed} raycast={ignoreRaycast} renderOrder={overlay?-14:-1} frustumCulled={false}>
        <TitanGrid args={[dunes ? 128 : stereoSea ? 192 : 384]} />
        <shaderMaterial
          uniforms={uniforms}
          key={dunes ? 'dunes' : 'terrain'}
          defines={duneDefines}
          vertexShader={sea?.bed.vertexShader ?? terrain}
          fragmentShader={dunes ? headsetSand : sea?.bed.fragmentShader ?? sand}
          transparent={!native || overlay}
          side={DoubleSide}
        />
      </mesh>
      {(!native || mare) && (
        <group ref={wet}>
          <mesh ref={water} raycast={ignoreRaycast} frustumCulled={false} renderOrder={overlay?-11:stereoSea?-2:1}>
            <TitanGrid args={[stereoSea ? 144 : 288]} />
            <shaderMaterial
              uniforms={uniforms}
              defines={sea?.water.defines ?? {}}
              vertexShader={waveVertex}
              fragmentShader={sea?.water.fragmentShader ?? liquid}
              transparent={!native || overlay}
              side={DoubleSide}
            />
          </mesh>
          {photographic && <mesh raycast={ignoreRaycast} geometry={talus} renderOrder={overlay?-12:0} frustumCulled={false}>
            <shaderMaterial
              uniforms={uniforms}
              defines={sea?.talus.defines ?? { TALUS: 1 }}
              vertexShader={stones}
              fragmentShader={sea?.bank.fragmentShader ?? stoneColor}
              transparent={!native || overlay}
            />
          </mesh>}
          <mesh raycast={ignoreRaycast} geometry={bank} renderOrder={overlay?-12:0} frustumCulled={false}>
            <shaderMaterial
              defines={sea?.bank.defines ?? {}}
              uniforms={uniforms}
              vertexShader={stones}
              fragmentShader={sea?.bank.fragmentShader ?? stoneColor}
              transparent={!native || overlay}
            />
          </mesh>
          <mesh ref={rainMesh} name="Methane shower" geometry={drops} raycast={ignoreRaycast} frustumCulled={false} renderOrder={overlay?-10:2}>
            <shaderMaterial uniforms={uniforms} vertexShader={stereoSea ? stereoDropVertex : dropVertex} fragmentShader={dropFragment}
              transparent depthWrite={false} side={DoubleSide} forceSinglePass/>
          </mesh>
        </group>
      )}
      {(!native || !mare) && (
        <group ref={dry}>
          {drive?.flight?.guide && <ScoutGuide flight={drive.flight} dragTime={drive.scrub.time} />}
          {drive && <Downwash drive={drive} bed={uniforms} />}
          <Dragonfly drive={drive} eye={eye} uniforms={uniforms} native={native} onVehicle={onVehicle} selectable={selectable} />
          <mesh raycast={ignoreRaycast} geometry={distant} frustumCulled={false}>
            <shaderMaterial
              defines={{ ...duneDefines, DISTANT: 1 }}
              uniforms={uniforms}
              vertexShader={stones}
              fragmentShader={stoneColor}
              transparent={!native}
            />
          </mesh>
          <mesh raycast={ignoreRaycast} geometry={gravel} frustumCulled={false}>
            <shaderMaterial
              defines={{ ...duneDefines, GRAVEL: 1 }}
              uniforms={uniforms}
              vertexShader={stones}
              fragmentShader={stoneColor}
              transparent={!native}
            />
          </mesh>
          <mesh raycast={ignoreRaycast} geometry={rocks} frustumCulled={false}>
            <shaderMaterial
              defines={duneDefines}
              uniforms={uniforms}
              vertexShader={stones}
              fragmentShader={stoneColor}
              transparent={!native}
            />
          </mesh>
        </group>
      )}
    </>
  );
}

// WebXR supplies both eyes and their projection matrices. Only shading
// depends on the individual eye. The grid and stone cells stay world-fixed.
export function TitanGround(site: TrackedSite) {
  const resources = useTitanResources(site);
  return (
    <group name="Titan surface" pointerEvents={site.selectable ? 'auto' : 'none'}>
      <TitanMeshes
        {...resources}
        native
        overlay={!!site.passage}
        mare={site.mare}
        drive={site.drive}
        onVehicle={site.onVehicle}
        selectable={site.selectable}
      />
    </group>
  );
}

export function TitanLandscape({
  onLandscapeDrawn,
  crossing,
  sound,
  view,
  clock, shower,drive,
}: {
  onLandscapeDrawn?: () => void;
  drive?:RotorDrive;
  shower?:Shower;
  crossing?:import('../rings/edge').RingVisit;
  sound?: ReturnType<typeof import('./titanSound').useTitanSound>;
  view: RefObject<TitanView>;
  clock?: TrackedSite['clock'];
}) {
  const local = useMemo(() => new Scene(), []);
  const eye = useMemo(() => new PerspectiveCamera(72, 1, 0.04, 2500), []);
  const ready = useRef(false);
  const inspection = useMemo(() => new InspectionCamera(), []);
  const follow=useRef<number | null>(null);
  const surveyBlend=useRef(0);
  const surveyFrame = useMemo(() => new ScoutFrame(), []);
  const hold = useMemo(() => ({ eye: new PerspectiveCamera(), active: false, release: 1 }), []);
  const preparedSites = useMemo(() => new WeakSet<Group>(), []);
  useEffect(() => {
    const state = view.current;
    const ray = new Raycaster();
    const pointer = new Vector2();
    const hits: import('three').Intersection[] = [];
    state.duneSite = (x, y) => {
      if (state.amount !== 1 || state.mare || state.inspection || state.descending || state.cruise?.moving) return;
      ray.setFromCamera(pointer.set(x, y), eye);
      return duneHit(ray.ray);
    };
    state.pathTime = (x,y) => {
      const path = local.getObjectByName('Dragonfly flight path');
      if (!path || !state.inspection || state.amount !== 1) return;
      ray.setFromCamera(pointer.set(x,y),eye);
      hits.length=0;
      path.raycast(ray,hits);
      if(hits[0]?.index!==undefined)return hits[0].index/1000;
    };
    state.pick = (x, y) => {
      const body = local.getObjectByName('Dragonfly LV');
      if (!(body instanceof Mesh) || !body.visible || eye.position.distanceTo(body.position) > 25)
        return false;
      ray.setFromCamera(pointer.set(x, y), eye);
      hits.length = 0;
      // Only this explicit surface test sees the model. Keep ordinary
      // scene picking and XR controller rays out of the terrain portal.
      Mesh.prototype.raycast.call(body, ray, hits);
      if (!hits.length) return false;
      if (!state.inspection) return true;
      const hit = hits.reduce((a,b) => a.distance < b.distance ? a : b);
      return craftContact(hit) ?? true;
    };
    return () => {
      delete state.duneSite;
      delete state.pathTime;
      delete state.pick;
    };
  }, [view, local, eye]);
  const resources = useTitanResources();
  const selectBed = useMemo(browserGrid, []);
  const selectWater = useMemo(browserGrid, []);
  const { uniforms } = resources;
  useFrame(({ gl, size }, dt) => {
    const { amount, yaw, pitch, field, cruise } = view.current;
    if (amount <= 0 || gl.xr.isPresenting) {
      inspection.reset();
      return;
    }
    const mare = !!view.current.mare;
    // A single sky pass fades through opaque mist. Drawing the bed, sea
    // and cliffs with the same partial alpha stacks their silhouettes over
    // the orbital globe even though the mist has hidden all surface detail.
    const cloudBase = 0.22;
    const belowClouds = amount >= cloudBase;
    uniforms.alpha.value = MathUtils.smoothstep(amount, 0, cloudBase);
    const x = cruise?.east ?? 0,
      z = cruise?.south ?? 0;
    updateSite(uniforms, x, z, mare, view.current.paused ? 0 : dt, clock, view.current.inspection?.part,shower,false,drive?.before);
    if(resources.rainMesh.current)resources.rainMesh.current.visible=uniforms.rain.value>0;
    // Compare successive rendered eyes. The parked observer’s position
    // is a different reference point during inspection and scouting.
    // Freeze the projection under a dragging finger. Otherwise following
    // the selected pose moves the next stretch of ribbon out of reach.
    const dragging = !!drive?.flight && drive.scrub.active(drive.flight);
    if (dragging && !hold.active) {
      hold.eye.copy(eye);
      hold.release = 0;
    }
    hold.active = dragging;
    const {x:lastX,y:lastY,z:lastZ}=eye.position;
    eye.position.set(x, (cruise?.height ?? titanFloor(x, z, mare) + 1.65) + 135 * (1 - amount) ** 2, z);
    eye.rotation.set(pitch - 0.44 * (1 - amount), yaw, 0, 'YXZ');
    eye.aspect = size.width / size.height;
    eye.fov = field;
    const visible = !mare && amount === 1 && uniforms.parked.value > 0;
    if (ready.current !== visible) {
      ready.current = visible;
      view.current.reportDragonfly?.(visible);
    }
    if (!visible || cruise?.moving) inspection.reset();
    else inspection.apply(eye, view.current.inspection, dt, !!view.current.instant);
    const scout=drive?.flight;
    if(!scout){
      follow.current=null;
      surveyBlend.current=0;
      hold.release = 1;
    }
    if (scout && view.current.inspection) {
      const target=Number(!scout.fixed);
      const delta=1.25*Math.min(.08,dt);
      follow.current=follow.current===null || view.current.instant ? target :
        MathUtils.clamp(target,follow.current-delta,follow.current+delta);
      const mix=MathUtils.smootherstep(follow.current,0,1);
      // Keep the visitor's azimuth, pitch and lens. Follow without inheriting bank.
      const pullback=mix*scout.follow*(eye.aspect<.8?.31:.63);
      eye.position.sub(pad);
      eye.position.y-=.8;
      // Frame both the vehicle and the ruler's footprint when following
      // the guide. Blend the rig, leaving the visitor's lens and yaw alone.
      // Fixed observers (including reduced motion) keep the original eye.
      const guided=Number(scout.guide);
      surveyBlend.current=MathUtils.clamp(guided,surveyBlend.current-delta,surveyBlend.current+delta);
      // Ease back to the inspection eye before the flight ends on the pad.
      const survey = mix * MathUtils.smootherstep(surveyBlend.current,0,1)
        * MathUtils.smootherstep(scoutDuration - scout.seconds, 0, 2);
      eye.position.multiplyScalar(1+pullback);
      eye.position.addScaledVector(scout.position,mix).addScaledVector(pad,1-mix);
      eye.position.y += .8;
      surveyFrame.apply(eye, scout.bearing, survey, inspection.naturalFov);
      eye.position.y=Math.max(eye.position.y,duneHeight(eye.position.x,eye.position.z)+.54);
      if (hold.release < 1) {
        if (!dragging) hold.release = view.current.instant ? 1 : Math.min(1, hold.release + 2 * Math.min(.08, dt));
        const weight = 1 - MathUtils.smootherstep(hold.release, 0, 1);
        eye.position.lerp(hold.eye.position, weight);
        eye.quaternion.slerp(hold.eye.quaternion, weight);
        eye.fov = MathUtils.lerp(eye.fov, hold.eye.fov, weight);
        eye.position.y = Math.max(eye.position.y, duneHeight(eye.position.x, eye.position.z) + .54);
      }
    }
    // Estimate how far the eye sweeps across the site over a short exposure.
    // Smooth velocity, not the image. Freeze the filter along with the waves
    // on pause, and allow the fine ripples to return gently when hovering.
    const travel = uniforms.travel.value;
    if (!view.current.paused && dt > 0) {
      const step = Math.min(0.1, dt);
      const exposure = nominalExposure / step;
      const moving = cruise?.moving || view.current.descending || (!mare && amount === 1);
      const east = moving ? (eye.position.x - lastX) * exposure : 0;
      const south = moving ? (eye.position.z - lastZ) * exposure : 0;
      const rise = !mare && amount === 1 ? (eye.position.y - lastY) * exposure : 0;
      uniforms.rise.value = MathUtils.damp(uniforms.rise.value, MathUtils.clamp(rise, -0.6, 0.6), 9, step);

      travel.x = MathUtils.damp(travel.x, MathUtils.clamp(east, -2.5, 2.5), 9, step);
      travel.y = MathUtils.damp(travel.y, MathUtils.clamp(south, -2.5, 2.5), 9, step);
      if (!mare && !east && !south && !rise && travel.lengthSq() < 0.000001 && Math.abs(uniforms.rise.value) < 0.001) {
        travel.set(0, 0);
        uniforms.rise.value = 0;
      }
    }
    if (sound) {
      sound.update(eye.position.x, eye.position.y, eye.position.z, eye.quaternion,
        mare, uniforms.seconds.value, amount < .95,uniforms.rain.value,drive?.motion);
    }
    eye.updateProjectionMatrix();
    const entryHaze = !mare && cruise ? 0.38 * MathUtils.smoothstep(cruise.height, 7, 39) : 0;
    uniforms.mist.value = 1 - (1 - entryHaze) * MathUtils.smoothstep(amount, cloudBase, 0.76);
    // The ring scene draws at priority 10. Keep the outgoing live coast
    // over it until the circular opening reaches the corners.
    if(crossing){
      const w=gl.domElement.width*.5,h=gl.domElement.height*.5;
      uniforms.aperture.value.set(w,h,Math.hypot(w,h)*crossing.opening-3*(1-crossing.opening),4);
    }else uniforms.aperture.value.setW(-1);
    // Submit the site's programs together before the first draw requests
    // uniforms. During descent this gives the terrain the whole haze pass
    // to link. Direct arrivals still benefit from batching the requests.
    const site = mare ? resources.wet.current : resources.dry.current;
    if (site && !preparedSites.has(site)) {
      if (resources.dome.current) gl.compile(resources.dome.current, eye, local);
      if (resources.bed.current) gl.compile(resources.bed.current, eye, local);
      for (const child of site.children) {
        if (child.visible) gl.compile(child, eye, local);
      }
      preparedSites.add(site);
    }
    if (resources.bed.current) resources.bed.current.visible = belowClouds;
    if (resources.dry.current) resources.dry.current.visible = belowClouds && !mare;
    if (resources.wet.current) resources.wet.current.visible = belowClouds && mare;
    if (belowClouds) {
      eye.updateMatrix();
      selectBed(resources.bed.current?.geometry, eye, x, z, !mare ? 'dunes' : photographic ? 'bank' : 'procedural');
      if (mare) selectWater(resources.water.current?.geometry, eye, x, z, 'waves');
    }
    const auto = gl.autoClear;
    try {
      gl.autoClear = false;
      gl.clearDepth();
      gl.render(local, eye);
      if (uniforms.alpha.value === 1) onLandscapeDrawn?.();
    } finally {
      gl.autoClear = auto;
    }
  }, crossing ? 11 : 3);
  return createPortal(<TitanMeshes {...resources} drive={drive} eye={eye} />, local);
}

const waveVertex =
  common +
  `
// Illustrative wind blowing in the direction of the drifting ripple field.
// A high upwind bank shelters the water. Sample its angular height once
// per vertex, with a soft recovery as the distance from the bank grows.
float windField(vec2 p, float t){
 const vec2 downwind=vec2(-.38,.925);
 float shelter=0.;
 float span=2.;
 for(int i=0;i<9;i++){
   float ridge=shore(p-downwind*span);
   shelter=max(shelter,smoothstep(.035,.36,(ridge-.35)/span));
   span*=1.61;
 }
 // Long streaks in world space travel through the stationary wind shadow.
 vec2 uv=vec2(dot(p,downwind)-t*1.24,dot(p,vec2(downwind.y,-downwind.x)));
 float broad=noise(uv*vec2(.045,.14));
 float ribbons=noise(uv*vec2(.11,.54)+broad*1.7);
 float gust=smoothstep(.23,.74,.7*broad+.3*ribbons);
 return mix(.34,1.03,gust)*(1.-.66*shelter);
}
uniform float waveExposure;
varying vec2 gradient;
varying float windGain;
#ifdef XR_SEA
varying vec3 coastal;
#endif
void main(){
 if(!mare){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec2 q=position.xy*2.;
 vec2 p=gridCenter+q*(10.+790.*q*q);
 float distanceToEye=length(p-gridCenter);
 float y=0.;
 gradient=vec2(0.);
 windGain=1.;
 if(photographic && distanceToEye<120.)
   windGain=mix(windField(p,seconds),1.,smoothstep(48.,120.,distanceToEye));
 ${swells
   .map(
     ({ x, z, phase, omega, amplitude }) => `{
 vec2 k=vec2(${x},${z});
 float a=dot(p,k)-seconds*${omega}+${phase};
 float m=${amplitude}*(1.-smoothstep(26.,90.,length(k)*distanceToEye));
 #ifdef XR_SEA
 // The cubic mesh stretches outside the central patch. Suppress slopes
 // finer than two grid intervals before they can fold back into glints.
 vec2 spacing=(10.+2370.*q*q)/72.;
 m*=1.-smoothstep(1.55,3.14,length(k*spacing));
 #endif
 // Leave the three swells driving shoreline wash unchanged.
 m*=mix(1.,windGain,smoothstep(1.5,5.,length(k)));
 y+=m*sin(a);
 // Gaussian filter in phase space. Cross-track waves stay resolved.
 float phaseTravel=dot(k,travel)*waveExposure;
 gradient+=m*k*cos(a)*exp(-.5*phaseTravel*phaseTravel);
 }`,
   )
   .join('\n')}
 if(photographic){
   // Dampen the swell progressively over submerged shelves. Keep the
   // displacement and its normal in step through the shallows.
   float bed=shore(p);
   float shelf=smoothstep(0.,2.4,-bed);
   float gain=.61+.39*shelf;
   y*=gain;
   gradient*=gain;
 }
 point=vec3(p.x,y,p.y);
 #ifdef XR_SEA
 ${reflectedShore}
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;
// A world cell identifies the same impact for the falling bead and sea
// normal. Change the strike point each cycle, even while hovering.
const rainPattern = `
const mat2 slant=mat2(.8,.6,-.6,.8);
float dropSize(vec2 cell,float cycle){
  float seed=hash(cell+cycle*vec2(3.,7.)+2.);
  return smoothstep(.31,.94,seed);
}
float showerPhase(vec2 cell){
  return seconds*(.55+.22*hash(cell+77.))+hash(cell+13.);
}
vec2 strike(vec2 cell,float cycle){
  vec2 key=cell+cycle*vec2(8.,-2.);
  return .5+.42*(vec2(hash(key),hash(key+31.))-.5);
}
`;
// Restrict the stereo shower to the visible near field. Keep the same
// cell coordinates and cycles as the two impact patterns on the water.
const dropGrid = (stereo: boolean) => stereo ? 29 : 41;
function makeDropVertex(stereo: boolean) {
  const width = dropGrid(stereo);
  return common+rainPattern+`
varying vec2 bead;
varying float opacity;
void main(){
  // Interleave two rotated fields to avoid rows of equally spaced impacts.
  int sheet=gl_InstanceID/(${width*width}*7);
  mat2 frame=sheet==0?mat2(1.):slant;
  vec2 shift=sheet==0?vec2(0.):vec2(21.7,4.28);
  float id=float(gl_InstanceID%(${width*width}*7));
  float layer=floor(id/${width*width}.)-3.+floor(cameraPosition.y/3.);
  vec2 wind=dropLean;
  vec2 cell=floor(frame*(gridCenter-wind*cameraPosition.y)/.72+shift)+vec2(mod(id,${width}.),mod(floor(id/${width}.),${width}.))-${(width-1)/2}.;
  float phase=showerPhase(cell);
  float cycle=floor(phase)+1.+layer;
  float size=dropSize(cell,cycle);
  if(size<.035){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec2 target=transpose(frame)*(cell+strike(cell,cycle)-shift)*.72;
  float water=0.;
  ${swells.slice(0,3).map(({x,z,phase,omega,amplitude})=>
    `water+=${amplitude}*sin(dot(target,vec2(${x},${z}))-seconds*${omega}+${phase});`).join('\n')}
  float height=(cycle-phase)*3.;
  vec3 centre=vec3(target.x+height*wind.x,water+height,target.y+height*wind.y);
  float d=distance(centre,cameraPosition);

  opacity=rain*alpha*(.05+.36*size*size)*smoothstep(.7,1.9,d)*(1.-smoothstep(5.,${stereo ? 8 : 10}.,d));
  if(height<=0. || opacity<.002){gl_Position=vec4(2.,2.,2.,1.);return;}
  // Project a short segment of relative travel into each tracked eye.
  vec3 tail=vec3(wind.x,1.,wind.y)*(.05+.037*size)+vec3(travel.x,0.,travel.y)*.38;
  vec3 axis=cross(tail,centre-cameraPosition);
  vec3 right=axis/max(.00001,length(axis));
  float width=.003+.00196*d;
  bead=position.xy*2.;
  point=centre+tail*bead.y+right*bead.x*width;
  opacity*=.67/(1.+.92*length(travel));
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;
}
const dropVertex = makeDropVertex(false);
const stereoDropVertex = makeDropVertex(true);
const dropFragment=common+`
varying vec2 bead;
varying float opacity;
${windowFragment}
void main(){
  if(outsideShore())return;
  float highlight=exp(-3.4*dot(bead,bead));
  gl_FragColor=vec4(1.,.84,.64,opacity*highlight);
}`;
function dropGeometry(stereo: boolean){
  const geo=new InstancedBufferGeometry();
  const quad=new PlaneGeometry(1,1);
  geo.setAttribute('position',quad.attributes.position);
  geo.setIndex(quad.index);
  geo.instanceCount=dropGrid(stereo)**2*7*2;
  return geo;
}

const farSky = { FAR_SKY: 1 };
const xrDunes = { XR_DUNES: 1 };
const duneStone = { vertexShader: stones, fragmentShader: stoneColor };
const dunePrograms = [
  { vertexShader: terrain, fragmentShader: headsetSand, defines: xrDunes, side: DoubleSide },
  { ...duneStone, defines: { ...xrDunes, DISTANT: 1 } },
  { ...duneStone, defines: { ...xrDunes, GRAVEL: 1 } },
  { ...duneStone, defines: xrDunes },
  { vertexShader: sky, fragmentShader: skyColor, defines: farSky, side: DoubleSide },
  { vertexShader: vehicleVertex, fragmentShader: vehicleFragment, vertexColors: true, side: DoubleSide },
] as const;
const bankShader = { vertexShader: stones, fragmentShader: common + marineRock };
const seaPrograms = {
  sky: { vertexShader: common + marineSky, fragmentShader: common + marineSkyColor, defines: farSky, side: DoubleSide },
  bed: { vertexShader: common + marineTerrain, fragmentShader: bankShader.fragmentShader, side: DoubleSide },
  water: { vertexShader: waveVertex, fragmentShader: common + rainPattern + marineLiquid, defines: { XR_SEA: 1 }, side: DoubleSide },
  bank: { ...bankShader, defines: { XR_SEA: 1, BLOCK: 1 } },
  talus: { ...bankShader, defines: { XR_SEA: 1, BLOCK: 1, TALUS: 1 } },
} as const;

// Queue a single link per XR frame without drawing a hidden landscape or
// waiting for shader status. Keep the program references across visits.
function warmTitanPrograms(session: XRSession, gl: WebGLRenderer, camera: Camera) {
  const queue = [...Object.values(seaPrograms), ...dunePrograms];
  const materials: ShaderMaterial[] = [];
  const geometry = new PlaneGeometry();
  let frame = session.requestAnimationFrame(compile);
  function compile() {
    const program = queue.shift();
    if (!program) return;
    const material = new ShaderMaterial(program);
    // Dragonfly's glTF colors include alpha. Three keys this shader
    // variant on the color attribute width even during compile-only work.
    if (material.vertexColors) geometry.setAttribute('color', new BufferAttribute(new Float32Array(16), 4));
    materials.push(material);
    gl.compile(new Mesh(geometry, material), camera);
    if (queue.length) frame = session.requestAnimationFrame(compile);
  }
  return () => {
    session.cancelAnimationFrame(frame);
    materials.forEach(material => material.dispose());
    geometry.dispose();
  };
}

export function PrepareTitan({session}: {session: XRSession}) {
  const camera = useThree(state => state.camera);
  const renderer = useThree(state => state.gl);
  useEffect(() => {
    return warmTitanPrograms(session, renderer, camera);
  }, [session, renderer, camera]);
  // Prepare the shared collision and rendering field off the XR frame loop.
  // Inline the worker so the installed offline room has the same generator.
  useEffect(() => {
    void prepareCoast();
  }, [session]);
  return null;
}

const liquid =
  common + rainPattern +
  `
uniform float waveExposure;
varying vec2 gradient;
varying float windGain;
${windowFragment}
void main(){
 if(outsideShore())return;
 vec2 p=point.xz;
 vec3 V=normalize(cameraPosition-point);
 float d=distance(cameraPosition,point);
 // Short wind ripples ride the long gravity waves. Fade unresolved detail.
 vec2 slope=gradient;
 vec2 sweepVector=travel*waveExposure;
 float sweep=length(sweepVector);
 float roughness=smoothstep(.0,.75,sweep);
 float fine=.09+.91/(1.+32.*sweep*sweep);
 float b=noise(p*1.6+vec2(.25,-.7)*seconds);
 float m=noise(p*.72+seconds*.12);
 vec2 wind=p+vec2(.23,-.56)*seconds;
 float gust=noise(wind*.38);
 float w=dot(p,vec2(5.2,18.4))-seconds*5.1+4.*b+7.*m+8.*gust;
 float v=dot(p,vec2(-17.,31.))-seconds*6.9+7.*b+4.*noise(wind*3.7);
 slope+=fine*vec2(.25,.97)*(.012+.04*gust)*sin(w)*(1.-smoothstep(.8,3.,fwidth(w)));
 slope+=fine*vec2(-.49,.87)*(.01+.022*b)*cos(v)*(1.-smoothstep(.8,3.,fwidth(v)));
 slope+=mix(.049,.009,roughness)*(vec2(b,m)-.5)*(1.-smoothstep(22.,120.,d));
 // Broken wind patches distribute small glints across the broad
 // reflection. Fade each noise band by its spatial and temporal footprint.
 vec2 patchUV=vec2(p.x*2.1,p.y*.65)+vec2(.5,-.29)*seconds;
 vec2 footprint=abs(sweepVector)*vec2(2.1,.65)+fwidth(patchUV);
 float resolved=1.-smoothstep(.38,1.5,length(footprint));
 float patchA=noise(patchUV+vec2(2.*m,gust))-.5;
 float patchB=noise(patchUV*vec2(1.7,1.25)+vec2(gust,3.*m))-.5;
 slope+=vec2(patchA+patchB*.55,patchB*.57-patchA*.38)*.054*resolved;
 if(photographic){
   // Fine anisotropic ripples elongated by the wind. Limit the spatial
   // bandwidth of their reflections as the camera accelerates.
   vec2 streak=p*vec2(5.8,.48)+vec2(-.74,.16)*seconds;
   float stir=noise(streak+3.*vec2(patchA,patchB));
   float fade=1.-smoothstep(.58,1.6,length(abs(sweepVector)*vec2(5.8,.48)+fwidth(streak)));
   slope+=vec2(.047,.021)*(stir-.5)*fade;
   // Resolve extra capillary detail at rest, tapering back to the
   // filtered field as the eye starts crossing multiple ripples.
   float rippleGain=windGain*(1.+.19*(1.-smoothstep(.02,.27,sweep)));
   slope=gradient+(slope-gradient)*rippleGain;
 }
 float impact=0.;
 float footprintRain=length(fwidth(p))+.63*sweep;
 if(rain>0. && d<18. && footprintRain<.18){
   vec2 uv=p/.72;
   for(int sheet=0;sheet<2;sheet++){
     vec2 q=sheet==0?uv:slant*uv+vec2(21.7,4.28);
     vec2 cell=floor(q);
     float phase=showerPhase(cell);
     float size=dropSize(cell,floor(phase));
     vec2 delta=fract(q)-strike(cell,floor(phase));
     float age=fract(phase);
     float r=length(delta);
     float wave=r-(.28+.081*size)*age;
     float ring=exp(-1250.*wave*wave)+.41*exp(-1800.*(wave+.06)*(wave+.06));
     float visible=rain*size*(1.-smoothstep(.025,.18,footprintRain))*(1.-smoothstep(.08,.76,age));
     float crest=visible*(ring+.62*exp(-210.*r*r-22.*age));
     impact+=crest;
     vec2 offset=sheet==0?delta:transpose(slant)*delta;
     slope+=.15*crest*offset/max(.015,r)*sin(wave*87.);
   }
 }
 vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 R=reflect(-V,N);
 float h=max(0.,R.y);
 float f=.019+.981*pow(1.-clamp(dot(V,N),0.,1.),5.);
 float s=max(0.,dot(R,sun));
 vec3 sky=mix(horizon,vec3(.52,.24,.11),sqrt(h));
 sky+=vec3(.51,.38,.18)*pow(s,9.);
 float bed=height(p);
 float depth=max(0.,point.y-bed);
 vec3 amber=mix(vec3(.28,.144,.076),vec3(.064,.055,.052),1.-exp(-depth*1.7));
 if(photographic){
   // Sample the flooded landscape along the reflected ray. The widening
   // cone keeps distant silhouettes soft in rough liquid.
   float blocker=0.,hitDistance=0.;
   float lastGap=-depth,lastReach=0.;
   float reach=1.6;
   for(int i=0;i<12;i++){
     vec3 q=point+R*reach;
     float softness=.84+reach*(.036+.045*roughness);
     float gap=shore(q.xz)-q.y;
     float occlusion=smoothstep(-softness,softness,gap);
     // Locate each newly covered part of the cone between samples.
     // Using the far endpoint alone puts the reflected face inside the hill.
     float midGap=softness*(blocker+occlusion-1.);
     float fraction=clamp((midGap-lastGap)/max(.001,gap-lastGap),0.,1.);
     hitDistance+=mix(lastReach,reach,fraction)*max(0.,occlusion-blocker);
     lastGap=gap;
     lastReach=reach;
     blocker=max(blocker,occlusion);
     reach*=1.55;
   }
   float direct=coastalLight(point);
   // Average cloud direction over the swell. The narrow solar
   // glint below still responds to the finer ripple normals.
   vec3 cloudRay=reflect(-V,normalize(vec3(-gradient.x,1.,-gradient.y)));
   // The smaller cloud folds cross several reflected pixels per frame
   // during flight. Replace the second octave by its angular mean.
   vec2 cloudUV=cloudWarp(deckAt(point,cloudRay));
   float broad=noise(cloudUV)+.5*mix(noise(cloudUV*2.17),.5,roughness);
   float clouds=smoothstep(.68,1.48,broad+.265);
   clouds=mix(clouds,.44,.38+.42*roughness);
   vec3 overcast=polarLight(R)-vec3(.16,.145,.118)*clouds;
   // Use the broad reflection direction to keep distant veils coherent
   // as the fine ripples tilt through the solar highlight.
   float skyPath=driftingDepth(point,cloudRay,120.);
   vec3 light=mix(polarHaze(R),overcast,smoothstep(-.06,.24,h)*exp(-skyPath))*(.79+.21*direct);
   vec3 ground=vec3(.048,.041,.036)+.23*vec3(.36,.205,.105)*exp(-depth*.9);
   float facing=clamp(dot(V,N),0.,1.);
   float reflection=.071+.915*pow(1.-facing,3.65);
   // Blend a broad lobe over the unresolved wavelets during flight.
   reflection=mix(reflection,.08+.86*pow(max(0.,1.-V.y),3.6),.21*roughness);
   hitDistance/=max(.001,blocker);
   vec2 bankPath=coastalAir(point,point+vec3(R.x,h,R.z)*hitDistance);
   // The reflected cone can resolve broad bands of nearby cliff. Use
   // its mean hit to sample the same tilted beds as the exposed face.
   vec3 cliff=vec3(.126,.085,.065);
   if(blocker>.001 && hitDistance<54.){
     vec3 q=point+R*hitDistance;
     // Match the exposed slope's lighting, widening the normal footprint
     // with the reflected cone so distant joints don't sparkle in flight.
     vec2 dx=vec2(.7+hitDistance*(.027+.045*roughness),0.);
     vec2 fall=vec2(shore(q.xz-dx)-shore(q.xz+dx),shore(q.xz-dx.yx)-shore(q.xz+dx.yx));
     vec3 face=normalize(vec3(fall.x,2.*dx.x,fall.y));
     float irradiance=clamp(.40+.37*dot(face,sun)+.14*face.y,.2,1.);
     float exposure=(1.-smoothstep(22.,54.,hitDistance))*(1.-.45*roughness);
     cliff*=mix(1.,(.48+1.39*irradiance)*(.78+.22*coastalLight(q)),exposure);
     float depthInBed=bedDepth(q);
     float band=noise(vec2(depthInBed*3.3,.71))-.5;
     float grain=noise(q.xz*.74+q.y*.35)-.5;
     float diffuse=.78+.22*smoothstep(.1,1.4,q.y);
     float contrast=(1.-smoothstep(2.,24.,hitDistance))*(1.-.78*roughness);
     float recess=textureLod(coast,.5+(q.xz+.5)/coastSize,0.).a;
     cliff*=mix(vec3(1.),rockTint(outcrop(q,depthInBed))*(1.-.52*recess),contrast);
     cliff*=mix(1.,diffuse*(1.+.64*band+.85*grain),contrast);
   }
   vec3 bank=throughMist(cliff,R,bankPath);
   if(rain>0.){
     vec3 wetSky=rainBands(light,point,cloudRay,500.,.72+.28*roughness);
     // Shorten the reflected contrast range as the camera crosses
     // multiple ripples per exposure. Preserve the underlying glint.
     float bandGain=.82-.42*roughness*smoothstep(1.,2.,waveExposure);
     light=mix(light,wetSky,bandGain*smoothstep(.0,.16,cloudRay.y));
   }
   vec3 reflected=mix(light,bank,blocker);
   vec3 film=mix(ground,reflected,pow(reflection,.68));
   // Spread the solar glint over a wider cone when several wave normals
   // pass between frames. Keep stationary views and slow pans sharp.
   float spread=1.+roughness*(.117+smoothstep(1.,2.,waveExposure));
   // In sheltered water the reflected Sun narrows. Bound the change
   // during fast travel to keep subpixel highlights from strobing.
   spread*=mix(1.,.64+.36*windGain,1.-.74*roughness);
   float glimmer=pow(s,mix(510.,165.,roughness)/spread)/spread;
   // The broad solar aureole still lights the liquid through thin haze.
   // Use the incident light path, independent of the changing wave tilt.
   float solarPath=driftingDepth(point,sun,120.);
   film+=exp(-.35*solarPath)*vec3(1.,.872,.683)*(mix(.27,.21,roughness)*pow(s,51.)+mix(.78,.39,roughness)*glimmer)*(.22+reflection)*(1.-blocker)*(.12+.88*direct);
   // Reconstruct the actual quarter-metre shoreline triangles close to
   // contact. A narrow smooth film catches sky between the rock and swell.
   if(d<26. && depth<2.){
     vec2 surface=bankSurface(floor(p*4.)*.25,fract(p*4.));
     float gap=max(0.,point.y-surface.x)*inversesqrt(1.+surface.y*surface.y);
     // Trace the contact of the larger blocks through the wave cycle.
     // The softened ellipsoid shares its position and axes with the mesh.
     if(d<18. && gap<1.){
       vec2 cell=floor(p);
       float stoneGap=1.,coverage=0.;
       vec3 stoneLight=vec3(0.);
       for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
         vec2 k=cell+vec2(float(i),float(j));
         vec2 offset=vec2(hash(k),hash(k+13.));
         vec2 delta=p-(k+offset);
         if(dot(delta,delta)>1.) continue;
         vec2 slab=bankStone(k,offset,sizeAt(k));
         if(slab.y<.08) continue;
         vec3 axes=stoneAxes(k);
         mat2 turn=stoneTurn(k);
         axes.y*=1.-.28*smoothstep(.09,.48,slab.y);
         vec3 local=vec3(delta.x,point.y-slab.x,delta.y);
         local.xz=delta*turn;
         local/=axes;
         float edge=length(local)-slab.y;
         float fade=smoothstep(.76,1.,length(delta));
         stoneGap=min(stoneGap,edge+fade);
         // Test the wave's reflected ray against this same slab in
         // unit-sphere coordinates. Feather its silhouette at grazing
         // angles, fading before a cell can leave the 3x3 neighbourhood.
         vec3 ray=R;
         ray.xz=R.xz*turn;
         ray/=axes;
         float inv=1./dot(ray,ray);
         float t=-dot(local,ray)*inv;
         vec3 closest=local+t*ray;
         float miss=length(closest);
         float blur=.035+max(0.,t)*(.075+.13*roughness);
         float weight=(1.-smoothstep(-blur,blur,miss-slab.y))*(1.-fade)
           *smoothstep(0.,.09,t)*smoothstep(.08,.17,slab.y);
         if(weight>coverage){
           float hit=t-sqrt(max(0.,(slab.y*slab.y-miss*miss)*inv));
           vec3 normal=(local+hit*ray)/axes;
           normal.xz=turn*normal.xz;
           normal/=max(.001,length(normal));
           float lit=clamp(.46+.38*dot(normal,sun)+.19*normal.y,.22,1.);
           float dry=smoothstep(.01,.31,hit*R.y);
           stoneLight=slabColor(hash(k+23.))*lit*(.42+.46*dry)*(.68+.32*direct);
           coverage=weight;
         }
       }
       float influence=(1.-smoothstep(11.,18.,d))*(1.-smoothstep(.6,1.,gap));
       film=mix(film,mix(ground,stoneLight,pow(reflection,.68)),coverage*influence);
       film*=1.-.44*influence*(1.-smoothstep(-.04,.24,stoneGap));
       gap=mix(gap,min(gap,max(0.,stoneGap)),influence);
     }
     float margin=(1.-smoothstep(12.,26.,d))*(1.-smoothstep(1.,2.,depth));
     margin*=1.-.76*roughness;
     float line=1.-smoothstep(.004,.038,gap);
     float shade=1.-smoothstep(.01,.13,gap);
     film*=1.-.24*shade*margin;
     film+=margin*line*vec3(.112,.078,.047)*smoothstep(.14,.79,gust);
   }
   film*=.96+.04*smoothstep(-.18,.18,point.y);
   // Preserve contrast across the crests as the rain darkens the sky.
   // Retain the existing motion filters on the reflected highlights.
   if(rain>0.)film=max(vec3(0.),film+rain*.35*(film-vec3(.145,.097,.061)));
   film+=vec3(.37,.283,.192)*impact;
   gl_FragColor=atmosphere(film,1.-exp(-d*.0054));
   return;
 }
 vec3 c=mix(amber,sky,sqrt(f));
 // Unresolved slopes spread the reflected sun into a softer path.
 float glint=mix(1.25*pow(s,740.),.52*pow(s,240.),roughness);
 float halo=mix(.49*pow(s,92.),.36*pow(s,52.),roughness);
 c+=vec3(1.,.79,.42)*(halo+glint)*(.12+f);
 c*=.92+.08*smoothstep(-.18,.18,point.y);
 gl_FragColor=atmosphere(c+vec3(.37,.283,.192)*impact,1.-exp(-d*.005));
}`;

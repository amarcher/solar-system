import { windowFragment } from './aperture';

// Shared with the browser: the coast, sun, wind field, waves, precipitation
// clock and aperture. In stereo, evaluate broad features at the mesh knots.
// Leave the fine ripples, Fresnel term and rock grain to each eye's pixels.
export const marineSky = `
varying vec3 skyTint;
void main(){
  point=position+cameraPosition;
  vec3 ray=normalize(position);
  float layer=smoothstep(.01,.15,ray.y);
  vec3 sky=cloudLight(ray,layer);
  vec3 air=polarHaze(ray);
  float veil=lowMist*(1.-smoothstep(0.,.17,ray.y));
  skyTint=mix(air,sky,layer*(1.-.32*veil)*(1.-mist));
  if(rain>0.){
    skyTint=stormLight(skyTint,ray,300.);
    skyTint=rainBands(skyTint,cameraPosition,ray,500.,0.);
  }
  vec3 high=max(skyTint-.86,vec3(0.));
  skyTint+=high/(1.+high/.14)-high;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  #ifdef FAR_SKY
  gl_Position.z=gl_Position.w;
  #endif
}`;

export const marineSkyColor = `
varying vec3 skyTint;
${windowFragment}
void main(){
  if(outsideShore())return;
  vec3 v=normalize(point-cameraPosition);
  vec2 uv=deckAt(cameraPosition,v);
  float streak=noise(uv*vec2(8.,16.));
  float wisp=noise(uv*vec2(28.,53.)+1.6*streak)-.5;
  wisp+=.52*(noise(uv*vec2(48.,105.)+2.*wisp)-.5);
  gl_FragColor=vec4(skyTint+.053*wisp*smoothstep(.02,.26,v.y)+.009*(hash(v.xy*1280.)-.5),alpha);
}`;

export const marineFog = `
// Approximate the height integral of the low layer along the sightline.
// A shared drifting field ties banks and water to the same haze.
vec4 marineFilm(vec3 color){
  vec3 delta=point-cameraPosition;
  float d=length(delta);
  vec3 ray=delta/max(.001,d);
  vec2 flow=mix(cameraPosition.xz,point.xz,.4)+vec2(.38,-.925)*seconds*.59;
  float wisp=noise(flow*vec2(.024,.013));
  float layer=exp(-max(.0,point.y+cameraPosition.y)*.105);
  float extinction=.0031+lowMist*layer*(.003+.012*wisp*wisp);
  vec3 air=polarHaze(ray);
  vec3 film=mix(air,color,exp(-d*extinction)*(1.-mist));
  return vec4(stormLight(film,ray,d)+.008*(hash(point.xz*45.)-.5),alpha);
}
`;

// Keep the quarter-metre knots shared by the shoreline sampler and
// bankStone under the entire nearby stone field. Broaden only beyond it.
export const marineTerrain = `
varying float sunlit;
void main(){
  vec2 grid=round(position.xy*192.);
  vec2 g=abs(grid);
  vec2 rim=max(g-64.,0.)/32.;
  vec2 center=mix(floor(gridCenter),gridCenter,smoothstep(54.,65.,g));
  vec2 reach=g*.25+max(g-48.,0.)*.75+rim*rim*rim*668.;
  vec2 p=center+sign(grid)*reach;
  float span=max(rim.x,rim.y);
  vec2 rg=textureLod(coast,.5+(p+.5)/coastSize,.49*log2(1.+62.625*span*span)).rg;
  float farHeight=dot(rg,vec2(256.,1.))*(255./1024.)-20.;
  float y=mix(bankVertex(p),farHeight,smoothstep(.0,.25,span));
  point=vec3(p.x,y,p.y);
  sunlit=y < -1.5 ? 0. : coastalLight(point);
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;

export const marineRock = marineFog + `
uniform sampler2D fracturedRock;
uniform bool rockReady;
#ifdef BLOCK
varying vec3 N;
varying float seed;
#else
varying float sunlit;
#endif
${windowFragment}
void main(){
  if(outsideShore())return;
  vec2 uv=point.xz+point.y*vec2(.46,-.81);
  vec3 detail=texture2D(fracturedRock,uv*.19).rgb;
  float vein=noise(uv*.64);
  float grain=rockReady ? detail.r : noise(uv*9.);
  float fleck=(noise(uv*19.+vein)-.5)*(1.-smoothstep(.025,.12,length(fwidth(uv))));
  vec3 facet=normalize(cross(dFdx(point),dFdy(point)));
  #ifdef BLOCK
    vec3 normalRock=normalize(mix(normalize(N),facet,.53));
    vec3 tint=slabColor(seed)*.77;
    float direct=.72;
  #else
    vec3 normalRock=facet;
    float seam=noise(uv*vec2(.12,.27)+point.y*.74);
    vec3 tint=mix(vec3(.16,.11,.085),vec3(.52,.36,.24),.56*seam+.32*vein);
    float direct=sunlit;
  #endif
  float light=max(.0,dot(normalRock,sun));
  float shade=.31+.16*normalRock.y+.58*direct*light;
  vec3 c=tint*shade*(.46+.95*grain+.22*vein+.28*fleck);
  // A narrow wet edge follows the same three swells as the web view.
  if(point.y<1.1){
    vec4 tide=wash(point.xz,distance(cameraPosition,point));
    float wet=1.-smoothstep(.05,.37,point.y-.7*tide.x+.1*(grain-.5));
    vec3 r=reflect(normalize(point-cameraPosition),normalRock);
    c=mix(c,.51*c+.078*polarLight(r)+.18*pow(max(dot(r,sun),0.),17.),wet);
  }
  gl_FragColor=marineFilm(c);
}`;

// The same flood map occludes the sky in reflection. Trace a widening
// cone at each wave vertex rather than reconstructing nine neighbouring
// blocks per pixel per eye. Parallax remains specific to the eye.
export const reflectedShore = `
vec3 incoming=normalize(point-cameraPosition);
vec3 reflected=reflect(incoming,normalize(vec3(-gradient.x,1.,-gradient.y)));
float cover=0.,span=1.8;
for(int i=0;i<8;i++){
  vec3 q=point+reflected*span;
  float width=.65+.058*span;
  cover=max(cover,smoothstep(-width,width,shore(q.xz)-q.y));
  span*=1.94;
}
coastal=vec3(cover,coastalLight(point),point.y-shore(point.xz));
`;

export const marineLiquid = marineFog + `
uniform float waveExposure;
varying vec2 gradient;
varying float windGain;
varying vec3 coastal;
${windowFragment}
void main(){
  if(outsideShore())return;
  vec2 p=point.xz;
  vec3 V=normalize(cameraPosition-point);
  float d=distance(cameraPosition,point);
  vec2 motion=travel*waveExposure;
  float sweep=length(motion);
  float roughness=smoothstep(0.,.75,sweep);
  vec2 uv=p*vec2(2.1,.65)+vec2(.5,-.29)*seconds;
  float resolved=1.-smoothstep(.35,1.5,length(fwidth(uv)+abs(motion)*vec2(2.1,.65)));
  float m=noise(p*.72+seconds*.12);
  float b=noise(p*1.6+vec2(.25,-.7)*seconds);
  float patchA=noise(uv+2.*m)-.5;
  float patchB=noise(uv*vec2(1.7,1.25)+3.*b)-.5;
  float w=dot(p,vec2(5.2,18.4))-seconds*5.1+4.*b+7.*m;
  float fine=(1.-smoothstep(.8,3.,fwidth(w)))*(.09+.91/(1.+32.*sweep*sweep));
  vec2 ripple=vec2(.25,.97)*(.012+.04*m)*sin(w)*fine;
  float v=dot(p,vec2(-17.,31.))-seconds*6.9+7.*b+4.*m;
  ripple+=vec2(-.49,.87)*(.01+.025*b)*cos(v)*(1.-smoothstep(.8,3.,fwidth(v)))*(.09+.91/(1.+32.*sweep*sweep));
  ripple+=vec2(patchA+.55*patchB,.57*patchB-.38*patchA)*.054*resolved;
  ripple+=mix(.049,.009,roughness)*(vec2(b,m)-.5)*(1.-smoothstep(22.,120.,d));
  vec2 slope=gradient+ripple*windGain;
  float impact=0.;
  float footprint=length(fwidth(p))+.63*sweep;
  if(rain>0. && d<18. && footprint<.18){
    vec2 base=p/.72;
    for(int i=0;i<2;i++){
      vec2 q=i==0?base:slant*base+vec2(21.7,4.28);
      vec2 cell=floor(q);
      float phase=showerPhase(cell);
      float size=dropSize(cell,floor(phase));
      vec2 offset=fract(q)-strike(cell,floor(phase));
      float age=fract(phase);
      float r=length(offset);
      float wave=r-(.28+.081*size)*age;
      float crest=rain*size*(1.-smoothstep(.025,.18,footprint))*(1.-smoothstep(.08,.76,age))*exp(-1250.*wave*wave);
      impact+=crest;
      slope+=.15*crest*(i==0?offset:transpose(slant)*offset)/max(.015,r)*sin(wave*87.);
    }
  }
  vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 R=reflect(-V,N);
  float fresnel=.019+.981*pow(1.-clamp(dot(V,N),0.,1.),5.);
  float s=max(0.,dot(R,sun));
  float depth=max(0.,coastal.z);
  vec3 amber=mix(vec3(.225,.126,.079),vec3(.065,.051,.043),1.-exp(-depth*1.65));
  float cloud=noise(deckAt(point,R)*1.5);
  vec3 sky=polarLight(R)-vec3(.15,.14,.11)*cloud;
  vec3 bank=vec3(.21,.143,.09)*(.78+.36*m);
  vec3 reflected=mix(sky,bank,coastal.x);
  vec3 film=mix(amber,reflected,pow(fresnel,.68));
  float spread=1.+roughness*(.117+smoothstep(1.,2.,waveExposure));
  float glimmer=pow(s,mix(430.,150.,roughness)/spread)/spread;
  // The darker sides of small waves can occlude the sky even when the
  // broad swell faces the Sun. Partially relax their interpolated shadow.
  float unblocked=1.-coastal.x*(1.-.62*smoothstep(.06,.24,R.y));
  film+=vec3(1.,.872,.683)*(.25*pow(s,51.)+mix(.76,.38,roughness)*glimmer)*(.22+fresnel)*unblocked*(.22+.78*coastal.y);
  film*=.81+.19*smoothstep(.01,.17,depth);
  gl_FragColor=marineFilm(film+vec3(.37,.283,.192)*impact);
}`;

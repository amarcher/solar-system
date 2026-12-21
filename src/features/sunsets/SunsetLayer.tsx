import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { OrthographicCamera, Scene, DoubleSide, type ShaderMaterial } from 'three';
import { sunsetRuler } from './ruler';
import { type Sunsets } from './model';

// West-facing cylindrical panorama. A horizontal pixel always represents
// the same azimuth, even when the visitor moves through the months.
const fragmentShader = /* glsl */ `
varying vec2 v;
uniform float sun,clock,aspect,light,day;
uniform float stops[13];
uniform bool comparing;
uniform sampler2D ruler;
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
 return .52*noise(p)+.265*noise(p*2.11+5.)+.14*noise(p*4.2+1.)+.075*noise(p*8.73);
}
void main(){
 vec2 p=vec2(v.x-.5,(v.y-.435)/aspect);
 // Composite the two dates using the nearer solar disc for each ray.
 // Keep both reflections centered on the very same measured bearings.
 float x=p.x-sun;
 if(comparing){
   float dec=p.x-stops[12],jun=p.x-stops[6];
   x=abs(dec)<abs(jun)?dec:jun;
 }
 float y=p.y;
 float d=length(vec2(x,y-.004));
 float haze=exp(-max(y,0.)*6.);
 vec3 top=vec3(.055,.096,.21);
 vec3 c=mix(top,vec3(.52,.37,.53),exp(-max(y,0.)*3.6));
 c=mix(c,vec3(1.,.43,.205),haze*haze);
 c+=vec3(.47,.27,.055)*exp(-abs(x)*4.)*haze;
 vec2 air=vec2(p.x*4.+.006*clock,log(1.+max(0.,y)*10.)*10.);
 float vapor=fbm(air+fbm(air*.7)*.6);
 float wisps=smoothstep(.47,.83,vapor)*smoothstep(.005,.1,y);
 c=mix(c,mix(vec3(.97,.49,.29),vec3(.20,.18,.31),smoothstep(.4,.8,vapor+y*.65)),wisps*.68);
 c+=vec3(1.,.58,.18)*(.19*exp(-d*13.)+.47*exp(-d*51.));
 c=mix(c,vec3(1.,1.,.88),1.-smoothstep(.012,.0135,d));
 vec3 polarSea=vec3(0.);
 if(y<0.){
  float depth=-y;
  float distance=1./(.018+depth);
  vec2 water=vec2(p.x*distance*2.,distance*3.);
  float chop=fbm(water*vec2(3.,7.)+vec2(.14,-.82)*clock);
  float swell=noise(water*vec2(1.1,4.)+vec2(.1,-.43)*clock);
  float wave=chop*.72+swell*.28;
  vec3 sea=mix(vec3(.034,.068,.135),vec3(.40,.24,.305),smoothstep(.1,.84,wave)*exp(-depth*2.3));
  sea+=vec3(.49,.21,.095)*exp(-depth*30.)*(.3+wave);
  polarSea=vec3(.08,.19,.30)*(.45+wave)*exp(-depth*1.5);
  float ribbon=exp(-abs(x+depth*.075*(swell-.5))/(.016+.12*depth));
  c=sea+vec3(1.,.37,.085)*ribbon*(.23+wave*.47);
  float spec=smoothstep(.59,.73,wave+.25*ribbon-depth*.11);
  c+=vec3(1.,.81,.38)*spec*(.1+1.85*ribbon);
  c*=1.-smoothstep(.19,.83,depth)*.78;
 }
 // Distant headlands outside the measured range.
 float ridges=fbm(vec2(p.x*22.,3.32));
 float coast=min(.105,(abs(p.x)-.367)*.54)+.075*(ridges-.54);
 if(coast>0. && y<coast && y>-.009)c=mix(vec3(.13,.115,.18),vec3(.52,.27,.26),exp(-coast*15.));
 // Let the opposite shore fade into the blue twilight behind the observer.
 float east=smoothstep(.42,1.62,abs(p.x));
 c=mix(c,vec3(.045,.063,.115)+.12*exp(-abs(y)*13.),east);
 float marks=0.;
 if(!comparing) for(int i=0;i<13;i++){
   float r=length(vec2(p.x-stops[i],y-.004));
   marks=max(marks,1.-smoothstep(.003,.0046,r));
 }
 vec3 polar=y<0.?polarSea:mix(vec3(.62,.75,.88),vec3(.13,.35,.66),smoothstep(0.,.45,y))+wisps*.15;
 c=mix(polar*mix(.105,1.,day),c,light);
 c=mix(c,vec3(1.,.963,.77),marks*.76);
 if(comparing && v.x>=0. && v.x<=1. && y>.023 && y<.17925){
   vec4 guide=texture2D(ruler,vec2(v.x,(y-.023)*6.4));
   c=mix(c,guide.rgb,guide.a);
 }
 c+=(hash(gl_FragCoord.xy)-.5)*.014;
 gl_FragColor=vec4(c,1.);
}`;

export function SunsetLayer({
  view,
  room = false,
  immersive = false,
  select,
}: {
  view: Sunsets;
  room?: boolean;
  immersive?: boolean;
  select?: (month: number) => void;
}) {
  const comparing = useSyncExternalStore(view.subscribe, () => view.comparing);
  const compact = useThree((state) => room || state.size.width < 820);
  const ruler = useMemo(() => (comparing ? sunsetRuler(view, compact) : null), [view, comparing, compact]);
  useEffect(() => () => ruler?.dispose(), [ruler]);
  const scene = useMemo(() => (room ? null : new Scene()), [room]);
  const shader = useRef<ShaderMaterial>(null);
  const camera = useMemo(() => new OrthographicCamera(-1, 1, 1, -1, 0, 2), []);
  const uniforms = useMemo(
    () => ({
      sun: { value: 0 },
      clock: { value: 0 },
      aspect: { value: 2 },
      stops: { value: Array(13).fill(10) },
      span: { value: 86 },
      light: { value: 0 },
      day: { value: 0 },
      comparing: { value: false },
      ruler: { value: null },
    }),
    [],
  );
  useFrame(
    ({ gl, size }, dt) => {
      if (!shader.current) return;
      const uniforms = shader.current.uniforms;
      view.tick(dt);
      if (view.playing) uniforms.clock.value += Math.min(dt, 0.1);
      uniforms.sun.value = (view.bearing - 270) / view.span;
      uniforms.span.value = view.span;
      uniforms.stops.value = view.stops;
      uniforms.comparing.value = !!ruler;
      uniforms.ruler.value = ruler;
      uniforms.light.value = ruler ? 1 : view.light;
      const sample = view.samples.find((m, i) => typeof m === 'string' && Math.abs(i - view.month) < 1);
      uniforms.day.value = sample && sample !== 'Polar night' ? 1 : 0;
      if (!scene) return;
      uniforms.aspect.value = size.width / size.height;
      gl.setRenderTarget(null);
      gl.clear();
      gl.render(scene, camera);
    },
    room ? 0 : 10,
  );
  const surface = (
    <mesh
      name="Sunset panorama"
      frustumCulled={false}
      onPointerDown={(event) => {
        if (!room || !event.uv || !select) return;
        event.stopPropagation();
        const x = (0.5 - event.uv.x) * (immersive ? 360 / view.span : 1);
        if (Math.abs(x) > 0.4) return;
        if (Math.abs(event.uv.y - (immersive ? 0.5 : 0.435)) > (immersive ? 0.075 : 0.25)) return;
        select(view.nearest(x));
      }}
    >
      {immersive ? (
        <sphereGeometry args={[120, 128, 64, Math.PI / 2]} />
      ) : room ? (
        <cylinderGeometry args={[1.6, 1.6, 1.2, 64, 1, true, Math.PI - 0.7505, 1.501]} />
      ) : (
        <planeGeometry args={[2, 2]} />
      )}
      <shaderMaterial
        ref={shader}
        side={DoubleSide}
        toneMapped={false}
        uniforms={uniforms}
        vertexShader={`
 uniform float span;
 varying vec2 v;
 void main(){
   v=${immersive ? 'vec2(.5+(.5-uv.x)*(360./span),.435+(uv.y-.5)*(360./span))' : room ? 'vec2(1.-uv.x,uv.y)' : 'uv'};
   gl_Position=${room ? 'projectionMatrix*modelViewMatrix*vec4(position,1.)' : 'vec4(position.xy,0.,1.)'};
 }`}
        fragmentShader={fragmentShader}
      />
    </mesh>
  );
  return scene ? createPortal(surface, scene) : surface;
}

import { createPortal, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Matrix3, OrthographicCamera, Scene, Vector2, Vector3, type ShaderMaterial } from 'three';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { usePlanetTexture, useTexturePath } from '../../utils/textures';
import { earthNightMap } from '../../data/textureManifest';
import { shadowBasis, shadowGeometry, type ShadowView, type Geometry } from './shadowView';

const fragment = `
uniform sampler2D world, clouds, night, luna;
uniform bool earthView;
uniform vec2 viewport, center, planet, satellite, radii, pathAxis;
uniform float scale;
uniform mat3 moonFrame, earthFrame;
uniform vec3 sun, offset;
varying vec2 uv0;
const float R=3.667;
vec2 sphere(vec3 p){
 return vec2(.5-atan(p.z,p.x)*.1591549431,.5+asin(clamp(p.y,-1.,1.))*.318309886);
}
float stars(vec2 p){
 vec2 cell=floor(p);
 vec3 t=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
 t+=dot(t,t.yzx+33.33);
 float a=fract((t.x+t.y)*t.z);
 vec2 s=fract(p)-.12-.76*fract(t.xy*17.);
 return step(.81,a)*exp(-dot(s,s)*270.)*pow(a,18.);
}
float edge(float d,float w){
 return 1.-smoothstep(0.,w,abs(d));
}
void main(){
 vec2 p=(uv0*viewport-center)/scale;
 float px=1./scale;
 vec2 q=p-satellite;
 vec2 e=(p-planet)/R;
 float r=length(q), d=length(e);
 vec3 color=vec3(.001,.0017,.004)+vec3(.52,.68,1.)*(stars(uv0*viewport/12.)*.32+stars(uv0*viewport/22.)*.47);
 if(!earthView){
   vec2 axis=normalize(-sun.xy);
   vec2 across=vec2(-axis.y,axis.x);
   vec2 rel=p-planet;
   float x=dot(rel,axis);
   float y=dot(rel,across);
   float lengthX=14.*length(sun.xy);
   float t=x/lengthX;
   vec2 rim=mix(vec2(R),radii,clamp(t,0.,1.));
   vec3 amber=vec3(.96,.36,.11),blue=vec3(.26,.56,1.);
   // The projected shadow slice is an ellipse. The axis is foreshortened
   // but distances transverse to the axis are in physical Moon radii.
   float z=length(vec2((x-lengthX)/abs(sun.z),y));
   float gate=smoothstep(0.,.06,t)*(1.-smoothstep(.965,1.,t));
   float fill=gate*smoothstep(radii.y-.28,radii.y+.08,z);
   float a=abs(y);
   color+=fill*(blue*.028*(1.-smoothstep(rim.y-.35,rim.y,a))
               +amber*.02*(1.-smoothstep(rim.x-.3,rim.x,a)));
   color+=gate*(blue*.38*edge(a-rim.y,px*1.4)+amber*.27*edge(a-rim.x,px*1.6));
   color+=blue*(.018*(1.-smoothstep(radii.y-.1,radii.y,z))+.62*edge(z-radii.y,px*2.));
   color+=amber*(.046*(1.-smoothstep(radii.x-.1,radii.x,z))+.85*edge(z-radii.x,px*2.));
   // A short tangent, fading beyond the projected shadow boundaries.
   float track=abs(dot(q,vec2(-pathAxis.y,pathAxis.x)));
   color+=vec3(.31,.36,.51)*edge(track,px*1.3)*(1.-smoothstep(radii.y,radii.y+1.25,z));
   float halo=max(0.,d-1.);
   float light=clamp(.38+.78*dot(e,sun.xy)/max(d,.01),.04,1.);
   color+=vec3(.11,.4,.92)*light*(.85*exp(-halo*32.)+.13*exp(-halo*6.));
   if(d<1.+px/R){
     vec3 n=normalize(vec3(e,sqrt(max(0.,1.-d*d))));
     vec2 uv=sphere(earthFrame*n);
     float day=dot(n,sun);
     vec3 land=texture2D(world,uv).rgb;
     float cloud=texture2D(clouds,uv).r;
     vec3 surface=mix(land,vec3(.97),cloud*.85)*(.063+1.7*max(0.,day));
     surface+=texture2D(night,uv).r*vec3(1.5,.79,.28)*(1.-smoothstep(-.3,.05,day));
     surface+=vec3(.12,.39,.96)*pow(1.-n.z,3.)*(.13+1.2*light);
     color=mix(color,surface,1.-smoothstep(1.-px/R,1.+px/R,d));
   }
 }
 if(r<1.+px){
   vec3 n=normalize(vec3(q,sqrt(max(0.,1.-r*r))));
   float dist=length(offset+n-sun*dot(n,sun));
   float direct=smoothstep(radii.x,radii.y,dist);
   float rim=smoothstep(radii.x-1.7,radii.x+.18,dist);
   vec3 copper=mix(vec3(.21,.027,.008),vec3(.66,.17,.035),rim*rim);
   vec3 albedo=texture2D(luna,sphere(moonFrame*n)).rgb;
   // Exposure follows the brightest part of the disk. Refraction is
   // faint beside direct light, then becomes visible near totality.
   float bright=smoothstep(radii.x,radii.y,length(offset)+1.);
   float exposure=1./(.035+.965*bright);
   vec3 light=exposure*(vec3(direct)+.035*copper*(1.-direct));
   vec3 surface=albedo*(.17+1.44*pow(max(0.,dot(n,sun)),.52))*light;
   surface/=1.+.68*surface;
   color=mix(color,surface,1.-smoothstep(1.-px,1.+px,r));
 }
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}`;

export function ShadowLayer({ view }: { view: ShadowView }) {
  const { timeRef } = useAstronomy();
  const world = usePlanetTexture('earth'),
    luna = usePlanetTexture('moon');
  const clouds = useTexturePath('/textures/2k/earth_clouds.jpg'),
    night = useTexturePath(earthNightMap.variants[0].path);
  const material = useRef<ShaderMaterial>(null);
  const { stage, eye, uniforms, local } = useMemo(
    () => ({
      stage: new Scene(),
      eye: new OrthographicCamera(-1, 1, 1, -1, 0, 2),
      local: new Vector3(),
      uniforms: {
        viewport: { value: new Vector2() },
        center: { value: new Vector2() },
        scale: { value: 1 },
        earthView: { value: false },
        planet: { value: new Vector2() },
        satellite: { value: new Vector2() },
        pathAxis: { value: new Vector2() },
        sun: { value: new Vector3() },
        offset: { value: new Vector3() },
        radii: { value: new Vector2() },
        moonFrame: { value: new Matrix3() },
        earthFrame: { value: new Matrix3() },
        world: { value: null },
        luna: { value: null },
        clouds: { value: null },
        night: { value: null },
      },
    }),
    [],
  );
  const cache = useRef<{ time: number; model: Geometry }>(undefined);
  useFrame(({ gl, size: { width: w, height: h } }) => {
    const u = material.current?.uniforms;
    if (!u) return;
    const time = view.instant(timeRef.current);
    if (cache.current?.time !== time) cache.current = { time, model: shadowGeometry(time) };
    const g = cache.current.model;
    const facing = view.perspective === 'earth';
    const portrait = h > w * 1.24;
    const basis = shadowBasis(g, view, portrait);
    u.moonFrame.value.copy(g.lunar).transpose().multiply(basis);
    u.earthFrame.value.copy(g.earth).transpose().multiply(basis);
    basis.transpose();
    const sun = u.sun.value.copy(g.axis).applyMatrix3(basis);
    const off = u.offset.value.copy(g.offset).applyMatrix3(basis);
    u.radii.value.set(g.inner, g.outer);
    u.earthView.value = facing;
    u.world.value = world;
    u.luna.value = luna;
    u.clouds.value = clouds;
    u.night.value = night;
    local.copy(g.motion).projectOnPlane(g.axis).applyMatrix3(basis);
    u.pathAxis.value.set(local.x, local.y).normalize();
    local.copy(sun).multiplyScalar(7);
    const planet = u.planet.value.set(local.x, local.y);
    const satellite = u.satellite.value.set(facing ? 0 : off.x - local.x, facing ? 0 : off.y - local.y);
    const available = h - Math.min(h * 0.24, 140);
    const long = portrait ? available : w,
      short = portrait ? w : available;
    const scale = facing ? Math.min(w, available) * 0.435 : Math.min(long / 21.5, short / 15.1);
    u.scale.value = scale;
    u.viewport.value.set(w, h);
    u.center.value.set(w * 0.5, h - available * 0.5);
    for (const [body, hit, radius] of [
      [planet, view.earth, 3.667],
      [satellite, view.moon, 1],
    ] as const) {
      hit[0] = w * 0.5 + body.x * scale;
      hit[1] = available * 0.5 - body.y * scale;
      hit[2] = Math.max(24, radius * scale);
    }
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(stage, eye);
  }, 3);
  return createPortal(
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        vertexShader="varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}"
        fragmentShader={fragment}
      />
    </mesh>,
    stage,
  );
}

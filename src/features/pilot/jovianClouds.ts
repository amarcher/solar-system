import { Data3DTexture, LinearFilter, RepeatWrapping } from 'three';

// A small periodic volume, shared between the screen and XR shaders.
// Bake the low-frequency octaves once so shadow rays are cheap as well.
export function jovianField() {
  const size = 64;
  const data = new Uint8Array(size ** 3 * 4);
  let seed = 15502;
  function octave(n: number) {
    const values = new Float32Array(n * n * n);
    for (let i = 0; i < values.length; i++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      values[i] = seed / 4294967296;
    }
    const cell = (v: number) => ((v * n) / size) | 0;
    const weights = Array.from({ length: size }, (_, v) => {
      const t = (v * n) / size - cell(v);
      return t * t * (3 - 2 * t);
    });
    return (x: number, y: number, z: number) => {
      const a = cell(x),
        b = cell(y) * n,
        c = cell(z) * n * n;
      const d = (a + 1) % n,
        e = (b + n) % (n * n),
        f = (c + n * n) % (n * n * n);
      const u = weights[x],
        v = weights[y],
        w = weights[z];
      return (
        (1 - w) *
          ((1 - v) * (values[a + b + c] * (1 - u) + values[d + b + c] * u) +
            v * (values[a + e + c] * (1 - u) + values[d + e + c] * u)) +
        w *
          ((1 - v) * (values[a + b + f] * (1 - u) + values[d + b + f] * u) +
            v * (values[a + e + f] * (1 - u) + values[d + e + f] * u))
      );
    };
  }
  const broad = octave(5),
    billow = octave(10),
    curl = octave(20),
    fine = octave(40);
  let i = 0;
  for (let z = 0; z < size; z++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const a = broad(x, y, z),
          b = billow(x, y, z),
          c = curl(x, y, z),
          d = fine(x, y, z);
        data[i++] = 255 * (0.53 * a + 0.27 * b + 0.14 * c + 0.06 * d);
        data[i++] = 255 * (0.68 * b + 0.22 * c + 0.1 * d);
        data[i++] = 255 * (0.7 * c + 0.3 * d);
        data[i++] = 255 * a;
      }
  const field = new Data3DTexture(data, size, size, size);
  field.magFilter = field.minFilter = LinearFilter;
  field.wrapS = field.wrapT = field.wrapR = RepeatWrapping;
  field.needsUpdate = true;
  return field;
}

// Illustrative convective towers, inspired by Juno's high flying clouds.
// The units exaggerate vertical relief. They are not surveyed altitudes.
export const jovianClouds = `
uniform highp sampler3D field;
uniform vec3 eye, sun;
uniform vec4 storm;
uniform float seconds, opacity;
varying vec3 point;
#ifdef TRACKED
uniform mat3 skyFrame;
varying vec3 offset;
#endif
vec4 fieldAt(vec3 p) {
  return texture(field, p / 12.);
}
float mass(vec3 p, float z, float detail) {
  vec3 radial = normalize(p);
  vec3 q = radial*100.;
  vec4 bank = fieldAt(q + vec3(0.,q.y*.8,0.));
  // Wind shears the rising tops, while their bases stay rooted in the belt.
  q.xz+=vec2(.35,-.12)*smoothstep(.55,2.1,z);
  q.y+=.22*sin(q.x*1.7+q.z*.8+seconds*.05)*smoothstep(.5,2.,z);
  float tower = smoothstep(.54,.83,bank.r*.65+bank.a*.35);
  float top = .27+.61*bank.g + tower*1.79;
  q += radial*(z*.73) + vec3(.28,-.39,.32)*(z-.7);
  vec4 fold = fieldAt(q*2.58 + 2.32*bank.rgb);
  float plume = top-z + 1.49*(fold.r-.5) + .48*(fold.g-.5);
  float blur=1.-detail;
  if(detail > .01 && abs(plume)<.65) {
    vec4 tuft = fieldAt(q*7.5+2.3*fold.rgb);
    plume += detail*(.72*(tuft.r-.5)+.29*(tuft.b-.5));
  }
  return smoothstep(-.15-.21*blur,.18+.26*blur,plume);
}
void main(){
  #ifdef TRACKED
  vec3 origin = eye + skyFrame*offset*.000055;
  vec3 ray = skyFrame*normalize(point-offset);
  #else
  vec3 origin = eye;
  vec3 ray = normalize(point-origin);
  #endif
  vec3 vertical = normalize(origin);
  float h=dot(ray,vertical), solar=dot(sun,vertical);
  float day=smoothstep(-.19,.26,solar);
  float dusk=exp(-abs(solar)*6.);
  float mu=max(0.,dot(ray,sun));
  float forwardGlow=pow(mu,8.);
  vec3 light=vec3(1.,.88,.70)*day + vec3(1.,.39,.12)*dusk;
  vec3 sky=mix(vec3(.009,.013,.036),vec3(.084,.112,.185),day);
  vec3 horizon=mix(vec3(.048,.053,.11),vec3(.64,.36,.19),day);
  horizon+=light*(.32*dusk+.18*forwardGlow);
  sky=mix(sky,horizon,exp(-max(h,0.)*5.));
  sky+=light*(.16*forwardGlow+.81*pow(mu,170.));
  // Use one advected spherical coordinate system for light and sight lines.
  float angle=seconds*.00077;
  mat3 wind=mat3(cos(angle),0.,sin(angle), 0.,1.,0., -sin(angle),0.,cos(angle));
  vec3 start=wind*origin*100.;
  vec3 dir=wind*ray, beam=wind*sun;
  float base=length(start)-100.;
  float skyAlpha=mix(.86,1.,day)*exp(-max(0.,h)*2.9);
  vec3 color=vec3(0.);
  float through=1.;
  float reach=min(13., (base+.2)/max(.001,-h));
  float nearT=max(0.,(base-3.4)/max(.001,-h));
  #ifdef TRACKED
  const int samples=31;
  #else
  const int samples=48;
  #endif
  // Subpixel sample offsets stay fixed when paused. Finer steps near
  // the viewer keep dense updrafts from exposing discrete slices.
  vec3 key=fract(vec3(gl_FragCoord.xyx)*.1031);
  key+=dot(key,key.yzx+33.33);
  float jitter=fract((key.x+key.y)*key.z);
  for(int i=0;i<samples;i++){
    float u=(float(i)+.12+.76*jitter)/float(samples);
    float t=mix(nearT,reach,u*(.23+.77*u));
    float ds=(reach-nearT)*(.23+1.54*u)/float(samples);
    if(ds<=0.)break;
    vec3 p=start+dir*t;
    float z=length(p)-100.;
    if(z>3.4 && h>=0.)break;
    if(z>3.4)continue;
    float density=mass(p,z,1.-smoothstep(.094,.48,ds));
    if(density<.001)continue;
    vec3 a=p+beam*.19, b=p+beam*.65, c=p+beam*1.53;
    float shadow=.85*mass(a,length(a)-100.,.35)+1.15*mass(b,length(b)-100.,0.);
    #ifndef TRACKED
    shadow+=1.27*mass(c,length(c)-100.,0.);
    #endif
    float direct=exp(-shadow*1.79);
    float high=smoothstep(.24,1.96,z);
    vec3 ambient=mix(vec3(.085,.042,.026),vec3(.145,.166,.226),high);
    vec3 pigment=mix(vec3(.35,.108,.036),vec3(1.,.93,.84),smoothstep(.24,1.58,z+.49*(fieldAt(p*.48).g-.5)));
    vec3 radiance=pigment*(ambient*(.1+.96*day)+light*(.032+direct*(1.18+.65*forwardGlow)));
    // Illustrative cool fill keeps the silhouette legible on the night side.
    radiance+=(1.-day)*vec3(.042,.053,.095)*(.14+.75*high);
    if(t<4.5 && density<.96){
      vec4 edge=fieldAt(p*6.);
      float lace=fieldAt(p*15.+2.6*edge.rgb).b;
      float fringe=(.85*(edge.g-.5)+.5*(lace-.5))*(1.-smoothstep(1.,4.5,t));
      radiance*=1.+fringe;
    }
    // Diffuse emission inside the deck, integrated with the same
    // density and extinction as sunlight. Clear sky stays untouched.
    if(storm.w>0.) {
      vec3 delta=p-storm.xyz;
      float d2=dot(delta,delta);
      float halo=1./(1.+d2*1.15);
      float core=halo*halo;
      // Broad, cooler scattered light surrounds a small pale core.
      vec3 glow=vec3(.18,.53,1.32)*halo+vec3(.45,1.,.95)*core*3.3;
      glow+=vec3(1.,.92,1.)*core*core*6.;
      float scatter=1.-smoothstep(3.,21.,d2);
      radiance+=glow*storm.w*scatter*(.68+.91*day)*smoothstep(.09,.89,t);
    }
    radiance=mix(horizon,radiance,exp(-.078*t));
    float absorb=1.-exp(-density*ds*3.9);
    color+=through*absorb*radiance;
    through*=1.-absorb;
    if(through<.008)break;
  }
  float alpha=1.-through*(1.-skyAlpha);
  #ifdef TRACKED
  skyAlpha=1.;
  alpha=through; // XR stores cloud transmittance for the full-resolution sky.
  sky+=vec3(2.8,2.2,1.6)*smoothstep(.99987,.99995,mu);
  #endif
  vec3 linear=color+through*sky*skyAlpha;
  #ifndef TRACKED
  linear/=max(alpha,.001);
  #endif
  gl_FragColor=vec4(linear/(.86+.68*max(linear.r,max(linear.g,linear.b))),alpha*opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, DataTexture, LinearFilter, RepeatWrapping, Vector3, type Group } from 'three';
import { bearings, loadSkyCoast, skyCoast } from '../../astronomy/skyCoast';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { celestialVertex } from './celestialShaders';

// View-aligned sky dome. Keep the upper edge at or below the geometric
// horizon. Low finder targets must remain visible at every observing site.
const fragment = `
  varying vec3 vDirection;
  uniform sampler2D shores;
  uniform float day, offset;
  uniform vec3 sun;
  float hash(vec2 p) {
    vec3 v = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    v += dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float ridge(vec2 p) {
    return .52*noise(p)+.27*noise(2.3*p)+.14*noise(5.7*p)+.07*noise(14.*p);
  }
  void main(){
    vec3 d=normalize(vDirection);
    vec2 compass=d.xz/max(.0001,length(d.xz));
    float angle=atan(d.x,-d.z);
    vec4 coast=texture2D(shores,vec2(angle/6.2831853+.5/${bearings}.,.5));
    vec2 terrain=compass*5.+offset;
    float h=d.y;
    float aa=max(.0005,fwidth(h));
    float facing=max(0.,dot(compass,sun.xz)/max(.001,length(sun.xz)));
    float dusk=smoothstep(-.24,-.055,sun.y)*(1.-smoothstep(.025,.28,sun.y));
    float glow=dusk*(.06+.44*pow(facing,4.)+.5*pow(facing,26.));
    vec3 veil=mix(vec3(.016,.032,.078),vec3(.65,.78,.92),day);
    veil=mix(veil,vec3(1.,.52,.24),glow*.87);
    float band=exp(-max(0.,h)*6.);
    float glare=pow(max(0.,dot(d,sun)),48.);
    vec3 air=veil+vec3(1.,.62,.24)*(.33*glow*band+glare*.46*day);
    float opacity=min(.94,band*(.52+.32*day+.24*glow)+.31*glare*day);
    vec2 water=d.xz/max(.017,-h);
    vec2 q=water*vec2(7.,21.);
    float footprint=length(fwidth(q));
    if(h>aa){
      gl_FragColor=vec4(air,opacity);
      #include <colorspace_fragment>
      return;
    }

    // Ray intersection with an illustrative water plane. Filter the
    // shrinking ripples near the horizon instead of sampling subpixels.
    float resolved=smoothstep(.018,.078,-h);
    float detail=(1.-smoothstep(.24,2.4,footprint))*resolved;
    float wave=(noise(q)-.5)*detail;
    float swell=(noise(q*.19)-.5)*resolved*(1.-smoothstep(.8,5.,footprint));
    float slope=.043*wave+.035*swell;
    float fresnel=pow(clamp(1.+h+slope,0.,1.),5.);
    vec3 sea=mix(vec3(.008,.023,.047),vec3(.052,.19,.245),day);
    sea=mix(sea,veil,.74*fresnel);
    float sparkle=pow(max(0.,dot(reflect(d,normalize(vec3(.62*slope,1.,slope))),sun)),310.);
    sea+=vec3(1.,.8,.52)*day*sparkle*.92;
    sea+=vec3(1.,.46,.16)*glow*pow(facing,64.)*fresnel*(.3+wave+.7*swell);
    sea*=1.+.29*wave+.34*swell;

    // Three overlapping silhouettes. Bearings and water exposure come
    // from geography. Individual mountains and their heights are invented.
    float onLand=step(.5,coast.a);
    float relief=(255.*coast.a-128.*onLand)/127.;
    float scale=.12+1.15*relief;
    float back=max(coast.b,coast.g*.8);
    float farLine=-.001-.048*scale*(1.-ridge(terrain))*back;
    float midLine=-.008-.088*scale*(1.-ridge(terrain*1.5+17.));
    float nearLine=-.034-.18*scale*(1.-ridge(terrain*2.8-9.));
    float farMask=smoothstep(.08,.65,back)*(1.-smoothstep(farLine-aa,farLine+aa,h));
    float midMask=smoothstep(.08,.64,max(coast.g,coast.r))*(1.-smoothstep(midLine-aa,midLine+aa,h));
    float nearMask=smoothstep(.26,.85,coast.r)*(1.-smoothstep(nearLine-aa,nearLine+aa,h));
    vec3 shade=mix(vec3(.003,.007,.016),vec3(.059,.115,.128),day);
    float slopeNoise=ridge(terrain*4.+vec2(6.,-9.)*h);
    float sunward=dot(compass,sun.xz);
    float fold=noise(terrain*24.+vec2(h*49.,h*22.)+slopeNoise*3.);
    float patchLight=.52+.68*slopeNoise+.19*fold-.15*sunward;
    shade*=patchLight;
    vec3 hill=mix(shade,veil,.33+.085*smoothstep(-.18,0.,h));
    vec3 land=mix(sea,hill,farMask);
    land=mix(land,mix(shade,veil,.17),midMask);
    land=mix(land,shade*(.65+.53*smoothstep(nearLine-.11,nearLine,h)),nearMask);
    land=mix(land,veil,.21*exp(14.*h)*max(farMask,midMask));
    // Limit the foreground to the mapped side of a coast.
    float foot=onLand*(1.-smoothstep(-.42,-.19,h));
    land=mix(land,shade*.43,foot);
    float ground=1.-smoothstep(-aa,aa,h);
    gl_FragColor=vec4(mix(air,land,ground),mix(opacity,1.,ground));
    #include <colorspace_fragment>
  }
`;

export function EarthHorizon({
  daylight,
  sun,
}: {
  daylight: RefObject<number>;
  sun: RefObject<Group | null>;
}) {
  const { observer } = useAstronomy();
  const [index, setIndex] = useState<Awaited<ReturnType<typeof loadSkyCoast>>>();
  useEffect(() => {
    let current = true;
    loadSkyCoast()
      .then((map) => {
        if (current) setIndex(map);
      })
      .catch(() => {
        /* keep the illustrative inland fallback until next visit */
      });
    return () => {
      current = false;
    };
  }, []);
  const texture = useMemo(() => {
    // Inland fallback during loading and when offline.
    const data = new Uint8Array(bearings * 4).fill(255);
    for (let i = 3; i < data.length; i += 4) data[i] = 161;
    const map = new DataTexture(data, bearings, 1);
    map.wrapS = RepeatWrapping;
    map.minFilter = map.magFilter = LinearFilter;
    map.needsUpdate = true;
    return map;
  }, []);
  const uniforms = useMemo(
    () => ({
      shores: { value: texture },
      sun: { value: new Vector3() },
      day: { value: 0 },
      offset: { value: 0 },
    }),
    [texture],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  const material = useRef<import('three').ShaderMaterial>(null);
  // Keep the sampler and uniform identities stable across observer edits.
  // Three caches the bound uniforms of this already compiled program.
  useEffect(() => {
    if (!index || !material.current) return;
    const map: DataTexture = material.current.uniforms.shores.value;
    map.image.data!.set(skyCoast(index, observer));
    map.needsUpdate = true;
  }, [index, observer]);
  useFrame(() => {
    if (!material.current || !sun.current) return;
    const u = material.current.uniforms;
    u.sun.value.copy(sun.current.position).normalize();
    u.day.value = daylight.current;
    u.offset.value = observer.latitude * 0.19 + Math.sin((observer.longitude * Math.PI) / 180) * 8;
  });
  return (
    <mesh frustumCulled={false} renderOrder={10}>
      <sphereGeometry args={[180, 48, 24]} />
      <shaderMaterial
        ref={material}
        vertexShader={celestialVertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        side={BackSide}
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

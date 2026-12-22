import { useEffect, useMemo } from 'react';
import { DataTexture, LinearFilter, RedFormat, RepeatWrapping } from 'three';

// A single 64 KiB tile shared by all the octaves. Sample the same field in
// both eyes and keep it fixed across visits without downloading a skybox.
export function useMarsWeather(enabled = true) {
  const tile = useMemo(() => {
    if (!enabled) return null;
    let seed = 1729;
    const data = new Uint8Array(256 * 256);
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = seed >>> 24;
    }
    const field = new DataTexture(data, 256, 256, RedFormat);
    field.magFilter = field.minFilter = LinearFilter;
    field.wrapS = field.wrapT = RepeatWrapping;
    field.needsUpdate = true;
    return field;
  }, [enabled]);
  useEffect(() => () => tile?.dispose(), [tile]);
  return tile;
}

// Illustrated Martian morning. Use linear light in the pilot renderer.
// Keep directions and cloud coordinates in the landscape frame, so the
// stereo eyes, panning and flying all see the same sky.
export const marsSkySource =
  'https://science.nasa.gov/solar-system/planets/mars/what-does-a-sunrise-sunset-look-like-on-mars/';

export const marsSky = `
uniform sampler2D weatherField;
float dustNoise(vec2 p){
 vec2 f=fract(p);
 return texture2D(weatherField,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
}
float wisps(vec2 p){
 // Stretch the field along a prevailing wind. Fade subpixel octaves
 // before the streaks reach the horizon.
 p=mat2(.8,.6,-.6,.8)*p;
 float bend=dustNoise(.46*p);
 p.y+=bend*.86+.16*dustNoise(p*2.)+.034*dustNoise(p*6.);
 vec2 q=p*vec2(1.43,6.7);
 float pixel=max(length(dFdx(q)),length(dFdy(q)));
 float detail=.22*(dustNoise(p*3.2)-.5);
 float gain=.52;
 for(int i=0;i<5;i++){
   detail+=(dustNoise(q)-.5)*gain*(1.-smoothstep(.32,1.2,pixel));
   q=mat2(1.97,.27,-.27,1.97)*q+4.3;
   gain*=.56;
   pixel*=2.;
 }
 return smoothstep(.31,.84,bend)*smoothstep(-.18,.36,detail);
}
vec3 martianSky(vec3 d, float h, vec3 sun, float incidence, vec2 cloudPoint){
 float angle=length(d-sun);
 float low=1.-smoothstep(.0,.65,incidence);
 float horizon=exp(-max(h,0.)*4.8);
 vec3 air=mix(vec3(.20,.115,.093),vec3(.95,.52,.32),horizon);
 float blue=exp(-angle*angle*10.)*(.44+.56*low);
 air=mix(air,vec3(.48,.61,.86),blue);
 float cloud=wisps(cloudPoint)*smoothstep(.015,.23,h);
 float light=exp(-angle*angle*3.3);
 air+=cloud*mix(vec3(.38,.32,.27),vec3(.78,.77,.81),light);
 float halo=.23*exp(-angle*13.)+.72*exp(-angle*90.);
 // Keep the small solar disk readable at headset resolution.
 float aa=max(.0002,.6*fwidth(angle));
 float disk=1.-smoothstep(.0048-aa,.0048+aa,angle);
 return air+vec3(1.,.93,.84)*(halo+disk*3.)*smoothstep(-.045,.01,incidence);
}
`;

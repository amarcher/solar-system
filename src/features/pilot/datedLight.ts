import { DataTexture, LinearFilter, RGFormat } from 'three';
function texture(bytes: Uint8Array, w: number, h: number) {
  const t = new DataTexture(bytes, w, h, RGFormat);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}
let pending: Promise<void> | undefined;
export let heights: { rim: DataTexture; floor: DataTexture } | undefined;
export function loadHeights() {
  return (pending ??= fetch('/terrain/tycho-light.bin')
    .then(async (response) => {
      if (!response.ok || !response.body) throw Error('Height maps unavailable');
      const data = new Uint8Array(
        await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
      );
      const split = 1024 * 1024 * 2;
      if (data.length !== split + 1024 * 1792 * 2) throw Error('Incomplete height maps');
      heights = {
        rim: texture(data.subarray(0, split), 1024, 1024),
        floor: texture(data.subarray(split), 1024, 1792),
      };
    })
    .catch((error) => {
      pending = undefined;
      throw error;
    }));
}

// Trace along the actual solar azimuth in the same tangent plane as the
// height maps. Increase spacing with distance and soften over the solar disk.
export const datedShadow = `
 uniform vec3 localSun;
 uniform float solarRadius;
 uniform float eclipseLight;
 float readHeight(sampler2D heights,vec2 uv){
   return dot(textureLod(heights,uv,0.).rg,vec2(256.,1.)*63.75)-10000.;
 }
 float datedVisibility(vec2 xy){
   vec3 s=vec3(dot(localSun,craterEast),-dot(localSun,craterNorth),dot(localSun,craterUp));
   if(s.z < -.05) return 0.;
   vec2 ray=normalize(s.xy);
   float slope=s.z/max(.001,length(s.xy));
   vec2 uv=xy/131072.+.5;
   vec2 nearUV=((xy+vec2(8000.,2600.))/8.+.5)/vec2(1024.,1792.);
   bool nearFloor=all(greaterThan(nearUV,vec2(0.)))&&all(lessThan(nearUV,vec2(1.)));
   float base=nearFloor?readHeight(floorMap,nearUV):readHeight(rimMap,uv);
   float horizon=-1.;
   if(nearFloor){
     float d=9.;
     for(int i=0;i<30;i++){
       vec2 t=nearUV+ray*d/vec2(8192.,14336.);
       if(any(greaterThan(t,vec2(1.)))||any(lessThan(t,vec2(0.)))) break;
       horizon=max(horizon,(readHeight(floorMap,t)-base-1.)/d);
       d*=1.25;
     }
   }
   if(slope<1.){
     float d=nearFloor?550.:135.;
     for(int i=0;i<52;i++){
       vec2 t=uv+ray*d/131072.;
       if(any(greaterThan(t,vec2(1.)))||any(lessThan(t,vec2(0.)))) break;
       horizon=max(horizon,(readHeight(rimMap,t)-base-5.)/d);
       d*=1.14;
     }
   }
   float width=solarRadius*(1.+slope*slope);
   return eclipseLight*smoothstep(-width,width,slope-horizon);
 }
`;

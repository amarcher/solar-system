import { useEffect, useState } from 'react';
import { DataTexture, RedFormat, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three';

const cols = 1800,
  rows = 900;
let cached: Promise<Uint8Array<ArrayBuffer>> | undefined;
function loadWater() {
  return (cached ??= fetch('/data/earth-water-v1.bin')
    .then(async (response) => {
      if (!response.ok || !response.body) throw Error('Water coverage unavailable');
      const bytes = response.body.pipeThrough(new DecompressionStream('gzip'));
      const pixels = new Uint8Array(await new Response(bytes).arrayBuffer());
      if (pixels.length !== cols * rows) throw Error('Invalid water coverage');
      return pixels;
    })
    .catch((error) => {
      cached = undefined;
      throw error;
    }));
}

// Downsampled from Sky's global coastline index by build-earth-water.mjs.
// Only the focused Earth or a launch needs this single-channel mask.
export function useEarthWater(active = true) {
  const [mask, setMask] = useState<DataTexture | null>(null);
  useEffect(() => {
    if (!active || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
      return;
    let cancelled = false;
    let map: DataTexture | undefined;
    loadWater()
      .then((pixels) => {
        if (cancelled) return;
        map = new DataTexture(pixels, cols, rows, RedFormat);
        map.wrapS = RepeatWrapping;
        map.generateMipmaps = true;
        map.minFilter = LinearMipmapLinearFilter;
        map.magFilter = LinearFilter;
        map.needsUpdate = true;
        setMask(map);
      })
      .catch(() => {
        /* The base globe works without coast data. */
      });
    return () => {
      cancelled = true;
      map?.dispose();
      setMask(null);
    };
  }, [active]);
  return mask;
}

export const earthWaterGLSL = `
uniform sampler2D waterMask;
uniform float waterReady;

vec3 globeSample(sampler2D layer,vec3 n,float shift){
  vec2 uv=vec2(.5+atan(n.y,n.x)*.159154943+shift,.5+asin(clamp(n.z,-1.,1.))*.318309886);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=floor(dx.x+.5);
  dy.x-=floor(dy.x+.5);
  return textureGrad(layer,vec2(fract(uv.x),uv.y),dx,dy).rgb;
}

// From the surface, intersect a ray toward the Sun with the cloud shell.
// The weather layer rotates independently of the ground on the globe.
float cloudShade(sampler2D weatherLayer, vec3 n,vec3 sun,float height,float shift){
  float mu=max(0.,dot(n,sun));
  float distanceToCloud=sqrt(mu*mu+height*(2.+height))-mu;
  vec3 spot=normalize(n+sun*distanceToCloud);
  float cover=sqrt(max(0.,globeSample(weatherLayer,spot,shift).r));
  return cover*smoothstep(.0,.17,mu);
}

// A narrow direct reflection surrounded by light from rougher water.
// Suppress the highlight on ice and on mixed coastal pixels.
vec3 seaLight(vec3 n,vec3 sun,vec3 view,vec3 geographic,float water,float albedo){
  float incidence=dot(n,sun);
  float alignment=max(0.,dot(reflect(-sun,n),view));
  // Keep broad wind streaks fixed in geographic coordinates. Suppress
  // subpixel variation as the globe recedes or the water turns edge on.
  float span=length(fwidth(geographic));
  vec3 patchCoord=geographic*113.;
  float folds=sin(dot(patchCoord,vec3(.31,.52,1.))+2.*sin(patchCoord.x*.47+patchCoord.z*.64));
  float textureWeight=1.-smoothstep(.004,.023,span);
  float roughness=1.+.41*folds*textureWeight;
  float glitter=.49*roughness*pow(alignment,164.*roughness)+.18*pow(alignment,29.);
  float clear=waterReady*smoothstep(.62,1.,water)*(1.-smoothstep(.14,.45,albedo));
  float low=1.-smoothstep(.04,.46,incidence);
  vec3 tint=mix(vec3(1.,.91,.74),vec3(1.,.49,.16),low);
  return tint*glitter*clear*smoothstep(.01,.12,incidence)*(1.+low);
}
`;

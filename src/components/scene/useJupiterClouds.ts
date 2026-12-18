import { opalShift, type StormGuide } from '../../features/pilot/stormGuide';
import { redSpot } from '../../features/pilot/opal';
import { useMemo, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { type Mesh, type SphereGeometry, type MeshStandardMaterial, type Texture } from 'three';
import { jupiterCloudMap } from '../../data/textureManifest';
import { useTexturePath } from '../../utils/textures';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { LocalLight } from '../../features/pilot/localLight';

// Use the Hubble mosaic as albedo before lighting. The same moving moon
// shadows then fall on the photographic belts and the illustrated poles.
// Sub-map texture for close passes. Keep the longitudinal period
// integral on every octave and pin the folds to the Hubble map.
const wisps = `
float beltNoise(vec2 p, float period) {
  vec2 b=floor(p), t=fract(p);
  t=t*t*(3.-2.*t);
  vec4 key=mod(b.x+vec4(0.,1.,0.,1.),period)+
           379.*mod(b.y+vec4(0.,0.,1.,1.),251.);
  vec4 h=fract(key*.1031);
  h*=h+33.33;
  h=fract(h*(h+h));
  vec2 rows=mix(h.xz,h.yw,t.x);
  return mix(rows.x,rows.y,t.y)-.5;
}
`;

const clouds = `
#include <map_fragment>
#ifdef USE_MAP
  // Align the Great Red Spot with the existing illustrative rotation.
  // Repeat wrapping avoids a derivative discontinuity at the shifted seam.
  vec2 uvJ = vMapUv - vec2(${opalShift}, 0.);
  vec3 belts = texture2D(opalClouds, uvJ, -.20).rgb;
  // At telescope scale both biased texture reads can hit mip zero.
  // Compare against fixed widths in the source image so the actual
  // plumes and vortices still have local contrast under magnification.
  float footprint = length(fwidth(vMapUv) * vec2(3600.,1800.));
  float closeUp = 1. - smoothstep(1., 5., footprint);
  vec3 broad = texture2D(opalClouds, uvJ, 2.35).rgb;
  vec3 highPass = belts - broad;
  vec3 broadCloud = broad;
  if (closeUp > 0.) {
    vec3 middle = textureLod(opalClouds, uvJ, 2.4).rgb;
    vec3 low = textureLod(opalClouds, uvJ, 4.3).rgb;
    broadCloud = mix(middle, low, .27);
    highPass = mix(highPass, 1.65*(belts-middle)+.61*(middle-low), closeUp);
  }
  float contrast = .7 * (1. - smoothstep(5., 16., footprint));
  belts += contrast * clamp(highPass, -.12, .12);
  // Illustrative filaments follow the measured changes of brightness
  // through the belts. Never add a new storm or animate the photograph.
  float fine = 1. - smoothstep(.75, 2.6, footprint);
  if(fine > 0.) {
    vec2 p=uvJ*vec2(180.,90.);
    float curve=dot(broadCloud,vec3(.213,.715,.072));
    vec2 curl=vec2(beltNoise(p,180.),beltNoise(p+17.7,180.));
    vec2 stream=p+vec2(.82,3.6)*curve+.68*curl;
    float eddy=beltNoise(stream*2.,360.);
    stream+=vec2(.24,.42)*eddy;
    float fold=beltNoise(stream*vec2(1.,3.),180.);
    float fringe=beltNoise((stream+.13*fold)*vec2(2.,7.),360.);
    float dust=beltNoise((stream+.09*fringe)*vec2(4.,14.),720.);
    float streak=beltNoise((stream+.14*fringe+.07*dust)*vec2(5.,26.),900.);
    float micro=1.-smoothstep(.32,1.25,footprint);
    float veil=.64*fold+.61*fringe+.52*dust;
    float ribbon=1.-smoothstep(.012,.14+.13*footprint,abs(veil+.13*streak));
    belts*=1.+fine*(.28*veil+micro*(.14*streak+.12*(ribbon-.22)));
  }
  float pole = abs(vMapUv.y - .5) * 180.;
  float coverage = 1. - smoothstep(67., 78., pole);
  vec3 layer = mix(belts, vec3(dot(belts, vec3(.213,.715,.072))), .18);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * max(layer, vec3(0.)) * .98, coverage * opalMix);
#endif
`;

// Trace the storm in source UVs on the opaque globe. Depth testing also
// hides the line behind foreground terrain and passing moons.
const outline = `
#ifdef USE_MAP
  vec2 stormUV = (uvJ - vec2(${redSpot.x}, ${1 - redSpot.y})) * vec2(3600.,1800.);
  float stormRadius = length(stormUV / vec2(92., 65.));
  float aaStorm = max(.008, fwidth(stormRadius));
  float ring = 1.-smoothstep(.035, .035+1.45*aaStorm, abs(stormRadius-1.));
  outgoingLight = mix(outgoingLight, vec3(1.5,.82,.2), ring * stormCue * opalMix);
#endif
`;

export function useJupiterClouds(
  active: boolean,
  body: RefObject<Mesh | null>,
  guide?: StormGuide,
  light?: LocalLight,
) {
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const texture = useTexturePath(active && !saveData ? jupiterCloudMap.variants[0].path : '');
  const reduced = useReducedMotion();
  const layer = useMemo(
    () => ({
      opalClouds: { value: null as Texture | null },
      opalMix: { value: 0 },
      stormCue: { value: 0 },
    }),
    [],
  );
  useFrame(({ camera, gl }, dt) => {
    const eye = gl.xr.isPresenting ? gl.xr.getCamera() : camera;
    const cue =
      guide && body.current
        ? guide.frame(body.current as Mesh<SphereGeometry>, eye, !!texture && layer.opalMix.value === 1)
        : 0;
    if (layer.stormCue.value !== cue) Object.assign(layer.stormCue, { value: cue });
    if (layer.opalClouds.value === texture && layer.opalMix.value === Number(!!texture)) return;
    Object.assign(layer.opalClouds, { value: texture });
    const value = !texture ? 0 : reduced ? 1 : Math.min(1, layer.opalMix.value + dt / 0.55);
    Object.assign(layer.opalMix, { value });
  });
  return useMemo(() => {
    const base = light?.planet;
    if (!active || saveData) return base;
    return {
      customProgramCacheKey: () => (base?.customProgramCacheKey() ?? 'chart') + '-opal',
      onBeforeCompile(shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0]) {
        base?.onBeforeCompile(shader);
        Object.assign(shader.uniforms, layer);
        shader.fragmentShader =
          'uniform sampler2D opalClouds;\n uniform float opalMix, stormCue;\n' +
          wisps +
          shader.fragmentShader.replace('#include <map_fragment>', clouds).replace(
            '#include <opaque_fragment>',
            `float facingJ = clamp(dot(normal, normalize(vViewPosition)),0.,1.);
             outgoingLight *= mix(1., .56 + .48 * sqrt(facingJ), opalMix);
             ${outline}
             #include <opaque_fragment>`,
          );
      },
    };
  }, [active, saveData, layer, light]);
}

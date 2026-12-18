import type { MeshStandardMaterial } from 'three';

type Patch = {
  customProgramCacheKey: () => string;
  onBeforeCompile: (shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0]) => void;
};

// The USGS 1435 m color mosaic has an abrupt transition to monochrome
// above the bright rayed crater at (348,155) in the 1024 px variant.
// Restore approximate neighboring exposure and tint only within that join.
// Keep the high-frequency detail, including the darker terrain in the
// grayscale strip. Coordinates below use the top-left map origin.
const balance = `
#ifdef USE_MAP
  vec2 p = vec2(vMapUv.x, 1.0-vMapUv.y) * vec2(1024.,512.);
  float weight = smoothstep(42.,66.,p.y) * (1.-smoothstep(134.,151.,p.y))
    * smoothstep(268.,315.,p.x) * (1.-smoothstep(423.,497.,p.x));
  // The map can be much smaller than one pixel in system view.
  float footprint = max(length(dFdx(p)),length(dFdy(p)));
  weight *= 1.-smoothstep(2.,8.,footprint);
  vec3 gain = vec3(1.);
  if (weight > 0.) {
    float level = log2(float(textureSize(map,0).x)/1024.);
    float lod = max(.5,log2(max(1.,footprint)));
    vec3 ink = mix(sampledDiffuseColor.rgb, textureLod(map, vMapUv, level+lod).rgb,.6);
    float neutral = 1.-smoothstep(.002,.028,abs(ink.r-ink.b));
    float broad = textureLod(map, vMapUv, level+2.7).g;
    // Balance broad illumination without smoothing crater-scale contrast.
    float lift = clamp(.161 / max(broad,.06), 1., 1.65);
    gain = mix(gain, vec3(1.073,1.,.896)*lift, weight*neutral);
  }
  diffuseColor.rgb *= gain;
#endif`;

// The display fill uses the same source texture. Apply the same gain
// on both sides of the terminator and in eclipse.
export function ganymedeBalance(base?: Patch): Patch {
  return {
    customProgramCacheKey: () => (base?.customProgramCacheKey() ?? 'standard') + '-ganymede',
    onBeforeCompile(shader) {
      base?.onBeforeCompile(shader);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + balance)
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          #if defined(USE_MAP) && defined(USE_EMISSIVEMAP)
            totalEmissiveRadiance *= gain;
          #endif`,
        );
    },
  };
}

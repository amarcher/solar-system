import { Data3DTexture, LinearFilter, RepeatWrapping } from 'three';

// Four periodic fields sampled together. One 128 KiB allocation per visit,
// shared between both eyes, all streamed tiles and both detail levels.
export function iceVolume() {
  const size = 32;
  const data = new Uint8Array(size ** 3 * 4);
  let seed = 13;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const texture = new Data3DTexture(data, size, size, size);
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const iceSampler = `
 #define HEADSET_ICE
 uniform highp sampler3D iceField;
 vec4 packedIce(vec3 p) { return texture(iceField,(p+.5)/32.); }
 float crystals(vec3 p) { return packedIce(p).x-.5; }
`;

// A plate belongs to the strongest channel. Cracks appear where the top
// two tie. Use the same body-fixed coordinates as the desktop shader so
// there is no tile seam, projection axis switch or screen-space swimming.
export const iceEdges = `
 vec3 slab=q*.086;
 vec4 bed=packedIce(slab*1.81)-.5;
 float bend=bed.x;
 vec4 fields=packedIce(slab*vec3(.78,1.23,.9)+bed.yzw*.36);
 vec2 high=max(fields.xy,fields.zw), low=min(fields.xy,fields.zw);
 float edge=2.3*(max(high.x,high.y)-max(min(high.x,high.y),max(low.x,low.y)));
 float detail=1.-smoothstep(.75,4.,footprint);
 float blur=footprint*.086;
 float split=(1.-smoothstep(.0,.037+blur,edge))*(.037/(.037+blur))*detail*smoothstep(-.36,.28,bend);
 float plates=bed.z*(1.-smoothstep(3.,15.,footprint));
`;

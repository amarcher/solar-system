import { DataTexture, RedFormat, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three';

export function grainMap() {
  const data = new Uint8Array(512 * 512);
  let seed = 71;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const map = new DataTexture(data, 512, 512, RedFormat);
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.needsUpdate = true;
  return map;
}

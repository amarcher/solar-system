import { useFrame } from '@react-three/fiber';
import { lmc, lmcTiles } from './lmc';
import { useEffect, useMemo } from 'react';
import { SRGBColorSpace, TextureLoader, Vector2, Vector4, type Texture } from 'three';
import { abell, abellSpots } from './abell';
import { fornax, fornaxTiles } from './fornax';

const abellTiles = {
  field: [7159, 3322] as const,
  tile: [1200, 675] as const,
  regions: abellSpots,
};

// Both eyes and the atlas use the same inverse similarity, with image
// coordinates measured from the top left. Feather inside the tile edges.
export const galaxyShader = `
uniform sampler2D firstTile, secondTile;
uniform vec4 firstFit, secondFit;
uniform vec2 ready, fieldPixels, tilePixels;
vec3 detailAt(vec3 base,vec2 xy,vec4 fit,sampler2D cutout,float loaded){
  vec2 local=xy-fit.zw;
  vec2 uv=mat2(fit.x,-fit.y,fit.y,fit.x)*local/dot(fit.xy,fit.xy)/tilePixels;
  vec2 border=min(uv,1.-uv);
  float weight=loaded*smoothstep(0.,.09,min(border.x,border.y));
  return mix(base,texture2D(cutout,vec2(uv.x,1.-uv.y)).rgb,weight);
}
vec3 cluster(vec3 base,vec2 uv){
  vec2 xy=vec2(uv.x,1.-uv.y)*fieldPixels;
  return detailAt(detailAt(base,xy,firstFit,firstTile,ready.x),xy,secondFit,secondTile,ready.y);
}`;
export function useGalaxyDetails(image: object, enabled: boolean) {
  const set = image === lmc ? lmcTiles : image === abell ? abellTiles : image === fornax ? fornaxTiles : undefined;
  const uniforms = useMemo(
    () =>
      set && {
        fieldPixels: { value: new Vector2(...set.field) },
        tilePixels: { value: new Vector2(...set.tile) },
        firstFit: { value: new Vector4(...set.regions[0].transform) },
        secondFit: { value: new Vector4(...set.regions[1].transform) },
        firstTile: { value: null as Texture | null },
        secondTile: { value: null as Texture | null },
        ready: { value: new Vector2() },
      },
    [set],
  );
  // Bright unresolved stars appear abruptly on slower connections. Blend
  // each incoming region once per frame, using the same weight for both eyes.
  useFrame((_, dt) => {
    if (!uniforms || !enabled || image !== lmc) return;
    const weights = uniforms.ready.value;
    const step = Math.min(dt, 1 / 30) / .5;
    if (uniforms.firstTile.value && weights.x < 1) weights.setX(Math.min(1, weights.x + step));
    if (uniforms.secondTile.value && weights.y < 1) weights.setY(Math.min(1, weights.y + step));
  });
  useEffect(() => {
    if (!enabled || !set || !uniforms) return;
    let live = true;
    const loader = new TextureLoader();
    const slots = [uniforms.firstTile, uniforms.secondTile];
    const images = set.regions.map((spot, i) =>
      loader.load(spot.src, (texture) => {
        if (!live) return;
        texture.colorSpace = SRGBColorSpace;
        slots[i].value = texture;
        uniforms.ready.value.setComponent(i, set === lmcTiles ? 0 : 1);
      }),
    );
    return () => {
      live = false;
      images.forEach((texture, i) => {
        texture.dispose();
        slots[i].value = null;
        uniforms.ready.value.setComponent(i, 0);
      });
    };
  }, [enabled, uniforms, set]);
  return uniforms;
}

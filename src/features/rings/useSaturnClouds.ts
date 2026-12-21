import { useLayoutEffect, useMemo } from 'react';
import type { Texture } from 'three';

// Three caches the uniforms supplied at first draw. Keep those same cells
// alive while the image decodes, including when a scene opens on a cold link.
function cloudMap() {
  const bands = { value: null as Texture | null };
  const loaded = { value: false };
  return {
    uniforms: { bands, loaded },
    bind(texture: Texture | null | undefined) {
      bands.value = texture ?? null;
      loaded.value = !!texture;
    },
  };
}

export function useSaturnClouds(texture: Texture | null | undefined) {
  const map = useMemo(() => cloudMap(), []);
  useLayoutEffect(() => map.bind(texture), [map, texture]);
  return map.uniforms;
}

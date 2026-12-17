import { TextureLoader, Vector2, type MeshStandardMaterial } from 'three';

// In native orthophoto pixels from the upper left edge of the crop.
// The first DTM center is (-2113, -1311057) m; the image crop begins at
// (-2113.6, -1311056.8) m. Both grids are equirectangular, north up.
export function photoPixel(x: number, y: number, out: Vector2) {
  return out.set(2.5 * x + 0.75, 2.5 * y + 0.25);
}

const vertex = `
varying vec2 photoPixel;
varying vec3 photoUp;
`;
const fragment = `
uniform sampler2D overviewPhoto, detailPhoto;
uniform vec2 photoOrigin;
uniform float overviewReady, detailReady;
`;
const shading = `
  vec2 overviewSize = vec2(7680.,16640.);
  vec2 edge = min(photoPixel,overviewSize-photoPixel);
  float rangeM = length(vViewPosition)*1737400./length(patchPoint);
  float closeWeight = detailReady*(1.-smoothstep(230.,570.,rangeM));
  float overview = texture2D(overviewPhoto,photoPixel/overviewSize).r;
  float detail = texture2D(detailPhoto,(photoPixel-photoOrigin+16.)/1312.).r;
  float gray = mix(overview,detail,closeWeight);
  float coverage = mix(overviewReady,1.,closeWeight)*smoothstep(0.,320.,min(edge.x,edge.y));
  // The mosaic contains real cast shadows. Preserve that contrast under
  // a broad day/night envelope instead of relighting every facet twice.
  float day = smoothstep(-.12,.32,dot(normalize(photoUp),solarDirection))*lightFraction;
  vec3 photograph = vec3(pow(gray,2.2)) * mix(.055,.98,day);
  if(sunDegrees<0.){
    outgoingLight = mix(outgoingLight,photograph,coverage*.92);
  }else{
    // Keep only bounded small-scale contrast from the photo. Broad dark
    // regions and deep photographic shadows carry no reliable albedo.
    float localMean=mix(textureLod(overviewPhoto,photoPixel/overviewSize,3.).r,
      textureLod(detailPhoto,(photoPixel-photoOrigin+16.)/1312.,3.).r,closeWeight);
    float residual=clamp((gray-localMean)/max(localMean,.25),-.35,.35);
    // The 80 cm mosaic cannot resolve grains at the observer's feet.
    // Use stable, filtered regolith detail below the photographic scale.
    float footprint=length(fwidth(photoPixel));
    float dust=0.;
    if(footprint<.09){
      dust=.3*crystals(vec3(photoPixel*13.,0.))*(1.-smoothstep(.03,.09,footprint));
      dust+=.4*crystals(vec3(photoPixel*53.,0.))*(1.-smoothstep(.008,.023,footprint));
    }
    outgoingLight*=1.+coverage*(smoothstep(.08,.32,gray)*residual+dust);
  }
`;

function image(name: string) {
  const ready = { value: 0 };
  const texture = new TextureLoader().load('/terrain/tycho-photo/' + name + '.webp', () => {
    ready.value = 1;
  });
  texture.flipY = false;
  texture.anisotropy = 4;
  return { texture, ready };
}

function mapped(base: MeshStandardMaterial, overview: ReturnType<typeof image>, x?: number, y?: number) {
  const detail = x === undefined ? undefined : image(x + '-' + y);
  const mat = base.clone();
  mat.defines = { ...mat.defines, PEAK_TILE: 1 };
  const uniforms = {
    overviewPhoto: { value: overview.texture },
    overviewReady: overview.ready,
    detailPhoto: { value: detail?.texture ?? overview.texture },
    detailReady: detail?.ready ?? { value: 0 },
    photoOrigin: { value: new Vector2((x ?? 0) * 1280, (y ?? 0) * 1280) },
  };
  mat.customProgramCacheKey = () => base.customProgramCacheKey() + '-orthophoto';
  mat.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer);
    shader.vertexShader =
      vertex +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      photoPixel=uv;
      photoUp=mat3(modelMatrix)*patchPoint;
      #include <project_vertex>
    `,
      );
    shader.fragmentShader =
      vertex +
      fragment +
      shader.fragmentShader.replace('#include <opaque_fragment>', shading + '\n#include <opaque_fragment>');
    Object.assign(shader.uniforms, uniforms);
  };
  return {
    material: mat,
    dispose() {
      detail?.texture.dispose();
      mat.dispose();
    },
  };
}

// Quadtree blocks at step <= 8 fit entirely inside one 512-cell image
// tile. Only keep tiles within the close pass plus a prefetch margin.
export function peakPhotos(base: MeshStandardMaterial) {
  const overview = image('overview');
  const distant = mapped(base, overview);
  const loaded = new Map<number, ReturnType<typeof mapped>>();
  const used = new Set<number>();
  function material(x: number, y: number, step: number, distanceSquared: number) {
    if (step > 8 || distanceSquared > 400 ** 2) return distant.material;
    const i = Math.floor(x / 512),
      j = Math.floor(y / 512),
      key = j * 6 + i;
    used.add(key);
    let tile = loaded.get(key);
    if (!tile) {
      tile = mapped(base, overview, i, j);
      loaded.set(key, tile);
    }
    return tile.material;
  }
  function trim() {
    for (const [key, tile] of loaded)
      if (!used.has(key)) {
        tile.dispose();
        loaded.delete(key);
      }
    used.clear();
  }
  return {
    material,
    trim,
    dispose() {
      used.clear();
      trim();
      distant.dispose();
      overview.texture.dispose();
    },
  };
}

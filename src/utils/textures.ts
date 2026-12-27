import { queueRoomMap, loadRoomMap, disposeMap, loadWebMap } from './roomTexture';
import { saturnBands, uranusBands, ringFrames } from '../data/ringBands';
import { createContext, useContext, useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, TextureLoader, Texture, SRGBColorSpace, CanvasTexture, RepeatWrapping } from 'three';
import { estimateTextureBytes, getBodyTexture, earthNightMap, jupiterCloudMap } from '../data/textureManifest';
import type { TextureSelection } from '../data/textureManifest';
import { createTextureStore } from './textureStore';

const lunarSlopes='/data/lola-slopes-v1.bin';

// Optional, linear tangent-space data. Keep it out of the color decoder
// and use the same reference-counted cache and idle budget as body maps.
async function loadLunarSlopes(url:string) {
  const response=await fetch(url);
  if (!response.ok || !response.body) throw Error('Lunar slopes unavailable');
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
  if(bytes.length!==2048*1024*4) throw Error('Incomplete lunar slopes');
  const map=new DataTexture(bytes,2048,1024);
  map.name='LOLA lunar slopes';
  map.wrapS=RepeatWrapping;
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

export function useLunarSlopes(active:boolean) {
  return useTexturePath(active && typeof DecompressionStream!=='undefined' ? lunarSlopes : '');
}

const loader = new TextureLoader();
const textureStore = createTextureStore<Texture>({
  // React unsubscribes the orbital globe before subscribing the descending
  // sky in the same commit. Keep shared GPU maps alive across that handoff.
  deferEviction: true,
  load: async (url) => {
    if (url.endsWith(lunarSlopes)) return loadLunarSlopes(url);
    const room = typeof document !== 'undefined' && document.getElementById('root')?.dataset.page === 'room';
    const load = () => loader.loadAsync(url);
    const largeMap = url.endsWith(jupiterCloudMap.variants[0].path) || url.endsWith(earthNightMap.variants[0].path);
    const texture = await (room ? loadRoomMap(url, load) : largeMap ? loadWebMap(url, load) : load());
    texture.colorSpace = SRGBColorSpace;
    if (largeMap) texture.wrapS = RepeatWrapping;
    if (room) queueRoomMap(texture, url);
    return texture;
  },
  dispose: disposeMap,
  estimateBytes: (texture) => {
    const image = texture.image as { width?: number; height?: number } | undefined;
    return estimateTextureBytes(image?.width ?? 2048, image?.height ?? 1024);
  },
});

export const CDN_URL = import.meta.env.VITE_TEXTURE_CDN_URL as string | undefined;

/** Resolve a texture path, preferring CDN when configured. */
export function texturePath(path: string): string {
  if (!path.trim()) return '';
  return CDN_URL ? `${CDN_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}` : path;
}

/** Known maps only. Higher resolution requires explicit detail selection. */
export function usePlanetTexture(planetId: string, options: TextureSelection = {}): Texture | null {
  const variant = getBodyTexture(planetId, options);
  const overview = getBodyTexture(planetId, { maxWidth: Math.min(options.maxWidth ?? 2048, 1024) });
  const baseTexture = useTexturePath(overview?.path ?? '');
  const detailTexture = useTexturePath(variant?.path !== overview?.path ? variant?.path ?? '' : '');
  return detailTexture ?? baseTexture;
}

// A covered scene still advances its transforms. Avoid acquiring its maps
// until it can be seen. The covering scene lives outside this provider.
export const DeferTextures = createContext(false);

const emptySnapshot = () => null;

/** Loads are shared by URL; every mounted consumer holds a reference. */
export function useTexturePath(path: string): Texture | null {
  const url = useContext(DeferTextures) ? '' : path.trim();
  const subscribe = useCallback((notify: () => void) => textureStore.acquire(url, notify), [url]);
  const getSnapshot = useCallback(() => textureStore.getSnapshot(url), [url]);
  return useSyncExternalStore(subscribe, getSnapshot, emptySnapshot);
}

/** Simple seeded PRNG for deterministic ring noise. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Procedural ring texture for Saturn / Uranus.
 * Creates a 2D radial texture with per-pixel particle noise, fine sub-bands,
 * and color variation to simulate realistic icy ring structure.
 */
export function useRingTexture(planetId: string) {
  const ringTexture = useMemo(() => {
    if (planetId !== 'saturn' && planetId !== 'uranus') return;
    const W = planetId === 'saturn' ? 4096 : 2048;
    const H = 64;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    // First pass: paint the base radial gradient across full width
    if (planetId === 'saturn') {
      paintSaturnRings(ctx, W, H);
    } else {
      paintUranusRings(ctx, W, H);
    }

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  }, [planetId]);
  useEffect(() => () => ringTexture?.dispose(), [ringTexture]);
  return ringTexture;
}

function paintSaturnRings(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const rng = mulberry32(42);

  const {inner,outer} = ringFrames.saturn;
  const density = (r: number): number => {
    if (r < saturnBands['C ring'][0]) return .025*smoothstep(inner,74491,r);
    if (r < saturnBands['B ring'][0]) return .12+.065*Math.sin(r*.0012);
    if (r < saturnBands['Cassini Division'][0])
      return .7+.13*Math.sin(r*.00036)+.06*Math.sin(r*.0045)+.03*Math.sin(r*.0075);
    if (r < saturnBands['A ring'][0]) return .025+.012*Math.sin(r*.003);
    if (r < saturnBands['A ring'][1]) {
      for (const [lo,hi] of [saturnBands['Encke Gap'],saturnBands['Keeler Gap']])
        if(r>=lo && r<hi)return .004;
      return .43+.09*Math.sin(r*.00045)+.045*Math.sin(r*.006);
    }
    const [lo,hi] = saturnBands['F ring'];
    return r<lo || r>hi ? 0 : .33*(r<140224 ? (r-lo)/(140224-lo) : (hi-r)/(hi-140224));
  };

  const ringColor = (r: number): [number, number, number] => {
    if (r < saturnBands['B ring'][0]) return [160,140,110];
    if (r < saturnBands['Cassini Division'][0]) return [225,210,178];
    if (r < saturnBands['A ring'][0]) return [120,100,75];
    if (r < saturnBands['A ring'][1]) return [205,190,158];
    return [200,185,155];
  };

  const imageData = ctx.createImageData(W, H);
  const data = imageData.data;

  for (let x = 0; x < W; x++) {
    const t = inner + (x+.5)/W*(outer-inner);
    const d = density(t);
    const [r, g, b] = ringColor(t);

    for (let y = 0; y < H; y++) {
      const idx = (y * W + x) * 4;
      // Particle noise — gives granular, icy appearance
      const noise = 0.6 + 0.4 * rng();
      // Azimuthal streaks — subtle brightness variation along the ring
      const streak = 0.9 + 0.1 * Math.sin(y * 0.8 + x * 0.02);
      const brightness = noise * streak;

      // Color variation per pixel
      const colorNoise = (rng() - 0.5) * 15;
      data[idx + 0] = Math.min(255, Math.max(0, r * brightness + colorNoise));
      data[idx + 1] = Math.min(255, Math.max(0, g * brightness + colorNoise * 0.8));
      data[idx + 2] = Math.min(255, Math.max(0, b * brightness + colorNoise * 0.6));
      data[idx + 3] = Math.min(255, d * 255 * brightness);
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

function paintUranusRings(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const rng = mulberry32(99);

  const {inner,outer} = ringFrames.uranus;
  const rings = Object.values(uranusBands);
  const density = (t: number): number => {
    let d = 0;
    for (const [center, halfWidth, peak] of rings) {
      const dist = Math.abs(t - center) / halfWidth;
      if (dist < 1) d += peak * (1 - dist * dist);
    }
    return Math.min(1, d);
  };

  const imageData = ctx.createImageData(W, H);
  const data = imageData.data;

  for (let x = 0; x < W; x++) {
    const t = inner + (x+.5)/W*(outer-inner);
    const d = density(t);
    for (let y = 0; y < H; y++) {
      const idx = (y * W + x) * 4;
      const noise = 0.7 + 0.3 * rng();
      data[idx + 0] = Math.min(255, 155 + 20 * noise);
      data[idx + 1] = Math.min(255, 190 + 15 * noise);
      data[idx + 2] = Math.min(255, 210 + 10 * noise);
      data[idx + 3] = Math.min(255, d * 255 * noise);
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

/** Smooth step interpolation. */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

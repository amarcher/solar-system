import type { ObserverLocation } from './types';

const scale = 80;
const width = 360 * scale;
const height = 180 * scale;
const rad = Math.PI / 180;
export const bearings = 512;

// Each latitude has alternating start/end columns, sorted from 180 W.
// One binary search per sample avoids ever expanding the global raster.
export function coastIndex(data: ArrayBuffer) {
  const offsets = new Uint32Array(data, 0, height + 1);
  const edges = new Uint16Array(data, offsets.byteLength, offsets[height]);
  const relief = new Uint8Array(data, offsets.byteLength + edges.byteLength);
  if (relief.length !== 2160 * 1080) throw Error('Invalid coast index');
  const land = (latitude: number, longitude: number) => {
    const row = Math.max(0, Math.min(height - 1, Math.floor((latitude + 90) * scale)));
    const col = (Math.floor((longitude + 180) * scale) + width) % width;
    let start = offsets[row],
      end = offsets[row + 1];
    while (start < end) {
      const middle = (start + end) >>> 1;
      if (edges[middle] <= col) start = middle + 1;
      else end = middle;
    }
    return (start & 1) === 1;
  };
  function roughness(latitude: number, longitude: number) {
    const row = Math.min(1079, Math.max(0, Math.floor((90 - latitude) * 6)));
    const col = (Math.floor((longitude + 180) * 6) + 2160) % 2160;
    return relief[row * 2160 + col] / 63;
  }
  return { land, roughness };
}

type Index = ReturnType<typeof coastIndex>;
let cached: Promise<Index> | undefined;
export function loadSkyCoast() {
  return (cached ??= fetch('/data/sky-coast.bin')
    .then(async (response) => {
      if (!response.ok || !response.body) throw Error('Coast unavailable');
      const bytes = response.body.pipeThrough(new DecompressionStream('gzip'));
      return coastIndex(await new Response(bytes).arrayBuffer());
    })
    .catch((error) => {
      cached = undefined;
      throw error;
    }));
}

// Follow great circles from the site. Distances drive the layering of
// illustrative scenery only, never occultation or celestial coordinates.
const rings = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 22, 26, 32, 40, 50].map((km) => ({
  sin: Math.sin(km / 6371),
  cos: Math.cos(km / 6371),
}));

// Only read the latitude band within range of the outermost ring.
// No site-specific requests, global canvas copies or permanent pixel cache.
export function skyBand(image: unknown, latitude: number, flipped = false) {
  if (!(image instanceof HTMLImageElement) &&
      !(typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap)) return;
  const width = image instanceof HTMLImageElement ? image.naturalWidth : image.width;
  const height = image instanceof HTMLImageElement ? image.naturalHeight : image.height;
  if (!width || !height) return;
  const top = Math.max(0, Math.floor(((89.5 - latitude) * height) / 180));
  const bottom = Math.min(height, Math.ceil(((90.5 - latitude) * height) / 180));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = bottom - top;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  try {
    // The async web and room decoders already flipped their bitmaps for
    // GL. Read only the required strip, restoring north at the top.
    if (flipped) ctx.setTransform(1, 0, 0, -1, 0, canvas.height);
    ctx.drawImage(image, 0, flipped ? height - bottom : top, width, canvas.height,
      0, 0, width, canvas.height);
    const pixels = ctx.getImageData(0, 0, width, canvas.height).data;
    return (lat: number, lon: number) => {
      const x = (Math.floor(((lon + 180) * width) / 360) + width) % width;
      const y = Math.min(height - 1, Math.floor(((90 - lat) * height) / 180)) - top;
      const i = 4 * (y * width + x);
      return pixels.subarray(i, i + 3);
    };
  } catch {
    // A CDN can allow texture display but restrict canvas readback.
    return;
  }
}

type Band = ReturnType<typeof skyBand>;
export function skyCoast(
  { land, roughness }: Index,
  { latitude, longitude }: ObserverLocation,
  maps?: { surface: Band; lights: Band },
) {
  const sin = Math.sin(latitude * rad),
    cos = Math.cos(latitude * rad);
  const stride = bearings * 4;
  const values = new Uint8Array(stride * (maps ? 2 : 1));
  const onLand = land(latitude, longitude);
  for (let i = 0; i < bearings; i++) {
    const a = (i * 2 * Math.PI) / bearings;
    const north = Math.cos(a),
      east = Math.sin(a);
    let red = 0,
      green = 0,
      blue = 0,
      samples = 0,
      radiance = 0;
    let near = 0,
      middle = 0,
      far = 0,
      relief = 0;
    for (const [j, ring] of rings.entries()) {
      const y = sin * ring.cos + cos * ring.sin * north;
      const lat = Math.asin(Math.min(1, Math.max(-1, y))) / rad;
      const lon = longitude + Math.atan2(east * ring.sin, cos * ring.cos - sin * ring.sin * north) / rad;
      if (!land(lat, lon)) continue;
      relief += roughness(lat, lon);
      // Reject blue ocean pixels straddling a narrow strip of coast.
      const rgb = maps?.surface?.(lat, lon);
      if (rgb && rgb[2] < rgb[1] + 12) {
        red += rgb[0];
        green += rgb[1];
        blue += rgb[2];
        samples++;
      }
      // Exclude the cell underfoot from most of the directional signal.
      const light = maps?.lights?.(lat, lon);
      if (light && j >= 6) radiance += Math.max(0, light[0] - 8) / 247;
      if (j < 4) near++;
      else if (j < 10) middle++;
      else far++;
    }
    if (maps) {
      const color = samples ? [red / samples, green / samples, blue / samples] : [0, 0, 0];
      values.set([...color, Math.round((255 * radiance) / 10)], stride + 4 * i);
    }
    values.set(
      [
        Math.round((255 * near) / 4),
        Math.round((255 * middle) / 6),
        Math.round((255 * far) / 6),
        (onLand ? 128 : 0) + Math.round((127 * relief) / Math.max(1, near + middle + far)),
      ],
      4 * i,
    );
  }
  // Soften the angular steps of the nearest grid cells across north too.
  const strip = new Uint8Array(values.length);
  for (let i = 0; i < values.length; i++) {
    let sum = 0;
    for (let j = -6; j <= 6; j++)
      sum += (7 - Math.abs(j)) * values[(i >= stride ? stride : 0) + ((i + 4 * j + stride) % stride)];
    strip[i] = Math.round(sum / 49);
  }
  return strip;
}

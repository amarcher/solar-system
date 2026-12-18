import { bearings } from './skyCoast';
import type { ObserverLocation } from './types';

const width = 5400,
  height = 2700;
const rad = Math.PI / 180;

// Decode once in place. Keep one byte per cell, expanding only the four
// neighbours of each sample into metres before bilinear interpolation.
export function elevationGrid(bytes: Uint8Array) {
  if (bytes.length !== width * height) throw Error('Invalid regional elevation grid');
  for (let row = 0; row < bytes.length; row += width) {
    for (let i = row + 1; i < row + width; i++) bytes[i] += bytes[i - 1];
  }
  const value = (i: number) => 9000 * (bytes[i] / 255) ** 2;
  return (latitude: number, longitude: number) => {
    const x = ((longitude + 180) * 15 - 0.5 + width) % width;
    const y = Math.min(height - 1, Math.max(0, (90 - latitude) * 15 - 0.5));
    const col = Math.floor(x),
      row = Math.floor(y);
    const u = x - col,
      v = y - row;
    const at = (r: number) => (1 - u) * value(r * width + col) + u * value(r * width + ((col + 1) % width));
    return (1 - v) * at(row) + v * at(Math.min(row + 1, height - 1));
  };
}

type Elevation = ReturnType<typeof elevationGrid>;
let pending: Promise<Elevation> | undefined;
export function loadSkyRelief() {
  return (pending ??= fetch('/data/sky-relief.bin')
    .then(async (response) => {
      if (!response.ok || !response.body) throw Error('Elevation unavailable');
      const decoded = response.body.pipeThrough(new DecompressionStream('gzip'));
      return elevationGrid(new Uint8Array(await new Response(decoded).arrayBuffer()));
    })
    .catch((error) => {
      pending = undefined;
      throw error;
    }));
}

const radius = 6371000;
const distances = [8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80].map((km) => ({
  sin: Math.sin((km * 1000) / radius),
  cos: Math.cos((km * 1000) / radius),
}));

// Trace two distance belts along each great circle. Use the same grid
// for the baseline and peaks so GPS altitude noise cannot tilt the scene.
// Never feed this illustrative panorama back into the sky ephemeris.
export function skyline(elevation: Elevation, { latitude, longitude }: ObserverLocation) {
  const sin = Math.sin(latitude * rad),
    cos = Math.cos(latitude * rad);
  const base = radius + elevation(latitude, longitude);
  const angles = new Float32Array(bearings * 2).fill(-Math.PI);
  let highest = 0;
  for (let i = 0; i < bearings; i++) {
    const a = (i * 2 * Math.PI) / bearings;
    const east = Math.sin(a),
      north = Math.cos(a);
    for (const [j, ring] of distances.entries()) {
      const lat = Math.asin(Math.min(1, Math.max(-1, sin * ring.cos + cos * ring.sin * north))) / rad;
      const lon = longitude + Math.atan2(east * ring.sin, cos * ring.cos - sin * ring.sin * north) / rad;
      const r = radius + elevation(lat, lon);
      const angle = Math.atan2(r * ring.cos - base, r * ring.sin);
      if (j >= 4) angles[2 * i] = Math.max(angles[2 * i], angle);
      if (j < 4) angles[2 * i + 1] = Math.max(angles[2 * i + 1], angle);
      highest = Math.max(highest, angle);
    }
  }
  // Lower the whole panorama together to preserve low finder targets.
  // One channel per belt, plus a strength that fades to zero on flat sites.
  const pixels = new Uint8Array(bearings * 4);
  for (let i = 0; i < bearings; i++) {
    for (let j = 0; j < 2; j++) {
      const gap = highest - angles[2 * i + j];
      pixels[4 * i + j] = Math.round(255 * Math.min(1, Math.max(0, gap / 0.32)));
    }
    pixels[4 * i + 2] = Math.round(255 * Math.min(1, highest / 0.055));
    pixels[4 * i + 3] = 255;
  }
  return pixels;
}

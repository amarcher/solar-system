// Southbound along the southern scarp of Melas Chasma, Valles Marineris.
// ESA Mars Express orbit 360 provides regional context. Heights in the
// viewer come from our MOLA grid, not the higher resolution HRSC stereo pair.
export const melasSource =
  'https://www.esa.int/articles/about-us/directorates/science/mars-express/view-of-deposits-in-melas-chasma-on-mars';
const rad = Math.PI / 180;
export type MarsRegion = 'melas' | 'olympus';
// 768 × 512 MOLA crops. The map starts 128 samples inside each crop.
export const marsRegions = {
  melas: { west: -77, north: -9, datum: 0, label: 'Melas Chasma' },
  olympus: { west: -135.25, north: 20.125, datum: 19000, label: 'Olympus Mons' },
};
export const summitPair = '34904-30768';
export function parallel(region: MarsRegion = 'melas') {
  return Math.cos((marsRegions[region].north - 1.75) * rad);
}
const lat = -10.61 * rad;
const lon = 284.98 * rad;

export function melasSite() {
  return [Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)];
}

// Stage a morning approach once in Explore. Leave the orbit, Sun and
// spin axis alone, then let the planet turn under the existing clock.
export function melasSpin(sunX: number, sunZ: number, olympus = false) {
  return Math.atan2(-sunZ, sunX) - (olympus ? 226.75 * rad : lon) - 48 * rad;
}

export async function loadMelas(region: MarsRegion = 'melas') {
  const response = await fetch(`/terrain/${region}.bin`, { signal: AbortSignal.timeout(8000) });
  if (!response.ok || !response.body) throw Error('Missing MOLA crop');
  const bytes = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if (bytes.byteLength !== 768 * 512 * 2) throw Error('Invalid MOLA crop');
  return new DataView(bytes);
}

// Blend at the boundary of the high resolution crop. Input longitude is
// signed and east-positive. Keep the same blend for mesh and camera.
export function melasWeight(longitude: number, latitude: number, region: MarsRegion = 'melas') {
  const x = longitude / rad - marsRegions[region].west;
  const y = marsRegions[region].north - latitude / rad;
  const edge = Math.min(x, y, 6 - x, 4 - y);
  const t = Math.min(1, Math.max(0, edge * 3));
  return t * t * (3 - 2 * t);
}
export function melasMeters(
  grid: DataView,
  longitude: number,
  latitude: number,
  coarse: number,
  region: MarsRegion = 'melas',
) {
  const blend = melasWeight(longitude, latitude, region);
  if (!blend) return coarse;
  const x = Math.max(0, Math.min(766.99999, (longitude / rad - marsRegions[region].west) * 128 - 0.5));
  const y = Math.max(0, Math.min(510.99999, (marsRegions[region].north - latitude / rad) * 128 - 0.5));
  const i = (Math.floor(y) * 768 + Math.floor(x)) * 2;
  const u = x - Math.floor(x),
    v = y - Math.floor(y);
  const north = (1 - u) * grid.getInt16(i) + u * grid.getInt16(i + 2);
  const south = (1 - u) * grid.getInt16(i + 1536) + u * grid.getInt16(i + 1538);
  return coarse + blend * ((1 - v) * north + v * south - coarse);
}

// Both viewers address the same 256 by 192 centres inside the MOLA crop.
// Share just two indices in selection order, never a headset pose.
export function melasRoute(url: string | null, region: MarsRegion = 'melas') {
  if (!url || !/^\d{1,5}-\d{1,5}$/.test(url)) return;
  const [a, b] = url.split('-').map(Number);
  if (a === b || a >= 256 * 192 || b >= 256 * 192) return;
  function coordinates(index: number) {
    return {
      east: (360 + marsRegions[region].west + 1 + ((index % 256) + 0.5) / 128) * rad,
      north: (marsRegions[region].north - 1 - (Math.floor(index / 256) + 0.5) / 128) * rad,
    };
  }
  const start = coordinates(a),
    end = coordinates(b);
  const delta = end.east - start.east;
  // The flight basis starts facing east. Positive yaw turns north.
  const east = Math.sin(delta) * Math.cos(end.north);
  const north =
    Math.cos(start.north) * Math.sin(end.north) -
    Math.sin(start.north) * Math.cos(end.north) * Math.cos(delta);
  return {
    region,
    site: [
      Math.cos(start.north) * Math.cos(start.east),
      Math.sin(start.north),
      -Math.cos(start.north) * Math.sin(start.east),
    ],
    yaw: Math.atan2(north, east),
    remaining: Math.asin(Math.hypot(east, north)),
  };
}

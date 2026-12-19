import { loadMelas, melasMeters } from './melas';
import { cloudWorld, type CloudWorld } from './cloudWorld';
export const rocks = {
  mercury: {
    name: 'Mercury',
    detail: 'small impact bowls and raised rims',
    url: 'https://astrogeology.usgs.gov/search/map/mercury_messenger_global_dem_665m',
    source: 'MESSENGER',
    base: -5500,
    step: 40,
    radius: 2439400,
  },
  venus: {
    name: 'Venus',
    detail: 'fractured rock slabs',
    url: 'https://astrogeology.usgs.gov/search/map/venus_magellan_global_topography_4641m',
    source: 'Magellan',
    base: -3100,
    step: 60,
    radius: 6051000,
  },
  mars: {
    name: 'Mars',
    detail: 'wind-shaped sand drifts and rock layers',
    url: 'https://pds-geosciences.wustl.edu/missions/mgs/megdr.html',
    source: 'MOLA',
    base: -8400,
    step: 120,
    radius: 3389500,
  },
};
export type RockyWorld = keyof typeof rocks;
export function rockyWorld(id?: string): id is RockyWorld {
  return !!id && Object.hasOwn(rocks, id);
}
export type FlightPlanet = RockyWorld | CloudWorld;
export function planetFlight(id: string): id is FlightPlanet {
  return rockyWorld(id) || cloudWorld(id);
}
let melas: DataView | undefined;
const maps = new Map<RockyWorld, Uint8Array | null>();
const pending = new Map<RockyWorld, Promise<void>>();
export function melasGrid() {
  return melas;
}
export function terrainMapped(id: RockyWorld) {
  return !!maps.get(id);
}
export function terrainSource(id: RockyWorld) {
  const grid = maps.get(id);
  if (id === 'mars' && grid && melas) return 'MOLA regional elevations include the 128-sample-per-degree Melas Chasma grid.';
  if (grid === null) return 'The regional map was unavailable. All terrain is simulated.';
  return grid
    ? 'Regional elevations use ' + rocks[id].source + '.'
    : 'Regional elevations use ' + rocks[id].source + ' when available.';
}
export function terrainReady(id: RockyWorld) {
  return maps.has(id);
}
export function loadTerrain(id: RockyWorld) {
  if (!pending.has(id))
    pending.set(
      id,
      (async () => {
        try {
          const res = await fetch('/terrain/' + id + '.bin', { signal: AbortSignal.timeout(15000) });
          if (!res.ok || !res.body) throw Error('No terrain');
          const grid = new Uint8Array(
            await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
          );
          if (grid.length !== 2880 * 1440) throw Error('Unexpected terrain dimensions');
          if (id === 'mars') melas = await loadMelas().catch(() => undefined);
          maps.set(id, grid);
        } catch {
          // Pin the fallback for this session. Never replace the ground mid-flight.
          maps.set(id, null);
        }
      })(),
    );
  return pending.get(id)!;
}
export function terrainMeters(id: RockyWorld, longitude: number, latitude: number, grid = maps.get(id)) {
  if (!grid) return 0;
  const width = 2880;
  const u = (longitude * width) / (2 * Math.PI) - 0.5 + width;
  const v = (0.5 - latitude / Math.PI) * 1440 - 0.5;
  const x = Math.floor(u),
    a = x % width,
    b = (x + 1) % width;
  const y = Math.max(0, Math.min(1439, v)),
    i = Math.floor(y) * width,
    j = Math.min(i + width, 1439 * width);
  const f = u - x,
    g = y - Math.floor(y);
  const h =
    (grid[i + a] * (1 - f) + grid[i + b] * f) * (1 - g) + (grid[j + a] * (1 - f) + grid[j + b] * f) * g;
  // Converge to one height at each pole.
  const polar = Math.abs(v - y) * 2;
  const coarse = rocks[id].base + rocks[id].step * (h + (grid[i] - h) * polar);
  return id === 'mars' && melas && grid === maps.get(id)
    ? melasMeters(melas, longitude > Math.PI ? longitude - 2*Math.PI : longitude, latitude, coarse)
    : coarse;
}

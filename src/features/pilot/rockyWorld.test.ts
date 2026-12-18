import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it, vi } from 'vitest';
import { terrainRequest } from '../../voice/guideRequests';
import { terrainSource, terrainMeters, loadTerrain, terrainReady } from './rockyWorld';

it.each([
  ['mercury', 57.0625, 27.6875, -5380],
  ['venus', 0.8125, 64.8125, 11420],
  ['mars', 226.5625, 17.5625, 21120],
  ['mars', 62.1875, -32.8125, -8160],
] as const)('reads %s at %d east and %d north and closes the seam and poles', (id, lon, lat, height) => {
  const grid = gunzipSync(readFileSync('public/terrain/' + id + '.bin'));
  expect(grid.length).toBe(2880 * 1440);
  const at = (x: number, y: number) => terrainMeters(id, (x * Math.PI) / 180, (y * Math.PI) / 180, grid);
  expect(at(lon, lat)).toBeCloseTo(height);
  expect(at(lon - 360, lat)).toBeCloseTo(height);
  expect(at(-180, lat)).toBeCloseTo(at(180, lat));
  for (const pole of [-90, 90]) expect(at(0, pole)).toBeCloseTo(at(100, pole));
});
it('pins a stable fallback if the elevation request fails', async () => {
  const fetch = vi.fn().mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', fetch);
  try {
    await Promise.all([loadTerrain('mars'), loadTerrain('mars')]);
    expect(terrainReady('mars')).toBe(true);
    expect(terrainSource('mars')).toContain('All terrain is simulated');
    expect(terrainMeters('mars', 0, 0)).toBe(0);
    expect(fetch).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
it('only starts a flight on a direct request about the focused planet', () => {
  expect(terrainRequest('Fly over Mars', 'mars')).toBe('fly');
  expect(terrainRequest('Fly over Mars', 'venus')).toBeUndefined();
  expect(terrainRequest('What if I fly over the terrain?', 'mercury')).toBeUndefined();
  expect(terrainRequest('Fly over the terrain', 'earth')).toBeUndefined();
});

it('only credits loaded regional data without a qualifier after the grid decodes', async () => {
  expect(terrainSource('venus')).toContain('when available');
  const data = readFileSync('public/terrain/venus.bin');
  vi.stubGlobal('fetch', vi.fn(async () => new Response(data)));
  try {
    await loadTerrain('venus');
    expect(terrainSource('venus')).toBe('Regional elevations use Magellan.');
  } finally {
    vi.unstubAllGlobals();
  }
});

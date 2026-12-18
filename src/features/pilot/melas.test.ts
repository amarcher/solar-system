import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it, vi } from 'vitest';
import { melasMeters, melasSite, melasSpin } from './melas';
import { loadTerrain, terrainMeters, terrainSource } from './rockyWorld';
import { terrainRequest } from '../../voice/guideRequests';

const rad = Math.PI / 180;
const packed = readFileSync('public/terrain/melas.bin');
const bytes = gunzipSync(packed);
const grid = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

it('retains the PDS signed metre samples on both sides of the scarp and blends at the boundary', () => {
  // Original MEGT00N270HB row 1384, columns 1848 and 1912 (zero based).
  const at = (east: number) => melasMeters(grid, (east - 360) * rad, -(1384.5 / 128) * rad, 123);
  expect(at(270 + 1848.5 / 128)).toBeCloseTo(4024);
  expect(at(270 + 1912.5 / 128)).toBeCloseTo(-1606);
  expect(at(283)).toBeCloseTo(123);
  expect(at(289)).toBeCloseTo(123);
});

it('opens the intended site on the morning side regardless of the Explore orbital angle', () => {
  const [x, y, z] = melasSite();
  expect(Math.asin(y) / rad).toBeCloseTo(-10.61);
  expect(Math.atan2(-z, x) / rad + 360).toBeCloseTo(284.98);
  for (const a of [-2, 0, 1, 3]) {
    const spin = melasSpin(Math.cos(a), -Math.sin(a));
    expect(Math.cos(Math.atan2(-z, x) + spin - a)).toBeCloseTo(Math.cos(48 * rad));
  }
});

it('uses the finer grid from either longitude convention after both downloads', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (url: string) =>
        new Response(url.includes('melas') ? packed : readFileSync('public/terrain/mars.bin')),
    ),
  );
  try {
    await loadTerrain('mars');
    for (const east of [284.4375, -75.5625]) {
      expect(terrainMeters('mars', (east + 0.5 / 128) * rad, (-1384.5 / 128) * rad)).toBeCloseTo(4024);
    }
    expect(terrainSource('mars')).toContain('Melas');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('accepts deliberate requests on Mars and leaves questions and active flights alone', () => {
  expect(terrainRequest('Fly through Valles Marineris', 'mars')).toBe('fly');
  expect(terrainRequest('Take us to Melas Chasma', 'mars')).toBe('fly');
  expect(terrainRequest('Where is Melas Chasma?', 'mars')).toBeUndefined();
  expect(terrainRequest('Fly through Valles Marineris', 'mars', false)).toBeUndefined();
  expect(terrainRequest('Fly through Valles Marineris', 'venus')).toBeUndefined();
});

it('retains regional Mars terrain when the detail file is incomplete', async () => {
  vi.resetModules();
  const terrain = await import('./rockyWorld');
  const base = readFileSync('public/terrain/mars.bin');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => new Response(url.includes('melas') ? packed.subarray(0, 10) : base)),
  );
  try {
    await terrain.loadTerrain('mars');
    expect(terrain.terrainSource('mars')).toBe('Regional elevations use MOLA.');
    const lon = -75.02 * rad,
      lat = -10.61 * rad;
    expect(terrain.terrainMeters('mars', lon, lat)).toBe(
      terrain.terrainMeters('mars', lon, lat, gunzipSync(base)),
    );
  } finally {
    vi.unstubAllGlobals();
  }
});

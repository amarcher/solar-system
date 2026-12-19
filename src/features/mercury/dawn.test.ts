import { readFileSync } from 'node:fs';
import { it, expect, vi } from 'vitest';
import { Dawn, solar, start, end, requestDawn } from './dawn';
import { ridge } from './ridge';
import { loadTerrain, terrainMapped } from '../pilot/rockyWorld';
import { linkedStudy } from '../../ar/arLink';

it('reverses only when the orbital rate exceeds the spin rate', () => {
  expect(solar(0).distance).toBeCloseTo(0.3075, 4);
  expect((solar(0).radius * 360) / Math.PI).toBeCloseTo(1.733, 2);
  for (let d = start; d < end; d += 0.25) {
    const rate = solar(d + 0.001).altitude - solar(d - 0.001).altitude;
    expect(solar(d).falling).toBe(rate < 0);
    expect(solar(d, true).falling).toBe(false);
  }
});
it('shows two distinct appearances above both the regional and fallback horizons', async () => {
  function appearances(circular: boolean, skyline: number) {
    const changes: boolean[] = [];
    for (let t = start; t <= end; t += 0.05) {
      const { altitude, radius } = solar(t, circular);
      const visible = altitude + radius > skyline;
      if (changes.at(-1) !== visible) changes.push(visible);
    }
    return changes;
  }
  for (const mapped of [false, true]) {
    if (mapped) {
      vi.stubGlobal('fetch', async () => new Response(readFileSync('public/terrain/mercury.bin')));
      try {
        await loadTerrain('mercury');
      } finally {
        vi.unstubAllGlobals();
      }
    }
    expect(terrainMapped('mercury')).toBe(mapped);
    const { g, skyline } = ridge();
    expect(appearances(false, skyline)).toEqual([false, true, false, true]);
    expect(appearances(true, skyline)).toEqual([false, true]);
    // Compare the convex hull sweep to a direct line-of-sight search.
    const p = g.attributes.position;
    for (let i = 128; i < p.count; i += 257 * 13) {
      let direct = -Math.PI / 2;
      for (let j = i - 257; j >= 0; j -= 257)
        direct = Math.max(direct, Math.atan2(p.getY(j) - p.getY(i), p.getZ(i) - p.getZ(j)));
      expect(g.attributes.horizon.getX(i)).toBeCloseTo(direct, 5);
    }
    g.dispose();
  }
});
it('keeps the moment and camera when switching orbital shape and waits for terrain', () => {
  const snap = new Dawn(false);
  snap.command('show me the first sunrise', () => {});
  expect(snap.phase).toBe('First sunrise');
  expect(snap.paused).toBe(true);
  const d = new Dawn(false);
  d.tick(0.08);
  expect(d.day).toBe(start);
  d.loaded = true;
  d.tick(0.08);
  expect(d.day).toBeGreaterThan(start);
  d.seek(4);
  d.drag(0.5);
  const yaw = d.target;
  d.compare();
  d.tick(1);
  expect([d.day, d.target, d.circular, d.paused]).toEqual([4, yaw, true, true]);
  expect(requestDawn('Show me the double sunrise on Mercury')).toBe(true);
  expect(requestDawn('Why would there be a double sunrise?')).toBe(false);
  expect(requestDawn('Show me the sunrise')).toBe(false);
  expect(linkedStudy('/planets/mercury?dawn=1')).toBe('mercury');
});

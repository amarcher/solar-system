import { expect, it, vi } from 'vitest';

it('keeps the first field shared by the renderer and flight even if the worker finishes late', async () => {
  const direct = await import('./kraken');
  expect(direct.acceptCoastline(new Uint8Array(4))).toBe(false);
  expect(direct.coastReady()).toBe(false);
  const floor = direct.shore(-26, 246);
  const map = direct.coastline();
  const copy = map.slice();
  expect(direct.acceptCoastline(copy)).toBe(false);
  expect(direct.coastline()).toBe(map);

  vi.resetModules();
  const prepared = await import('./kraken');
  const field = structuredClone(copy, { transfer: [copy.buffer] });
  expect(copy.byteLength).toBe(0);
  expect(prepared.acceptCoastline(field)).toBe(true);
  expect(prepared.coastReady()).toBe(true);
  expect(prepared.shore(-26, 246)).toBe(floor);
  expect(prepared.coastline()).toBe(field);
});

it('keeps the sliced fallback private until every elevation and drainage byte is ready', async () => {
  vi.resetModules();
  const coast = await import('./kraken');
  let pauses = 0;
  await coast.prepareInSlices(async () => {
    pauses++;
    expect(coast.coastReady()).toBe(false);
  });
  expect(pauses).toBeGreaterThan(1);
  expect(coast.coastReady()).toBe(true);
  const sliced = coast.coastline();
  vi.resetModules();
  const direct = (await import('./kraken')).coastline();
  expect(sliced.length).toBe(direct.length);
  expect(sliced.every((value, index) => value === direct[index])).toBe(true);
});

it('abandons partial work when a complete map arrives between slices', async () => {
  vi.resetModules();
  const coast = await import('./kraken');
  const winner = new Uint8Array(coast.length * coast.width * 4);
  await coast.prepareInSlices(async () => {
    expect(coast.acceptCoastline(winner)).toBe(true);
  });
  expect(coast.coastline()).toBe(winner);
});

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

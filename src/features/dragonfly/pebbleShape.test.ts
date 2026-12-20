import { it, expect } from 'vitest';
import { Vector3 } from 'three';
import { pebbleShape } from './pebbleShape';
import { mapBrief, mapCommand, parentMap } from './mission';
it('keeps the published widths in metres and centers each independent model', () => {
  for (const index of [0, 1] as const) {
    const rock = pebbleShape(index);
    const b = rock.boundingBox!;
    expect(b.getSize(new Vector3()).x).toBeCloseTo(index === 0 ? 0.15 : 0.04, 7);
    expect(b.getCenter(new Vector3()).length()).toBeLessThan(0.00001);
    rock.dispose();
  }
});
it('offers the comparison only on the Huygens image', () => {
  expect(mapCommand('Compare the pebbles', 'huygens')).toBe('sizes');
  expect(mapCommand('Can we see the sizes?', 'huygens')).toBe('sizes');
  expect(mapCommand('Compare the pebbles', 'titan')).toBeUndefined();
  expect(mapCommand('Do not compare the pebbles', 'huygens')).toBeUndefined();
  expect(parentMap('sizes')).toBe('huygens');
  expect(mapBrief('sizes')).toMatch(/different site.*imagined/);
});

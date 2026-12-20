import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { encounterIce, iceSeeds } from './encounterIce';

it('keeps every rotating chip behind the contact poles with no gap at impact', () => {
  for (const seed of iceSeeds) {
    const ice = encounterIce(seed);
    const points = ice.getAttribute('position');
    const normals = ice.getAttribute('normal');
    const p = new Vector3(),
      n = new Vector3();
    const poles = [];
    let maxX = 0,
      minNormal = 1,
      outer = 0;
    for (let i = 0; i < points.count; i++) {
      p.fromBufferAttribute(points, i);
      n.fromBufferAttribute(normals, i);
      if (Math.abs(p.x) === 1) poles.push(p.toArray());
      maxX = Math.max(maxX, Math.abs(p.x));
      minNormal = Math.min(minNormal, n.dot(p));
      outer = Math.max(outer, p.length());
    }
    expect(poles).toHaveLength(2);
    expect(poles).toContainEqual([1, 0, 0]);
    expect(poles).toContainEqual([-1, 0, 0]);
    expect(maxX).toBe(1);
    expect(minNormal).toBeGreaterThan(0);
    expect(outer).toBeLessThan(1.2);
    expect(points.count).toBeLessThan(6000);
    ice.dispose();
  }
});

it('closes the mesh at both poles and across the longitude seam', () => {
  const geometry = encounterIce(iceSeeds[0]);
  const index = geometry.getIndex()!;
  const count = geometry.getAttribute('position').count;
  const edges = new Set<number>();
  for (let i = 0; i < index.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = index.getX(i + j),
        b = index.getX(i + ((j + 1) % 3));
      edges.add(a * count + b);
    }
  }
  expect(edges.size).toBe(index.count);
  expect([...edges].every((key) => edges.has((key % count) * count + Math.floor(key / count)))).toBe(true);
  geometry.dispose();
});

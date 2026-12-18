import { it, expect } from 'vitest';
import { skyMarkers } from './skyMarkers';

it('gives each member of a tight group a separate hit area without moving the bodies', () => {
  const group = ['moon', 'venus', 'jupiter'].map((id, i) => ({
    id,
    x: 160 + i,
    y: 240 - i,
    radius: i ? 6 : 15,
  }));
  const shifts = skyMarkers(group, 320, 480);
  expect(shifts.size).toBe(3);
  const boxes = group.map(({ id, x, y }) => {
    const { dx, dy } = shifts.get(id)!;
    return { x: x + dx, y: y + dy };
  });
  expect(group[0].x).toBe(160);
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      expect(Math.abs(a.x - b.x) >= 80 || Math.abs(a.y - b.y) >= 44).toBe(true);
    }
  }
});

it('avoids sending labels off the left edge and drops leaders when the pair resolves', () => {
  const a = { id: 'saturn', x: 18, y: 142, radius: 5 };
  const b = { id: 'jupiter', x: 31, y: 151, radius: 6 };
  const shifts = skyMarkers([a, b], 390, 844);
  for (const p of [a, b]) expect(p.x + shifts.get(p.id)!.dx).toBeGreaterThanOrEqual(40);
  expect(skyMarkers([a, { ...b, x: 190 }], 390, 844).size).toBe(0);
});

it('routes a planet label away from unlabelled moons without adding labels', () => {
  const labels = skyMarkers(
    [
      { id: 'jupiter', x: 195, y: 422, radius: 17 },
      { id: 'io', x: 130, y: 422, radius: 10, unlabelled: true },
    ],
    390,
    844,
  );
  expect(labels.size).toBe(1);
  expect(labels.get('jupiter')?.dx).toBeGreaterThan(0);
});

import { describe, expect, it } from 'vitest';
import { cycleAt, phaseAt, DAY } from './phases';
import { moonHash, readMoonScene } from './scene';

describe('Moon Lab', () => {
  const time = Date.parse('2026-12-13T12:00:00Z');
  it('shares the exact instant and perspective, rejecting invalid dates', () => {
    expect(readMoonScene(moonHash(time))).toBe(time);
    expect(moonHash(time, false, false, true)).toBe('#moon-lab=2026-12-13T12:00:00.000Z/ground');
    expect(readMoonScene(moonHash(time, false, false, true))).toBe(time);
    expect(moonHash(time, false, true)).toBe('#moon-lab=2026-12-13T12:00:00.000Z/earth');
    expect(readMoonScene(moonHash(time, false, true))).toBe(time);
    expect(moonHash(time, true)).toBe('#moon-lab=2026-12-13T12:00:00.000Z/orbit');
    expect(readMoonScene(moonHash(time, true))).toBe(time);
    expect(readMoonScene('#moon-lab=2026-02-31T00:00:00.000Z')).toBeNull();
    expect(readMoonScene('#moon-lab=123')).toBeNull();
  });
  it('brackets the opening instant and distinguishes the two half moons', () => {
    const { start, first, full, last, end } = cycleAt(time);
    expect(start).toBeLessThan(time);
    expect(end).toBeGreaterThan(time);
    expect([start, first, full, last, end].map(t => phaseAt(t).name)).toEqual([
      'New Moon', 'First quarter', 'Full Moon', 'Last quarter', 'New Moon',
    ]);
    expect(phaseAt(full).fraction).toBeGreaterThan(.99);
    expect(phaseAt(first).fraction).toBeCloseTo(.5, 2);
    expect(phaseAt(last).fraction).toBeCloseTo(.5, 2);
    expect(phaseAt(first + 3 * DAY).fraction).toBeGreaterThan(.5);
    expect(phaseAt(last + 3 * DAY).fraction).toBeLessThan(.5);
  });
});

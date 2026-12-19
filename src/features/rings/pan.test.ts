import { describe, expect, it, vi } from 'vitest';
import { RingVisit } from './edge';
import { duration, halfGap, showPan, steps, streamline } from './pan';

describe('Pan and the Encke wakes', () => {
  it('recovers circular shear when only Saturn acts', () => {
    expect(halfGap).toBe(161);
    for (const z of [-halfGap, halfGap]) {
      const path = streamline(z, false);
      for (const i of [0, steps / 2, steps]) {
        expect(path[i].z).toBeCloseTo(z, 8);
        expect(path[i].x).toBeCloseTo(-1.5 * z * duration * (i / steps - 0.5), 7);
      }
    }
  });
  it('puts the larger oscillations ahead inside and behind outside, weakening with distance', () => {
    const amplitude = (z: number, downstream: boolean) =>
      Math.max(
        ...streamline(z)
          .filter((p) => Math.abs(p.x) > 1200 && p.x * z < 0 === downstream)
          .map((p) => Math.abs(p.z - z)),
      );
    for (const z of [-halfGap, halfGap]) {
      expect(amplitude(z, false)).toBeLessThan(0.2);
      expect(amplitude(z, true)).toBeGreaterThan(1);
      expect(amplitude(z, true)).toBeLessThan(2);
      expect(amplitude(z * 2, true)).toBeLessThan(0.5);
    }
  });
  it('compares at the same instant and returns to the same drift and eye height', () => {
    const v = new RingVisit(true),
      back = vi.fn();
    v.rendered();
    v.height = v.target = 0;
    v.command('Show me Pan’s wakes', back);
    expect(v.pan).toBe(true);
    v.command('Turn off Pan’s gravity', back);
    v.advance(0.01, true);
    expect(v.strength).toBe(0);
    expect(v.panTime).toBe(0);
    v.command('turn it back on', back);
    v.advance(0.01, true);
    expect(v.strength).toBe(1);
    v.command('resume', back);
    v.advance(0.05, false);
    v.command('go back', back);
    expect(v.pan).toBe(false);
    expect(v.height).toBe(0);
    expect(v.seconds).toBe(0.05);
    expect(back).not.toHaveBeenCalled();
    expect(showPan('Pan to the right')).toBe(false);
    expect(showPan('Can you show me Pan?')).toBe(true);
    expect(showPan('How big is Pan?')).toBe(false);
  });
});

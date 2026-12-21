import { describe, expect, it, vi } from 'vitest';
import { angularRadius, angularSpeed, edge, enterEdge, outer, particles, RingVisit, shear } from './edge';

describe('Encke Gap', () => {
  it('uses planetocentric radii and a faster inner lane', () => {
    expect(outer - edge).toBe(322);
    expect((angularRadius * 360) / Math.PI).toBeCloseTo(53.71, 1);
    expect((2 * Math.PI) / angularSpeed / 3600).toBeCloseTo(13.82, 1);
    expect(shear * -15).toBeGreaterThan(shear * -5);
  });
  it('leaves a clear corridor independent of spin, height and drift', () => {
    const field = particles(1000, 42, 2.7, 16, 1.13);
    // Shear wraps x only. The maximum radial deformation is 1.23.
    for (let i = 0; i < field.length; i += 4) expect(-field[i + 2] - 1.23 * field[i + 3]).toBeGreaterThan(2.7);
  });
  it('separates deliberate changes of height from the drift clock', () => {
    const v = new RingVisit(false);
    const back = vi.fn();
    v.command('descend', back);
    v.advance(2, false);
    expect(v.height).toBeCloseTo(9.82);
    v.command('pause', back);
    for (let i = 0; i < 300; i++) v.advance(0.02, false);
    expect(v.height).toBe(0);
    expect(v.seconds).toBeCloseTo(0.06);
    v.command('rise', back);
    v.advance(0.02, true);
    expect(v.height).toBe(10);
    expect(new RingVisit(true).paused).toBe(true);
    v.command('back to Saturn', back);
    expect(back).toHaveBeenCalledOnce();
  });
  it('lets Stella describe a cold entry and clears the caveat when the map arrives', async () => {
    const v = new RingVisit(true);
    v.change = vi.fn();
    v.advance(2.1, true);
    await Promise.resolve();
    expect(v.ready).toBe(true);
    expect(v.brief()).toContain('artist’s approximation');
    v.rendered();
    v.rendered();
    await Promise.resolve();
    expect(v.brief()).not.toContain('artist’s approximation');
    expect(v.change).toHaveBeenCalledTimes(2);
  });
  it('waits for the rendered scene and distinguishes requests from questions', async () => {
    const v = new RingVisit(false);
    v.change = vi.fn();
    expect(enterEdge('Can you show me the ring ice?')).toBe(true);
    expect(enterEdge('What is the ring ice made of?')).toBe(false);
    expect(v.brief()).toMatch(/Loading/);
    v.rendered();
    v.rendered();
    await Promise.resolve();
    expect(v.change).toHaveBeenCalledOnce();
    expect(v.brief()).toMatch(/artistic reconstruction/);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { flattening } from './field';
import { FluxPath, satellites, linkedTrace } from './footprint';
import { JupiterSection, namedSection } from './jupiter';

describe('Jovian auroral footprints', () => {
  it.each(satellites)('joins %s to both cloud surfaces through a full field rotation', (id) => {
    const path = new FluxPath(id);
    for (let t = 0; t < 41; t += 0.5) {
      path.update(t);
      expect(path.moon.y).toBeCloseTo(0, 9);
      expect(path.radial.dot(path.axis)).toBeCloseTo(0, 9);
      expect(path.moon.length()).toBeGreaterThan(1.6);
      for (const end of [path.north, path.south]) {
        expect(end.length()).toBeCloseTo(1, 9);
        const world = end.clone();
        world.y *= flattening;
        const latitude = Math.asin(world.clone().normalize().dot(path.axis));
        expect(path.point(latitude, world.clone()).distanceTo(world)).toBeLessThan(0.0001);
        expect(Math.sign(latitude)).toBe(end === path.north ? 1 : -1);
      }
    }
  });
  it('accepts only known links and direct footprint requests', () => {
    expect(linkedTrace('?footprint=europa')).toBe('europa');
    expect(linkedTrace('?footprint=callisto')).toBeUndefined();
    expect(namedSection('Show me Jupiter’s auroral footprints')).toBe(true);
    expect(namedSection("Show me Io's footprint")).toBe(true);
    for (const q of ['Show me footprints', 'Explain Io’s footprint', 'Show the human footprint', 'Show me Io'])
      expect(namedSection(q)).toBe(false);
  });
  it('keeps the sky clock paused through turning and restores the cutaway zoom', () => {
    const m = new JupiterSection(true),
      back = vi.fn();
    m.magnify(1.5);
    m.command('Trace Europa’s footprint', back);
    m.drag(-1.2, 0.9);
    m.advance(0.04);
    expect(m.opening).toBe(0);
    expect(m.seconds).toBe(0);
    expect(m.pitch).toBe(0.9);
    expect(m.trace).toBe('europa');
    m.command('next moon', back);
    expect(m.trace).toBe('ganymede');
    m.command('back', back);
    expect(m.zoom).toBe(1.5);
    expect(m.layer).toBe('metal');
    expect(m.path).toBeUndefined();
    expect(back).not.toHaveBeenCalled();
  });
});

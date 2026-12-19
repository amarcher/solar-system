import { describe, it, expect, vi } from 'vitest';
import { JupiterSection, namedSection, enterSection, region } from './jupiter';
import { fieldPoint, tilt } from './field';
describe('Inside Jupiter', () => {
  it('distinguishes requests for the illustration from ordinary travel, clouds and questions', () => {
    for (const text of [
      'Stella, can you show me inside Jupiter?',
      'Show Jupiter’s magnetic field',
      'Look inside Jupiter',
      'Slice Jupiter open',
    ]) {
      expect(namedSection(text)).toBe(true);
    }
    for (const text of [
      'What is inside Jupiter?',
      'Where is Jupiter?',
      'Open Jupiter',
      'Show Jupiter',
      'Fly through Jupiter’s clouds',
      'Show the atmosphere',
      'Can I land inside Jupiter?',
      'Show me Saturn’s core',
    ]) {
      expect(enterSection(text)).toBe(false);
      expect(namedSection(text)).toBe(false);
    }
    expect(namedSection('Show the core')).toBe(false);
    expect(enterSection('Show the core')).toBe(true);
  });
  it('selects a region in the displayed section and retires the field when shutting', () => {
    const m = new JupiterSection(false);
    expect([0.1, 0.55, 0.87].map(region)).toEqual(['core', 'metal', 'clouds']);
    m.tap('metal');
    for (let i = 0; i < 100; i++) m.advance(0.02);
    expect(m.opening).toBe(1);
    expect(m.field).toBe(1);
    const back = vi.fn();
    m.command('pause', back);
    const t = m.seconds;
    m.drag(-1, 12);
    for (let i = 0; i < 50; i++) m.advance(0.04);
    expect(m.field).toBe(0);
    expect(m.seconds).toBe(t);
    expect(m.layer).toBeUndefined();
    expect(m.opening).toBe(0);
    expect(m.pitch).toBeLessThan(Math.PI / 2);
    expect(back).not.toHaveBeenCalled();
    m.command('back to Jupiter', back);
    expect(back).toHaveBeenCalledOnce();
  });
  it('supports reduced motion, explicit play and questions without changing selection', () => {
    const m = new JupiterSection(true);
    const back = vi.fn();
    m.command('Highlight metallic hydrogen', back);
    m.advance(0.018);
    expect(m.field).toBe(1);
    expect(m.seconds).toBe(0);
    expect(m.command('What is the core made of?', back)).toContain('Answer in place');
    expect(m.brief()).toContain('Metallic hydrogen highlighted');
    m.command('Show me the fuzzy core', back);
    m.advance(0.02);
    expect(m.field).toBe(0);
    expect(m.brief()).toContain('Diffuse core highlighted');
    m.command('Resume', back);
    m.advance(0.02);
    expect(m.seconds).toBeGreaterThan(0);
  });
  it('uses a centered tilted dipole and preserves the magnetic latitude profile', () => {
    for (const a of [-0.7, -0.3, 0, 0.3, 0.7]) {
      const [x, y, z] = fieldPoint(2, 0.8, a);
      const r = Math.hypot(x, y, z);
      expect(r).toBeCloseTo(2 * Math.cos(a) ** 2, 8);
      expect((-x * Math.sin(tilt) + y * Math.cos(tilt)) / r).toBeCloseTo(Math.sin(a), 8);
    }
  });
});

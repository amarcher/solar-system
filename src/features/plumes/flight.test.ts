import { it, expect, describe, vi } from 'vitest';
import { Vector3 } from 'three';
import {
  gravity,
  radius,
  tests,
  period,
  escapeSpeed,
  trajectory,
  launches,
  sample,
  sources,
  vent,
} from './flight';
import { plumeRequest, Plumes } from './model';

describe('Enceladus plume illustration', () => {
  it('maps a polar survey to the surface and keeps the sources in the polar cap', () => {
    expect(vent(372, 372).distanceTo(new Vector3(0, 1, 0))).toBe(0);
    expect(vent(372, 620).z).toBeLessThan(0);
    expect(vent(550, 372).x).toBeLessThan(0);
    expect(sources.length).toBeGreaterThan(30);
    for (const s of sources) {
      expect(s.length()).toBeCloseTo(1, 8);
      expect(s.y).toBeGreaterThan(Math.cos((25 * Math.PI) / 180));
    }
  });
  it('reproduces the analytic radial apogee and separates impact from escape', () => {
    expect(escapeSpeed).toBeCloseTo(239, 0);
    const v = 150;
    const a = trajectory(v, 0);
    expect(Math.max(...a.points.map((p) => p[1]))).toBeCloseTo(1 / (1 - (v * v) / (2 * gravity * radius)), 4);
    expect(launches[0].speed).toBeLessThan(escapeSpeed);
    expect(launches[1].speed).toBeGreaterThan(escapeSpeed);
    const [snow, ice] = tests;
    expect(sample(snow.points, period, new Vector3()).length()).toBeCloseTo(1, 5);
    expect(sample(ice.points, period, new Vector3()).length()).toBeGreaterThan(3.6);
    for (const { points } of tests) {
      expect(points.every(([x, y]) => Math.hypot(x, y) > 0.99999)).toBe(true);
    }
  });
  it('keeps the flyover behind the room handoff and stops travel after leaving VR', () => {
    const model = new Plumes(false, false);
    const back = vi.fn();
    model.command('Fly through the plumes', back);
    expect(model.view).toBe('limb');
    model.setImmersive(true);
    model.command('Fly through the plumes', back);
    for (let i = 0; i < 320; i++) model.advance(0.02);
    expect(model.crossing).toBeGreaterThan(0);
    const at = model.crossing;
    model.pause();
    model.advance(0.04);
    expect(model.crossing).toBe(at);
    model.setImmersive(false);
    model.setImmersive(true);
    expect(model.view).toBe('limb');
    expect(model.blend).toBe(0);
    expect(back).not.toHaveBeenCalled();
  });
  it('keeps the pole fixed on reduced motion and runs both grains on one clock', () => {
    const model = new Plumes(true);
    model.tap();
    model.advance(0.05);
    expect(model.time).toBe(0);
    expect(model.pitch).toBeGreaterThan(1.5);
    model.toggle();
    model.pause();
    model.advance(0.05);
    expect(model.testTime).toBe(12);
    model.pause();
    model.advance(0.05);
    expect(model.testTime).toBe(12);
    expect(model.command('Where is the E ring?', () => {})).toContain('Answer in place');
    expect(model.compare).toBe(true);
  });
  it('distinguishes an invitation to travel from a question or a different world', () => {
    expect(plumeRequest('Are there plumes on Enceladus?')).toBe(false);
    expect(plumeRequest('Fly through the plumes')).toBe(false);
    const m = new Plumes(false);
    m.command('Show me Enceladus’s tiger stripes', () => {});
    expect(m.view).toBe('pole');
    m.command('Fly through the plumes of Io', () => {});
    expect(m.view).toBe('pole');
    m.command('Fly through Enceladus’s plumes', () => {});
    expect(m.view).toBe('pass');
    expect(plumeRequest('Show me the jets on Io', true)).toBe(false);
    expect(plumeRequest('Stella, can you show me the plumes of Enceladus?')).toBe(true);
    expect(plumeRequest('Show me Enceladus’s tiger stripes')).toBe(true);
    expect(plumeRequest('Show me the tiger stripes', true)).toBe(true);
  });
});

it('returns from Saturn to the chosen bearing and lens without rewinding the crossing', () => {
  const m = new Plumes(true);
  const back = vi.fn();
  m.go('pass');
  m.drag(0.04, 0.15);
  m.magnify(1.2);
  m.advance(0.05);
  const crossing = m.crossing;
  expect(m.command('Why are the rings so thin?', back)).toContain('edge-on');
  expect(m.inspectingShadow).toBe(false);
  m.command('Show me the ring shadows', back);
  expect(m.zoom).toBeGreaterThan(2);
  m.advance(0.05);
  expect(m.crossing).toBeGreaterThan(crossing);
  m.pause();
  const held = m.time;
  m.command('Look at the ring shadow', back);
  m.command('Back', back);
  expect(m.target).toBeCloseTo(0.04, 12);
  expect([m.pitch, m.zoom]).toEqual([0.15, 1.2]);
  expect(m.time).toBe(held);
  expect(m.paused).toBe(true);
  expect(back).not.toHaveBeenCalled();
  m.inspectShadow();
  m.go('pole');
  expect(m.inspectingShadow).toBe(false);
});

it('offers the shadow direction without steering a headset', () => {
  const m = new Plumes(true, true, true);
  m.go('pass');
  const aim = [m.target, m.pitch, m.zoom];
  expect(m.command('Show me the ring shadows', vi.fn())).toContain('Turn toward Saturn');
  expect([m.target, m.pitch, m.zoom]).toEqual(aim);
  expect(m.inspectingShadow).toBe(false);
});

import { expect, it } from 'vitest';
import { getMoonById } from '../../data/moons';
import { eruption, fountainSeeds, grainCount, stereoGrainCount, plumeArcs, plumeCycle, plumeRequest } from './ioEruption';

it('compares the two Galileo heights at the same sideways speed', () => {
  const io = getMoonById('io')!;
  const radius = io.diameter * 500;
  expect(plumeArcs.map((a) => [a.name, a.km])).toEqual([
    ['Prometheus', 75],
    ['Pillan', 140],
  ]);
  for (const arc of plumeArcs) {
    const height = (s: number) => arc.speed * s - 0.5 * io.gravity * s * s;
    expect(height(arc.flight / 2)).toBeCloseTo(arc.km * 1000);
    expect(arc.height * radius).toBeCloseTo(height(arc.flight / 2));
    expect(height(arc.flight)).toBeCloseTo(0);
    expect((arc.range * radius) / arc.flight).toBeCloseTo(100);
  }
  expect(plumeArcs[0].flight).toBeLessThan(plumeArcs[1].flight);
  expect(plumeCycle).toBeGreaterThan(plumeArcs[1].flight);
});
it('keeps the illustration separate from photo and travel requests', () => {
  for (const command of [
    'Stella, can we compare the two plumes?',
    'Compare plume heights',
    'Show me Prometheus and Pillan',
    'Trace the grains',
  ])
    expect(plumeRequest(command, false)).toBe('show');
  for (const command of [
    'Show me Galileo’s photo of the plume',
    'Show me Pillan',
    'Show me the plume on Io',
    'Fly to Europa',
  ])
    expect(plumeRequest(command, true)).toBeUndefined();
  expect(plumeRequest('Why does the blue grain go farther?', true)).toBe('explain');
  expect(plumeRequest('What are those lines?', false)).toBeUndefined();
  expect(plumeRequest('Hide the plume paths', true)).toBe('hide');
});

it('keeps a complete fountain and a physical vertical speed at both draw budgets', () => {
  const seeds = fountainSeeds();
  expect(seeds.length).toBe(grainCount * 4);
  const streams = new Set<number>();
  let low = Infinity, high = 0;
  const bins = Array(16).fill(0);
  for (let i = 0; i < grainCount; i++) {
    const [angle, speed, phase, lateral] = seeds.subarray(i * 4, i * 4 + 4);
    const apexRatio = speed ** 2 - (lateral * eruption.spread) ** 2;
    low = Math.min(low, apexRatio);
    high = Math.max(high, apexRatio);
    streams.add(speed);
    bins[Math.floor(phase * bins.length)]++;
    if (i + 1 === stereoGrainCount || i + 1 === grainCount) {
      expect(streams.size).toBe(160);
      expect(low).toBeGreaterThan(0);
      expect(high).toBeGreaterThan(.97);
      expect(high).toBeLessThanOrEqual(1);
      expect(Math.min(...bins)).toBeGreaterThan(.9 * (i + 1) / bins.length);
      expect(Number.isFinite(angle)).toBe(true);
    }
  }
});

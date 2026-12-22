import { beforeAll, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { preload, loadedEngine } from './AstronomyService';
import { comparePull, approachTime } from './jovianMeetings';
import {
  eclipseAt,
  inShadow,
  jovianLight,
  midpoint,
  shadowPassages,
  shadowCommand,
  trio,
} from './jovianLight';

beforeAll(async () => {
  await preload();
});
it('keeps the sunward side lit and respects Jupiter’s flattened limb and penumbra', () => {
  const sun = new Vector3(750000000, 0, 0);
  const light = (x: number, y: number, z: number) => eclipseAt(new Vector3(x, y, z), sun, 1821.6).light;
  expect(light(421000, 0, 0)).toBe(1);
  expect(light(-421000, 0, 0)).toBe(0);
  expect(light(-421000, 69200, 0)).toBe(1);
  expect(light(-421000, 0, 69200)).toBe(0);
  expect(light(-421000, 0, 71532)).toBeCloseTo(0.5, 2);
});

it.each(['inner', 'outer'] as const)(
  'compares %s eclipses with angular discs seen directly from each moon in EQJ',
  (pair) => {
    const comparison = comparePull(pair, pair === 'inner' ? 1797640490965 : 1797792811028)!;
    const A = loadedEngine();
    const passages = shadowPassages(comparison);
    expect(passages.length).toBeGreaterThan(0);
    for (const pass of passages) {
      expect(pass.start).toBeGreaterThanOrEqual(comparison.opposition);
      expect(pass.end).toBeLessThanOrEqual(comparison.alignment);
      expect(jovianLight(midpoint(pass)).shadows[trio.indexOf(pass.id)].light).toBe(0);
    }
    for (let t = comparison.opposition; t < comparison.alignment; t += 300000) {
      const date = new Date(t),
        j = A.HelioVector(A.Body.Jupiter, date),
        moons = A.JupiterMoons(date);
      trio.forEach((id, i) => {
        const m = moons[id];
        const toJupiter = new Vector3(-m.x, -m.y, -m.z).multiplyScalar(A.KM_PER_AU);
        const toSun = toJupiter.clone().addScaledVector(new Vector3(j.x, j.y, j.z), -A.KM_PER_AU);
        const outerAngle = toJupiter.angleTo(toSun) + Math.asin(696350 / toSun.length());
        const inside = passages.some((p) => p.id === id && t >= p.start && t <= p.end);
        if (outerAngle < Math.asin(66854 / toJupiter.length())) expect(inside).toBe(true);
        if (outerAngle > Math.asin(71492 / toJupiter.length())) expect(inside).toBe(false);
        const clearance = jovianLight(t).shadows[i].clearance;
        if (Math.abs(clearance) > 20) expect(inside).toBe(clearance < 0);
      });
    }
  },
);
it('reports without moving, jumps on request and stays within the selected approach', () => {
  const comp = comparePull('inner', 1797640490965)!;
  let t = comp.opposition;
  const say = (text: string) =>
    shadowCommand(text, comp, t, (v) => {
      t = approachTime(comp, v);
    });
  expect(say('When is the next eclipse?')).toContain('Clock unchanged');
  expect(t).toBe(comp.opposition);
  expect(say('Show me Io in Jupiter’s shadow')).toContain('Paused on Io');
  expect(inShadow(t)).toContain('Io');
  expect(say('Which moon is in shadow?')).toContain('Io');
  expect(say('Show the lunar eclipse')).toBeUndefined();
  const outer = comparePull('outer', 1797792811028)!;
  const both = shadowCommand('Show me a double eclipse', outer, t, (v) => {
    t = approachTime(outer, v);
  });
  expect(both).toMatch(/Europa and Ganymede/);
  expect(inShadow(t)).toBe('Europa and Ganymede');
});

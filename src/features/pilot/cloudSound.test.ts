import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { plumeStrength, windAt } from './cloudSound';
import { jovianField } from './jovianClouds';

describe('atmospheric wind', () => {
  it('wraps the same four-channel volume across negative and positive boundaries', () => {
    const data = new Uint8Array(64 ** 3 * 4);
    const half = 6 / 64;
    data[0] = data[3] = 255;
    expect(plumeStrength(data, half, half, half)).toBe(1);
    expect(plumeStrength(data, 12 + half, half - 12, half)).toBe(1);
    expect(plumeStrength(data, -half, half, half)).toBe(0);
    expect(plumeStrength(data, half * 0.4, half, half)).toBeGreaterThan(0);
    expect(plumeStrength(data, half * 0.4, half, half)).toBeLessThan(1);
  });
  it('tracks the moving field and reduces the close layer on ascent', () => {
    const texture = jovianField();
    const data = texture.image.data as Uint8Array;
    const source = new Vector3();
    const eye = new Vector3(0, 0, 1.012);
    const sample = (time: number) => windAt('jupiter', eye, time, data, source);
    const towers = Array.from({ length: 900 }, (_, i) => sample(i).tower);
    expect(Math.max(...towers)).toBeGreaterThan(0.5);
    expect(Math.min(...towers)).toBe(0);
    const peak = towers.indexOf(Math.max(...towers));
    const close = sample(peak);
    eye.z = 1.034;
    expect(sample(peak).tower).toBeCloseTo(close.tower);
    expect(sample(peak).near).toBe(0);
    expect(close.near).toBeGreaterThan(0.98);
    texture.dispose();
  });
  it('follows the sign of the painted shear and remains defined at either pole', () => {
    const data = new Uint8Array(64 ** 3);
    const source = new Vector3();
    for (const world of ['saturn', 'neptune', 'uranus'] as const) {
      windAt(world, new Vector3(0, 0, 1.02), 1, data, source);
      expect(Math.sign(source.x)).toBe(world === 'uranus' ? 1 : -1);
      for (const y of [-1.02, 1.02]) {
        windAt(world, new Vector3(0, y, 0), 1, data, source);
        expect(source.length()).toBeCloseTo(1);
      }
    }
  });
});

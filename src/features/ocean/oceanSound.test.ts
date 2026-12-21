import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { bearing } from './oceanSound';

describe('ocean sound relative to the listener', () => {
  const seam = new Vector3(-5, 4, -4);
  const ear = new Vector3(1, 0, 0);
  const right = new Vector3(1, 0, 0);
  it('keeps the ice in place when the listener turns around', () => {
    const initial = bearing(seam, ear, right);
    expect(initial).toBeLessThan(0);
    expect(bearing(seam, ear, right.clone().negate())).toBeCloseTo(-initial);
  });
  it('centers an overhead source and avoids a singularity at a vent', () => {
    expect(bearing(new Vector3(1, 4, 0), ear, right)).toBe(0);
    expect(bearing(ear, ear, right)).toBe(0);
  });
});

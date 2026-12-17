import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { bodyInReach, isPoking } from './arTouch';

describe('isPoking', () => {
  const straight = [new Vector3(0, 0, 0), new Vector3(0, 0, -0.04), new Vector3(0, 0, -0.065), new Vector3(0, 0, -0.085)];

  it('accepts a straight finger with the thumb out of the way', () => {
    expect(isPoking([...straight, new Vector3(0.05, -0.02, -0.02)])).toBe(true);
  });

  it('rejects a curled finger', () => {
    const curled = [new Vector3(0, 0, 0), new Vector3(0, 0, -0.04), new Vector3(0, -0.025, -0.04), new Vector3(0, -0.03, -0.02)];
    expect(isPoking([...curled, new Vector3(0.05, -0.02, -0.02)])).toBe(false);
  });

  it('rejects a pinch, even with a fairly straight finger', () => {
    expect(isPoking([...straight, new Vector3(0, -0.01, -0.08)])).toBe(false);
  });

  it('rejects a hand that is not tracked', () => {
    expect(isPoking([new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()])).toBe(false);
  });
});

describe('bodyInReach', () => {
  const bodies = [{ id: 'big', radius: 2, at: new Vector3(0, 0, 0) }, { id: 'small', radius: 0.2, at: new Vector3(5, 0, 0) }];
  const find = (tip: Vector3, reach: number) => bodyInReach(tip, bodies, (body) => body.at, reach)?.id ?? null;

  it('finds a body when the fingertip is at or inside its surface', () => {
    expect(find(new Vector3(2.5, 0, 0), 1)).toBe('big');
    expect(find(new Vector3(0.3, 0, 0), 1)).toBe('big');
  });

  it('uses the enlarged visible surface for a tabletop poke only', () => {
    const tip = new Vector3(5.6, 0, 0);
    expect(find(tip, 0.1)).toBeNull();
    expect(bodyInReach(tip, bodies, b => b.at, 0.1, b => b.radius + 0.48)?.id).toBe('small');
  });

  it('gives nothing when every body is out of reach', () => {
    expect(find(new Vector3(3.5, 0, 0), 1)).toBeNull();
  });

  it('picks the nearer surface when two are in reach', () => {
    expect(find(new Vector3(4.5, 0, 0), 3)).toBe('small');
  });
});

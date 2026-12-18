import { expect, it } from 'vitest';
import { orbitRibbon } from './orbitRibbon';

it('preserves the sampled 3D path with a continuous stroke across the seam', () => {
  const points = new Float32Array([3,0,0, 0,1,2, -2,0,0, 0,-1,-2]);
  const original = points.slice();
  const shape = orbitRibbon(points);
  expect(points).toEqual(original);
  for (let i = 0; i < 4; i++) {
    const point = points.slice(i*3, i*3+3);
    const a = i*6;
    expect(shape.positions.slice(a,a+3)).toEqual(point);
    expect(shape.positions.slice(a+3,a+6)).toEqual(point);
    expect([...shape.sides.slice(2*i,2*i+2)]).toEqual([-1,1]);
    expect(shape.tangents.slice(a,a+3)).toEqual(shape.tangents.slice(a+3,a+6));
  }
  expect([...shape.tangents.slice(0,3)]).toEqual([0,2,4]);
  expect([...shape.triangles.slice(-6)]).toEqual([6,7,0,0,7,1]);
});

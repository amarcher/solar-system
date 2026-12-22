import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Vector2, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { MelasFlight, canyonRequest, floorAt, suggestedCrossing } from './melasFlight';
import { reliefView } from './melasModel';

const bytes = gunzipSync(readFileSync('public/terrain/melas.bin'));
const grid = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const view = suggestedCrossing({ ...reliefView(), grid });
const heading = new Vector3(1, 0, -2).normalize();
const pin = (x: number, z: number) => new Vector2(x / 255, 1 - z / 191);

it('keeps a level heading and clears the terrain in both directions, including the map edges', () => {
  for (const marks of [
    view.marks,
    [pin(56, 104), pin(120, 104)],
    [pin(120, 104), pin(56, 104)],
    [pin(0, 0), pin(255, 191)],
    [pin(255, 0), pin(0, 191)],
    [pin(1, 0), pin(0, 0)],
  ]) {
    const f = new MelasFlight({ ...view, marks }, new Vector3(), heading);
    expect(
      f.end
        .clone()
        .sub(f.start)
        .normalize()
        .applyAxisAngle(new Vector3(0, 1, 0), f.yaw)
        .dot(heading),
    ).toBeCloseTo(1);
    f.command('go');
    let min = Infinity;
    for (let i = 0; i < 12000 && !f.arrived; i++) {
      f.advance(1 / 72);
      for (const offset of [-200, 0, 200])
        min = Math.min(min, f.eye.y - floorAt(grid, f.eye.x + offset, f.eye.z - offset));
    }
    expect(min).toBeGreaterThan(450);
    expect(f.arrived).toBe(true);
    expect(f.moving).toBe(false);
    expect(f.eye.x).toBeCloseTo(f.end.x);
    expect(f.eye.z).toBeCloseTo(f.end.z);
  }
});
it('starts still, limits lost frames and resumes from a hover', () => {
  const f = new MelasFlight(view, new Vector3(), heading);
  f.advance(3);
  expect(f.distance).toBe(0);
  f.command('go');
  f.advance(3);
  expect(f.distance).toBeLessThan(4);
  const held = f.eye.clone();
  f.command('hold');
  f.advance(3);
  expect(f.eye).toEqual(held);
  f.command('go');
  f.advance(0.02);
  expect(f.eye).not.toEqual(held);
  f.command('restart');
  expect(f.distance).toBe(0);
  expect(f.moving).toBe(false);
});
it('reserves generic speech for active flight', () => {
  expect(canyonRequest('Fly this route', false)).toBe('enter');
  expect(canyonRequest('Pause', false)).toBeUndefined();
  expect(canyonRequest('Stella, can we start flying?', true)).toBe('go');
  expect(canyonRequest('How high are we?', true)).toBe('read');
  expect(canyonRequest('Back to the map', true)).toBe('back');
  expect(canyonRequest('Fly to Titan', true)).toBeUndefined();
});

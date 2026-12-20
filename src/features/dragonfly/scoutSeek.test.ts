import { expect, it } from 'vitest';
import { BufferGeometry, Float32BufferAttribute, Mesh, Raycaster, Vector3 } from 'three';
import { pathPicker, seekRequest, seekScout } from './scoutSeek';
import { rotorMotion } from './rotors';
import { sampleScout, scoutFlight } from './scout';

it('separates simulated flight times from generic guide and playback requests', () => {
  expect(seekRequest('show me the highest point')).toBe(14);
  expect(seekRequest('rewind to liftoff')).toBe(3.5);
  expect(seekRequest('show the landing')).toBe(23);
  expect(seekRequest('pause at 11.5 seconds')).toBe(11.5);
  expect(seekRequest('jump to 0 seconds')).toBe(0);
  for (const q of ['show the flight path', 'do not jump to 10 seconds', 'go to titan', 'pause flight'])
    expect(seekRequest(q)).toBeUndefined();
});

it('rebuilds the aircraft, rotors and dust at a selected instant in either direction', () => {
  const motion = rotorMotion();
  const sources = motion.sources;
  for (const time of [3, 14, 22, 4, 28, 0, 8.1]) {
    const pose = seekScout(1.45, true, time, motion);
    const reference = sampleScout(scoutFlight(1.45, true), time);
    expect(pose.position).toEqual(reference.position);
    expect(pose.rotation).toEqual(reference.rotation);
    expect(pose.guide && pose.fixed).toBe(true);
    expect(motion.sources).toBe(sources);
    expect(motion.thrust).toBe(reference.blur);
    if (time === 3) expect(pose.wash.strength).toBeGreaterThan(0.8);
    if (time === 14 || time === 0) expect(pose.wash.strength).toBe(0);
  }
});

it('interpolates time on a transformed path and ignores the ruler, misses and rays behind the eye', () => {
  const geometry = new BufferGeometry();
  const pairs = (values: number[][]) =>
    new Float32BufferAttribute(
      values.flatMap((v) => [...v, ...v]),
      3,
    );
  geometry.setAttribute(
    'position',
    pairs([
      [-1, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      [0, 3, 0],
    ]),
  );
  geometry.setAttribute(
    'station',
    pairs([
      [0, 8, 0],
      [1, 10, 0],
      [0, -1, 0],
      [1, -1, 0],
    ]),
  );
  const mesh = new Mesh(geometry);
  mesh.raycast = pathPicker();
  mesh.position.set(1, 1, -4);
  mesh.updateMatrixWorld();
  const pick = (y: number, z = -1) =>
    new Raycaster(new Vector3(1.5, y, 0), new Vector3(0, 0, z)).intersectObject(mesh);
  expect(pick(1)[0].index).toBe(9500);
  expect(pick(1.05)[0].index).toBe(9500);
  expect(pick(2)).toEqual([]);
  expect(pick(1, 1)).toEqual([]);
});

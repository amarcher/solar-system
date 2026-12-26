import { expect, it } from 'vitest';
import { BufferGeometry, Float32BufferAttribute, Mesh, Raycaster, Vector3 } from 'three';
import { scoutDrag, pathPicker, seekRequest, seekScout } from './scoutSeek';
import { advanceWash, washState } from './washField';
import { advanceRotors, rotorMotion } from './rotors';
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

it('keeps one pointer in charge and publishes only its final pose, even after leaving the line', () => {
  const flight = scoutFlight(0.3, false);
  const motion = rotorMotion();
  const released: number[] = [];
  const drag = scoutDrag((f) => released.push(f.seconds));
  expect(drag.start(1, flight)).toBe(false);
  flight.guide = true;
  flight.stopAtTop = true;
  expect(drag.start(1, flight)).toBe(true);
  expect(drag.start(2, flight)).toBe(false);
  drag.move(1, flight, 14, motion);
  drag.move(2, flight, 3, motion);
  drag.end(2);
  expect(flight.seconds).toBe(14);
  expect(flight.stopAtTop).toBe(false);
  drag.move(1, flight, 5, motion);
  drag.move(1, flight, undefined, motion);
  drag.move(1, flight, NaN, motion);
  expect(released).toEqual([]);
  drag.end();
  drag.move(1, flight, 18, motion);
  drag.end(1);
  expect(released).toEqual([5]);
  expect(flight.seconds).toBe(5);
});

it('matches replay from launch for backward seeks, fractional times and new bearings', () => {
  for (const time of [27.94, 3.14, 14, 0, 24.352, 1.2, 28]) {
    const reference = scoutFlight(time, true);
    const blades = rotorMotion();
    const wash = washState();
    for (let i = 1; i <= Math.ceil(time * 30); i++) {
      const end = Math.min(i / 30, time);
      const dt = end - reference.seconds;
      sampleScout(reference, end);
      advanceRotors(blades, true, dt, reference.blur, Math.min(1, 28 - end));
      advanceWash(wash, dt, blades.speed, reference.height);
    }
    const motion = rotorMotion();
    const actual = seekScout(time, true, time, motion);
    expect(actual.position).toEqual(reference.position);
    expect(actual.wash).toEqual(wash);
    expect(motion).toEqual(blades);
  }
});

it('keeps landing separate from liftoff where both traces coincide', () => {
  const geometry = new BufferGeometry();
  const rows = [
    [0, 3],
    [1, 4],
    [1, 24],
    [0, 25],
  ];
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      rows.flatMap(([y]) => [0, y, -5, 0, y, -5]),
      3,
    ),
  );
  geometry.setAttribute(
    'station',
    new Float32BufferAttribute(
      rows.flatMap(([, t]) => [0, t, -1, 0, t, 1]),
      3,
    ),
  );
  const mesh = new Mesh(geometry);
  const ray = new Raycaster(new Vector3(0, 0.5, 0), new Vector3(0, 0, -1));
  for (const previous of [4, 24]) {
    mesh.raycast = pathPicker(() => previous);
    expect(ray.intersectObject(mesh)[0].index).toBe(previous === 4 ? 3500 : 24500);
  }
});

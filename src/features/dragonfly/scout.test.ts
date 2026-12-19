import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { duneHeight } from '../pilot/titan';
import { pad, parkedPose, sampleScout, scoutDuration, scoutFlight, scoutRequest } from './scout';

it('leaves on request and distinguishes a scouting loop from personal flight', () => {
  expect(scoutRequest('fly dragonfly')).toBe('launch');
  expect(scoutRequest('launch dragonfly over the dunes')).toBe('launch');
  expect(scoutRequest('pause flight')).toBe('pause');
  expect(scoutRequest('resume scouting flight')).toBe('resume');
  for (const text of [
    'can dragonfly fly',
    'fly',
    'fly over dunes',
    'stop the rotors',
    'do not fly dragonfly',
  ])
    expect(scoutRequest(text)).toBeUndefined();
});
it('clears the terrain around every viewing station and returns to the same skid plane', () => {
  const p = new Vector3();
  let min = Infinity,
    speed = 0,
    clearance = Infinity;
  for (let k = 0; k < 32; k++) {
    const bearing = (k * Math.PI) / 16;
    const f = scoutFlight(bearing, true);
    const previous = pad.clone();
    for (let i = 0; i <= scoutDuration * 20; i++) {
      sampleScout(f, i / 20);
      speed = Math.max(speed, f.position.distanceTo(previous) * 20);
      previous.copy(f.position);
      if (f.height < 0.35) continue;
      // Endpoints of the straight runs on the printable skids.
      for (const x of [-0.733, 0.733])
        for (const z of [-1.073, 0.588]) {
          p.set(x, 0, z).applyQuaternion(f.rotation).add(f.position);
          min = Math.min(min, p.y - duneHeight(p.x, p.z));
        }
      for (let j = 0; j < 12; j++) {
        const yaw = (Math.PI * j) / 6;
        p.set(Math.sin(yaw), 0, Math.cos(yaw))
          .multiplyScalar(4.25 + f.follow * 2.68)
          .add(f.position);
        clearance = Math.min(clearance, p.y + 1.18 - duneHeight(p.x, p.z));
      }
    }
    expect(f.position.distanceTo(pad)).toBeLessThan(1e-12);
    expect(f.rotation.angleTo(parkedPose)).toBeLessThan(1e-6);
    expect(f.blur).toBe(0);
  }
  console.log({ min, speed, clearance });
  expect(speed).toBeLessThan(5);
  expect(min).toBeGreaterThan(0.2);
  expect(clearance).toBeGreaterThan(0.2);
});

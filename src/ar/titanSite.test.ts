import { expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { pad, scoutFlight, sampleScout, scoutDuration } from '../features/dragonfly/scout';
import { followScout, circleDragonfly, pointDune, stepToDune, stepToDragonfly, advanceTitan, steerTitan, titanAnchor, titanSpot } from './titanSite';
import { lander, titanFloor } from '../features/pilot/titan';
import { shore } from '../features/pilot/kraken';
import { arSceneContext } from './arVoice';

it.each(['titan', 'kraken'] as const)(
  'anchors the viewer at %s with a level horizon and metric tracking',
  (site) => {
    const head = new Vector3(0.74, 1.26, -0.9);
    const forward = new Vector3(0.7, -0.3, 0.8).normalize();
    const { turn, position, x, z, mare } = titanAnchor(site, head, forward);
    const eye = head.clone().applyQuaternion(turn).add(position);
    expect(eye.x).toBeCloseTo(x, 9);
    expect(eye.z).toBeCloseTo(z, 9);
    expect(eye.y - titanFloor(x, z, mare)).toBeCloseTo(head.y, 9);
    expect(forward.applyQuaternion(turn).setY(0).normalize().z).toBeCloseTo(-1);
    expect(new Vector3(0, 1, 0).applyQuaternion(turn).y).toBeCloseTo(1);
    const lean = head.clone().addScalar(0.1).applyQuaternion(turn).add(position);
    expect(lean.distanceTo(eye)).toBeCloseTo(Math.sqrt(0.03), 9);
  },
);

it('keeps the stationary shore observer above the waves on dry terrain', () => {
  const { x, z } = titanAnchor('kraken', new Vector3(), new Vector3(0, 0, -1));
  for (let dx = -1; dx <= 1; dx += 0.25)
    for (let dz = -1; dz <= 1; dz += 0.25) expect(shore(x + dx, z + dz)).toBeGreaterThan(0.33);
  expect(shore(x - 2.6, z - 10)).toBeLessThan(0);
});
it('identifies the local landscape only in VR and distinguishes stopped waves', () => {
  expect(arSceneContext('saturn', true, 'all', '', '', 'kraken', true)).toContain('Waves paused');
  expect(arSceneContext('saturn', true, 'all', '', '', 'titan')).toContain('Dragonfly');
  expect(arSceneContext('saturn', false, 'all', '', '', 'titan')).not.toContain('Stationary surface');
});

it('only offers a saved viewpoint in the VR model that has one', () => {
  const model = (vr: boolean, saved?: 'titan' | 'kraken') =>
    arSceneContext('titan', vr, 'all', '', '', undefined, false, undefined, saved);
  expect(model(true, 'kraken')).toContain('Saved Titan viewpoint at Kraken Mare');
  expect(model(true, 'titan')).toContain('Saved Titan viewpoint at the dunes');
  expect(model(false, 'titan')).not.toContain('Saved Titan viewpoint');
  expect(model(true)).not.toContain('Saved Titan viewpoint');
});

it('flies over ridges without forcing head motion or dropping through them', () => {
  let lowest = Infinity,
    maxVertical = 0,
    shortest = Infinity;
  for (let i = 0; i < 16; i++) {
    const head = new Vector3(0.27, 1.57, -0.13);
    const a = titanAnchor('titan', head, new Vector3(0, 0, -1));
    const bearing = (i * Math.PI) / 8;
    expect(steerTitan(a, 'fly', new Vector3(Math.sin(bearing), -0.45, -Math.cos(bearing)))).toBe(true);
    for (let n = 0; n < 3600; n++) {
      const old = a.position.y;
      advanceTitan(a, 1 / 30);
      if (n > 150) lowest = Math.min(lowest, a.height - titanFloor(a.x, a.z));
      maxVertical = Math.max(maxVertical, 30 * Math.abs(a.position.y - old));
    }
    shortest = Math.min(shortest, Math.hypot(a.x, a.z));
    expect(a.turn.angleTo(titanAnchor('titan', head, new Vector3(0, 0, -1)).turn)).toBeCloseTo(0);
    const at = a.position.clone();
    steerTitan(a, 'hover', head);
    advanceTitan(a, 0.05);
    expect(a.position.equals(at)).toBe(true);
    const restored = titanAnchor('titan', new Vector3(1, 1.57, 0), new Vector3(1, 0, 0), a);
    expect(restored.motion).toBe('hover');
    expect(restored.position.y).toBeCloseTo(at.y, 10);
    steerTitan(restored, 'touchdown', head);
    for (let n = 0; n < 600; n++) advanceTitan(restored, 1 / 30);
    expect(restored.motion).toBe('ground');
    expect(restored.height).toBeCloseTo(titanFloor(a.x, a.z), 8);
  }
  console.log({ lowest, maxVertical, shortest });
  expect(maxVertical).toBeLessThan(1.501);
  expect(lowest).toBeGreaterThan(1);
  expect(shortest).toBeGreaterThan(200);
});
it('rejects open water landings and vertical headings', () => {
  const here = new Vector3(0, 1.5, 0),
    north = new Vector3(0, 0, -1);
  expect(steerTitan(titanAnchor('kraken', here, north), 'touchdown', north)).toBe(false);
  expect(steerTitan(titanAnchor('titan', here, north), 'fly', here)).toBe(false);
});

it('flies across Kraken Mare and brakes for banks with room for a tracked lean', () => {
  let minimum = Infinity,
    ahead = Infinity,
    peak = -Infinity,
    fastest = 0,
    shortest = Infinity;
  for (let i = 0; i < 16; i++) {
    const eye = new Vector3(0.28, 1.5, -0.06);
    const a = titanAnchor('kraken', eye, new Vector3(0, 0, -1));
    const bearing = (i * Math.PI) / 8;
    const heading = new Vector3(Math.sin(bearing), 0, -Math.cos(bearing));
    expect(steerTitan(a, 'fly', heading)).toBe(true);
    for (let n = 0; n < 1500; n++) {
      const old = a.height;
      advanceTitan(a, 0.05);
      fastest = Math.max(fastest, Math.abs(a.height - old) * 20);
      if (n < 100) continue;
      for (const side of [-0.8, 0, 0.8]) {
        const x = a.x + heading.z * side,
          z = a.z - heading.x * side;
        minimum = Math.min(minimum, a.height - titanFloor(x, z, true));
        ahead = Math.min(ahead, a.height - titanFloor(x + heading.x, z + heading.z, true));
      }
      peak = Math.max(peak, shore(a.x, a.z));
    }
    shortest = Math.min(shortest, Math.hypot(a.x + 26, a.z - 246));
    expect(steerTitan(a, 'hover', heading)).toBe(true);
    expect(steerTitan(a, 'touchdown', heading)).toBe(false);
    expect(a.motion).toBe('hover');
    const restored = titanAnchor('kraken', eye, heading, a);
    expect(restored.position.toArray()).toEqual(a.position.toArray());
  }
  console.log({ minimum, ahead, peak, fastest, shortest });
  expect(peak).toBeGreaterThan(10);
  expect(minimum).toBeGreaterThan(1);
  expect(ahead).toBeGreaterThan(0.5);
  expect(fastest).toBeLessThan(1.501);
  expect(shortest).toBeGreaterThan(100);
});

it('holds a VR hover if a landing would put the headset in the rotorcraft', () => {
  const fwd = new Vector3(0, 0, -1);
  const a = titanAnchor('titan', new Vector3(0, 1.6, 0), fwd);
  steerTitan(a, 'fly', fwd);
  for (let i = 0; i < 300 && a.z > -6.4; i++) {
    advanceTitan(a, 0.05);
    if (a.z < -4) expect(a.height).toBeGreaterThan(4.4);
  }
  expect(steerTitan(a, 'touchdown', fwd)).toBe(false);
  expect(a.motion).toBe('hover');
});

it('steps toward the rotorcraft from a rotated room and returns to the actual tracked spot', () => {
  const head = new Vector3(0.9, 1.6, -0.4);
  const forward = new Vector3(1, 0, 0);
  const site = titanAnchor('titan', head, forward);
  head.z += 0.55;
  const world = head.clone().applyQuaternion(site.turn).add(site.position);
  const { anchor, previous } = stepToDragonfly(site, head)!;
  expect(anchor.turn.equals(site.turn)).toBe(true);
  expect(Math.hypot(anchor.x - lander.x, anchor.z - lander.z)).toBeCloseTo(3.35);
  expect(anchor.height).toBeCloseTo(titanFloor(anchor.x, anchor.z));
  head.x -= 0.4;
  const restored = titanAnchor('titan', head, forward, previous);
  expect(head.clone().applyQuaternion(restored.turn).add(restored.position).distanceTo(world)).toBeLessThan(
    1e-6,
  );
  expect(stepToDragonfly(titanAnchor('kraken', head, forward), head)).toBeUndefined();
  expect(stepToDragonfly(site, new Vector3(44, 0, 0))).toBeUndefined();
  steerTitan(site, 'fly', forward);
  expect(stepToDragonfly(site, head)).toBeUndefined();
});

it.each(['headland', 'basin', 'islands', 'narrows'] as const)(
  'arrives at the %s over liquid with no induced movement and a level horizon',
  (passage) => {
    const head = new Vector3(0.7, 1.35, -0.4);
    const gaze = new Vector3(1, 0, 0);
    const anchor = titanAnchor('kraken', head, gaze, undefined, passage);
    const eye = head.clone().applyQuaternion(anchor.turn).add(anchor.position);
    expect(anchor.motion).toBe('hover');
    expect(shore(eye.x, eye.z)).toBeLessThan(0);
    expect(eye.y).toBeCloseTo(4.35);
    expect(gaze.applyQuaternion(anchor.turn).z).toBeCloseTo(-1);
    advanceTitan(anchor, 0.05);
    expect(anchor.z).toBeCloseTo(eye.z);
    expect(anchor.speed).toBe(0);
  },
);

it('returns from a passage to the tracked location in a turned room without resuming flight', () => {
  const head = new Vector3(-0.3, 1.6, 0.4);
  const forward = new Vector3(1, 0, 0);
  const anchor = titanAnchor('kraken', head, forward, undefined, 'basin');
  steerTitan(anchor, 'fly', forward);
  head.x += 0.43;
  const location = head.clone().applyQuaternion(anchor.turn).add(anchor.position);
  const saved = titanSpot(anchor, head);
  for (let i = 0; i < 90; i++) advanceTitan(anchor, 1 / 60);
  head.z -= 0.65;
  const restored = titanAnchor('kraken', head, forward, saved);
  const eye = head.clone().applyQuaternion(restored.turn).add(restored.position);
  expect(eye.distanceTo(location)).toBeLessThan(1e-6);
  expect(restored.motion).toBe('hover');
  expect(restored.speed).toBe(0);
});

it('projects a rotated room ray onto the dunes and retains head pose across a deliberate step', () => {
  const head = new Vector3(1, 1.57, -0.45);
  const direction = new Vector3(-1, 0, 0);
  const anchor = titanAnchor('titan', head, direction);
  const aim = new Quaternion().setFromUnitVectors(
    new Vector3(0, 0, -1), new Vector3(-1, -.19, .62).normalize(),
  );
  const hit = pointDune(anchor, head, aim)!;
  expect(hit.x).toBeLessThan(-3);
  expect(hit.z).toBeLessThan(-5);
  expect(hit.x / hit.z).toBeCloseTo(.62, 5);
  const moved = stepToDune(anchor, head, hit);
  const at = head.clone().applyQuaternion(moved.anchor.turn).add(moved.anchor.position);
  expect(at.x).toBeCloseTo(hit.x);
  expect(at.z).toBeCloseTo(hit.z);
  expect(at.y).toBeCloseTo(titanFloor(hit.x, hit.z) + head.y);
  expect(moved.anchor.turn.equals(anchor.turn)).toBe(true);
  expect(moved.anchor.motion).toBe('ground');
  expect(pointDune(titanAnchor('kraken', head, direction), head, aim)).toBeUndefined();
  expect(pointDune({...anchor, motion:'flight'}, head, aim)).toBeUndefined();
});

it('circles Dragonfly in eight stationary views without rotating the craft or changing eye height', () => {
  const head = new Vector3(1, 1.19, -0.8);
  const forward = new Vector3(1, 0, 0);
  const {anchor: start} = stepToDragonfly(titanAnchor('titan', head, forward), head)!;
  let anchor = start;
  for (let i = 0; i < 8; i++) {
    head.x += 0.05;
    anchor = circleDragonfly(anchor, head, 1);
    const eye = head.clone().applyQuaternion(anchor.turn).add(anchor.position);
    expect(eye.y - titanFloor(eye.x, eye.z)).toBeCloseTo(head.y);
    const toward = new Vector3(lander.x - eye.x, 0, lander.z - eye.z);
    expect(toward.length()).toBeCloseTo(3.35);
    expect(toward.normalize().dot(forward.clone().applyQuaternion(anchor.turn))).toBeGreaterThan(0.999);
    expect(anchor.motion).toBe('ground');
  }
  expect(anchor.x).toBeCloseTo(start.x);
  expect(anchor.z).toBeCloseTo(start.z);
  expect(anchor.turn.angleTo(start.turn)).toBeCloseTo(0);
});

it('carries a level inspection station over the dunes and returns to the same pad from every bearing', () => {
  const head = new Vector3(1.12, 1.2, -.5);
  const forward = new Vector3(.17, .5, -.2);
  let clearance = Infinity;
  let nearest = Infinity;
  let maxStep = 0;
  const eye = new Vector3(), previous = new Vector3();
  for (let degrees = 0; degrees < 360; degrees += 5) {
    const bearing = degrees * Math.PI / 180;
    const x = pad.x - 3.35 * Math.sin(bearing);
    const z = pad.z - 3.35 * Math.cos(bearing);
    const site = titanAnchor('titan', head, forward, {
      x, z, height: titanFloor(x,z), motion:'ground', bearing,
      turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), bearing),
    });
    const start = site.position.clone();
    const air = { ...site, position: site.position.clone() };
    const flight = scoutFlight(bearing, false);
    for (let i = 0; i <= scoutDuration * 72; i++) {
      sampleScout(flight, i / 72);
      followScout(site, flight, air);
      eye.copy(head).applyQuaternion(air.turn).add(air.position);
      clearance = Math.min(clearance, eye.y - titanFloor(eye.x, eye.z));
      nearest = Math.min(nearest, Math.hypot(eye.x-flight.position.x, eye.z-flight.position.z));
      if (i) maxStep = Math.max(maxStep, previous.distanceTo(eye));
      previous.copy(eye);
    }
    expect(air.position.distanceTo(start)).toBeLessThan(1e-10);
    expect(site.position).toEqual(start);
    expect(air.turn).toEqual(site.turn);
  }
  console.log('Minimum eye clearance, horizontal spacing, max step at 72 Hz', clearance, nearest, maxStep);
  expect(clearance).toBeGreaterThan(1.19);
  expect(nearest).toBeGreaterThan(3.34);
  expect(maxStep).toBeLessThan(.1);
});

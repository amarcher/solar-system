import { expect, it } from 'vitest';
import { Group, Quaternion, Vector3 } from 'three';
import { moonOrbitPoint, moonOrbitShape } from '../astronomy/moonOrbitShape';
import { getMoonById } from '../data/moons';
import { ResonanceClock } from '../features/pilot/alignment';
import { laplace, teachingOrbit } from '../features/pilot/resonance';
import { grabFocusedMoon, grabMapMoon, grabMoon, grabPortrait } from './moonGrab';

it('tracks an eccentric orbit through the cycle boundary on a rotated, scaled tabletop', () => {
  const moon = getMoonById('ganymede')!;
  const shape = teachingOrbit(moonOrbitShape(moon), 'ganymede', 3.13);
  const plane = new Group();
  plane.name = 'resonance-plane-ganymede';
  plane.userData.orbit = { current: { value: shape, radius: moon.orbitRadius } };
  plane.quaternion.copy(shape.frame);
  plane.position.set(14, 2, 7);
  plane.updateMatrixWorld();
  const origin = new Group();
  origin.rotation.set(0.16, 0.21, -0.32);
  origin.scale.setScalar(3.5);
  origin.position.copy(plane.localToWorld(new Vector3(0, 0.04, 8)));
  origin.updateMatrixWorld();
  const clock = new ResonanceClock();
  clock.current = 31;
  function aim(t: number) {
    const mean = laplace('ganymede', t) - shape.periapsis;
    const point = moonOrbitPoint(shape, moon.orbitRadius, mean, new Vector3());
    const dir = origin.worldToLocal(plane.localToWorld(point)).normalize();
    const orientation = new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), dir);
    return { transform: { orientation, position: new Vector3() } } as unknown as XRPose;
  }
  const drag = grabMoon('ganymede', plane, origin, clock, aim(31))!;
  expect(drag(aim(31.001), false)).toBe(false);
  expect(clock.scrubbing).toBe(false);
  for (let i = 1; i <= 40; i++) {
    const time = 31 + i / 20;
    expect(drag(aim(time), true)).toBe(true);
    expect(Math.cos(laplace('io', time) - laplace('io', clock.current))).toBeCloseTo(1, 6);
  }
  expect(clock.current).toBeCloseTo(1, 3);
  clock.endScrub();
  clock.advance(0.1);
  expect(clock.current).toBeCloseTo(1.1, 3);
});

it('scrubs a tilted row in its own frame and preserves a hold across phase zero', () => {
  const row = new Group(), origin = new Group();
  row.position.set(1, 2, -3);
  row.rotation.set(.1,.35,.4);
  row.scale.setScalar(.25);
  row.updateMatrixWorld();
  origin.position.copy(row.localToWorld(new Vector3(0,0,8)));
  origin.updateMatrixWorld();
  const aim = (x: number) => {
    const point = origin.worldToLocal(row.localToWorld(new Vector3(x,0,0))).normalize();
    const orientation = new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),point);
    return { transform: { orientation, position: new Vector3() } } as unknown as XRPose;
  };
  const clock = new ResonanceClock();
  clock.current = 31;
  clock.pause();
  const drag = grabPortrait(row,origin,clock,aim(-2))!;
  expect(drag(aim(-1.99),false)).toBe(false);
  expect(drag(aim(-1),false)).toBe(true);
  clock.endScrub();
  clock.advance(.05);
  expect(clock.current).toBeCloseTo(3);
  expect(clock.held).toBe(true);
});

it('scrubs half a focused lap per diameter across a rotated view without moving on a tap', () => {
  const head = new Vector3(1,1.5,0);
  const center = new Vector3(-1,1,0);
  const aim = (z: number) => {
    const dir = center.clone().sub(head);
    // Facing -X, a rightward drag travels toward -Z.
    dir.z -= z;
    const orientation = new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),dir.normalize());
    return {transform:{orientation,position:head}} as unknown as XRPose;
  };
  for(const [id,period] of [['io',8],['europa',16],['ganymede',32]] as const) {
    const clock = new ResonanceClock();
    clock.current = 30.9;
    const drag = grabFocusedMoon(id,center,.35,head,clock,aim(-.2))!;
    expect(drag(aim(-.19))).toBe(false);
    expect(clock.scrubbing).toBe(false);
    clock.advance(.1);
    expect(drag(aim(.5))).toBe(true);
    expect(clock.current).toBeCloseTo(period/2-1);
    clock.advance(.1);
    expect(clock.current).toBeCloseTo(period/2-1);
    drag(aim(-.2));
    expect(clock.current).toBeCloseTo(31);
    clock.endScrub();
    clock.advance(.1);
    expect(clock.current).toBeCloseTo(31.1);
  }
});

function aimAtMap() {
  const origin = new Group();
  origin.position.set(5, -2, 1);
  origin.scale.setScalar(15);
  origin.rotation.y = -.42;
  const map = new Group();
  origin.add(map);
  map.position.set(.45, 1.9, -1.3);
  map.rotation.set(.1, -.3, .15);
  map.scale.setScalar(.0035);
  origin.updateMatrixWorld();
  function aim(x: number, y: number) {
    const position = new Vector3(.2, 1.3, -.2);
    const dir = origin.worldToLocal(map.localToWorld(new Vector3(x,y,0))).sub(position).normalize();
    const orientation = new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),dir);
    return {transform: {position, orientation}} as unknown as XRPose;
  }
  return {origin, map, aim};
}

it('keeps a controlled pinch on the tilted inset through zero and preserves the lap count', () => {
  const {origin, map, aim} = aimAtMap();
  const clock = new ResonanceClock();
  clock.current = 31;
  clock.playLap();
  clock.pause();
  const drag = grabMapMoon('ganymede', map, origin, clock, aim(71,-14))!;
  expect(drag(aim(71,-13))).toBe(false);
  expect(clock.scrubbing).toBe(false);
  expect(drag(aim(68,0))).toBe(true);
  expect(clock.lapElapsed).toBeCloseTo(1);
  drag(aim(0,0));
  expect(clock.lapElapsed).toBeCloseTo(1);
  drag(aim(0,75));
  expect(clock.lapElapsed).toBeCloseTo(9);
  clock.endScrub();
  clock.advance(.1);
  expect(clock.current).toBeCloseTo(8);
  expect(clock.held).toBe(true);
});

it('uses the moving dot’s eccentric orbit and only interrupts playback during an actual drag', () => {
  const {origin, map, aim} = aimAtMap();
  const clock = new ResonanceClock();
  clock.figures.europa.eccentricity = .085;
  const drag = grabMapMoon('europa', map, origin, clock, aim(-50,0))!;
  expect(drag(aim(-51,-2))).toBe(false);
  clock.advance(.1);
  expect(clock.current).toBeCloseTo(.1);
  drag(aim(0,-50));
  const E = Math.acos(.085);
  const expected = (E - .085*Math.sin(E))*8/Math.PI;
  expect(clock.current).toBeCloseTo(expected);
  clock.advance(.1);
  expect(clock.current).toBeCloseTo(expected);
  clock.endScrub();
  clock.advance(.1);
  expect(clock.current).toBeCloseTo(expected+.1);
});

it('traces 4:2:1 from the grab point, reverses across zero and clears on release', () => {
  const clock = new ResonanceClock();
  clock.current = 31;
  clock.scrubPhase(35);
  expect(clock.mapSweep('io')).toBeCloseTo(Math.PI);
  expect(clock.mapSweep('europa')).toBeCloseTo(Math.PI/2);
  expect(clock.mapSweep('ganymede')).toBeCloseTo(Math.PI/4);
  clock.scrubPhase(-2);
  expect(clock.mapSweep('io')).toBeCloseTo(-Math.PI/4);
  clock.endScrub();
  expect(clock.mapSweep('io')).toBe(0);
  clock.playLap();
  clock.scrubPhase(28);
  expect(clock.mapSweep('io')).toBe(0);
  clock.scrubPhase(42);
  expect(clock.mapSweep('io')).toBeCloseTo(2*Math.PI);
  expect(clock.mapSweep('europa')).toBeCloseTo(1.5*Math.PI);
});

it('projects the ray in the current tracking frame when the surface moved before the map drew', () => {
  const { origin, map, aim } = aimAtMap();
  const clock = new ResonanceClock();
  const turn = aim(0,35);
  const drag = grabMapMoon('io',map,origin,clock,aim(35,0))!;
  origin.rotation.y += 1;
  origin.position.x += 5;
  origin.updateWorldMatrix(true,false);
  expect(drag(turn)).toBe(true);
  expect(clock.current).toBeCloseTo(2);
});

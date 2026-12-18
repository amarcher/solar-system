import { expect, it } from 'vitest';
import { Group, Quaternion, Vector3 } from 'three';
import { moonOrbitPoint, moonOrbitShape } from '../astronomy/moonOrbitShape';
import { getMoonById } from '../data/moons';
import { ResonanceClock } from '../features/pilot/alignment';
import { laplace, teachingOrbit } from '../features/pilot/resonance';
import { grabFocusedMoon, grabMoon, grabPortrait } from './moonGrab';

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

import { duneHeight } from './titan';
import { expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { neutral, parseCommand } from './model';
import { advanceFlight, adjustHeight, flightRate, launch, landingCruise, orientFlight } from './flight';
import { groundHeight, siteUp, toSite } from './relief';

it.each(['europa', 'moon', 'io', 'ganymede', 'callisto'] as const)('flies a full %s circuit over both poles at minimum clearance', (id) => {
  const cruise = launch(id),
    aim = { ...neutral(), cruise };
  adjustHeight(id, cruise, 0.01);
  cruise.throttle = cruise.speed = 2;
  let margin = Infinity,
    far = 1;
  const up = new Vector3(),
    forward = new Vector3();
  const speed = 2 * flightRate(id, cruise.clearance);
  const frames = 2 * Math.ceil(Math.PI / (speed * 0.1));
  for (let i = 0; i < frames; i++) {
    advanceFlight(id, aim, (2 * Math.PI) / (frames * speed));
    up.set(0, 0, 1);
    forward.set(1, 0, 0);
    orientFlight(cruise, up, forward);
    far = Math.min(far, up.z);
    margin = Math.min(margin, cruise.height - groundHeight(up, id));
  }
  expect(far).toBeCloseTo(-1, 8);
  expect(up.z).toBeCloseTo(1, 8);
  expect(forward.x).toBeCloseTo(1, 8);
  expect(aim.yaw).toBe(0);
  expect(margin).toBeGreaterThan(id === 'europa' ? 0.000339 : 0.000459);
});
it('holds a manually changed heading across the old boundary', () => {
  const cruise = launch('europa'),
    aim = { ...neutral(), cruise, yaw: 1.2 };
  for (let i = 0; i < 500; i++) advanceFlight('europa', aim, 0.1);
  expect(aim.yaw).toBe(1.2);
  expect(new Quaternion().fromArray(cruise.orientation).length()).toBeCloseTo(1, 10);
});
it.each(['jupiter','saturn','uranus','neptune'])('transports a level frame across %s clouds and holds still on hover', (world) => {
  const cruise = launch(world),
    aim = { ...neutral(), cruise };
  cruise.speed = 1;
  for (let i = 0; i < 400; i++) advanceFlight(world, aim, 0.05);
  const up = new Vector3(0, 1, 0),
    forward = new Vector3(1, 0, 0);
  orientFlight(cruise, up, forward);
  expect(up.x).toBeCloseTo(Math.sin(20 * flightRate(world, cruise.clearance)), 8);
  expect(up.dot(forward)).toBeCloseTo(0, 8);
  expect(cruise.height).toBeCloseTo(0.013);
  cruise.moving = false;
  const saved = structuredClone(aim);
  advanceFlight(world, aim, 0.05);
  expect(aim).toEqual(saved);
});
it('distinguishes flying over the current site from focusing on another moon', () => {
  expect(parseCommand('fly')).toEqual(['fly']);
  expect(parseCommand('fly to Io')?.[0]).toBe('go');
  expect(parseCommand('hover')).toEqual(['hover']);
});

it('descends below the first Europa ridge and climbs the far side', () => {
  const cruise = launch('europa');
  const aim = { ...neutral(), cruise };
  adjustHeight('europa', cruise, 0.01);
  const up = new Vector3(),
    forward = new Vector3();
  let first = 0,
    low = Infinity,
    last = 0;
  for (let i = 0; i < 360; i++) {
    advanceFlight('europa', aim, 1 / 60);
    orientFlight(cruise, up.set(0, 0, 1), forward.set(1, 0, 0));
    if (up.x < 0.004) continue;
    const ice = groundHeight(up, 'europa');
    if (up.x < 0.0065) first = Math.max(first, ice);
    else if (up.x < 0.009) low = Math.min(low, cruise.height);
    else last = Math.max(last, ice);
  }
  expect(low).toBeLessThan(Math.min(first, last));
});

it.each([1, 0.01])('skims both lunar rims and descends into the bowl at clearance factor %s', (factor) => {
  const cruise = launch('moon');
  const aim = { ...neutral(), cruise };
  adjustHeight('moon', cruise, factor);
  const up = new Vector3(),
    forward = new Vector3();
  let nearRim = 0,
    low = Infinity,
    farRim = 0,
    exit = 0;
  for (let i = 0; i < 480; i++) {
    advanceFlight('moon', aim, 1 / 60);
    orientFlight(cruise, up.set(0, 0, 1), forward.set(1, 0, 0));
    const ground = groundHeight(up, 'moon');
    expect(cruise.height - ground).toBeGreaterThan(0.000459);
    if (up.x < 0.003) continue;
    if (up.x < 0.007) nearRim = Math.max(nearRim, ground);
    else if (up.x < 0.014) low = Math.min(low, cruise.height);
    else if (up.x < 0.019) {
      farRim = Math.max(farRim, ground);
      exit = Math.max(exit, cruise.height);
    }
  }
  expect(low).toBeLessThan(Math.min(nearRim, farRim) - 0.0004);
  expect(exit).toBeGreaterThan(farRim);
  expect(up.x).toBeGreaterThan(0.019);
});

it('flies over Titan dunes, steers and holds position on hover', () => {
  const cruise = launch('titan');
  const aim = { ...neutral(), cruise };
  adjustHeight('titan', cruise, 0.01);
  expect(cruise.clearance).toBe(1.65);
  for (let i = 0; i < 1200; i++) {
    if (i === 600) aim.yaw = Math.PI / 2;
    advanceFlight('titan', aim, 0.08);
    expect(cruise.height - duneHeight(cruise.east, cruise.south)).toBeGreaterThan(1.449);
  }
  expect(cruise.east).toBeLessThan(-400);
  expect(cruise.south).toBeLessThan(-400);
  cruise.moving = false;
  const position = { ...cruise };
  advanceFlight('titan', aim, 1);
  expect(cruise).toEqual(position);
});

it.each(['europa', 'moon', 'io', 'ganymede', 'callisto'] as const)('holds the picked %s site even at zenith and the poles', (moon) => {
  for (const site of [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, -1],
    [0.6, 0.8, 0],
  ]) {
    const cruise = landingCruise({
      level: 'surface',
      planet: moon === 'moon' ? 'earth' : 'jupiter',
      moon,
      site,
    })!;
    const up = siteUp.clone(),
      forward = new Vector3(-1, 0, 0);
    orientFlight(cruise, up, forward);
    expect(up.distanceTo(new Vector3(...site))).toBeLessThan(1e-9);
    expect(forward.length()).toBeCloseTo(1);
    expect(forward.dot(up)).toBeCloseTo(0);
    expect(cruise.moving).toBe(false);
    expect(cruise.height - groundHeight(toSite(up, new Vector3()), moon)).toBeCloseTo(
      cruise.clearance,
      7,
    );
  }
});

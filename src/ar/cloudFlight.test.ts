import { laplace } from '../features/pilot/resonance';
import { ringFrames, saturnBands, uranusBands } from '../data/ringBands';
import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { CloudFlight, cloudAction } from './cloudFlight';

const east = new Vector3(1, 0, 0);
const up = new Vector3(0, 1, 0);
const tick = (flight: CloudFlight) => {
  for (let i = 0; i < 120; i++) flight.advance(1 / 60);
};

describe('Jupiter cloud flight', () => {
  it('locks the bearing on departure and transports local up around the planet', () => {
    const gaze = east.clone();
    const flight = new CloudFlight(new Vector3(), gaze, false);
    const bearing = gaze.clone().applyMatrix3(flight.frame);
    expect(bearing.dot(flight.eye)).toBeCloseTo(0);
    expect(flight.command('fly', up)).toBe(false);
    expect(flight.command('fly', gaze)).toBe(true);
    gaze.negate();
    expect(flight.command('fly', gaze)).toBe(false);
    tick(flight);
    expect(flight.eye.dot(bearing)).toBeGreaterThan(0.005);
    expect(up.clone().applyMatrix3(flight.frame).distanceTo(flight.eye.clone().normalize())).toBeLessThan(
      1e-10,
    );
  });
  it('holds position including height on hover, freezes weather on pause and resumes stationary', () => {
    const flight = new CloudFlight(new Vector3(), east, false);
    flight.command('fly', east);
    flight.command('high', east);
    tick(flight);
    expect(flight.height).toBeGreaterThan(0.029);
    flight.command('hover', east);
    const eye = flight.eye.clone(),
      clock = flight.seconds;
    tick(flight);
    expect(flight.eye.equals(eye)).toBe(true);
    expect(flight.seconds).toBeGreaterThan(clock);
    flight.command('pause', east);
    const held = flight.seconds;
    tick(flight);
    expect(flight.seconds).toBe(held);
    flight.command('resume', east);
    tick(flight);
    expect(flight.seconds).toBeGreaterThan(held);
    expect(flight.eye.equals(eye)).toBe(true);
  });
  it('skips altitude animation and wind drift with reduced motion', () => {
    const flight = new CloudFlight(new Vector3(), east, true);
    flight.command('low', east);
    expect(flight.height).toBe(0.013);
    tick(flight);
    expect(flight.seconds).toBe(0);
    expect(flight.moving).toBe(false);
  });
  it('requires an explicit start and leaves other scenes and questions alone', () => {
    expect(cloudAction('Fly through Jupiter’s clouds', false)).toBe('jupiter');
    expect(cloudAction('Fly through Jupiter’s clouds', true)).toBe('jupiter');
    expect(cloudAction('Fly through the clouds', false, 'jupiter')).toBe('jupiter');
    expect(cloudAction('Stella, please start flying!', true)).toBe('fly');
    expect(cloudAction('Start flying', false)).toBeUndefined();
    expect(cloudAction('Don’t start flying', true)).toBeUndefined();
    expect(cloudAction('Why do the clouds rise?', true)).toBeUndefined();
    expect(cloudAction('Fly through Saturn’s rings', true)).toBeUndefined();
  });
});

describe.each(['saturn', 'uranus', 'neptune'] as const)('%s cloud flight', world => {
  it('starts still, names the world and leaves Jovian lightning behind', () => {
    const visit = new CloudFlight(new Vector3(), east, false, world);
    expect(visit.brief()).toContain('[VR · ' + visit.name + ' clouds] Hovering');
    expect(visit.brief()).toContain('artist’s impression');
    expect(visit.brief()).not.toMatch(/lightning|Jupiter/);
    expect(cloudAction('Fly through ' + world + '’s clouds', false, 'jupiter')).toBe(world);
    expect(cloudAction('Fly through the clouds', false, world)).toBe(world);
    expect(cloudAction('Go back to ' + world, true, world)).toBe('back');
    expect(cloudAction('Back to Jupiter', true, world)).toBeUndefined();
    expect(cloudAction('Why do the clouds move on ' + world + '?', false, world)).toBeUndefined();
    expect(cloudAction('Please don’t fly into ' + world + '’s clouds', false, world)).toBeUndefined();
  });
});

it('finds the ring crest from a turned head and follows it across the equator', () => {
  const flight = new CloudFlight(new Vector3(), east, false, 'uranus');
  const where = (heading: Vector3) => flight.ringReading('Where are the rings?', heading);
  const ring = new Vector3(0, 0, uranusBands.Epsilon[0] / ringFrames.uranus.radius);
  const sight = ring.sub(flight.eye).applyMatrix3(flight.frame.clone().transpose()).normalize();
  expect(sight.z).toBeCloseTo(0);
  expect(sight.x).toBeGreaterThan(0);
  const upAngle = Math.round(Math.asin(sight.y) * 180 / Math.PI);
  expect(upAngle).toBe(36);
  expect(where(east)).toContain('straight ahead, about 36°');
  expect(where(new Vector3(0,0,-1))).toContain('90° to your right');
  expect(where(new Vector3(0,0,1))).toContain('90° to your left');
  expect(flight.ringReading('What are those arcs?')).toContain('wider and brighter');
  expect(flight.ringReading('Why are the clouds blue?')).toBeUndefined();
  flight.command('fly', east);
  for (let i=0; i<44; i++) tick(flight);
  expect(where(east)).toContain('edge-on');
  for (let i=0; i<10; i++) tick(flight);
  expect(where(east)).toContain('180°');
  for (let i=0; i<85; i++) tick(flight);
  expect(where(east)).toContain('below the horizon');
});

it('places the Cassini Division ahead at entry and higher as we fly north', () => {
  const flight = new CloudFlight(new Vector3(), east, false, 'saturn');
  const elevation = (km: number) => {
    const sight = new Vector3(0, 0, km / ringFrames.saturn.radius).sub(flight.eye);
    const local = sight.normalize().applyMatrix3(flight.frame.clone().transpose());
    expect(local.x).toBeGreaterThan(0);
    expect(local.z).toBeCloseTo(0);
    return Math.asin(local.y) * 180 / Math.PI;
  };
  const [inner, outer] = saturnBands['Cassini Division'];
  const initial = elevation(inner);
  expect(initial).toBeGreaterThan(34);
  expect(elevation(outer)).toBeLessThan(37);
  expect(elevation(saturnBands['A ring'][1])).toBeLessThan(42);
  flight.command('fly', east);
  tick(flight);
  expect(elevation(inner)).toBeGreaterThan(initial);
  expect(flight.ringReading('What is that gap?')).toContain('Cassini Division');
  expect(flight.ringReading('How fast is the wind?')).toBeUndefined();
});

it.each([east, new Vector3(0, 0, -1)])('crosses the A ring shadow, Division and B ring shadow from a level hover', gaze => {
  const flight = new CloudFlight(new Vector3(), gaze, true, 'saturn');
  const radius = () => {
    const bank = flight.eye.clone().setLength(1.008);
    const t = -bank.y / flight.sun.y;
    expect(t).toBeGreaterThan(0);
    return bank.addScaledVector(flight.sun, t).length() * ringFrames.saturn.radius;
  };
  flight.command('fly', gaze);
  expect(flight.command('shadow', gaze)).toBe(true);
  expect(flight.moving).toBe(false);
  const start = radius();
  tick(flight);
  expect(radius()).toBe(start);
  expect(start).toBeGreaterThan(saturnBands['A ring'][0]);
  expect(start).toBeLessThan(saturnBands['A ring'][1]);
  const [inner, outer] = saturnBands['Cassini Division'];
  flight.command('fly', gaze);
  const route = Array.from({ length: 14 }, () => { tick(flight); return radius(); });
  expect(route.some(r => r > inner && r < outer)).toBe(true);
  expect(route.at(-1)).toBeLessThan(inner);
  expect(route.at(-1)).toBeGreaterThan(saturnBands['B ring'][0]);
});

it('reserves ring shadow travel for an explicit request in Saturn’s clouds', () => {
  expect(cloudAction('Show me the ring shadows', true, 'saturn')).toBe('shadow');
  expect(cloudAction('What are the ring shadows?', true, 'saturn')).toBeUndefined();
  expect(cloudAction('Show me the ring shadows', false, 'saturn')).toBeUndefined();
  expect(cloudAction('Show me the ring shadows', true, 'uranus')).toBeUndefined();
  const visit = new CloudFlight(new Vector3(), east, false, 'saturn');
  expect(visit.ringReading('What is the bright stripe?')).toContain('Cassini Division');
});

describe('sky over the Jovian clouds', () => {
  it('reads the local horizon and current head turn without steering', () => {
    const flight = new CloudFlight(new Vector3(), east, false);
    expect(flight.moonReading('Which moons are up?', east)).toMatch(/Io 12° up .*right.*Europa.*Callisto/);
    expect(flight.moonReading('Where is Ganymede?', east)).toContain('below the horizon');
    expect(flight.moonReading('Stella, where is Io?', east.clone().negate())).toMatch(/Io .*left/);
    expect(flight.moonReading('Go to Io', east)).toBeUndefined();
    expect(flight.moving).toBe(false);
    expect(new CloudFlight(new Vector3(), east, false, 'saturn').moonReading('Where is Io?', east)).toBeUndefined();
  });

  it('keeps the Laplace phase, topocentric sizes and shadows through a model day', () => {
    const flight = new CloudFlight(new Vector3(), east, false);
    const sky = flight.sky!;
    let eclipsed = false;
    for (let seconds = 0; seconds <= 480; seconds += 2) {
      sky.update(flight.eye, flight.sun, seconds);
      const { x: io, y: europa, z: ganymede } = sky.longitudes;
      expect(Math.cos(io - 3 * europa + 2 * ganymede)).toBeCloseTo(-1);
      const center = new Vector3(Math.sin(io), 0, Math.cos(io)).multiplyScalar(421700 / 71492);
      const size = (14 * 3643) / (2 * 71492 * center.distanceTo(flight.eye));
      expect(sky.discs[0].w).toBeCloseTo(size, 9);
      if (sky.sunlight.x === 0) {
        eclipsed = true;
        expect(center.dot(flight.sun)).toBeLessThan(0);
        expect(center.cross(flight.sun).length()).toBeLessThan(1);
      }
    }
    expect(eclipsed).toBe(true);
  });

  it('holds the sky on pause and with reduced motion', () => {
    for (const reduced of [true, false]) {
      const flight = new CloudFlight(new Vector3(), east, reduced);
      const original = flight.sky!.discs[0].clone();
      tick(flight);
      expect(flight.sky!.discs[0].equals(original)).toBe(reduced);
      flight.command('pause', east);
      const held = flight.sky!.discs[0].clone();
      tick(flight);
      expect(flight.sky!.discs[0]).toEqual(held);
    }
  });
});

it('picks the closest visible moon by angular distance with a small aiming margin', () => {
  const sky = new CloudFlight(new Vector3(), east, false).sky!;
  const center = new Vector3(0,0,1);
  sky.discs.forEach(d=>d.set(0,0,-1,.04));
  sky.discs[1].set(0,0,1,.05);
  sky.sunlight.set(1,1,1,1);
  expect(sky.pick(center,center)).toBe(1);
  expect(sky.pick(center,new Vector3(.061,0,1).normalize())).toBe(1);
  expect(sky.pick(center,new Vector3(.09,0,1).normalize())).toBe(-1);
  expect(sky.pick(east,center)).toBe(-1);
  sky.discs[0].copy(sky.discs[1]);
  expect(sky.pick(center,center)).toBe(0);
  sky.sunlight.x=0;
  expect(sky.pick(center,center)).toBe(1);
});

it('converts rotating sky longitudes to the same inertial motion in orbit', () => {
  const flight = new CloudFlight(new Vector3(), east, false);
  const sky = flight.sky!;
  const angles = () => {
    sky.orbit.angle('jupiter', 1);
    const spin = sky.orbit.angle('jupiter-spin', 0);
    return ['io', 'europa', 'ganymede', 'callisto'].map((id, i) =>
      sky.orbit.angle(id, 0) - spin - sky.longitudes.getComponent(i));
  };
  const initial = angles();
  tick(flight);
  angles().forEach((offset, i) => expect(offset).toBeCloseTo(initial[i], 10));
  flight.command('pause', east);
  const frozen = sky.orbit.angle('amalthea', 0);
  tick(flight);
  expect(sky.orbit.angle('amalthea', 1)).toBe(frozen);
});

it('opens the overhead comparison at the rotating sky’s current angular separations', () => {
  const flight = new CloudFlight(new Vector3(), east, false);
  const sky = flight.sky!;
  for (const seconds of [0, 120, 480, 13000]) {
    sky.update(flight.eye, flight.sun, seconds);
    const phase = sky.orbit.comparisonTime();
    const [io, europa, ganymede] = sky.longitudes.toArray();
    expect(Math.cos(laplace('io', phase) - laplace('europa', phase))).toBeCloseTo(Math.cos(io - europa), 9);
    expect(Math.cos(laplace('europa', phase) - laplace('ganymede', phase))).toBeCloseTo(Math.cos(europa - ganymede), 9);
  }
});

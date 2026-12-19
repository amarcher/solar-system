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
    expect(cloudAction('Fly through Jupiter’s clouds', false)).toBe('open');
    expect(cloudAction('Fly through Jupiter’s clouds', true)).toBe('open');
    expect(cloudAction('Fly through the clouds', false, 'jupiter')).toBe('open');
    expect(cloudAction('Stella, please start flying!', true)).toBe('fly');
    expect(cloudAction('Start flying', false)).toBeUndefined();
    expect(cloudAction('Don’t start flying', true)).toBeUndefined();
    expect(cloudAction('Why do the clouds rise?', true)).toBeUndefined();
    expect(cloudAction('Fly through Saturn’s clouds', true)).toBeUndefined();
  });
});

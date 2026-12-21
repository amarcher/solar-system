import { expect, it } from 'vitest';
import { pad, sampleScout, scoutFlight, scoutDuration } from './scout';
import { guideRequest, rotorTrackRequest, scoutDistance, scoutReading } from './scoutGuide';

it('separates questions about the visitor, the rotors and the aircraft', () => {
  expect(guideRequest('show me the flight path')).toBe(true);
  expect(guideRequest('hide dragonfly’s flight path')).toBe(false);
  for (const q of [
    'do not show the flight path',
    'show the sample path',
    'how high are we',
    'how fast are the rotors spinning',
    'how far away is dragonfly',
  ]) {
    expect(guideRequest(q)).toBeUndefined();
    expect(scoutReading(q, scoutFlight(0, true), false)).toBeUndefined();
  }
  expect(scoutReading('how high is dragonfly', undefined, false)).toContain('No scouting flight');
});

it('measures the replay without advancing the current flight', () => {
  for (const bearing of [0, 0.7, 2.8, 4.3]) {
    const f = sampleScout(scoutFlight(bearing, true), 14);
    const position = f.position.clone();
    const rotation = f.rotation.clone();
    expect(scoutReading('how high is dragonfly', f, true)).toContain('6.2 meters');
    expect(scoutReading('what is dragonfly’s altitude', f, true)).toContain('Paused');
    expect(scoutReading('how far is it from takeoff', f, true)).toContain('18.0 meters horizontally');
    expect(scoutReading('how far has it flown', f, false)).toContain('along its curved path');
    const a = sampleScout(scoutFlight(bearing, true), 13.999).position;
    const b = sampleScout(scoutFlight(bearing, true), 14.001).position;
    expect(scoutReading('how fast is it flying', f, true)).toContain(
      (a.distanceTo(b) / 0.002).toFixed(1) + ' meters per second',
    );
    expect(f.position).toEqual(position);
    expect(f.rotation).toEqual(rotation);
    expect(f.seconds).toBe(14);
    expect(scoutDistance(f)).toBeGreaterThan(18);
    sampleScout(f, scoutDuration);
    expect(f.position.distanceTo(pad)).toBeLessThan(1e-10);
    expect(scoutDistance(f)).toBeGreaterThan(45);
    expect(scoutReading('how fast is the aircraft moving', f, false)).toContain('0.0 meters per second');
  }
});

it('distinguishes flight rotor tracks from navigation, power and the route', () => {
  expect(rotorTrackRequest('show me the rotors')).toBe('show');
  expect(rotorTrackRequest('show us how the blades turn')).toBe('show');
  expect(rotorTrackRequest("highlight dragonfly's propellers")).toBe('show');
  expect(rotorTrackRequest('hide the rotor tracks')).toBe('hide');
  expect(rotorTrackRequest('why do they spin in opposite directions')).toBe('explain');
  expect(rotorTrackRequest('why doesn’t dragonfly spin')).toBe('explain');
  for (const q of ['stop the rotors', 'turn off the rotors', 'show the flight path', 'show the landing'])
    expect(rotorTrackRequest(q)).toBeUndefined();
});

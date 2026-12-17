import { describe, expect, it } from 'vitest';
import { advanceFlight, advanceMoonFrame, lunarSize, panBy } from './scene';

describe('Moon phase flight', () => {
  it.each([30, 60, 120])('holds the orbit and arrives at Earth at %i fps', fps => {
    const flight = { shot: 0, speed: 0, destination: 0, tour: true, elapsed: 0 };
    for (let i = 0; i < 8 * fps; i++) advanceFlight(flight, 1/fps);
    expect(flight.shot).toBe(1);
    for (let i = 0; i < 9 * fps; i++) advanceFlight(flight, 1/fps);
    expect(flight).toMatchObject({ shot: 2, speed: 0, destination: 2, tour: false });
  });

  it('keeps the clock independent of camera direction and destination', () => {
    const start = Date.parse('2027-01-07T20:00:00Z');
    const frame = {
      ground: false, landing: 0, marker: { current: null }, veil: { current: null }, onLanding() {}, aimRevision: 0, rate: 86400, sunCue: { current: null }, pan: { yaw: 0, pitch: 0 }, time: start, playing: true, phase: 'New Moon', fraction: 0,
      shot: 1, speed: 0, destination: 1, tour: false, elapsed: 0,
      onStage() {}, onTime() {},
    };
    for (const destination of [1, 2, 1, 2]) {
      frame.destination = destination;
      const before = frame.time;
      for (let i = 0; i < 60; i++) advanceMoonFrame(frame, 1/60);
      expect(frame.time - before).toBe(86_400_000);
    }
    for (const rate of [1, 60, 600, 3600, 21600]) {
      frame.rate = rate;
      const previous = frame.time;
      for (let i = 0; i < 60; i++) advanceMoonFrame(frame, 1/60);
      expect(frame.time - previous).toBe(1000 * rate);
    }
    frame.rate = 600;
    frame.ground = true;
    const approach = frame.time;
    for (let i = 0; i < 181; i++) advanceMoonFrame(frame, 1/60);
    expect(frame.landing).toBe(1);
    expect(frame.time-approach).toBe(1810000);
    const paused = frame.time;
    frame.playing = false;
    for (let i = 0; i < 360; i++) advanceMoonFrame(frame, 1/60);
    expect(frame.shot).toBe(2);
    expect(frame.time).toBe(paused);
  });

  it('arrives in under 2.5 seconds going either way', () => {
    const flight = { shot: 1, speed: 0, destination: 2, tour: false, elapsed: 0 };
    for (const view of [2, 1]) {
      flight.destination = view;
      for (let i = 0; i < 149; i++) advanceFlight(flight, 1/60);
      expect(flight.shot).toBe(view);
    }
  });

  it('turns freely but keeps the orbital camera away from the poles', () => {
    const pan = { yaw: 0, pitch: 0 };
    panBy(pan, 1000, 2000, 390, 844, false);
    expect(pan.yaw).toBeLessThan(-2 * Math.PI);
    expect(pan.pitch + .78).toBeGreaterThan(Math.PI / 2);
    expect(pan.pitch + .78).toBeLessThan(Math.PI);
    panBy(pan, 0, -2000, 390, 844, false);
    expect(pan.pitch + .78).toBeGreaterThan(0);
  });

  it('brakes during a reversal and rests at either endpoint', () => {
    const flight = { shot: 1, speed: 0, destination: 2, tour: false, elapsed: 0 };
    for (let i = 0; i < 60; i++) advanceFlight(flight, 1/60);
    const before = flight.shot;
    flight.destination = 1;
    advanceFlight(flight, 1/60);
    expect(flight.shot).toBeGreaterThan(before);
    for (const destination of [1, 2, 1]) {
      flight.destination = destination;
      for (let i = 0; i < 360; i++) advanceFlight(flight, 1/60);
      expect(flight.shot).toBe(destination);
      expect(flight.speed).toBe(0);
    }
    expect(lunarSize(1)).toBe(1);
    expect(lunarSize(2)).toBeCloseTo(17);
  });
});

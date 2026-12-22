import { expect, it } from 'vitest';
import {
  gasVolume,
  referenceHeight,
  air,
  altitude,
  Descent,
  lengthSeconds,
  readout,
  requestDescent,
  timeAt,
} from './descent';
import { linkedStudy } from '../../ar/arLink';

it('descends continuously and slows to a landing without penetrating the pad', () => {
  let previous = 76,
    pressure = 0;
  for (let i = 1; i <= lengthSeconds * 60; i++) {
    const h = altitude(i / 60);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThan(previous);
    expect(air(h).bar).toBeGreaterThan(pressure);
    pressure = air(h).bar;
    previous = h;
  }
  expect(previous).toBe(0);
  for (const km of [0, 0.004, 0.5, 5, 43, 50.4, 72, 76]) expect(altitude(timeAt(km))).toBeCloseTo(km, 4);
});
it('reports bar and Celsius at the surface and in the middle cloud layer', () => {
  expect(readout(0)).toContain('92.1 bar');
  expect(air(0).celsius).toBe(462);
  expect(air(50).bar).toBeCloseTo(1.066, 3);
  expect(air(50).celsius).toBe(77);
  expect(air(50.4).bar).toBeCloseTo(1.013, 2);
});
it('keeps movement opt-in after switching between a window and immersive flight', () => {
  const d = new Descent(false);
  d.tick(0.04);
  expect(d.seconds).toBe(0);
  d.ready();
  d.tick(0.04);
  d.setRoom(true);
  d.tick(0.06);
  expect(d.seconds).toBe(0.04);
  d.setRoom(false);
  expect(d.paused).toBe(true);
  d.setHeat(true);
  d.tick(0.05);
  expect(d.heatTime).toBe(0.05);
  expect(d.height).toBe(0);
  d.command('stop at Earth pressure', () => {});
  expect(d.height).toBeCloseTo(50.4, 3);
  expect(d.heat).toBe(false);
  expect(d.paused).toBe(true);
  d.command('Why is it so hot?', () => {});
  expect(d.paused).toBe(true);
  const still = new Descent(true);
  still.setHeat(true);
  expect(still.paused).toBe(true);
});
it('distinguishes a request from a question or the free flight', () => {
  expect(requestDescent('Take me down through the clouds of Venus')).toBe(true);
  expect(requestDescent('Fly over Venus')).toBe(false);
  expect(requestDescent('Why do we want to land on Venus?', true)).toBe(false);
  expect(linkedStudy('/planets/venus?descent=1')).toBe('venus');
  expect(linkedStudy('/planets/venus?terrain=1')).toBeUndefined();
});

it('keeps the ideal gas law in absolute units through both experiments', () => {
  for (const thermal of [false, true]) {
    expect(gasVolume(referenceHeight, thermal)).toBe(1);
    for (let km = 0; km <= 76; km += 0.25) {
      const { bar, celsius } = air(km);
      const ratio = (gasVolume(km, thermal) * bar) / air(referenceHeight).bar;
      expect(ratio).toBeCloseTo(thermal ? (celsius + 273.15) / (73.08 + 273.15) : 1, 2);
    }
  }
  expect(gasVolume(0, false)).toBeCloseTo(0.01095, 5);
  expect(gasVolume(0, true)).toBeCloseTo(0.02325, 4);
});
it('ignores unknown links and can scrub above the reference without clipping the model range', () => {
  const d = new Descent(true);
  d.restoreBalloon('?balloon=off');
  expect(d.balloon).toBe(false);
  d.command('Show me a balloon', () => {});
  expect(d.instruments).toBe(true);
  d.stop(76);
  expect(gasVolume(d.height, false)).toBeGreaterThan(1);
  d.command('Match the air temperature', () => {});
  expect(d.height).toBe(76);
  expect(d.thermal).toBe(true);
  d.command('Hide the balloon', () => {});
  expect(d.balloon || d.thermal).toBe(false);
});
it('compares both volumes without moving, then switches to infrared and clears the experiment', () => {
  const d = new Descent(false);
  d.ready();
  d.restoreBalloon('?balloon=thermal');
  expect(d.instruments && d.thermal && d.paused).toBe(true);
  expect(d.gasReading).toBe('100%');
  d.stop(0);
  expect(d.gasReading).toBe('2.32%');
  d.command('Hold gas temperature constant', () => {});
  expect(d.gasReading).toBe('1.09%');
  expect(d.height).toBe(0);
  d.command('What happens if I warm the gas?', () => {});
  expect(d.thermal).toBe(false);
  d.replay();
  expect(d.height).toBeCloseTo(referenceHeight, 4);
  d.setHeat(true);
  expect(d.balloon).toBe(false);
  expect(d.heat).toBe(true);
  d.setBalloon(true);
  expect(d.heat).toBe(false);
  expect(d.paused).toBe(true);
});

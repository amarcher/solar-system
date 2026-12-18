import { expect, it } from 'vitest';
import { advanceFlight, launch } from './flight';
import { neutral } from './model';
import { length as coastLength, shore } from './kraken';
import { coastContext, releaseShore, shoreline } from './coastalGuide';

const start = () => ({ ...neutral(), mare: true, cruise: launch('titan', true) });
it('approaches the actual shoreline from different parts of a full crossing', () => {
  for (let z = 0; z > -coastLength; z -= 32) {
    const origin = start();
    origin.cruise.south = z;
    origin.yaw = z * 0.07;
    origin.cruise.speed = 1;
    const aim = shoreline(origin, false)!;
    expect(aim.shoreRun).toBeDefined();
    const f = aim.cruise!;
    for (let i = 0; i < 300 && aim.shoreRun; i++) {
      const { east, south } = f;
      advanceFlight('titan', aim, 0.08);
      expect(Math.hypot(f.east - east, f.south - south)).toBeLessThan(1.8);
      expect(f.height - Math.max(0.33, shore(f.east, f.south))).toBeGreaterThan(1.25);
    }
    expect(f.moving).toBe(false);
    expect(coastContext(aim)).toContain('Close to the waterline');
    const atRest = { ...f };
    advanceFlight('titan', aim, 0.1);
    expect(f).toEqual(atRest);
    const instant = shoreline(origin, true)!;
    expect(instant.cruise).toEqual(f);
  }
});
it('hands control back immediately and stays put if the route is unsafe', () => {
  const origin = start();
  expect(coastContext(origin)).toContain('PIA18432');
  const aim = shoreline(origin, false)!;
  advanceFlight('titan', aim, 0.1);
  releaseShore(aim);
  const atRest = { ...aim.cruise };
  advanceFlight('titan', aim, 0.1);
  expect(aim.cruise).toEqual(atRest);
  expect(shoreline({ ...origin, mare: false }, false)).toBeUndefined();
  origin.cruise.east = -64;
  origin.cruise.south = -102;
  expect(shoreline(origin, false)).toBeUndefined();
});

it('carries forward velocity into a guided turn', () => {
  const origin = start();
  origin.cruise.speed = 1;
  const aim = shoreline(origin, false)!;
  advanceFlight('titan', aim, 1 / 60);
  expect(-aim.cruise!.south * 60).toBeCloseTo(13.4, 0);
});

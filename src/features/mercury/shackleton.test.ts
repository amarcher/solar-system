import { expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { linkedStudy } from '../../ar/arLink';
import { newsWorlds } from '../../voice/newsWorlds';
import { Dawn, requestShackleton } from './dawn';
import { frames, moonRoute, polarSun, readPolar, samples, size } from './polar';

it('tracks the solar disk through all 96 registered DEM illumination maps', () => {
  const bytes = gunzipSync(readFileSync('public/terrain/shackleton.bin'));
  const map = readPolar(Uint8Array.from(bytes).buffer);
  const pole = 160 * size + 160,
    floor = 180 * size + 200;
  expect(map.height[pole] - map.height[floor]).toBe(4079);
  expect(map.cold[floor]).toBe(255);
  expect(map.cold[pole]).toBe(0);
  const lit = new Uint8Array(samples);
  for (let i = 0; i < frames; i++) {
    const sun = polarSun((360 * i) / frames - 180, true);
    expect(sun.frame).toBeCloseTo((i + 48) % frames);
    expect((Math.asin(sun.up) * 180) / Math.PI).toBeCloseTo(1.5);
    const t = (sun.frame * 2 * Math.PI) / frames;
    expect(sun.east).toBeCloseTo(Math.sin(t) * Math.cos(Math.PI / 120), 6);
    expect(sun.south).toBeCloseTo(-Math.cos(t) * Math.cos(Math.PI / 120), 6);
    for (let j = 0; j < samples; j++) lit[j] |= map.light[i * samples + j];
  }
  expect(lit.every((v, i) => map.cold[i] === (v ? 0 : 255))).toBe(true);
});

it('keeps lunar controls separate from Mercury and respects reduced motion', () => {
  const model = new Dawn(true, true),
    back = vi.fn();
  model.ready();
  model.tick(0.1);
  expect(model.polar?.angle).toBe(-180);
  model.command('Show permanent shadows', back);
  expect(model.polar?.cold).toBe(true);
  expect(model.command('Show the ice', back)).toBeUndefined();
  model.changeSite(false);
  model.command('Resume', back);
  for (let i = 0; i < 310; i++) model.tick(0.1);
  expect(model.polar?.angle).toBe(180);
  expect(model.paused).toBe(true);
  model.command('Replay', back);
  expect(model.polar?.angle).toBe(-180);
  model.command('Back to the Moon', back);
  expect(back).toHaveBeenCalledOnce();
});

it('resolves a named pole without redirecting other satellites', () => {
  expect(linkedStudy(moonRoute + '?site=shackleton')).toBe('shackleton');
  expect(linkedStudy('/planets/mercury?site=shackleton')).toBeUndefined();
  expect(requestShackleton('Take me to the Moon’s south pole')).toBe(true);
  expect(requestShackleton('Show me the south pole')).toBe(false);
  expect(requestShackleton('Show me the south pole', true)).toBe(true);
  expect(requestShackleton('Show me the south pole of Enceladus', true)).toBe(false);
  expect(newsWorlds('Moon Base development', 'Voyager Technologies')).toMatchObject([{ id: 'moon' }]);
  expect(newsWorlds('The moon Titan')).toMatchObject([{ id: 'titan' }]);
});

import { it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Dawn, requestIce } from './dawn';
import { polarSun, readPolar, frames, samples, size } from './polar';

it('matches the physical noon elevation and the east-to-west shadow atlas', () => {
  const noon = polarSun(0);
  expect((Math.asin(noon.up) * 180) / Math.PI).toBeCloseTo(4.23, 6);
  expect(noon.south).toBeGreaterThan(0.99);
  expect(noon.frame).toBe(0);
  expect(polarSun(-90).east).toBeCloseTo(1);
  expect(polarSun(-90).frame).toBe(72);
  expect(polarSun(90).frame).toBe(24);
  expect(polarSun(90).east).toBeCloseTo(-1);
});
it('highlights only terrain in shadow across all 96 sampled directions', () => {
  const bytes = gunzipSync(readFileSync('public/terrain/prokofiev.bin'));
  const map = readPolar(Uint8Array.from(bytes).buffer);
  const center = size * 160 + 160,
    floor = size * 242 + 160;
  expect(map.height[center]).toBe(-3061);
  expect(map.height[floor]).toBe(-4696);
  expect(map.cold[floor]).toBe(255);
  expect(map.light[center]).toBe(255);
  const lit = new Uint8Array(samples);
  for (let a = 0; a < frames; a++) for (let i = 0; i < samples; i++) lit[i] |= map.light[a * samples + i];
  expect(lit.every((v, i) => map.cold[i] === (v ? 0 : 255))).toBe(true);
  expect(() => readPolar(new ArrayBuffer(1))).toThrow();
});
it('leaves other worlds alone and restores a paused equator when the polar visit ends', () => {
  expect(requestIce('Show me ice')).toBe(false);
  expect(requestIce('Show me the ice on Europa')).toBe(false);
  expect(requestIce('Show me Mercury’s north pole')).toBe(true);
  expect(requestIce('Why is there ice on Mercury?')).toBe(false);
  const m = new Dawn(true),
    back = vi.fn();
  m.seek(-4);
  m.magnify(2);
  m.command('Show me Prokofiev crater', back);
  m.ready();
  m.tick(0.05);
  expect(m.polar?.angle).toBe(-55);
  m.command('show noon', back);
  m.command('hide cold traps', back);
  expect(m.polar?.cold).toBe(false);
  expect(m.polar?.angle).toBe(0);
  m.command('resume', back);
  for (let i = 0; i < 200; i++) m.tick(0.1);
  expect(m.paused).toBe(true);
  expect(m.polar?.angle).toBe(90);
  m.command('Show me the double sunrise', back);
  expect(m.polar).toBeUndefined();
  expect(m.day).toBe(-4);
  expect(m.zoom).toBe(2);
  expect(m.paused).toBe(true);
  expect(back).not.toHaveBeenCalled();
});

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { restoreStudy, studyLink } from '../interior/studyLink';
import { linkedStudy } from '../../ar/arLink';
import { BlueDot, decode, dot, dotRequest, spacing, trail, earthRadius, moonRadius } from './model';
const data = decode(JSON.parse(readFileSync('public/data/blue-dot.json', 'utf8')));
it('keeps the locator registered to the whole NASA frame', () => {
  expect(createHash('sha256').update(readFileSync('public/data/PIA23645.jpg')).digest('hex')).toBe(
    'b783a29a134377ba41ffe8f644fd1f066b591b77b316daac3d32b315cc265c34',
  );
  expect(dot[0] * 5230).toBeCloseTo(3110.58, 1);
  expect(dot[1] * 5175).toBeCloseTo(2689.56, 1);
});
it('uses the apparent line of sight at camera time and terrestrial geometry at emission', () => {
  expect(data.range).toBeCloseTo(6055282227.59, 1);
  expect(data.angle).toBeCloseTo(1.390187, 5);
  expect(
    new Date(Date.UTC(1990, 1, 14, 4, 48) - (data.range / 299792.458) * 1000).toISOString().slice(0, 19),
  ).toBe('1990-02-13T23:11:21');
  const axis = new Vector3(0, 1, 0).applyQuaternion(data.globe);
  const noon = data.earth.clone().negate().normalize();
  const subsolar = noon.clone().applyQuaternion(data.globe.clone().invert());
  expect((Math.asin(axis.dot(noon)) * 180) / Math.PI).toBeCloseTo(-13.2, 0);
  expect((Math.atan2(-subsolar.z, subsolar.x) * 180) / Math.PI).toBeCloseTo(-164.3, 0);
  expect(data.earth.clone().sub(data.path.at(-1)!).normalize().applyQuaternion(data.camera).z).toBeCloseTo(
    -1,
    6,
  );
});
it('follows the Jupiter then Saturn encounters, leaving the ecliptic', () => {
  expect(trail(0)).toBe(0);
  expect(trail(33)).toBe(data.path.length - 1);
  for (const [i, t] of [21, 26].entries()) {
    const s = trail(t);
    const k = Math.floor(s);
    const p = data.path[k].clone().lerp(data.path[k + 1], s - k);
    expect(p.distanceTo(data.encounters[i])).toBeLessThan(5e6);
    expect(data.guides[i][90].distanceTo(data.encounters[i])).toBeLessThan(5e5);
  }
  expect(data.path.at(-1)!.y).toBeGreaterThan(3e9);
});
it('fits exactly thirty full terrestrial diameters between the two surfaces', () => {
  const km = data.moon.length();
  const { first, count, gap } = spacing(km);
  expect(km).toBeCloseTo(400569.42, 1);
  expect(count).toBe(30);
  expect(first - earthRadius).toBeGreaterThan(earthRadius);
  expect(first + 59 * earthRadius).toBeLessThan(km - moonRadius);
  expect(62 * earthRadius).toBeGreaterThan(gap);
});
it('can restore the comparison and then resume without keeping the ruler', () => {
  const p = new BlueDot(false);
  p.data = data;
  p.command('Show true scale', () => {});
  p.command('Pause', () => {});
  p.drag(0.8, -0.2);
  const url = new URL(studyLink(p, 'https://spaceexplorer.tech')!);
  expect(linkedStudy(url.pathname + url.search)).toBe('pale');
  const copy = new BlueDot(false);
  expect(restoreStudy(copy, url.search)).toBe(true);
  expect(copy.elapsed).toBe(48);
  expect(copy.target).toBe(0.8);
  expect(copy.ruler).toBe(true);
  expect(copy.paused).toBe(true);
  copy.command('Resume', () => {});
  expect(copy.ruler).toBe(false);
  expect(copy.paused).toBe(false);
  expect(restoreStudy(copy, url.search.replace('48.', '47.'))).toBe(false);
  expect(linkedStudy('/planets/mars?pale=1')).toBeUndefined();
});
it('keeps questions separate from commands and gates the clock on the photograph', () => {
  const p = new BlueDot(false);
  p.data = data;
  p.advance(0.05);
  expect(p.elapsed).toBe(0);
  p.ready(true);
  p.advance(0.05);
  expect(p.elapsed).toBe(0.05);
  expect(dotRequest('Can we see the Pale Blue Dot?')).toBe(true);
  expect(dotRequest('Show Voyager 1')).toBe(false);
  expect(dotRequest('Who made the Pale Blue Dot?')).toBe(false);
  expect(p.command('How long did the light take?', () => {})).toContain('37 minutes');
  expect(p.elapsed).toBe(0.05);
  p.command('Show the flight path', () => {});
  expect(p.elapsed).toBe(33);
  expect(p.paused).toBe(true);
});

it('holds the current scene until the active reading ends and stops at the next exact mark', () => {
  const p = new BlueDot(false);
  p.data = data;
  p.narrate();
  expect(p.guide).toBe('silent');
  p.ready(true);
  p.seek(9.97);
  p.narrate();
  p.advance(1);
  expect(p.elapsed).toBe(9.97);
  p.finishReading(0);
  p.advance(1);
  expect(p.elapsed).toBe(10);
  p.step(1);
  p.finishReading(1);
  p.advance(1);
  expect(p.elapsed).toBe(16);
  p.finishReading(2);
  p.advance(0.04);
  expect(p.elapsed).toBeCloseTo(16.04);
  p.stopGuide();
  p.advance(1);
  expect(p.elapsed).toBeCloseTo(16.04);
  expect(p.paused).toBe(true);
});

it('cuts between cues with reduced motion and leaves the ruler and final Earth still', () => {
  const p = new BlueDot(true);
  p.data = data;
  p.ready(true);
  p.narrate();
  p.finishReading(0);
  expect(p.elapsed).toBe(10);
  p.compare();
  expect(p.guide).toBe('silent');
  p.narrate();
  p.finishReading(7);
  expect(p.ruler && p.paused).toBe(true);
  p.step(1);
  p.narrate();
  p.finishReading(8);
  expect(p.elapsed).toBe(61);
  expect(p.guide).toBe('silent');
  expect(p.paused).toBe(true);
});

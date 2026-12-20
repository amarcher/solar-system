import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Passage } from '../neptune/passage';
import { Seasons } from '../seasons/model';
import { studyLink, restoreStudy } from './studyLink';

const origin = 'https://spaceexplorer.tech';
it('preserves a running route without pausing the sender or copying their environment', () => {
  const source = new Passage(false);
  const bytes = readFileSync('public/data/neptune-1989.bin');
  source.data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  source.elapsed = 31.2521;
  source.look('system');
  source.drag(13, 0.38);
  source.magnify(1.6);
  const url = new URL(studyLink(source, origin + '/ar?launch=app&lat=55#secret')!);
  expect([...url.searchParams.keys()]).toEqual(['encounter', 'moment']);
  expect(url.hash).toBe('');
  expect(url.pathname).toBe('/planets/neptune');
  const receiver = new Passage(false);
  expect(restoreStudy(receiver, url.search)).toBe(true);
  expect(source.paused).toBe(false);
  expect(receiver.paused).toBe(true);
  expect(receiver.elapsed).toBe(source.elapsed);
  expect(receiver.view).toBe('system');
  expect(Math.sin(receiver.target)).toBeCloseTo(Math.sin(source.target), 9);
  expect(receiver.pitch).toBe(source.pitch);
  expect(receiver.zoom).toBe(source.zoom);
  expect(restoreStudy(new Seasons(false), url.search)).toBe(false);
});
it('restores the comparison planet and instant through async ephemeris loading', async () => {
  const source = new Seasons(true);
  await source.start();
  source.compare('saturn');
  source.stop(2);
  source.close = true;
  const url = new URL(studyLink(source, origin)!);
  const receiver = new Seasons(false);
  expect(restoreStudy(receiver, url.search)).toBe(true);
  await receiver.start();
  expect(receiver.world).toBe('saturn');
  expect(receiver.reading).toBe(source.reading);
  expect(receiver.fraction).toBeCloseTo(source.fraction, 9);
  expect(receiver.close).toBe(true);
  expect(receiver.paused).toBe(true);
  expect(restoreStudy(new Passage(false), url.search)).toBe(false);
});
it('ignores unsafe, repeated and unsupported snapshots as a unit', () => {
  const m = new Passage(false);
  const good = '1,voyager,system,5,0,1,1';
  for (const bad of [
    '2,voyager,system,5,0,1,1',
    good + '&moment=' + good,
    good + ',0',
    good.replace('system', 'foo'),
    good.replace('5', '55'),
    good.replace('0', 'Infinity'),
    good.replace('0', '-4'),
    good.replace('1,1', '2,1'),
    good.replace('1,1', '1,0'),
  ]) {
    expect(restoreStudy(m, 'moment=' + bad)).toBe(false);
    expect(m.elapsed).toBe(0);
    expect(m.auto).toBe(true);
    expect(m.paused).toBe(false);
  }
});

it('shares an explicitly hypothetical year and keeps the original launch planet', async () => {
  const source = new Seasons(true, 'earth');
  await source.start();
  source.compare('saturn');
  source.setUpright(true);
  source.stop(2);
  const url = new URL(studyLink(source, origin)!);
  expect(url.pathname).toBe('/planets/earth');
  const receiver = new Seasons(false, 'earth');
  expect(restoreStudy(receiver, url.search)).toBe(true);
  await receiver.start();
  expect(receiver.world).toBe('saturn');
  expect(receiver.upright).toBe(true);
  expect(receiver.paused).toBe(true);
  receiver.select(6);
  expect(receiver.reading).toContain('26.7° N');
  expect(restoreStudy(receiver, url.search.replace('upright-wide', 'upright-any'))).toBe(false);
});

import { expect, it } from 'vitest';
import { installedView } from './installedView';
import { jupiterLesson } from './jupiterLesson';
import { titanView } from './titanView';

it('preserves the path snapshot when a platform adds tracking or competing options', () => {
  const clean = '/view/resonance/1,0,0,1,1,13,0,0,0/pull/tides/tideSource/europa/follow/ganymede/';
  const link = clean.replaceAll(',', '%2C') + '?utm_source=instagram&scene=titan&launch=app&follow=io';
  expect(installedView(link)).toBe(installedView(clean));
  expect(jupiterLesson(installedView(link)!)).toMatchObject({
    target: 'ganymede', phase: 13, tideSource: { source: 'europa', target: 'ganymede' },
  });
});

it.each(['/', '/ar', '/ar/'])('accepts only snapshot fields from a v2 query at %s', path => {
  const query = '?scene=tide-lineup&viewpoint=1%2C0%2C0%2C1%2C1%2C16%2C1%2C0%2C0%2C16&jiram=map';
  const search = installedView(path + query + '&launch=app&log=1&link=/sun&observer=home');
  expect(search).toBe(query);
  expect(jupiterLesson(search!)).toMatchObject({ lineup: true, portraitHeat: true, phase: 16 });
});

it('opens named scenes at rest without inventing a partial pose', () => {
  expect(titanView(installedView('/?scene=titan')!)).toMatchObject({ site: 'titan', inspection: { zoom: 1 }, paused: true });
  expect(titanView(installedView('/?scene=kraken')!)).toMatchObject({ site: 'kraken', paused: true });
  expect(installedView('/ar?scene=europa-eclipse')).toBe('?scene=europa-eclipse');
  for (const [scene, target] of Object.entries({
    'io-flex': 'io', 'io-heat': 'io', 'europa-flex': 'europa', 'ganymede-flex': 'ganymede',
    resonance: 'jupiter', 'tide-lineup': 'jupiter',
  })) expect(jupiterLesson(installedView('/?scene=' + scene)!)).toMatchObject({ target, phase: 0 });
});

it('opens only a named Io transit, never a partial pose or a different lesson', () => {
  for (const path of ['/', '/ar', '/ar/']) {
    const link = path + '?scene=io-transit';
    expect(installedView(link + '&utm_source=instagram')).toBe('?scene=io-transit');
    expect(jupiterLesson(installedView(link)!)).toBeUndefined();
    for (const extra of ['&scene=kraken', '&viewpoint=1,0', '&phases=bad', '&part=rotors'])
      expect(installedView(link + extra)).toBeUndefined();
  }
  expect(installedView('/view/io-transit/1,0,0,1/')).toBeUndefined();
});

it('opens the same Io cutaway from an unposed browser link and a shell link', () => {
  const direct = jupiterLesson(installedView('/ar?scene=io-flex&section=io')!);
  expect(direct).toMatchObject({ target: 'io', phase: 0, insideIo: true });
  expect(direct).toEqual(jupiterLesson(installedView('/?scene=io-flex&section=io')!));
});

it('does not treat an unrelated or malformed link as a launch', () => {
  for (const path of [
    null, '/', '/ar?launch=app', '/planets/earth?scene=titan', '//other.test/?scene=titan',
    '/view/bad/?scene=titan', '/?scene=kraken&scene=titan', '/?scene=titan&part=rotors',
    '/?scene=titan&viewpoint=1,2&viewpoint=1,2', '/?scene=io-flex&viewpoint=1,2%2Fpull%2Ftides',
    '/?scene=titan&viewpoint=1,NaN', '/?scene=titan&x=' + 'a'.repeat(8192),
  ]) expect(installedView(path)).toBeUndefined();
});

it('keeps the force comparison when sharing a pair with the headset', () => {
  for(const url of ['/?scene=resonance&pull=io-europa&quantity=acceleration',
    '/view/resonance/1,0,0,1,1,13,0,0,0/pull/io-europa/quantity/acceleration/'])
    expect(jupiterLesson(installedView(url)!)).toMatchObject({gravity:'io-europa',acceleration:true});
});

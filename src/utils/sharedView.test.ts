import { expect, it } from 'vitest';
import { jupiterLesson } from '../ar/jupiterLesson';
import { titanView } from '../ar/titanView';
import { sharedViewLink, sharedViewSearch } from './sharedView';

function throughShell(search: string) {
  const copied = new URL(sharedViewLink('https://example.org/' + search));
  expect(copied.search).toBe('');
  expect(sharedViewSearch(copied.pathname.replaceAll(',', '%2C'))).toBe(sharedViewSearch(copied.pathname));
  const launch = new URL('https://example.org/ar?launch=app');
  launch.searchParams.set('link', decodeURIComponent(copied.pathname));
  return sharedViewSearch(launch.searchParams.get('link'))!;
}

it.each([
  '?scene=kraken&coast=2&viewpoint=1,-0.32,-0.14,1,2,-1105,3.8,3.8,73.45,1,0',
  '?scene=titan&part=skids&viewpoint=1,0.28,0,1,3,6,12,9,18,0,0,0.62,0.34,1',
])('keeps Titan pose and inspection from a path-only launch %s', (query) => {
  const view = titanView(query);
  expect(view).toBeDefined();
  expect(titanView(throughShell(query))).toEqual(view);
});

it.each([
  '?scene=tide-lineup&viewpoint=1,0,0,1,1,16,1,0,0,16&jiram=map',
  '?scene=resonance&pull=tides&follow=europa&fromPair=europa-ganymede&pace=0.5&outline=1&lap=16&viewpoint=1,0,0,1,1,16,0,0,0',
  '?scene=io-heat&jiram=JRM173&lap=16&viewpoint=1,0,0,1,1,16,0,1,0',
])('keeps the same Jupiter lesson from a path-only launch %s', (query) => {
  const lesson = jupiterLesson(query);
  expect(lesson).toBeDefined();
  expect(jupiterLesson(throughShell(query))).toEqual(lesson);
});

it('limits the path to known scenes and snapshot fields', () => {
  const search = throughShell(
    '?scene=europa-eclipse&viewpoint=1,0,0,1&phases=1abc123&private=ignored&launch=app#other',
  );
  expect(new URLSearchParams(search).get('phases')).toBe('1abc123');
  expect(search).not.toMatch(/private|launch|other/);
  for (const path of [
    null,
    '/planets/mars',
    '/view/no/1,2/',
    '/view/titan/1,2/launch/app',
    '/view/titan/1,2/part/a/part/b',
    '/view/titan/1,2/part/',
    '/view/titan/1,2/part/%2F',
    '/view/kraken/1,NaN,0/',
  ]) {
    expect(sharedViewSearch(path)).toBeUndefined();
  }
  const moon = 'https://example.org/planets/jupiter/moons/io?scene=orbit&viewpoint=1,0,0,1';
  expect(sharedViewLink(moon)).toBe(moon);
});

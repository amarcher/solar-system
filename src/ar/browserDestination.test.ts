import { expect, it } from 'vitest';
import { browserDestination } from './browserDestination';

it('restores a paused rainy coast without forwarding unrelated fields', () => {
  const pose = '1,-0.32,-0.14,1,2,-1105,3.8,3.8,73.45,1,0';
  const preview = browserDestination('?scene=kraken&rain=1&coast=2&viewpoint=' + pose + '&utm_source=test');
  expect(preview?.image).toBe('arrival/coast');
  expect(Object.fromEntries(new URLSearchParams(preview?.href.slice(1)))).toEqual({
    scene: 'kraken', viewpoint: pose, rain: '1', coast: '2',
  });
});

it('restores the moon path and local sky from a room transfer', () => {
  const pose = '1,0.3,0.2,1,1,1,0.6,0,0,0.8,0.016,0.002,1';
  const result = browserDestination('?scene=orbit&moon=europa&localTide=1&skySize=mean&viewpoint=' + pose);
  expect(result?.image).toBe('arrival/europa');
  expect(decodeURIComponent(result!.href)).toBe('/planets/jupiter/moons/europa?scene=orbit&viewpoint=' + pose + '&skySize=mean&localTide=1');
});

it.each([
  'scene=resonance&rise=europa', 'scene=kraken&reach=headland', 'scene=titan&part=dragns',
  'scene=io-flex&section=io', 'scene=resonance&pull=europa-ganymede&quantity=acceleration',
  'scene=eclipse&shadow=earth&roll=1',
])('retains the named view %s', query => {
  expect(browserDestination('?' + query)?.href).toBe('/?' + query);
});

it.each([
  '', 'launch=app&scene=kraken', 'scene=titan&log', 'scene=titan&journey=human-footprint',
  'scene=kraken&scene=europa', 'scene=constructor', 'scene=orbit&moon=../europa&viewpoint=1',
  'scene=kraken&viewpoint=broken', 'scene=kraken&observation=survey',
])('keeps room and ambiguous links on the existing launcher %s', query => {
  expect(browserDestination('?' + query)).toBeUndefined();
});

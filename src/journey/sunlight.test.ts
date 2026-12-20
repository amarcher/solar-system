import { expect, it } from 'vitest';
import { Sunlight, arrivals, sunlightRequest } from './sunlight';
import { targets, targetWidth } from './lightMap';

it('uses solar distances rather than the compressed Explore orbits', () => {
  expect(arrivals.map((a) => a.label)).toEqual(['8m', '43m', '1h 19m', '2h 40m', '4h 10m']);
  expect(arrivals[0].seconds).toBeCloseTo(499.005, 3);
  expect(arrivals[4].seconds / arrivals[0].seconds).toBeCloseTo(30.07, 2);
  for (let i = 1; i < targets.length; i++)
    expect(targets[i].center - targets[i - 1].center).toBeGreaterThan(targetWidth);
});
it('uses one simulation clock and holds on loss of visibility', () => {
  const pulse = new Sunlight('home-neptune', false);
  pulse.advance(0);
  for (let n = 1; n <= 10; n++) pulse.advance(n * 100);
  expect(pulse.seconds).toBe(600);
  expect(pulse.report()).toContain('Jupiter is next');
  pulse.advance(1040, true);
  pulse.advance(50000);
  expect(pulse.seconds).toBe(600);
  for (let n = 1; n <= 250; n++) pulse.advance(50000 + n * 100);
  expect(pulse.report()).toContain('all five');
  expect(pulse.advance(76000)).toBe(1);
  expect(new Sunlight('home-earth', true).advance(0)).toBe(1);
});
it('reserves the flash for deliberate requests', () => {
  expect(sunlightRequest('Stella, send a flash from the Sun!')).toBe('play');
  expect(sunlightRequest('Where is the flash now?')).toBe('read');
  expect(sunlightRequest('Go to Jupiter on the map')).toMatchObject({ id: 'jupiter' });
  expect(sunlightRequest('Please hide the flash')).toBe('hide');
  expect(sunlightRequest('Do not send a flash')).toBeUndefined();
  expect(sunlightRequest('Show me lightning')).toBeUndefined();
});

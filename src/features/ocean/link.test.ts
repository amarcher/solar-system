import { expect, it } from 'vitest';
import { Dive } from './dive';
import { linkedOcean, oceanPath, type OceanLink } from './link';

const stops: OceanLink[] = [
  { moon: 'europa', stop: 'ice' },
  { moon: 'europa', stop: 'floor' },
  { moon: 'europa', stop: 'cryobot' },
  { moon: 'enceladus', stop: 'ice' },
  { moon: 'enceladus', stop: 'floor' },
];
it.each(stops)('shares $moon $stop with both headset launchers', ({ moon, stop }) => {
  const view = new Dive(moon, false);
  view.arrive(stop);
  view.drag(2, .5);
  view.magnify(2);
  expect(view.advanceDepth(0)).toBe(stop === 'floor' ? 31 : 0);
  for (const browser of [true, false]) {
    const path = oceanPath(view.link, browser);
    expect(path).not.toContain('viewpoint');
    expect(linkedOcean(path + '&utm_source=test#ignored')).toEqual({ moon, stop });
  }
});

it('leaves guided chapters and ambiguous links to the existing handlers', () => {
  const base = '/planets/jupiter/moons/europa?ocean=1';
  for (const extra of ['journey=ocean-worlds', 'stop=europa-ocean', 'plumes=1', 'ocean=1', 'moon=europa',
    'cryobot=1&depth=floor', 'cryobot=1&cryobot=1', 'depth=surface', 'scene=orbit', 'viewpoint=1']) {
    expect(linkedOcean(base + '&' + extra)).toBeUndefined();
  }
  for (const path of ['/ar?moon=enceladus&ocean=1&cryobot=1', '/ar?moon=io&ocean=1', '/ar?ocean=1',
    '/planets/jupiter/moons/enceladus?ocean=1', '/ar?moon=europa&moon=europa&ocean=1']) {
    expect(linkedOcean(path)).toBeUndefined();
  }
});

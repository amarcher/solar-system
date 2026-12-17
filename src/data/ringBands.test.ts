import { expect, it } from 'vitest';
import { planets } from './planets';
import { bandAtRadius, bandRequest, ringFrames, saturnBands, uranusBands } from './ringBands';

it('keeps the radial windows on the same equatorial scale as the catalog', () => {
  for (const [id,frame] of Object.entries(ringFrames))
    expect(frame.radius * 2).toBe(planets.find(p=>p.id===id)?.diameter);
  for (const [inner,outer] of Object.values(saturnBands)) {
    expect(inner).toBeGreaterThanOrEqual(ringFrames.saturn.inner);
    expect(outer).toBeLessThan(ringFrames.saturn.outer);
  }
  let last = ringFrames.uranus.inner;
  for (const [center,half] of Object.values(uranusBands)) {
    expect(center-half).toBeGreaterThan(last);
    last=center+half;
  }
  expect(last).toBeLessThan(ringFrames.uranus.outer);
});

it('identifies bands and gaps only on the requested planet', () => {
  expect(bandRequest('saturn','where is the cassini division')).toMatchObject({center:119775,half:2275});
  expect(bandRequest('saturn','highlight the keeler gap')?.center).toBe(136504.5);
  expect(bandRequest('uranus','point out the epsilon ring')?.center).toBe(51149);
  expect(bandRequest('uranus','show me the cassini division')).toBeUndefined();
  expect(bandRequest('saturn','do not highlight the b ring')).toBeUndefined();
});

it('picks embedded gaps before their parent ring and ignores empty space', () => {
  const saturn = (km: number) => bandAtRadius('saturn', km / ringFrames.saturn.radius)?.label;
  expect(saturn(133584)).toBe('Encke Gap');
  expect(saturn(136504.5)).toBe('Keeler Gap');
  expect(saturn(136600)).toBe('A ring');
  expect(saturn(142000)).toBeUndefined();
  expect(bandAtRadius('uranus', 51149 / 25559)).toBe(bandRequest('uranus', 'show the epsilon ring'));
  expect(bandAtRadius('uranus', 49000 / 25559)).toBeUndefined();
});

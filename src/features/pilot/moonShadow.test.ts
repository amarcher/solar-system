import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { moonOrbitPoint, moonOrbitShape } from '../../astronomy/moonOrbitShape';
import { getMoonById } from '../../data/moons';
import { galileans } from './galileanSky';
import { MoonShadow, moonShadowRequest } from './moonShadow';
import { SkyFrame } from './skyFrame';

it.each(galileans)('isolates the shadow of %s in its existing orbit and preserves the return sky', site => {
  const before = new SkyFrame();
  before.angle(site, .37);
  const frame = new MoonShadow(site, before, false, true, { yaw: 1, pitch: .5, zoom: .9 });
  const jupiter = frame.angle('jupiter', 0);
  const sun = new Vector3(-Math.cos(jupiter), 0, -Math.sin(jupiter));
  for (const id of galileans) {
    const moon = getMoonById(id)!;
    const orbit = moonOrbitShape(moon);
    const point = moonOrbitPoint(orbit, moon.orbitRadius, frame.angle(id, 0), new Vector3())
      .applyQuaternion(orbit.frame);
    if (id === site) {
      expect(point.dot(sun)).toBeGreaterThan(.9);
      expect(point.cross(sun).length()).toBeLessThan(1e-8);
    } else expect(point.cross(sun).length()).toBeGreaterThan(1.1);
  }
  const replay = new MoonShadow(site, frame, true, false);
  expect(replay.before).toMatchObject({ paused: false, natural: true, lens: { zoom: .9, yaw: 1 } });
  expect(replay.before.frame.angle(site, 0)).toBe(.37);
});

it('leaves unrelated transits, questions and negations alone', () => {
  expect(moonShadowRequest('Stella, can we see our shadow on Jupiter?', 'callisto')).toBe('stage');
  expect(moonShadowRequest('Show me Europa’s shadow on Jupiter', 'europa')).toBe('stage');
  expect(moonShadowRequest('Restore the previous sky', 'io')).toBe('restore');
  for (const text of ['Show me Io’s shadow on Jupiter', 'Whose shadow is that on Jupiter?',
    'Don’t show our shadow on Jupiter', 'Show our shadow on Saturn'])
    expect(moonShadowRequest(text, 'europa')).toBeUndefined();
});

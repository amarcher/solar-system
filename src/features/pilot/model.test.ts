import { expect, it } from 'vitest';
import {
  canFrameOrbit,
  nextOrbitZoom,
  orbitContextZoom,
  wholeOrbitZoom,
  pullBack,
  surfacePitch,
  resolveGesture,
  travel,
  parseCommand,
} from './model';
import { Scene, Mesh, SphereGeometry, PerspectiveCamera } from 'three';
import { createPicker } from '../visit/picking';
const jupiter = { kind: 'planet' as const, id: 'jupiter', name: 'Jupiter' };
it('focuses until explicitly asked to land at the body-local point under the pointer', () => {
  const scene = new Scene(),
    body = new Mesh(new SphereGeometry(1, 32, 32));
  body.position.z = -4;
  body.rotation.y = Math.PI / 2;
  body.userData.destination = jupiter;
  scene.add(body);
  scene.updateMatrixWorld();
  const pick = createPicker(scene, new PerspectiveCamera(60, 1, 0.01, 100), {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 }),
  } as HTMLCanvasElement);
  const hit = pick(100, 100)!;
  expect(hit.site![0]).toBeCloseTo(-1);
  expect(pick(125, 100)!.site).not.toEqual(hit.site);
  const orbit = travel({ level: 'system', planet: 'mars' }, hit);
  expect(orbit.level).toBe('orbit');
  expect(travel(orbit, hit)).toEqual(orbit);
  expect(travel(orbit, hit, true)).toEqual({ planet: 'jupiter', site: hit.site, level: 'sky' });
});
it('resolves named and contextual commands without guessing unknown destinations', () => {
  expect(parseCommand('Take me to Europa.')).toEqual(['go', { kind: 'moon', id: 'europa', name: 'Europa' }]);
  expect(parseCommand('go back')).toEqual(['back']);
  expect(parseCommand('Take me there')).toEqual(['go']);
  expect(parseCommand('fly to Atlantis')).toBeUndefined();
});
it('keeps tabletop selection anchored and lets immersive select travel', () => {
  expect(resolveGesture('tabletop', 'select', jupiter)).toEqual(['inspect', jupiter]);
  expect(resolveGesture('immersive', 'select', jupiter)).toEqual(resolveGesture('screen', 'select', jupiter));
  expect(resolveGesture('immersive', 'hold', jupiter)).toEqual(['inspect', jupiter]);
  expect(resolveGesture('screen', 'select')).toEqual(['menu']);
});

it('follows moons by default and pulls out one level at a time', () => {
  const europa = { kind: 'moon' as const, id: 'europa', name: 'Europa' };
  const orbit = { level: 'orbit' as const, planet: 'jupiter' };
  const focused = travel(orbit, europa);
  expect(focused).toEqual({ ...orbit, moon: 'europa' });
  expect(travel(focused, europa)).toEqual(focused);
  expect(pullBack(travel(focused, europa, true))).toEqual(focused);
  expect(pullBack(focused)).toEqual(orbit);
  expect(pullBack(orbit).level).toBe('system');
  expect(parseCommand('land on Europa')).toEqual(['land', europa]);
  expect(parseCommand('follow Europa')).toEqual(['go', europa]);
});
it('permits both vertical directions from either kind of site', () => {
  for (const moon of [true, false]) {
    expect(surfacePitch(moon, 4)).toBe(Math.PI / 2);
    expect(surfacePitch(moon, -4)).toBe(-Math.PI / 2);
  }
});

it('widens from Uranus to its solar orbit before leaving the moon system', () => {
  const uranus = { level: 'orbit' as const, planet: 'uranus' };
  expect(canFrameOrbit(uranus)).toBe(true);
  expect(canFrameOrbit({ ...uranus, moon: 'miranda' })).toBe(false);
  expect(canFrameOrbit({ ...uranus, level: 'sky' })).toBe(false);
  expect(canFrameOrbit({ ...uranus, level: 'system' })).toBe(false);
  expect(canFrameOrbit({ ...uranus, planet: 'jupiter' })).toBe(true);
  expect(nextOrbitZoom(1)).toBe(orbitContextZoom);
  expect(nextOrbitZoom(orbitContextZoom)).toBe(wholeOrbitZoom);
  expect(nextOrbitZoom(wholeOrbitZoom)).toBeUndefined();
});

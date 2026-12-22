import { Object3D, Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { siteCruise } from '../features/pilot/flight';
import { galileans } from '../features/pilot/galileanSky';
import { neutral } from '../features/pilot/model';
import { SkyFrame, readPhases } from '../features/pilot/skyFrame';
import { viewLink } from '../features/pilot/viewpoint';
import { moonReturn, moonView } from './moonView';

it.each(galileans)('opens a saved %s site in both launch paths with tracked optics and no drift', id => {
  const normal = new Vector3(-.1, .68, .7).normalize();
  const bearing = new Vector3(-1, 0, 0).projectOnPlane(normal).normalize();
  const cruise = siteCruise(id, normal, bearing, .003);
  cruise.moving = true;
  const phases = readPhases('1' + 'a'.repeat(100))!;
  const skyFrame = new SkyFrame(phases);
  for (const key of phases.keys()) skyFrame.angle(key, 0);
  const link = new URL(viewLink('https://example.com', { planet:'jupiter', level:'surface', moon:id },
    { aim: {...neutral(), cruise, yaw:.29, pitch:1.4, zoom:.36}, skyFrame, paused:false })!);
  for (const address of [link.pathname+link.search+'&utm_source=test', '/ar'+link.search+'&moon='+id]) {
    const saved = moonView(address)!;
    expect(saved.id).toBe(id);
    expect(saved.paused).toBe(true);
    expect(saved.frame().angle('io', 0)).toEqual(phases.get('io'));
    expect(saved.normal.distanceTo(normal)).toBeLessThan(.000003);
    const eye = new Object3D(), head = new Vector3(.23, 1.65, .1);
    const forward = new Vector3(1, 0, 0);
    const anchor = saved.enter(head, forward);
    expect(anchor.cruise.moving).toBe(false);
    const scale = anchor.update(eye, new Vector3(), new Quaternion(), 1, .1);
    eye.scale.setScalar(scale);
    const point = eye.localToWorld(head.clone());
    expect(point.length()).toBeCloseTo(1+cruise.height, 5);
    expect(point.normalize().distanceTo(normal)).toBeLessThan(.000003);
    expect(forward.applyQuaternion(eye.quaternion).distanceTo(bearing.clone().applyAxisAngle(normal,.29))).toBeLessThan(.000003);
  }
});

it('only accepts valid Jupiter moon snapshots and ignores tracking tags', () => {
  const q = '?scene=orbit&viewpoint=1,0,0,1,1,1';
  const path = '/planets/jupiter/moons/europa';
  expect(moonView(path + q + '&moon=io#test')?.id).toBe('europa');
  for (const address of [path, '/planets/earth/moons/europa'+q, '/ar'+q+'&moon=io&moon=europa',
    path+q+'&scene=orbit', path+q+'&phases=bad', path+q+',0,0,0,0,1,1,1', '/ar'+q+'&moon=titan'])
    expect(moonView(address)).toBeUndefined();
});

it('returns a stationary web view without including physical room coordinates or launch data', () => {
  const saved = moonView('/ar?scene=orbit&moon=europa&viewpoint=1,0.3,0.2,1,1,1,0.6,0,0,0.8,0.016,0.002,1')!;
  const origin = 'https://example.com/ar?launch=app&private=secret#observer';
  const first = saved.enter(new Vector3(.1, 1.7, .6), new Vector3(0, 0, -1));
  const second = saved.enter(new Vector3(2, 1.2, -4), new Vector3(1, 0, 0));
  const frame = saved.frame();
  for (const key of readPhases('1' + 'a'.repeat(100))!.keys()) frame.angle(key, .57);
  const route = moonReturn(origin, saved.id, first.cruise, frame)!;
  expect(route).toEqual(moonReturn(origin, saved.id, second.cruise, frame));
  expect(route.href).not.toMatch(/private|secret|launch|observer/);
  expect(new URL(route.href).searchParams.get('phases')).toBe(frame.encode());
  first.steer(true, new Vector3(0, 0, -1));
  for (let i=0; i<90; i++) first.update(new Object3D(), new Vector3(), new Quaternion(), 1, 1/60);
  const moved = moonReturn(origin, first.id, first.cruise, frame)!;
  expect(first.cruise.moving).toBe(true);
  expect(moved.href).not.toBe(route.href);
  const url = new URL(moved.href);
  const restored = moonView(url.pathname + url.search)!;
  expect(restored.paused).toBe(true);
  expect(restored.site.moving).toBe(false);
  expect(restored.site.height).toBeCloseTo(first.cruise.height, 5);
  expect(restored.normal.distanceTo(saved.normal)).toBeGreaterThan(.0001);
  expect(moonReturn(origin, first.id, {...first.cruise, height: 200}, frame)).toBeUndefined();
});

it.each([
  ['io-plains', 'io', -.194662, .364677, .910559, .19],
  ['ganymede-grooves', 'ganymede', -.6, .8, 0, .52],
  ['callisto-basin', 'callisto', -.6, .8, 0, -.12],
  ['europa', 'europa', -.6, .8, 0, 0],
] as const)('opens %s facing the web heading with a stationary tracked observer', (scene,id,x,y,z,yaw) => {
  for (const root of ['/', '/ar', '/ar/']) {
    const visit = moonView(root+'?scene='+scene+'&utm_source=space#ignored')!;
    expect(visit.id).toBe(id);
    expect(visit.paused).toBe(false);
    const normal = new Vector3(x,y,z).normalize();
    expect(visit.normal.distanceTo(normal)).toBeLessThan(1e-7);
    const head = new Vector3(.3,1.6,-.1);
    const facing = new Vector3(1,0,0);
    const anchor = visit.enter(head, facing);
    expect(anchor.cruise.moving).toBe(false);
    const eye = new Object3D();
    const scale = anchor.update(eye,new Vector3(),new Quaternion(),1,1/60);
    eye.scale.setScalar(scale);
    const expected = new Vector3(-1,0,0).projectOnPlane(normal).normalize().applyAxisAngle(normal,yaw);
    expect(facing.applyQuaternion(eye.quaternion).distanceTo(expected)).toBeLessThan(1e-7);
    expect(eye.localToWorld(head).normalize().distanceTo(normal)).toBeLessThan(1e-7);
  }
});

it('does not turn an ambiguous link or a bad snapshot into a new landing', () => {
  for (const address of [
    '/?scene=io-plains&scene=europa', '/ar?scene=io-plains&viewpoint=bad',
    '/?scene=io-plains&phases=bad', '/ar?scene=io-plains&moon=io',
    '/planets/jupiter/moons/io?scene=europa', '/ar?scene=europa-eclipse',
    '/other?scene=callisto-basin', '/?scene=orbit&moon=io&viewpoint=1,0,0,1,1,1',
  ]) expect(moonView(address)).toBeUndefined();
});

it('starts the Europa ascent at the ice in both headset entry paths', () => {
  for (const path of ['/', '/ar', '/ar/']) {
    const link = path + '?scene=resonance&rise=europa';
    const site = moonView(link + '&utm_source=guide')!;
    expect(site.rise).toBe(true);
    expect(site.id).toBe('europa');
    expect(site.normal.distanceTo(new Vector3(-.6, .8, 0))).toBeLessThan(.00001);
    expect(site.paused).toBe(false);
    for (const extra of ['rise=europa', 'scene=orbit', 'follow=io', 'pull=tides', 'viewpoint=1', 'journey=x'])
      expect(moonView(link + '&' + extra)).toBeUndefined();
  }
  expect(moonView('/?scene=resonance')).toBeUndefined();
});

import { Object3D, Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { siteCruise } from '../features/pilot/flight';
import { galileans } from '../features/pilot/galileanSky';
import { neutral } from '../features/pilot/model';
import { SkyFrame, readPhases } from '../features/pilot/skyFrame';
import { viewLink } from '../features/pilot/viewpoint';
import { moonView } from './moonView';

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

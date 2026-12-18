import { it, expect } from 'vitest';
import { Object3D, Quaternion, Vector3 } from 'three';
import { eclipseVisit } from './eclipseVisit';
import { europaEclipse } from '../features/pilot/europaEclipse';
import { toBody } from '../features/pilot/relief';
import { SkyFrame, readPhases } from '../features/pilot/skyFrame';
import { viewLink } from '../features/pilot/viewpoint';

it('transfers the paused sky and bearing without inheriting desktop pitch or lens', () => {
  const { place, aim } = europaEclipse();
  const phases = readPhases('1' + 'a'.repeat(100))!;
  const skyFrame = new SkyFrame(phases);
  for (const key of phases.keys()) skyFrame.angle(key, 0);
  const link = new URL(
    viewLink('https://localhost', place, {
      aim: { ...aim, yaw: 0.69, pitch: 1.15, zoom: 1.5 },
      skyFrame,
      paused: true,
    })!,
  );
  expect(link.searchParams.get('scene')).toBe('europa-eclipse');
  const head = new Vector3(0.2, 1.6, -0.5);
  const horizontal = new Vector3(-1, 0, 0);
  const { anchor, frame } = eclipseVisit(head, horizontal, link.search);
  expect(frame.angle('io', 0)).toEqual(phases.get('io'));
  const origin = new Object3D();
  origin.scale.setScalar(anchor.update(origin, new Vector3(), new Quaternion(), 1, 0));
  const normal = origin.localToWorld(head.clone()).normalize();
  const heading = horizontal.clone().applyQuaternion(origin.quaternion);
  const rotation = new Quaternion().fromArray(aim.cruise!.orientation).normalize();
  const expected = toBody(
    new Vector3(Math.cos(0.69), Math.sin(0.69), 0).applyQuaternion(rotation),
    new Vector3(),
  );
  expect(heading.distanceTo(expected)).toBeLessThan(1e-6);
  expect(heading.dot(normal)).toBeCloseTo(0, 10);
  expect(anchor.cruise.moving).toBe(false);
});

it('uses the staged ridge if a transfer link is incomplete', () => {
  const { anchor } = eclipseVisit(
    new Vector3(),
    new Vector3(0, 0, -1),
    '?scene=europa-eclipse&viewpoint=bad',
  );
  expect(anchor.cruise.height).toBe(europaEclipse().aim.cruise!.height);
});

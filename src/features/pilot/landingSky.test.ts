import { expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { galileans } from './galileanSky';
import { groundHeight, toSite } from './relief';
import { horizonSite } from './landingSky';
import { guideRequest } from '../../voice/guideRequests';

it.each(galileans)('marks a terrain-aware horizon for a moving, tilted %s', (id) => {
  const center = new Vector3(-20, 3, 1);
  const rotation = new Quaternion().setFromAxisAngle(new Vector3(3, 0.5, 1).normalize(), 2.2);
  const parent = center.clone().add(new Vector3(-3, 0, 0).applyQuaternion(rotation));
  for (const side of [-1, 1]) {
    const sun = parent.clone().add(new Vector3(0, 0, side).applyQuaternion(rotation));
    const geometry = { center, parent, rotation, radius: 0.19, sun };
    for (const vr of [false, true]) {
      const preferred = vr ? new Vector3(0, 0.4, -side) : undefined;
      const site = horizonSite(id, geometry, vr ? 0.002 : undefined, preferred)!;
      expect(site.length()).toBeCloseTo(1, 10);
      expect(site.z * side * (vr ? -1 : 1)).toBeGreaterThan(0.5);
      const up = site.clone().applyQuaternion(rotation);
      const clearance = vr ? 0.002 : id === 'europa' ? 0.00068 : 0.00078;
      const height = groundHeight(toSite(site, new Vector3()), id) + clearance;
      const observer = center.clone().addScaledVector(up, geometry.radius * (1 + height));
      expect(Math.abs(parent.clone().sub(observer).normalize().dot(up))).toBeLessThan(0.00001);
    }
  }
});

it('marks a site only for a deliberate request within Explore', () => {
  const phrase = 'Find a spot with Jupiter on the horizon';
  expect(guideRequest(phrase, true)).toBe('jupiter-horizon');
  expect(guideRequest(phrase, false)).toBeUndefined();
  expect(guideRequest('Do not ' + phrase, true)).toBeUndefined();
  expect(guideRequest('Can I see Jupiter from there?', true)).toBeUndefined();
  expect(guideRequest(phrase + ' then land here', true)).toBeUndefined();
});

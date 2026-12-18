import { Mesh, PerspectiveCamera, SphereGeometry, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { StormGuide } from './stormGuide';

it('marks only the facing hemisphere, follows rotation and expires even on a held view', () => {
  const guide = new StormGuide();
  const globe = new Mesh(new SphereGeometry(2));
  globe.position.set(-6, 4, 8);
  globe.scale.setScalar(1.8);
  const eye = new PerspectiveCamera();
  // Approximate storm direction from the OPAL plate and sphere seam.
  eye.position.copy(globe.position).addScaledVector(new Vector3(.62, -.39, .68), 6);
  expect(guide.frame(globe, eye, true, 10)).toBe(0);
  expect(guide.answer('Do not show me the Red Spot')).toBeUndefined();
  expect(guide.answer('Where is the Great Red Spot?', 20)).toContain('side facing you');
  expect(guide.frame(globe, eye, true, 30)).toBe(1);
  globe.rotation.y = Math.PI;
  expect(guide.frame(globe, eye, true, 40)).toBe(0);
  globe.rotation.y = 0;
  expect(guide.frame(globe, eye, true, 9770)).toBeCloseTo(.5);
  expect(guide.frame(globe, eye, true, 10020)).toBe(0);
  // Positive centre dot, but the tangent plane is beyond this close eye.
  eye.position.copy(globe.position).add(new Vector3(4,0,0));
  guide.frame(globe, eye, true, 10021);
  expect(guide.answer('Find the Red Spot')).toContain('far side');
  expect(guide.frame(globe, eye, false)).toBe(0);
  expect(guide.answer('Where is the Red Spot?')).toContain('isn’t ready');
});

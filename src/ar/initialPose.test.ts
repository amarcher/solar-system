import { expect, it } from 'vitest';
import { initialPose } from './initialPose';

const provisional = { emulatedPosition: true };
const tracked = { emulatedPosition: false };

it.each([72, 90, 120])('accepts a second of visible orientation at %i Hz', rate => {
  const ready = initialPose();
  for (let i = 0; i < rate - 1; i++) expect(ready(provisional, true, 1 / rate)).toBe(false);
  expect(ready(provisional, true, 1 / rate) || ready(provisional, true, 1 / rate)).toBe(true);
});

it('prioritizes a stable position even at the end of the grace period', () => {
  const ready = initialPose();
  for (let i = 0; i < 99; i++) expect(ready(provisional, true, .01)).toBe(false);
  for (let i = 0; i < 19; i++) expect(ready(tracked, true, .01)).toBe(false);
  expect(ready(tracked, true, .01)).toBe(true);
});

it('does not treat sleep, missing poses or hidden frames as orientation samples', () => {
  const ready = initialPose();
  for (let i = 0; i < 90; i++) expect(ready(provisional, true, .01)).toBe(false);
  for (let i = 0; i < 400; i++) expect(ready(provisional, false, .01)).toBe(false);
  expect(ready(provisional, true, 23)).toBe(false);
  for (let i = 0; i < 90; i++) expect(ready(provisional, true, .01)).toBe(false);
  expect(ready(null, true, .01)).toBe(false);
  for (let i = 0; i < 90; i++) expect(ready(provisional, true, .01)).toBe(false);
});

it('retains a bounded wait for missing poses', () => {
  const ready = initialPose();
  for (let i = 0; i < 378; i++) expect(ready(null, true, 1 / 72)).toBe(false);
  expect(ready(null, true, 1 / 72)).toBe(true);
});

it('keeps waiting for native VR where there is no room realignment', () => {
  const ready = initialPose();
  for (let i = 0; i < 300; i++) expect(ready(provisional, true, 1 / 90, false)).toBe(false);
  for (let i = 0; i < 19; i++) expect(ready(tracked, true, .01, false)).toBe(false);
  expect(ready(tracked, true, .01, false)).toBe(true);
});

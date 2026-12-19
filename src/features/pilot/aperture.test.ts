import { expect, it } from 'vitest';
import { Vector3, Vector4 } from 'three';
import { ShoreWindow, windowDistance } from './aperture';
import { RingVisit } from '../rings/edge';
import { windowCommand } from '../../ar/worldWindows';

it('keeps the aperture in Titan coordinates until explicit entry', () => {
  const eye = new Vector3(-26, 3.1, 246);
  const window = new ShoreWindow(eye);
  const aperture = new Vector4();
  eye.set(5, 12, 40);
  window.update(aperture, 12);
  expect(aperture.toArray()).toEqual([-26, 3.1 - 0.07, 246 - windowDistance, 0]);
  window.enter(false);
  window.update(aperture, 8);
  expect(aperture.w).toBeGreaterThan(0);
  expect(aperture.w).toBeLessThan(0.02);
  for (let i = 0; i < 90; i++) window.update(aperture, 1 / 72);
  expect(aperture.w).toBe(-1);
});

it('skips motion when requested', () => {
  const aperture = new Vector4();
  const window = new ShoreWindow(new Vector3());
  window.enter(true);
  window.update(aperture, 0);
  expect(aperture.w).toBe(-1);
});

it('waits for the live ring image, then completes even with drift paused', () => {
  const ice = new RingVisit(false);
  ice.fromShore();
  ice.advance(0.05, false);
  expect(ice.opening).toBe(0);
  ice.rendered();
  ice.paused = true;
  expect(ice.ready).toBe(false);
  const t = ice.seconds;
  for (let i = 0; i < 80; i++) ice.advance(1 / 72, false);
  expect(ice.ready).toBe(true);
  expect(ice.seconds).toBe(t);
});

it('will not trap a visitor when ring textures fail', () => {
  const ice = new RingVisit(false);
  ice.fromShore();
  for (let i = 0; i < 240; i++) ice.advance(1 / 72, false);
  expect(ice.ready).toBe(true);
  expect(ice.brief()).toContain('fallback');
});

it('keeps window requests separate from a landing, question or immersion', () => {
  expect(windowCommand('Show me a window into Kraken Mare')).toBe('kraken');
  expect(windowCommand('Can we enter?', 'kraken')).toBe('enter');
  expect(windowCommand('Close the portal.', 'kraken')).toBe('close');
  expect(windowCommand('Fly to Kraken Mare')).toBeUndefined();
  expect(windowCommand('What is that window?')).toBeUndefined();
  expect(windowCommand('go back')).toBeUndefined();
});

import { expect, it } from 'vitest';
import { jupiterPhotoRequest, photoBrief } from './opal';

it('opens a named photograph without redirecting ordinary scene controls', () => {
  expect(jupiterPhotoRequest('Stella, show me the original Hubble map.', false)).toBe('full');
  expect(jupiterPhotoRequest('Show me the Great Red Spot in the Hubble photo', false)).toBe('spot');
  for (const text of [
    'Zoom out',
    'Go back',
    'Show me the Great Red Spot',
    'Show me Hubble’s map of Mars',
    'Is that a Hubble image?',
    'Do not show me the Hubble map',
  ]) {
    expect(jupiterPhotoRequest(text, false)).toBeUndefined();
  }
  expect(jupiterPhotoRequest('Find the Great Red Spot', true)).toBe('spot');
  expect(jupiterPhotoRequest('Show the full map', true)).toBe('full');
  expect(jupiterPhotoRequest('Back to my spot', true)).toBe('close');
});

it('waits for real pixels before telling Stella to describe the storm', () => {
  expect(photoBrief('spot', 'loading')).not.toContain('Centered');
  expect(photoBrief('spot', 'failed')).not.toContain('Centered');
  expect(photoBrief('spot', 'ready')).toContain('Centered on the Great Red Spot');
});

it('understands explicit scale comparisons without taking a question or a negation as a command', () => {
  expect(jupiterPhotoRequest('Put Earth next to the Great Red Spot.', false)).toBe('earth');
  expect(jupiterPhotoRequest('Compare the Great Red Spot to Earth', false)).toBe('earth');
  expect(jupiterPhotoRequest('Show Earth for scale', true)).toBe('earth');
  expect(jupiterPhotoRequest('Slide Earth over the storm', true)).toBe('overlap');
  expect(jupiterPhotoRequest('Hide Earth', true)).toBe('spot');
  for (const message of ['Move Earth back', 'Slide Earth over it', 'Compare with Earth',
    'How wide is the Great Red Spot?', 'Don’t put Earth next to the Great Red Spot']) {
    expect(jupiterPhotoRequest(message, false)).toBeUndefined();
  }
  expect(photoBrief('earth', 'loading')).not.toContain('slightly wider');
  expect(photoBrief('earth', 'failed')).not.toContain('slightly wider');
  expect(photoBrief('earth', 'ready')).toContain('approximate local scale');
});

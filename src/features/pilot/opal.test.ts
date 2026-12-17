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

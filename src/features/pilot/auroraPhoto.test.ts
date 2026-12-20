import { expect, it } from 'vitest';
import { asksAuroraPhoto } from './auroraPhoto';
import { jupiterPhotoRequest } from './opal';

it('keeps named Jupiter requests distinct when looking at Ganymede', () => {
  expect(asksAuroraPhoto('Show me what Hubble saw')).toBe(true);
  expect(asksAuroraPhoto('Can we see the Hubble image of Ganymede?')).toBe(true);
  const command = 'Show me the Hubble image of Jupiter';
  expect(asksAuroraPhoto(command)).toBe(false);
  expect(jupiterPhotoRequest(command, false)).toBe('full');
  expect(asksAuroraPhoto('Do not show me what Hubble saw')).toBe(false);
});

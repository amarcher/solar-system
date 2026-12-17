import { expect, it } from 'vitest';
import { ioPhoto, ioPhotoRequest } from './ioPhotos';

it('matches a spacecraft to the selected observation without guessing another mission', () => {
  const loki = ioPhoto('JRM207')!;
  const pele = ioPhoto('JRM173')!;
  expect(ioPhotoRequest('Stella, can we see the original spacecraft image?', loki)).toBe(true);
  expect(ioPhotoRequest('Show me Juno’s picture', loki)).toBe(true);
  expect(ioPhotoRequest('Show me Galileo’s image of this hot spot', pele)).toBe(true);
  expect(ioPhoto('JRM002')).toBeUndefined();
  expect(ioPhoto('constructor')).toBeUndefined();
  for (const phrase of ['Is this the real picture?', 'Never show me the image', 'Open the Hubble map',
    'Show me Juno’s image', 'Show me the image of Loki'])
    expect(ioPhotoRequest(phrase, pele)).toBe(false);
});

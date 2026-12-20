import { expect, it } from 'vitest';
import { ioPhoto, ioPhotoRequest, plumePhoto, plumeInset } from './ioPhotos';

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

it('keeps the historical plume comparison separate from Juno and the illustrated vent', () => {
  expect(ioPhoto('PIA00703')).toBe(plumePhoto);
  for (const request of ['Show me the real plume', 'Can we see Galileo’s photo of the plume?', 'Open the spacecraft image']) {
    expect(ioPhotoRequest(request, plumePhoto)).toBe(true);
  }
  for (const other of ['Show me Juno’s photo', 'Show me the plume on Io', 'Is this plume real?', 'Show me Galileo’s image of this hot spot']) {
    expect(ioPhotoRequest(other, plumePhoto)).toBe(false);
  }
  expect(ioPhotoRequest('Show me the plume photo', ioPhoto('JRM173')!)).toBe(false);
  expect(plumeInset('Stella, can we zoom in on Pillan Patera?')).toBe('pillan');
  expect(plumeInset('Show the plume shadow')).toBe('prometheus');
  expect(plumeInset('Why is the shadow red?')).toBeUndefined();
  expect(plumeInset('Show me Io’s shadow on Jupiter')).toBeUndefined();
});

import { expect, it } from 'vitest';
import { clipperCommand } from './clipper';
it('distinguishes a request to compare scans from questions and unrelated images', () => {
  expect(clipperCommand('Stella, can we see Earth in infrared?', false, false)).toBe(50);
  expect(clipperCommand('Show me the image', false, false)).toBeUndefined();
  expect(clipperCommand('Show me the image', true, false)).toBe(50);
  expect(clipperCommand('Show me the atmosphere', true, false)).toBeUndefined();
  expect(clipperCommand('Show me the atmosphere', true, true)).toBe(0);
  expect(clipperCommand('Show me South America', true, true)).toBe(100);
  expect(clipperCommand('Compare both views', true, true)).toBe(50);
  expect(clipperCommand('Why is the atmosphere red?', true, true)).toBeUndefined();
  expect(clipperCommand('Do not show me the atmosphere', true, true)).toBeUndefined();
});

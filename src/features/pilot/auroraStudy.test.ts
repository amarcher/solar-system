import { describe, expect, it } from 'vitest';
import { auroraRequest } from './auroraStudy';

describe('Ganymede aurora study', () => {
  it('travels for explicit named requests', () => {
    for (const text of [
      'Stella, show me Ganymede’s auroras.',
      'Could we see the polar lights on Ganymede?',
      "Take me to Ganymede's aurora",
    ]) {
      expect(auroraRequest(text, false)).toBe('open');
    }
  });
  it('keeps comparison and interpretation local', () => {
    for (const [text, request] of [
      ['What if there were no ocean?', 'compare'],
      ['Show me Ganymede without its ocean', 'compare'],
      ['Hide the gold trace', 'restore'],
      ['Restore the ocean', 'restore'],
      ['Why do they sway?', 'explain'],
      ['What is the gold line?', 'explain'],
    ]) {
      expect(auroraRequest(text, true)).toBe(request);
      expect(auroraRequest(text, false)).toBeUndefined();
    }
  });
  it('leaves unrelated oceans, news, and negative commands alone', () => {
    for (const text of [
      'Show me the ocean',
      'Show me the auroras on Earth',
      'What’s new about Ganymede’s auroras?',
      'Do not show me Ganymede’s auroras',
      'Show me the tidal rhythm',
    ]) {
      expect(auroraRequest(text, true)).toBeUndefined();
    }
  });
});

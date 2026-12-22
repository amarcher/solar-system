import { describe, expect, it } from 'vitest';
import { draftLink, draftRequest, formats, readDraft } from './riseDraft';
const prompt =
  'Create a 30-second journey from Europa’s surface to a view of Jupiter’s three resonant moons. Keep Jupiter in frame as we rise.';
const base = { format: formats[0], seconds: 30, music: false };
describe('Europa camera', () => {
  it('stages the requested journey and accepts revisions', () => {
    expect(draftRequest(prompt)).toEqual(base);
    const edit = { ...base, format: formats[3], music: true };
    expect(draftRequest('Make it vertical with tidal music', base)).toEqual(edit);
    expect(draftRequest('Fifteen seconds without music', edit)).toEqual({
      ...edit,
      seconds: 15,
      music: false,
    });
    expect(draftRequest('Stella, can you create a six second reel rising from Europa?')).toEqual({
      ...base,
      format: formats[3],
      seconds: 6,
    });
  });
  it.each([
    'Rise from Europa',
    'What is a Europa ascent video?',
    'Make a video of Europa',
    'Do not make a video rising from Europa',
  ])('leaves ordinary speech alone %s', (q) => expect(draftRequest(q)).toBeUndefined());
  it.each([
    'Make it 20 seconds',
    'Make it ten seconds',
    'Make it 6.5 seconds',
    'Add narration',
    'Change it to Saturn',
  ])('declines unsupported edits %s', (q) => expect(typeof draftRequest(q, base)).toBe('string'));
  it.each(['Is it vertical?', 'Do not add music', 'I love the wide view'])('ignores %s', (q) =>
    expect(draftRequest(q, base)).toBeUndefined(),
  );
  it('accepts only matching presets', () => {
    for (const format of formats) {
      const draft = { format, seconds: 15, music: true };
      const search = draftLink(draft).slice(1);
      expect(readDraft(search)).toEqual(draft);
      for (const invalid of [
        search + '&rise=europa',
        search.replace('15', '18'),
        search.replace('resonance', 'kraken'),
      ])
        expect(readDraft(invalid)).toBeUndefined();
    }
  });
});

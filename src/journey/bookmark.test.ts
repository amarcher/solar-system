import { expect, it } from 'vitest';
import { bookmarkPath, saveChapterRequest } from './bookmark';
import { gallery } from './gallery';
import { journalSite, journalRequest } from '../ar/siteJournal';
import { validEntry } from '../features/journal/entries';
import { BlueDot, chapters } from '../features/dot/model';
import { restoreStudy } from '../features/interior/studyLink';

for (const route of gallery) {
  it('returns to each chapter of ' + route.title + ' without retaining a view', () => {
    for (let index = 0; index < route.count; index++) {
      const chapter = { id: route.id, index };
      const path = bookmarkPath(chapter);
      const entry = { path, saved: 100 };
      expect(validEntry(entry)).toBe(true);
      expect(journalSite(entry)).toMatchObject({ chapter, cover: expect.stringMatching(/^\/scenes\//) });
      expect(validEntry({ ...entry, frame: 'data:image/jpeg;base64,AAAA' })).toBe(false);
      for (const extra of ['&lat=42', '&chapter=1', '#place', '&moment=1']) {
        expect(validEntry({ ...entry, path: path + extra })).toBe(false);
      }
      if (route.id === 'pale') {
        const model = new BlueDot(false);
        expect(restoreStudy(model, path.split('?')[1])).toBe(true);
        expect(model.elapsed).toBe(chapters[index][0]);
        expect(model.paused).toBe(true);
      }
    }
  });
}
it('rejects missing chapters and only proposes a save on request', () => {
  for (const n of ['0', '01', '-1', '99', 'NaN']) {
    expect(journalSite({ path: '/planets/earth?pale=1&chapter=' + n, saved: 1 })).toBeUndefined();
  }
  expect(journalRequest('Stella, save this chapter.')).toBe('chapter');
  expect(saveChapterRequest('Could you bookmark this stop?')).toBe(true);
  for (const q of ['Did I save this stop?', 'Do not save this chapter', 'Save on this headset'])
    expect(saveChapterRequest(q)).toBe(false);
});

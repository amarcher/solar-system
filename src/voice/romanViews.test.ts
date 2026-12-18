import { describe, expect, it, vi } from 'vitest';
import { headsetNews } from '../ar/headsetNews';
import { mosaicFor } from '../features/atlas/mosaics';
import { requestsRomanViews, romanChoice, romanFirst, romanViews } from './romanViews';

describe('Roman first images', () => {
  it('requires a deliberate request and offers the list for an ambiguous image', () => {
    expect(requestsRomanViews('Stella, can we see Roman’s first images?')).toBe(true);
    expect(requestsRomanViews('How were Roman’s first images made?')).toBe(false);
    expect(romanChoice('Show me the image')).toBe('list');
    expect(romanChoice('Show me the sixth image')).toBeUndefined();
    expect(romanChoice('Next story')).toBeUndefined();
  });

  it('keeps scene names and spoken positions in the same order as the thumbnails', () => {
    romanViews.forEach(({ id, label }, i) => {
      expect(romanChoice('Show me ' + label)).toBe(id);
      expect(romanChoice('Open view ' + (i + 1))).toBe(id);
      if (id !== 'beta-carinae') expect(mosaicFor(id)?.telescope).toBe('Roman');
    });
  });

  it('keeps the live report and its place while opening photos and video', async () => {
    const photo = vi.fn(() => true);
    const other = { ...romanFirst, link: 'https://www.nasa.gov/other/' };
    const load = vi.fn(async () => [romanFirst, other]);
    const news = headsetNews(() => false, load, photo);
    expect(await news.begin('Space news', true)).toContain('Five of the seven');
    for (const [request, id] of [
      ['Open the second image', 'galactic-center'],
      ['Play the video', 'beta-carinae'],
    ]) {
      await news.begin(request, false);
      expect(photo).toHaveBeenLastCalledWith(id);
      expect(await news.begin('Back to the story', false)).toContain(romanFirst.link);
    }
    const next = await news.begin('Next story', false);
    expect(next).toContain(other.link);
    expect(next).not.toContain('Five of the seven');
    expect(load).toHaveBeenCalledTimes(1);
  });
});

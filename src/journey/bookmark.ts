import { chapterPath, readChapter, type ChapterLink } from './chapterLink';
import { chapters } from '../features/dot/model';
import { routes, type Stop } from './routes';
import { gallery } from './gallery';

// Prefer the scene itself wherever a specific poster exists.
const posters: Partial<Record<Stop, string>> = {
  ice: 'ring-ice.webp',
  resonance: 'resonance.webp',
  'tide-lineup': 'tide-lineup.webp',
  'io-heat': 'io-heat.webp',
  'europa-flex': 'europa-flex.webp',
  europa: 'europa.webp',
  plumes: 'enceladus.jpg',
  'shadow-tycho': 'eclipse.webp',
  curiosity: 'curiosity.webp',
  huygens: 'PIA07232.jpg',
  bennu: 'bennu.webp',
  voyager: 'voyager.webp',
  descent: 'venus-descent.jpg',
  seasons: 'uranus-year.jpg',
  encounter: 'neptune-pass.jpg',
  'home-uranus': 'uranus-year.jpg',
  'home-saturn': 'ring-rain.jpg',
  'home-earth': 'apollo17-earth.jpg',
  'home-sky': 'earth-night.webp',
};

export type Bookmark = ChapterLink | { id: 'pale'; index: number };
export function bookmarkPath(link: Bookmark) {
  return link.id === 'pale' ? '/planets/earth?pale=1&chapter=' + (link.index + 1) : chapterPath(link);
}

// Shared links tolerate tracking parameters. The journal stores only exact
// catalogue paths, never a visitor's query string or scene state.
export function chapterEntry(path: string) {
  const pale = /^\/planets\/earth\?pale=1&chapter=([1-9]\d?)$/.exec(path);
  const chapter: Bookmark | undefined = pale
    ? { id: 'pale', index: Number(pale[1]) - 1 }
    : path.includes('&journey=')
      ? readChapter(path)
      : undefined;
  if (!chapter || bookmarkPath(chapter) !== path) return;
  const route = gallery.find((r) => r.id === chapter.id);
  if (!route || chapter.index >= route.count) return;
  const stop = chapter.id === 'pale' ? undefined : routes[chapter.id].chapters[chapter.index];
  return {
    chapter,
    title: stop?.title ?? chapters[chapter.index][1],
    series: route.title + ' · ' + (chapter.index + 1) + ' / ' + route.count,
    cover: '/scenes/' + ((stop && posters[stop.scene]) ?? route.path),
    room: '/ar?launch=app&link=' + encodeURIComponent(path),
  };
}

export function saveChapterRequest(message: string) {
  return /^(?:(?:hey )?stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:save|bookmark|keep) (?:this|my|the) (?:chapter|stop)(?: (?:in|to) (?:my |the )?journal)?[.!?]?$/i.test(
    message.trim(),
  );
}

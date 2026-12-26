import { chapterEntry, type Bookmark } from '../../journey/bookmark';
import { linkedViewSearch } from '../../utils/sharedView';
import { storyArchive } from '../../voice/storyArchive';
import { readPhases } from '../pilot/skyFrame';
import { readView } from '../pilot/viewpoint';
import { prepareCoast } from '../pilot/useCoast';

const names = {
  kraken: 'Kraken Mare',
  titan: 'Dragonfly on Titan',
  eclipse: 'Eclipse from Tycho',
  'europa-eclipse': 'Eclipse on Europa',
  'io-flex': 'Io’s tides',
  'io-heat': 'Io’s volcanoes',
  resonance: 'Moons in resonance',
  'tide-lineup': 'Comparing tides',
} as const;

export const sitePosters = {
  kraken: 'kraken',
  titan: 'titan',
  io: 'io-plains',
  europa: 'europa',
  ganymede: 'ganymede-grooves',
  callisto: 'callisto-basin',
} as const;

const covers: Record<string, string> = {
  earthset: 'earthset-preview.jpg',
  sunsets: 'sunsets.jpg',
  ngc1365: 'ngc1365-preview.png',
  sn2023ono: 'sn2023ono.jpg',
  curiosity: 'curiosity.webp',
  'curiosity-selfie': 'curiosity-selfie-preview.jpg',
  bennu: 'bennu.webp',
  'northern-coalsack': 'northern-coalsack.jpg',
  'clipper-earth': 'PIA26821.jpg',
  escapade: 'escapade-20261109.jpg',
  terra: 'terra/preview.jpg',
  voyager: 'voyager.webp',
  lmc: 'lmc-preview.webp',
  'fornax-a': 'fornax-preview.webp',
  'roman-orion': 'roman-orion-preview.jpg',
  roman: 'galactic-center.webp',
  dragonfly: 'ahmakiq.webp',
  'juno-io': 'inside-io.webp',
  'ganymede-aurora': 'ganymede-stis.jpg',
  'cassini-plumes': 'enceladus.jpg',
  'cassini-glint': 'PIA18432.jpg',
};

export type Entry = { path: string; saved: number; frame?: string };
export type Destination = { title: string; cover?: string; room?: string; story?: boolean; chapter?: Bookmark; series?: string };

// Only accept clean simulation links produced by viewLink or a curated
// archive slug. Recheck every record before turning it into a link.
export function destination(path: string): Destination | undefined {
  if (typeof path !== 'string' || path.length > 800) return;
  const chapter = chapterEntry(path);
  if (chapter) return chapter;
  const story = /^\/\?story=([a-z0-9-]+)$/.exec(path)?.[1];
  if (story) {
    const item = storyArchive().find((s) => s.archived === story);
    if (!item) return;
    return { title: item.title, story: true, cover: covers[story] && '/scenes/' + covers[story] };
  }
  const route = /^(\/(?:planets\/jupiter\/moons\/(io|europa|ganymede|callisto))?)(\?[^#]+)$/.exec(path);
  if (!route) return;
  const [, , moon, search] = route;
  const params = new URLSearchParams(search);
  const scene = params.get('scene');
  if (!scene || !params.has('viewpoint') || new Set(params.keys()).size !== params.size) return;
  if (moon || scene === 'eclipse') {
    const allowed = moon ? ['scene', 'viewpoint', 'phases', 'skySize', 'localTide'] : ['scene', 'viewpoint'];
    if ([...params.keys()].some((k) => !allowed.includes(k))) return;
    if (params.has('phases') && !readPhases(params.get('phases'))) return;
    if (params.has('skySize') && params.get('skySize') !== 'mean') return;
    if (params.has('localTide') && params.get('localTide') !== '1') return;
    if (moon && scene === 'orbit' && readView('orbit', search, moon)) {
      params.set('moon', moon);
      const poster = sitePosters[moon as keyof typeof sitePosters];
      return {
        title: moon[0].toUpperCase() + moon.slice(1) + (params.has('localTide') ? ' · Local tide' : ''),
        room: '/ar?' + params,
        cover: '/scenes/' + poster + '.webp',
      };
    }
    if (!moon && scene === 'eclipse' && readView('eclipse', search)) return { title: names.eclipse };
    return;
  }
  if (!Object.hasOwn(names, scene)) return;
  const safe = linkedViewSearch(path);
  if (
    !safe ||
    new URLSearchParams(safe).size !== params.size ||
    !readView(scene as keyof typeof names, search)
  )
    return;
  return {
    title:
      scene === 'io-flex' && params.get('section') === 'io'
        ? 'Inside Io'
        : names[scene as keyof typeof names],
    room: '/ar' + safe,
    ...(scene === 'kraken' || scene === 'titan' ? { cover: '/scenes/' + sitePosters[scene] + '.webp' } : {}),
  };
}

export function validEntry(value: Entry) {
  const item = value && destination(value.path);
  return (
    !!item &&
    Number.isSafeInteger(value.saved) &&
    value.saved > 0 &&
    value.saved < 8640000000000000 &&
    (!value.frame ||
      (!item.chapter &&
        typeof value.frame === 'string' &&
        value.frame.length < 1500000 &&
        /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(value.frame)))
  );
}

// A saved Kraken camera must pass the same floor check as a shared link.
// Inspect only the scene here, leaving all validation to validEntry below.
function needsShore(entry: Entry) {
  const path = entry?.path;
  return typeof path === 'string' && path.startsWith('/?') && path.length <= 800 &&
    new URLSearchParams(path.slice(1)).get('scene') === 'kraken';
}

// Each save/remove is a single transaction. No automatic visit log or
// shared read-modify-write list that can lose another tab's saves.
export async function journal(change?: { put: Entry } | { remove: string }): Promise<Entry[]> {
  if (change && 'put' in change && needsShore(change.put)) await prepareCoast();
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('space-explorer-journal', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('entries', { keyPath: 'path' });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
  let rows: Entry[];
  try {
    rows = await new Promise<Entry[]>((resolve, reject) => {
      const tx = db.transaction('entries', change ? 'readwrite' : 'readonly');
      const store = tx.objectStore('entries');
      if (change && 'put' in change) {
        if (!validEntry(change.put)) throw Error('Invalid journal entry');
        store.put(change.put);
      } else if (change) store.delete(change.remove);
      const read = store.getAll();
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => resolve(read.result);
    });
  } finally {
    db.close();
  }
  if (rows.some(needsShore)) await prepareCoast();
  return rows.filter(validEntry).sort((a, b) => b.saved - a.saved);
}

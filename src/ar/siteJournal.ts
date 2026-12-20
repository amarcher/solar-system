import { bookmarkPath, saveChapterRequest, type Bookmark } from '../journey/bookmark';
import { useEffect, useMemo, useState } from 'react';
import { passageName, passages, passageStops } from '../features/pilot/flightControls';
import { destination, journal, sitePosters, type Entry } from '../features/journal/entries';
import { moonView } from './moonView';
import { titanView } from './titanView';
import { controlContext, finish } from './textSprite';
import { useTexturePath } from '../utils/textures';
import type { ControlIcon } from './controlIcon';

export function journalSite(entry: Entry) {
  const target = destination(entry.path);
  if (!target?.room) return;
  if (target.chapter)
    return {
      entry,
      chapter: target.chapter,
      title: target.title,
      series: target.series,
      cover: target.cover,
    };
  const moon = moonView(entry.path);
  if (moon) return { entry, moon, poster: sitePosters[moon.id], title: target.title };
  const titan = titanView(entry.path.slice(1));
  if (!titan) return;
  // Refer only to nearby stops along the illustrated route. Visitors
  // can steer away from the corridor, including far beyond either end.
  const stop =
    titan.site === 'kraken' && passageStops.find((id) => Math.hypot(titan.x, titan.z + passages[id]) < 220);
  const title = target.title + (stop ? ' · ' + passageName(stop) : '') + (titan.rain ? ' · Rain' : '');
  return { entry, titan, poster: stop ? 'kraken-' + stop : sitePosters[titan.site], title };
}

export type Site = NonNullable<ReturnType<typeof journalSite>>;
type Button = { icon: ControlIcon; label: string; press: () => void; selected?: boolean };
type Page = {
  session: XRSession;
  entries: Site[];
  draft?: Site;
  index: number;
  chapterPath?: string;
  busy?: boolean;
  deleting?: boolean;
  status?: string;
};

export function journalRequest(message: string) {
  if (saveChapterRequest(message)) return 'chapter';
  const q = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could) (?:we|you) /, '')
    .replace(/^please /, '');
  if (
    /^(?:save|bookmark|keep) (?:this|my|the) (?:spot|view|place|viewpoint|site)(?: (?:in|to) (?:my |the )?journal)?$/.test(
      q,
    )
  )
    return 'save';
  if (
    /^(?:open|show|show me|see) (?:my |the )?(?:(?:expedition |exploration )?journal|saved (?:spots|places|views))$/.test(
      q,
    )
  )
    return 'open';
  if (/^(?:(?:close|dismiss) (?:my |the )?(?:expedition )?journal|(?:go )?back)$/.test(q)) return 'close';
  if (/^next (?:entry|saved (?:view|spot|place))$/.test(q)) return 'next';
  if (/^previous (?:entry|saved (?:view|spot|place))$/.test(q)) return 'previous';
}

// Only an illustrative cover and the simulated bookmark. Never read an
// eye framebuffer, camera, room pose or voice transcript into the journal.
function useSiteCard(site: Site | undefined, status: string | undefined, position: string) {
  const poster = useTexturePath(site ? (site.cover ?? '/scenes/' + site.poster + '.webp') : '');
  return useMemo(() => {
    if (!status) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 432;
    const ctx = controlContext(canvas);
    ctx.beginPath();
    ctx.roundRect(0, 0, 1024, 432, 44);
    ctx.clip();
    ctx.fillStyle = '#0a1321';
    ctx.fillRect(0, 0, 1024, 432);
    const image = poster?.image;
    if (site && image instanceof HTMLImageElement) {
      const k = Math.max(1024 / image.width, 432 / image.height);
      ctx.drawImage(
        image,
        (1024 - image.width * k) / 2,
        (432 - image.height * k) / 2,
        image.width * k,
        image.height * k,
      );
    }
    const shade = ctx.createLinearGradient(0, 0, 0, 432);
    shade.addColorStop(0, '#010610ba');
    shade.addColorStop(0.33, '#05091115');
    shade.addColorStop(0.8, '#040b16ef');
    shade.addColorStop(1, '#040b16');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1024, 432);
    ctx.fillStyle = '#ffda98';
    ctx.font = '600 34px system-ui';
    ctx.fillText(site?.series ?? 'Expedition journal', 42, 60, 775);
    ctx.textAlign = 'right';
    ctx.fillText(position, 980, 60);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'white';
    ctx.font = '600 59px system-ui';
    ctx.fillText(site?.title ?? 'Saved places', 42, 280, 935);
    ctx.fillStyle = '#e4edff';
    ctx.font = '500 34px system-ui';
    ctx.fillText(status, 44, 343, 932);
    ctx.fillStyle = '#b9c9de';
    ctx.font = '400 27px system-ui';
    const date =
      site &&
      new Date(site.entry.saved).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
      });
    ctx.fillText(date ? date + '   ·   Scene illustration' : 'Local to this headset', 44, 397, 930);
    return finish(canvas);
  }, [site, status, poster, position]);
}

export function useSiteJournal(
  session: XRSession | undefined,
  virtual: boolean,
  available: boolean,
  capture: (() => string | undefined) | undefined,
  restore: (site: Site) => boolean,
  reveal: () => void,
  chapter?: Bookmark,
  visitChapters = true,
) {
  const [state, set] = useState<Page>();
  useEffect(() => {
    if (!session) return;
    const dismiss = () => {
      if (session.visibilityState !== 'visible') set(undefined);
    };
    session.addEventListener('visibilitychange', dismiss);
    return () => session.removeEventListener('visibilitychange', dismiss);
  }, [session]);
  // A chapter confirmation is scoped to the current stop. Browsing and
  // revisiting entries remain in the main model or a supported surface.
  const path = chapter && bookmarkPath(chapter);
  const page =
    session && state?.session === session && (state.chapterPath ? state.chapterPath === path : available)
      ? state
      : undefined;
  // Retire stale pages before accepting a storage response or a
  // second visit. A confirmed write may finish after the card closes.
  if (state && !page) set(undefined);
  function close() {
    set(undefined);
  }
  function load(next: Page, change?: Parameters<typeof journal>[0]) {
    const pending = { ...next, busy: true, status: change ? 'Updating…' : 'Opening…' };
    set(pending);
    void journal(change)
      .then((rows) => {
        const entries = rows
          .filter((r) => !next.chapterPath || r.path === next.chapterPath)
          .map(journalSite)
          .filter((s): s is Site => !!s && (!s.chapter || !!next.chapterPath || visitChapters));
        const existing = next.draft && entries.find((s) => s.entry.path === next.draft?.entry.path);
        const selected =
          change && 'put' in change ? entries.find((s) => s.entry.path === change.put.path) : existing;
        set((prev) =>
          prev !== pending
            ? prev
            : {
                session: next.session,
                chapterPath: next.chapterPath,
                entries,
                draft: selected ? undefined : next.draft,
                index: selected ? entries.indexOf(selected) : 0,
                status: change
                  ? 'put' in change
                    ? 'Saved on this headset'
                    : 'Removed from this headset'
                  : existing
                    ? 'Already saved'
                    : next.status,
              },
        );
      })
      .catch(() => {
        set((prev) =>
          prev !== pending
            ? prev
            : { ...next, busy: false, deleting: false, status: 'Storage unavailable. Try again later.' },
        );
      });
  }
  function proposeChapter() {
    if (!session || !path) return;
    const draft = journalSite({ path, saved: Date.now() });
    if (!draft) return;
    reveal();
    load({ session, entries: [], index: 0, draft, chapterPath: path });
  }
  function open(save: boolean) {
    if (!session || !available) return;
    const href = save ? capture?.() : undefined;
    const url = href && new URL(href);
    const draft = url ? journalSite({ path: url.pathname + url.search, saved: Date.now() }) : undefined;
    reveal();
    load({
      session,
      entries: [],
      index: 0,
      draft,
      status: save && !draft ? 'This spot is unavailable. Try again after arrival.' : undefined,
    });
  }
  const pages = page ? [...(page.draft ? [page.draft] : []), ...page.entries] : [];
  const site = page && pages[page.index];
  const proposal = !!site && page?.draft === site;
  const status =
    page &&
    (page.status ??
      (page.deleting
        ? site?.chapter
          ? 'Remove this chapter?'
          : 'Remove this saved spot?'
        : proposal
          ? site?.chapter
            ? 'Save chapter? Others on this headset can see it.'
            : 'Save here? Others on this headset can see it.'
          : site
            ? site.chapter
              ? 'Select the star to revisit this chapter.'
              : virtual
                ? 'Select the star to return here.'
                : 'Select the star to enter space here.'
            : 'Bookmark a journey stop or a spot on Titan or Jupiter’s moons.'));
  const card = useSiteCard(
    site,
    status,
    page && pages.length > 1 ? page.index + 1 + ' / ' + pages.length : '',
  );
  function turn(delta: number) {
    if (!page || page.busy || page.deleting || pages.length < 2) return;
    reveal();
    set({ ...page, index: (page.index + delta + pages.length) % pages.length, status: undefined });
  }
  const actions: Button[] = [];
  if (page) {
    actions.push({
      icon: 'back',
      label: page.deleting ? 'Cancel removal' : 'Close journal',
      press: page.deleting ? () => set({ ...page, deleting: false, status: undefined }) : close,
    });
    if (site && !page.busy) {
      if (page.deleting)
        actions.push({
          icon: 'trash',
          label: 'Confirm removal',
          press: () => load({ ...page, deleting: false }, { remove: site.entry.path }),
        });
      else {
        if (pages.length > 1)
          actions.push({ icon: 'previousPhoto', label: 'Previous journal entry', press: () => turn(-1) });
        if (proposal)
          actions.push({
            icon: 'bookmark',
            label: 'Save on this headset',
            selected: true,
            press: () => load(page, { put: site.entry }),
          });
        else if (!page.chapterPath)
          actions.push({
            icon: 'stella',
            label: site.chapter ? 'Visit saved chapter' : 'Visit saved spot',
            selected: true,
            press: () => {
              if (restore(site)) close();
              else set({ ...page, status: 'Unable to visit. Try again from the model.' });
            },
          });
        if (pages.length > 1)
          actions.push({ icon: 'nextPhoto', label: 'Next journal entry', press: () => turn(1) });
        if (!proposal && !page.chapterPath)
          actions.push({
            icon: 'trash',
            label: site.chapter ? 'Remove saved chapter' : 'Remove saved spot',
            press: () => set({ ...page, deleting: true, status: undefined }),
          });
      }
    }
  }
  function command(message: string) {
    const request = journalRequest(message);
    if (page) {
      if (request === 'close') {
        close();
        return 'Journal closed.';
      }
      if (request === 'next' || request === 'previous') {
        turn(request === 'next' ? 1 : -1);
        return 'Let the visitor inspect the journal card. Do not read or infer saved entries.';
      }
      return 'The local journal is open. Its contents are private. Let the visitor select by hand. Offer “close the journal”.';
    }
    if (request === 'chapter') {
      if (!path) return 'Visit a guided journey stop before saving a chapter.';
      proposeChapter();
      return 'Opening the private journal. Only the visitor can confirm saving this chapter.';
    }
    if (request !== 'save' && request !== 'open') return;
    if (!available) return 'Return to the main model or a supported surface first.';
    if (request === 'save' && !capture)
      return 'Save a spot while visiting Titan or a Galilean moon in space.';
    open(request === 'save');
    return request === 'save'
      ? 'Opening the journal. Only the visitor can confirm saving on this headset.'
      : 'Opening the private journal. Let the visitor choose by hand. Do not guess what is saved.';
  }
  return { card, actions, close, open, proposeChapter, command, visible: !!page };
}

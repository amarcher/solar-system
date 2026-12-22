import { expect, it } from 'vitest';
import { journalRequest, journalSite } from './siteJournal';
import { galileans } from '../features/pilot/galileanSky';
import { destination } from '../features/journal/entries';
import { moonReturn, moonView } from './moonView';
import { titanReturn } from './titanView';
import { titanAnchor } from './titanSite';
import { launch } from '../features/pilot/flight';
import { SkyFrame } from '../features/pilot/skyFrame';
import { Vector3 } from 'three';

const origin = 'https://spaceexplorer.tech';
it('distinguishes a request to preview a save from browsing and never confirms a change by voice', () => {
  expect(journalRequest('Stella, could you save this spot?')).toBe('save');
  expect(journalRequest('Open my expedition journal')).toBe('open');
  expect(journalRequest('Previous entry')).toBe('previous');
  for (const q of [
    'Did I save this spot?',
    'Do not open my journal',
    'Save on this headset',
    'Confirm removal',
    'Visit saved spot',
    'Next story',
  ])
    expect(journalRequest(q)).toBeUndefined();
});

it('keeps the simulated Titan path independent of physical position, height and facing', () => {
  const paths = [0, 1, 2].map((i) => {
    const anchor = titanAnchor(
      'kraken',
      new Vector3(i, 1.2 + i * 0.4, -i),
      new Vector3(i, 0, -1),
      undefined,
      'islands',
    );
    return titanReturn(origin, anchor, 731.76, false, undefined, true)!.href.slice(origin.length);
  });
  expect(new Set(paths).size).toBe(1);
  const saved = journalSite({ path: paths[0], saved: 1 });
  expect(saved?.poster).toBe('kraken-islands');
  expect(saved?.titan).toMatchObject({ site: 'kraken', paused: true, rain: true, seconds: 731.76 });
});

it.each(galileans)('restores a stationary %s site with the original apparent size setting', (moon) => {
  const route = moonReturn(origin, moon, launch(moon), new SkyFrame(), { meanSky: true })!;
  const saved = journalSite({ path: route.href.slice(origin.length), saved: 1 });
  expect(saved?.moon).toMatchObject({ id: moon, meanSky: true, paused: true });
  expect(saved?.moon?.site.moving).toBe(false);
});

it.each(galileans)('keeps the %s tide diagram in surface snapshots and room pins', (moon) => {
  const route = moonReturn(origin, moon, launch(moon), new SkyFrame(), { meanSky: true, localTide: true })!;
  const path = route.href.slice(origin.length);
  const entry = destination(path)!;
  expect(entry.title).toContain('Local tide');
  expect(moonView(entry.room!)).toMatchObject({ id: moon, localTide: true, meanSky: true });
  expect(journalSite({ path, saved: 1 })?.moon?.localTide).toBe(true);
  expect(destination(path + '&localTide=1')).toBeUndefined();
  expect(destination(path.replace('localTide=1', 'localTide=0'))).toBeUndefined();
  expect(moonView(path + '&localTide=1')?.localTide).toBeUndefined();
});

it('keeps story and unsupported scene entries out of surface navigation', () => {
  for (const path of [
    '/?story=cassini-glint',
    '/?scene=kraken&viewpoint=1,2,3',
    '/?scene=resonance&viewpoint=1,0,0,1,1,8,0,0,0',
    '//site.example/',
  ])
    expect(journalSite({ path, saved: 1 })).toBeUndefined();
});

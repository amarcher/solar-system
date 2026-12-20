import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { storyArchive } from '../../voice/storyArchive';
import { moonView } from '../../ar/moonView';
import { titanView } from '../../ar/titanView';
import { jupiterLesson } from '../../ar/jupiterLesson';
import { eclipseAim, eclipseStart } from '../pilot/eclipse';
import { neutral } from '../pilot/model';
import { launch, siteCruise } from '../pilot/flight';
import { viewLink } from '../pilot/viewpoint';
import { destination, validEntry } from './entries';

const origin = 'https://example.org';
const route = (href: string | undefined) => href!.slice(origin.length);
const sea = route(
  viewLink(
    origin,
    { level: 'surface', planet: 'saturn', moon: 'titan' },
    {
      aim: { ...neutral(), cruise: launch('titan', true), mare: true },
      paused: true,
      seaTime: 23.5,
      rain: true,
    },
  ),
);

it('only reopens curated reports using the local archive', () => {
  for (const item of storyArchive()) {
    expect(destination('/?story=' + item.archived)?.title).toBe(item.title);
  }
  expect(destination('/?story=cassini-glint')?.story).toBe(true);
  expect(destination('/?story=cassini-glint&lat=42')).toBeUndefined();
});

it('validates a sea viewpoint for both the journal and the room', () => {
  const saved = destination(sea)!;
  expect(saved.title).toBe('Kraken Mare');
  expect(titanView(new URL(saved.room!, origin).search)).toMatchObject({
    site: 'kraken',
    seconds: 23.5,
    paused: true,
    rain: true,
  });
});

it('hands off held resonance to a headset without imposing camera orientation', () => {
  const path = route(
    viewLink(
      origin,
      { level: 'orbit', planet: 'jupiter', moon: 'io' },
      {
        aim: neutral(),
        phase: 16,
        lapElapsed: 16,
        paused: true,
        reference: true,
        insideIo: true,
      },
    ),
  );
  const saved = destination(path)!;
  expect(saved.title).toBe('Inside Io');
  const model = jupiterLesson(new URL(saved.room!, origin).search);
  expect(model).toMatchObject({ insideIo: true, phase: 16 });
  expect(model).not.toHaveProperty('aim');
});

it('preserves the chosen site on Europa', () => {
  const normal = new Vector3(0, 0.6, 0.8);
  const cruise = siteCruise('europa', normal, new Vector3(1, 0, 0), 0.003);
  const path = route(
    viewLink(
      origin,
      { level: 'surface', planet: 'jupiter', moon: 'europa' },
      {
        aim: { ...neutral(), cruise },
        paused: true,
      },
    ),
  );
  const site = moonView(destination(path)!.room!)!;
  expect(site.normal.distanceTo(normal)).toBeLessThan(0.000003);
});

it('offers Tycho in the web player only', () => {
  const path = route(
    viewLink(
      origin,
      { level: 'surface', planet: 'earth', moon: 'moon', feature: 'tycho' },
      { aim: eclipseAim('wide'), paused: true, eclipseTime: eclipseStart },
    ),
  );
  expect(destination(path)).toEqual({ title: 'Eclipse from Tycho' });
});

it('rejects unrelated pages, malformed views, visitor data and remote image URLs', () => {
  for (const path of [
    origin + sea,
    '//other.test' + sea,
    sea + '&source=x',
    sea + '#private',
    sea + '&scene=kraken',
    '/?scene=kraken&viewpoint=1,2,3',
    '/?scene=sky',
    '/?story=unknown',
    '/?story=cassini-glint&redirect=123',
  ]) {
    expect(destination(path), path).toBeUndefined();
  }
  expect(validEntry({ path: sea, saved: 1, frame: 'https://other.test/' })).toBe(false);
});

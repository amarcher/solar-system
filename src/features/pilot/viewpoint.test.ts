import { linkedSite } from './ioHeat';
import { eclipseAim, eclipseStart, eclipseEnd } from './eclipse';
import { it, expect } from 'vitest';
import { readView, viewLink } from './viewpoint';
import { launch } from './flight';
import { neutral } from './model';

const origin = 'https://example.org/?private=secret#location';
it('opens a moving Kraken flight in a stationary hover, preserving only the simulated view', () => {
  const cruise = launch('titan', true);
  Object.assign(cruise, { east: 1, south: -64, height: 9 });
  const url = new URL(
    viewLink(
      origin,
      { level: 'surface', planet: 'saturn', moon: 'titan' },
      { aim: { ...neutral(), cruise, mare: true, yaw: Math.PI * 4 + 0.21 }, paused: true, seaTime: 73.45 },
    )!,
  );
  expect(url.href).not.toContain('secret');
  expect(url.hash).toBe('');
  expect(readView('kraken', url.search)).toMatchObject({
    aim: { yaw: 0.21, cruise: { east: 1, south: -64, moving: false } },
    paused: true,
    seaTime: 73.45,
  });
  expect(cruise.moving).toBe(true);
});
it('holds the shared phase without changing the sender’s clock', () => {
  const url = new URL(
    viewLink(
      origin,
      { level: 'orbit', planet: 'jupiter', moon: 'io' },
      { aim: { ...neutral(), optical: 0.48 }, paused: false, phase: 8, reference: true, heat: false },
    )!,
  );
  expect(url.searchParams.get('scene')).toBe('io-flex');
  expect(readView('io-flex', url.search)).toMatchObject({
    phase: 8,
    paused: true,
    heat: false,
    aim: { optical: 0.48 },
  });
  expect(readView('kraken', url.search)).toBeUndefined();
});
it.each([
  '1,0,0,1,0,0,-2,4,3,1,0',
  '1,NaN,0,1,1,0,0,0,0',
  '1,0,0,1,1,36,0,0,0',
  '1,0,0,1,1,7,0,0,2',
  '1,0,0,1,1',
  '2,0,0,1,1,1,1,1,1',
])('rejects malformed or unsafe camera input %s', (data) => {
  for (const id of ['titan', 'kraken', 'resonance', 'io-flex'] as const)
    expect(readView(id, '?viewpoint=' + data)).toBeUndefined();
});

it.each(['wide', 'natural', 'telephoto', 'telescope'] as const)(
  'restores the %s eclipse site and manual framing',
  (lens) => {
    for (const eclipseTime of [eclipseStart, eclipseStart + 123456, eclipseEnd]) {
      const aim = { ...eclipseAim(lens), yaw: 0.02, pitch: -0.01, manual: true, zoom: 0.074 };
      const url = new URL(
        viewLink(
          origin,
          { level: 'surface', planet: 'earth', moon: 'moon', feature: 'tycho' },
          { aim, paused: false, eclipseTime },
        )!,
      );
      expect(url.href).not.toContain('secret');
      expect(readView('eclipse', url.search)).toEqual({ aim, eclipseTime, paused: true });
    }
  },
);
it.each([
  [eclipseStart - 1, 1, 0],
  [eclipseEnd + 1, 1, 0],
  [eclipseStart, 4, 1],
  [eclipseStart, 0, 2],
  [eclipseStart, 1],
])('discards invalid eclipse views at %s', (...values) => {
  expect(readView('eclipse', '?viewpoint=1,0,0,1,' + values.join(','))).toBeUndefined();
});

it('shares the catalog ID only for a marked heat map and holds the phase', () => {
  const site = linkedSite('?jiram=JRM173')!;
  const place = { level: 'orbit', planet: 'jupiter', moon: 'io' } as const;
  const view = { aim: neutral(), paused: false, phase: 6.25, site, heat: true };
  const url = new URL(viewLink(origin, place, view)!);
  expect(linkedSite(url.search)?.name).toBe('Pele');
  expect(readView('io-heat', url.search)).toMatchObject({ paused: true, phase: 6.25, heat: true });
  expect(viewLink(origin, place, { ...view, heat: false })).not.toContain('jiram');
  expect(viewLink(origin, { ...place, moon: undefined }, view)).not.toContain('jiram');
});

it.each([0.25, 0.5, 1, 2] as const)('shares any resonance close-up at %s×', (pace) => {
  for (const moon of [undefined, 'io', 'europa', 'ganymede']) {
    const url = new URL(
      viewLink(
        origin,
        { level: 'orbit', planet: 'jupiter', moon },
        { aim: neutral(), phase: 16, pace, reference: true, paused: false },
      )!,
    );
    const scene = moon === 'io' ? 'io-flex' : 'resonance';
    expect(url.searchParams.get('scene')).toBe(scene);
    expect(readView(scene, url.search)).toMatchObject({
      paused: true,
      phase: 16,
      pace,
      reference: true,
      follow: moon === 'io' ? undefined : moon,
    });
  }
});

it('limits optional playback and focus parameters to the three modeled moons', () => {
  const search = '?viewpoint=1,0,0,1,1,8,0,1,0&pace=900&follow=callisto';
  expect(readView('resonance', search)).toMatchObject({ follow: undefined, pace: 1 });
  expect(readView('io-flex', search.replace('callisto', 'europa'))?.follow).toBeUndefined();
  expect(readView('resonance', '?pace=2&follow=europa')).toBeUndefined();
  expect(
    viewLink(
      origin,
      { level: 'orbit', planet: 'jupiter', moon: 'callisto' },
      { aim: neutral(), phase: 16, paused: false },
    ),
  ).toBeUndefined();
});

it.each(['io', 'europa', 'ganymede', 'callisto'] as const)('shares a safe stationary site on %s', (moon) => {
  const cruise = launch(moon);
  const place = { planet: 'jupiter', moon, level: 'surface' } as const;
  const view = { aim: { ...neutral(), yaw: 0.34, zoom: 0.78, cruise }, paused: false };
  const url = new URL(viewLink(origin, place, view)!);
  expect(url.pathname).toBe('/planets/jupiter/moons/' + moon);
  expect(url.href).not.toMatch(/private|secret|location/);
  expect(readView('orbit', url.search, moon)).toMatchObject({
    aim: { yaw: 0.34, zoom: 0.78, cruise: { moving: false, orientation: [0, 0, 0, 1] } },
    paused: false,
  });
  expect(cruise.moving).toBe(true);
  expect(viewLink(origin, { ...place, ioPass: 1 }, view)).toBeUndefined();
  expect(readView('orbit', url.search, 'titan')).toBeUndefined();
  for (const alteration of [
    { orientation: [0, 0, 0, 0] },
    { height: 0 },
    { height: 500 },
    { clearance: 1 },
  ]) {
    const invalid = new URL(
      viewLink(origin, place, { ...view, aim: { ...view.aim, cruise: { ...cruise, ...alteration } } })!,
    );
    expect(readView('orbit', invalid.search, moon)).toBeUndefined();
  }
});

it('restores long Kraken flights while keeping old links in the original inlet', () => {
  const cruise = launch('titan', true);
  Object.assign(cruise, { south: -2810, height: 3.8 });
  const url = new URL(viewLink(
    origin,
    { level: 'surface', planet: 'saturn', moon: 'titan' },
    { aim: { ...neutral(), cruise, mare: true }, paused: false },
  )!);
  expect(readView('kraken', url.search)?.aim.cruise).toMatchObject({ south: -2810, moving: false });
  url.searchParams.delete('coast');
  expect(readView('kraken', url.search)?.aim.cruise).toMatchObject({ south: 262, moving: false });
});

it('preserves the comparison and the shared clock without exposing the local URL',()=>{
  const url = new URL(viewLink(origin,{planet:'jupiter',level:'orbit',feature:'tide-lineup'},
    {aim:neutral(),phase:9.5,pace:.5,circular:true,paused:false})!);
  expect(url.searchParams.get('scene')).toBe('tide-lineup');
  expect(readView('tide-lineup',url.search)).toMatchObject({phase:9.5,pace:.5,circular:true,paused:true});
});

it('preserves partial and complete orbit counts without rounding up at a boundary', () => {
  const place = {level:'orbit',planet:'jupiter',feature:'tide-lineup'} as const;
  for (const lapElapsed of [0, 7.9999998, 8, 16, 31.9999998, 32]) {
    const url = new URL(viewLink(origin, place, {aim:neutral(),phase:1.25,paused:false,lapElapsed})!);
    const snapshot = readView('tide-lineup',url.search)!;
    expect(snapshot.paused).toBe(true);
    expect(Math.floor(snapshot.lapElapsed!/8)).toBe(Math.floor(lapElapsed/8));
    expect(readView('resonance',url.search)).toBeUndefined();
  }
  for (const bad of [-1,32.01])
    expect(readView('tide-lineup','?viewpoint=1,0,0,1,1,8,0,1,0,'+bad)).toBeUndefined();
});

it('shares a counted orbital view separately from a counted portrait row', () => {
  const place = {level:'orbit',planet:'jupiter'} as const;
  const url = new URL(viewLink(origin, place, {aim:neutral(),phase:4,paused:true,lapElapsed:32})!);
  expect(readView('resonance',url.search)).toMatchObject({phase:4,lapElapsed:32,paused:true});
  for (const bad of ['-1','32.1','foo','']) {
    url.searchParams.set('lap',bad);
    expect(readView('resonance',url.search)).toBeUndefined();
  }
});

it('restores the shared count in every resonant moon close-up', () => {
  for (const moon of ['io','europa','ganymede']) {
    const url = new URL(viewLink(origin, {level:'orbit',planet:'jupiter',moon},
      {aim:neutral(),reference:true,phase:3,paused:true,lapElapsed:16})!);
    const scene = moon === 'io' ? 'io-flex' : 'resonance';
    expect(url.searchParams.get('scene')).toBe(scene);
    expect(readView(scene,url.search)).toMatchObject({reference:true,phase:3,lapElapsed:16,paused:true});
  }
});

it('keeps the source gravity comparison only for a shared tide on a member of the pair', () => {
  for (const moon of ['io', 'europa', 'ganymede']) {
    const place = { level: 'orbit', planet: 'jupiter', moon } as const;
    const fromPair = moon === 'io' ? 'io-ganymede' : 'europa-ganymede';
    const view = { aim: neutral(), paused: false, phase: 16, reference: true, tidalArrows: true, fromPair } as const;
    const url = new URL(viewLink(origin, place, view)!);
    const scene = moon === 'io' ? 'io-flex' : 'resonance';
    expect(readView(scene, url.search)).toMatchObject({ fromPair, paused: true, phase: 16 });
    expect(viewLink(origin, place, { ...view, tidalArrows: false })).not.toContain('fromPair');
    url.searchParams.set('fromPair', '__proto__');
    expect(readView(scene, url.search)?.fromPair).toBeUndefined();
    url.searchParams.set('fromPair', moon === 'io' ? 'europa-ganymede' : moon === 'europa' ? 'io-ganymede' : 'io-europa');
    expect(readView(scene, url.search)?.fromPair).toBeUndefined();
    url.searchParams.set('fromPair', fromPair);
    url.searchParams.delete('pull');
    expect(readView(scene, url.search)?.fromPair).toBeUndefined();
  }
});

it('shares the detector view and preserves a changed camera over the news preset', () => {
  const view = readView('titan', '?part=dragns')!;
  expect(view.aim.dragonfly?.part).toBe('dragns');
  expect(view.aim.cruise?.moving).toBe(false);
  view.aim.dragonfly!.yaw = -1.7;
  const link = new URL(viewLink(origin, {level:'surface', planet:'saturn', moon:'titan'}, view)!);
  expect(readView('titan', link.search)?.aim.dragonfly).toMatchObject({part:'dragns',yaw:-1.7});
  expect(readView('kraken', '?part=dragns')).toBeUndefined();
  expect(readView('titan', '?part=dragns&viewpoint=bad')).toBeUndefined();
});

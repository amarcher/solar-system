import { beforeAll, expect, it, vi } from 'vitest';
import { getHorizontalPosition, preload } from '../astronomy/AstronomyService';
import { createTurnGuard, skyRequest } from './guideRequests';
import { DEFAULT_OBSERVER } from '../astronomy/types';
import { guideSky, tonightFromSpace } from './guideSky';

beforeAll(async () => {
  await preload();
});
const site = { latitude: 51.48, longitude: 0, elevation: 0 };
const day = new Date('2026-12-17T13:00:00Z');
const actions = () => ({
  shadow: vi.fn(),
  find: vi.fn(),
  dusk: vi.fn(),
  launch: vi.fn(),
  lens: vi.fn(),
  clear: vi.fn(),
});

it('distinguishes a request to aim from questions, refusals and travel to a named world', () => {
  expect(skyRequest('Stella, could you please point me toward Jupiter in my sky?')).toEqual({
    kind: 'find',
    id: 'jupiter',
  });
  expect(skyRequest('Show us the Moon.')).toEqual({ kind: 'find', id: 'moon' });
  for (const message of [
    "Don't fly there",
    'What would it be like to fly there?',
    'How can I find Saturn?',
    'Find Jupiter news',
    'Fly to Saturn',
    'Show me the Moon phases',
  ]) {
    expect(skyRequest(message)).toBeUndefined();
  }
});

it('previews a close pair without moving, then uses that site and date to guide the eye', () => {
  const at = new Date('2020-12-21T13:00:00Z');
  const island = { latitude: 28, longitude: -16, elevation: 0 };
  const calls = actions();
  const preview = guideSky('What should I look for tonight?', at, island, null, calls);
  expect(preview).toMatch(/Jupiter and Saturn, 0\.1\d° apart/);
  expect(preview).not.toContain('longitude');
  for (const fn of Object.values(calls)) expect(fn).not.toHaveBeenCalled();
  guideSky('Show me tonight’s sky', at, island, null, calls);
  const dusk = calls.dusk.mock.calls[0][0];
  expect(dusk.toISOString()).toContain('2020-12-21T19:');
  // Match Sky's apparent solar altitude, including its refraction correction.
  expect(getHorizontalPosition('sun', dusk, island).altitude).toBeCloseTo(-12, 2);
  expect(calls.find).toHaveBeenCalledWith(
    expect.objectContaining({ id: 'jupiter', altitude: expect.closeTo(14.5, 0) }),
  );
  expect(calls.launch).not.toHaveBeenCalled();
});

it('rechecks the local horizon before launch and drops a stale target', () => {
  const calls = actions();
  guideSky('Find the Sun', day, site, null, calls);
  expect(calls.find).toHaveBeenCalledOnce();
  const midnight = new Date('2026-12-18T00:00:00Z');
  expect(guideSky('Fly there', midnight, site, 'sun', calls)).toContain('below the horizon');
  expect(calls.clear).toHaveBeenCalledOnce();
  expect(guideSky('Jump to dusk', midnight, site, null, calls)).toContain('already dark');
  expect(calls.dusk).not.toHaveBeenCalled();
  expect(calls.launch).not.toHaveBeenCalled();
  guideSky('Fly there', day, site, 'sun', calls);
  expect(calls.launch).toHaveBeenCalledWith('sun');
});

it('keeps the clock still during polar daylight and handles unplaced targets', () => {
  const calls = actions();
  expect(guideSky("Show me tonight's sky", day, { ...site, latitude: -85 }, null, calls)).toContain(
    'next 24',
  );
  expect(calls.dusk).not.toHaveBeenCalled();
  expect(guideSky('Find Ceres', day, site, null, calls)).toContain('no Sky marker');
  expect(calls.find).not.toHaveBeenCalled();
});

it('suppresses the second navigation tool for this transcript only', () => {
  const turn = createTurnGuard();
  turn.begin('sky-action');
  for (const name of ['navigate_to_planet', 'set_time', 'switch_view_mode', 'go_back'])
    expect(turn.duplicate(name)).toBe(true);
  turn.begin();
  expect(turn.duplicate('go_back')).toBe(false);
});

it('changes only the Sky lens on a deliberate zoom request', () => {
  const calls = actions();
  guideSky('Can we get closer?', day, site, 'sun', calls);
  expect(calls.lens).toHaveBeenCalledWith('closer');
  guideSky('What does a telescope do?', day, site, 'sun', calls);
  expect(calls.lens).toHaveBeenCalledOnce();
  expect(calls.launch).not.toHaveBeenCalled();
});

it('finds a Galilean moon before launching, and rejects a below-horizon request', () => {
  const calls = actions();
  const at = new Date('2020-12-21T17:20:00Z');
  expect(guideSky('Find Europa', at, site, null, calls)).toContain('telescope at Europa');
  expect(calls.launch).not.toHaveBeenCalled();
  guideSky('Fly there', at, site, 'europa', calls);
  expect(calls.launch).toHaveBeenCalledWith('europa');
  expect(
    guideSky('Find Io', at, { ...site, latitude: -site.latitude, longitude: 180 }, null, calls),
  ).toContain('below the horizon');
  expect(calls.find).toHaveBeenCalledOnce();
});

it('reports the selected Venus crescent in arcseconds and percent without leaving Sky', () => {
  const calls = actions();
  const text = guideSky('Telescope', new Date('2025-03-05T18:00Z'), site, 'venus', calls);
  expect(text).toContain('52.2 arcseconds and 10.3%');
  expect(calls.lens).toHaveBeenCalledWith('telescope');
  expect(calls.launch).not.toHaveBeenCalled();
});

it('answers moonrise questions in place and starts the horizon replay only on request', () => {
  const calls = actions();
  const ocean = { latitude: 0, longitude: -150, elevation: 0 };
  const now = new Date('2026-01-05T04:00:00Z');
  expect(guideSky('When does the Moon rise?', now, ocean, null, calls)).toContain('2026-01-05 05:53 UTC');
  expect(guideSky('Where is the next moonrise?', now, ocean, null, calls)).toContain('azimuth');
  expect(guideSky("Don't show me moonrise", now, ocean, null, calls)).toBeUndefined();
  expect(calls.shadow).not.toHaveBeenCalled();
  calls.shadow.mockReturnValue({ok:true,message:'Playing'});
  expect(guideSky('Can we watch the Moon rise from here?', now, ocean, null, calls)).toBe('Playing');
  expect(calls.shadow).toHaveBeenCalledWith('rise');
});

it('previews planetary rises without moving and replays only the requested planet', () => {
  const calls = actions();
  const ocean = { latitude: 0, longitude: -150, elevation: 0 };
  const now = new Date('2026-01-05T04:00:00Z');
  const reply = (message:string) => guideSky(message, now, ocean, 'moon', calls);
  expect(reply('When does Jupiter rise?')).toMatch(/Jupiter should rise.*04:29 UTC.*Twilight/);
  expect(reply('Can we see Jupiter rise from here later this month?')).toBeUndefined();
  expect(reply('Do not show Jupiter rising.')).toBeUndefined();
  expect(calls.shadow).not.toHaveBeenCalled();
  expect(calls.find).not.toHaveBeenCalled();
  expect(calls.launch).not.toHaveBeenCalled();
  calls.shadow.mockReturnValue({ok:true,message:'Playing'});
  expect(reply('Can we watch Jupiter rise from here?')).toBe('Playing');
  expect(calls.shadow).toHaveBeenCalledWith('rise','jupiter');
  expect(reply('Show me Saturn rising')).toBe('Playing');
  expect(calls.shadow).toHaveBeenLastCalledWith('rise','saturn');
});

it('reports when Jupiter stays below the horizon at a polar site', () => {
  const calls = actions();
  const reply=guideSky('When does Jupiter rise?',new Date('2026-01-05T04:00:00Z'),{...site,latitude:-88},null,calls);
  expect(reply).toContain('No rise found');
  expect(calls.shadow).not.toHaveBeenCalled();
});

it('uses a marked Earth site for a forecast and waits for an explicit trip', () => {
  const show = vi.fn();
  const pin = { latitude: 28, longitude: -16, elevation: 0 };
  const at = new Date('2020-12-21T13:00Z');
  const ask = (message: string) => tonightFromSpace(message, at, DEFAULT_OBSERVER, pin, show);
  expect(ask('What should I look for tonight from there?')).toMatch(/marked spot.*Jupiter and Saturn/);
  expect(ask('Do not show me the sky tonight')).toBeUndefined();
  expect(ask('What can I see tonight on Mars?')).toBeUndefined();
  expect(show).not.toHaveBeenCalled();
  expect(ask('Stella, show me tonight’s sky from that spot.')).toContain('Aiming at Jupiter');
  expect(show).toHaveBeenCalledTimes(1);
  const [dusk, dark, target] = show.mock.calls[0];
  expect(dark).toBe(false);
  expect(getHorizontalPosition('sun', dusk, pin).altitude).toBeCloseTo(-12, 2);
  expect(target.id).toBe('jupiter');
});

it('names the default, declines an absent pin and leaves polar daylight alone', () => {
  const show = vi.fn();
  expect(tonightFromSpace('What’s up tonight?', day, DEFAULT_OBSERVER, null, show)).toContain('Greenwich');
  expect(tonightFromSpace('Show me tonight’s sky from there', day, site, null, show)).toContain('Tap a spot');
  expect(tonightFromSpace('Show me tonight’s sky', day, { ...site, latitude: -85 }, null, show))
    .toContain('does not reach');
  expect(show).not.toHaveBeenCalled();
});

it('separates the Belt of Venus from the planet, explanations and negations', () => {
  const calls = actions();
  expect(guideSky('What is the Belt of Venus?', day, site, 'venus', calls)).toContain('scattered back');
  expect(guideSky('Don’t show the Belt of Venus', day, site, null, calls)).toBeUndefined();
  expect(guideSky('Show me the Belt of Venus', day, { ...site, latitude: 88 }, null, calls)).toContain('24 hours');
  expect(calls.dusk).not.toHaveBeenCalled();
  for (const phase of ['dawn','dusk']) {
    const result = guideSky('Stella, show me the Belt of Venus at ' + phase, day, site, null, calls);
    expect(result).toContain('at ' + phase);
    const [at, opposite] = calls.dusk.mock.lastCall!;
    expect(opposite).toBe(true);
    expect(+at).toBeGreaterThan(+day);
    expect(getHorizontalPosition('sun', at, site).altitude).toBeCloseTo(-3, 2);
    const later = getHorizontalPosition('sun', new Date(+at + 60000), site);
    expect(later.altitude > -3).toBe(phase === 'dawn');
  }
  expect(calls.find).not.toHaveBeenCalled();
  expect(calls.launch).not.toHaveBeenCalled();
});

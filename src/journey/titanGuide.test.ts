import { describe, expect, it } from 'vitest';
import { scoutFlight } from '../features/dragonfly/scout';
import { titanCue } from './titanGuide';
import { linkedJourney } from './routes';

describe('optional Dragonfly visit', () => {
  it('offers the transfer only during the shower and waits for an inspectable model', () => {
    expect(titanCue('kraken', {})).toBeUndefined();
    expect(titanCue('kraken', { raining: true })?.action).toBe('dunes');
    expect(titanCue('titan', { approaching: true, nearby: true })?.action).toBeUndefined();
    expect(titanCue('titan', {})?.action).toBeUndefined();
    expect(titanCue('titan', { nearby: true })?.action).toBe('collectGrains');
  });
  it('respects pause and follows the live flight path toggle', () => {
    const sampling = { paused: true, sampling: true, flight: undefined };
    expect(titanCue('titan', { drive: sampling })?.action).toBe('unpauseCraft');
    expect(titanCue('titan', { drive: { ...sampling, paused: false } })?.action).toBe('scout');
    const drive = { paused: false, sampling: false, flight: scoutFlight(0, true) };
    expect(titanCue('titan', { drive })?.action).toBe('traceScout');
    drive.flight.guide = true;
    expect(titanCue('titan', { drive })?.action).toBe('hideScout');
    expect(titanCue('ice', { drive })).toBeUndefined();
  });
  it('keeps the dunes in chapter one only for unambiguous Outer Worlds links', () => {
    const link = (query: string) => linkedJourney(new URLSearchParams(query), 'titan');
    const dunes = 'journey=outer-worlds&scene=titan';
    expect(link(dunes)).toEqual({ id: 'outer-worlds', index: 0 });
    for (const suffix of ['&stop=ice', '&scene=kraken', '&journey=ocean-worlds', '&viewpoint=1'])
      expect(link(dunes + suffix)).toBeUndefined();
    expect(link('journey=ocean-worlds&scene=titan')).toBeUndefined();
    expect(link('journey=outer-worlds&scene=kraken')).toBeUndefined();
  });
});

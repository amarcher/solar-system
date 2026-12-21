import { describe, expect, it } from 'vitest';
import { advanceScout, sampleScout, scoutFlight, summit } from '../features/dragonfly/scout';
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
    expect(titanCue('titan', { drive })?.action).toBe('stopScout');
    drive.flight.stopAtTop = true;
    expect(titanCue('titan', { drive })?.action).toBe('keepFlying');
    sampleScout(drive.flight, 13.958);
    expect(advanceScout(drive.flight, 0.08)).toBe('hold');
    expect(drive.flight.seconds).toBe(summit);
    expect(advanceScout(drive.flight, .08)).toBe('hold');
    expect(drive.flight.seconds).toBe(summit);
    drive.flight.stopAtTop = false;
    drive.paused = true;
    const read = titanCue('titan', { drive });
    expect(read?.action).toBe('resumeScout');
    expect(read?.line).toContain('6.2 meters');
    expect(read?.line).toContain('18 meters');
    sampleScout(drive.flight, 4);
    expect(titanCue('titan', { drive })?.line).toContain('meters along the loop');
    drive.paused = false;
    sampleScout(drive.flight, 13.98);
    expect(advanceScout(drive.flight, 0.05)).toBe('leg');
    expect(drive.flight.seconds).toBeGreaterThan(summit);
    expect(titanCue('titan', { drive })?.action).toBe('hideScout');
    sampleScout(drive.flight, 20.985);
    expect(advanceScout(drive.flight, 0.05)).toBe('leg');
    expect(titanCue('titan', { drive })?.line).toContain('heads home');
    sampleScout(drive.flight, 27.99);
    expect(advanceScout(drive.flight, 0.08)).toBe('land');
    expect(titanCue('titan', { drive: { ...drive, flight: undefined, landed: true } })?.line).toContain(
      'Saturn',
    );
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

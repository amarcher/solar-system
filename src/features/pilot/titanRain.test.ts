import { describe, expect, it, vi } from 'vitest';
import { drySky, wetSky, rainfall, weatherChange, rainAnswer } from './titanRain';
import { installedView } from '../../ar/installedView';
import { titanReturn, titanView } from '../../ar/titanView';
import { enterTitan } from '../../ar/titanSite';
import { sharedViewLink } from '../../utils/sharedView';
import { Vector3 } from 'three';

describe('Kraken Mare showers', () => {
  it('uses the sea clock and reverses without an exposure jump', () => {
    const shower = weatherChange(undefined, true, 12, false);
    expect(rainfall(shower, 12)).toBe(0);
    expect(rainfall(shower, 13.2)).toBeCloseTo(0.5);
    expect(rainfall(shower, 15)).toBe(1);
    const clearing = weatherChange(shower, false, 13.2, false);
    expect(rainfall(clearing, 13.2)).toBe(rainfall(shower, 13.2));
    expect(rainfall(clearing, 16)).toBe(0);
    expect(weatherChange(undefined, true, 0, true)).toEqual(wetSky);
    expect(weatherChange(wetSky, false, 1, true)).toEqual(drySky);
  });
  it('keeps information requests and negative requests separate from actions', () => {
    const change = vi.fn();
    expect(rainAnswer('Does it rain on Titan?', change)).toContain('Cassini');
    expect(rainAnswer('Do not make it rain.', change)).toBeUndefined();
    expect(rainAnswer('What are those curtains?', change)).toContain('imagined');
    expect(rainAnswer('Why is the rain glowing?', change)).toContain('Sunlight');
    expect(change).not.toHaveBeenCalled();
    rainAnswer('Stella, can we see methane rain?', change);
    rainAnswer('Stop the rain!', change);
    expect(change.mock.calls).toEqual([[true], [false]]);
  });
  it('preserves the chosen weather between named, tracked and shared viewpoints', () => {
    const weather = installedView('/?scene=kraken&rain=1')!;
    const view = titanView(weather)!;
    expect(view.rain).toBe(true);
    const anchor = enterTitan(view, new Vector3(0, 1.6, 0), new Vector3(0, 0, -1)).anchor;
    const back = titanReturn('https://example.org', anchor, 76, false, undefined, true)!;
    const path = new URL(sharedViewLink(back.href)).pathname;
    expect(titanView(installedView(path)!)).toMatchObject({ rain: true, seconds: 76 });
    expect(installedView(path.replace('/rain/1', '/rain/2'))).toBeUndefined();
    expect(titanView(installedView('/?scene=kraken')!)?.rain).toBeUndefined();
  });
});

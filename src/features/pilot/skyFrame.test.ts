import { expect, it } from 'vitest';
import { planets } from '../../data/planets';
import { getMoonsByPlanet } from '../../data/moons';
import { neutral } from './model';
import { readPhases, SkyFrame } from './skyFrame';
import { readView, viewLink } from './viewpoint';

const keys = [...planets, ...getMoonsByPlanet('jupiter')].map((body) => body.id).concat('jupiter-spin');
const place = { level: 'surface', planet: 'jupiter', moon: 'europa' } as const;
function sky() {
  const frame = new SkyFrame();
  for (const [index, key] of keys.entries()) frame.angle(key, (index - 9) * 1234.567);
  return frame;
}

it('round trips full turns and negative angles in a fixed catalogue-independent order', () => {
  const frame = sky();
  const encoded = frame.encode()!;
  const saved = readPhases(encoded)!;
  expect(saved.size).toBe(keys.length);
  const restored = new SkyFrame(saved);
  for (const key of keys.slice().reverse()) {
    const angle = restored.angle(key, 0);
    const original = (keys.indexOf(key) - 9) * 1234.567;
    expect(Math.sin(angle)).toBeCloseTo(Math.sin(original), 6);
    expect(Math.cos(angle)).toBeCloseTo(Math.cos(original), 6);
  }
  expect(restored.encode()).toBe(encoded);
  expect(restored.angle('europa', 0.12)).toBe(0.12);
  expect(restored.encode()).not.toBe(encoded);
  expect(frame.encode()).toBe(encoded);
});

it('shares only complete frames and rejects invalid version, length or characters', () => {
  const frame = new SkyFrame();
  frame.angle('jupiter', 1);
  expect(frame.encode()).toBeUndefined();
  const whole = sky();
  const encoded = whole.encode()!;
  whole.angle('io', NaN);
  expect(whole.encode()).toBeUndefined();
  for (const invalid of [
    null,
    '',
    encoded.slice(1),
    encoded + '0',
    '2' + encoded.slice(1),
    encoded.slice(0, -1) + '!',
  ])
    expect(readPhases(invalid)).toBeUndefined();
});

it('holds a shared sky only for a valid Galilean surface view and preserves legacy links', () => {
  const view = { aim: neutral(), paused: false };
  const url = new URL(viewLink('http://localhost/?secret=location', place, { ...view, skyFrame: sky() })!);
  expect(url.searchParams.has('secret')).toBe(false);
  expect(readView('orbit', url.search, 'europa')).toMatchObject({ paused: true, phases: expect.any(Map) });
  expect(readView('orbit', url.search, 'titan')).toBeUndefined();
  url.searchParams.delete('viewpoint');
  expect(readView('orbit', url.search, 'europa')).toBeUndefined();
  const legacy = new URL(viewLink('http://localhost', place, view)!);
  expect(legacy.searchParams.has('phases')).toBe(false);
  expect(readView('orbit', legacy.search, 'europa')?.paused).toBe(false);
});

it('keeps the illustrated orbit shape, moment and pace on a resonant surface', () => {
  const orbit = { phase: 8, circular: true, pace: 0.5 } as const;
  const view = { aim: neutral(), paused: false, skyFrame: sky(), ...orbit };
  const url = new URL(viewLink('http://localhost', place, view)!);
  expect(readView('orbit', url.search, 'europa')).toMatchObject({ ...orbit, paused: true });
  expect(readView('orbit', url.search, 'callisto')).toBeUndefined();
  const data = url.searchParams.get('viewpoint')!;
  for (const suffix of ['33,1,0.5', '8,2,0.5', '8,1,100']) {
    url.searchParams.set('viewpoint', data.replace('8,1,0.5', suffix));
    expect(readView('orbit', url.search, 'europa')).toBeUndefined();
  }
});

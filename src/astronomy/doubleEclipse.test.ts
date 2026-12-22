import { beforeAll, expect, it } from 'vitest';
import { preload } from './AstronomyService';
import {
  doubleEclipse,
  doubleRequest,
  doubleLink,
  readDouble,
  shadowStage,
  shadowStart,
  shadowEnd,
  shadowTime,
  shadowCursor,
} from './doubleEclipse';
import { inShadow } from './jovianLight';
import { JovianApproach } from '../ar/jovianApproach';
import { linkedStudy } from '../ar/arLink';

beforeAll(async () => {
  await preload();
});
it('follows the unscaled shadow geometry from sunlight through both contacts and back', () => {
  const {
    both,
    lanes: [io, europa],
  } = doubleEclipse();
  expect(europa.start).toBeLessThan(io.start);
  expect(io.start).toBeLessThan(europa.end);
  expect(europa.end).toBeLessThan(io.end);
  expect(inShadow(both)).toBe('Io and Europa');
  for (let t = shadowStart; t <= shadowEnd; t += 60000) {
    const dark = inShadow(t);
    expect(shadowTime(shadowCursor(t))).toBe(t);
    expect(shadowStage(t)).toContain(dark ? dark + ' in Jupiter' : 'Both moons');
  }
});
it('distinguishes deliberate launches from other eclipse questions', () => {
  for (const command of [
    'Show me a double eclipse',
    'Can we see two moons in Jupiter’s shadow?',
    'Play Jupiter’s double eclipse',
    'Replay the double eclipse',
  ])
    expect(doubleRequest(command)).toBe(true);
  for (const command of [
    'When is a double eclipse?',
    'Do not play a double eclipse',
    'Show me a lunar eclipse',
    'Show a double eclipse on Mars',
    'Show me the next double eclipse',
  ])
    expect(doubleRequest(command)).toBe(false);
});
it('validates the shared instant and declines malformed or ambiguous input', () => {
  const link = doubleLink(doubleEclipse().both);
  const q = link.split('?')[1];
  expect(linkedStudy(link)).toBe('approach');
  expect(readDouble(q)?.instant).toBe(doubleEclipse().both);
  expect(readDouble('shadowPair=io-europa')).toEqual({});
  for (const extra of ['&instant=0', '&meeting=inner', '&shadowPair=io-europa'])
    expect(readDouble(q + extra)).toBeUndefined();
  expect(readDouble('shadowPair=io-europa&instant=' + (shadowEnd + 1))).toBeUndefined();
  expect(readDouble('shadowPair=io-europa&instant=bad')).toBeUndefined();
});
it('sends changes at shadow contacts, stops precisely and respects reduced motion', async () => {
  const m = new JovianApproach('inner', false);
  await m.load(undefined, {});
  const stages: string[] = [];
  m.subscribe(() => stages.push(shadowStage(m.time)));
  for (let i = 0; i < 1500; i++) m.tick(1 / 60);
  expect(m.time).toBe(shadowEnd);
  expect(m.paused).toBe(true);
  expect(stages).toHaveLength(5);
  expect(stages[1]).toMatch(/together/);
  const reduced = new JovianApproach('inner', true);
  await reduced.load(undefined, {});
  expect(reduced.time).toBe(doubleEclipse().both);
  expect(reduced.paused).toBe(true);
});

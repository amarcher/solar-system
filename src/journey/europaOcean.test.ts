import { expect, it } from 'vitest';
import { europaOceanIntent, oceanLesson, oceanQuestion } from './europaOcean';
import { routes } from './routes';

it('answers why and how we know without starting a journey', () => {
  for (const question of [
    'Why does Europa have an ocean?',
    oceanQuestion,
    'What keeps Europa’s ocean from freezing?',
  ]) {
    const answer = europaOceanIntent(question);
    expect(answer).toContain('Jupiter’s tides');
    expect(answer).toContain('may help');
  }
  expect(europaOceanIntent('How do we know Europa has an ocean?')).toContain('Galileo');
  expect(europaOceanIntent('Is this real?', 'europa-ocean')).toContain('indirect evidence');
  expect(europaOceanIntent('Is this real?', 'europa-flex')).toBeUndefined();
});

it('keeps local questions local and respects refusals', () => {
  expect(europaOceanIntent('Why isn’t the water frozen?', 'europa')).toContain('heat');
  for (const scene of ['enceladus-ocean', 'kraken', undefined]) {
    expect(europaOceanIntent('What keeps the water liquid?', scene)).toBeUndefined();
  }
  expect(europaOceanIntent('Don’t show me why Europa has an ocean')).toBeUndefined();
  expect(europaOceanIntent('Show me the ocean of Europa')).toBeUndefined();
});

it('starts an explicit demonstration at the tides and keeps both next stops', () => {
  expect(europaOceanIntent('Stella, can you show me why Europa has an ocean?')).toBe('visit');
  expect(europaOceanIntent('Show us what keeps the ocean liquid', 'europa-ocean')).toBe('visit');
  expect(routes[oceanLesson.id].chapters.slice(oceanLesson.index).map((c) => c.scene)).toEqual([
    'europa-flex',
    'europa',
    'europa-ocean',
  ]);
});

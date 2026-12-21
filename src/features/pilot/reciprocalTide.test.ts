import { expect, it } from 'vitest';
import { reciprocalTide, type TideSource } from './tideSource';

it.each([
  ['io', 'europa', 1.86],
  ['ganymede', 'io', 1.66],
  ['ganymede', 'europa', 3.09],
] as const)('compares %s and %s at the same separation in both directions', (source, target, ratio) => {
  const field = { source, target };
  const reverse = reciprocalTide('Could we see the reverse?', field)?.change;
  expect(reverse).toEqual({ target: source, field: { target: source, source: target } });
  expect(reciprocalTide('What about the other way around?', reverse?.field)?.change?.field).toEqual(field);
  const answer = reciprocalTide('Which way is stronger?', field);
  expect(answer?.change).toBeUndefined();
  expect(answer?.answer?.toLowerCase()).toContain(source + ' raises a tidal gradient on ' + target + ' about ' + ratio);
  expect(reciprocalTide('Is it the same both ways?', reverse?.field)).toEqual(answer);
});

it('only reverses an explicit request with an active direct field', () => {
  const pair: TideSource = { target: 'io', source: 'europa' };
  expect(reciprocalTide('Show me the reverse')).toBeUndefined();
  expect(reciprocalTide('Which way is stronger?')).toBeUndefined();
  expect(reciprocalTide('Do not swap the moons', pair)).toBeUndefined();
  expect(reciprocalTide('Reverse time', pair)).toBeUndefined();
});

it('explains the paired arcs only while that comparison is visible', () => {
  const pair = { source: 'europa', target: 'io' } as const;
  for (const question of ['What do those mint arcs mean?', 'Why is one longer than the other?', 'What are these arcs?']) {
    expect(reciprocalTide(question, pair)?.answer).toContain('1.86 times');
    expect(reciprocalTide(question, pair)?.change).toBeUndefined();
    expect(reciprocalTide(question, pair, false)).toBeUndefined();
    expect(reciprocalTide(question)).toBeUndefined();
  }
  expect(reciprocalTide('Which way is stronger?', pair, false)?.answer).toContain('1.86 times');
});

import { afterEach, expect, it, vi } from 'vitest';
import { newsTool } from './newsTopic';

afterEach(() => { vi.useRealTimers(); });

it('scopes direct news requests to the real UTC calendar, even across years', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-01T00:01Z'));
  const open = vi.fn(async () => 'filtered');
  const run = newsTool(open);
  expect(await run({ topic: 'JWST', period: 'yesterday', headlines: true })).toBe('filtered');
  expect(open).toHaveBeenCalledWith('Webb', {
    first: '2026-12-31', last: '2026-12-31', label: 'Yesterday',
  }, true);
  await run({ topic: 'The Moon', period: 'last 7 days' });
  expect(open).toHaveBeenLastCalledWith('Moon', {
    first: '2026-12-26', last: '2027-01-01', label: 'Last 7 days',
  }, false);
  await run();
  expect(open).toHaveBeenLastCalledWith(undefined, undefined, false);
});

it('does not read a general story or echo private text on a malformed request', async () => {
  const open = vi.fn(async () => 'unrelated');
  for (const input of [null, [], { topic: 'private text' }, { topic: 'Mars yesterday' },
    { topic: 0 }, { period: 'next year' }, { headlines: 'false' }]) {
    const reply = await newsTool(open)(input);
    expect(reply).toContain('Unknown news filter');
    expect(reply).not.toContain('private text');
  }
  expect(open).not.toHaveBeenCalled();
});

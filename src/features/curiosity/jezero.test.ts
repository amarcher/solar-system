import { expect, it } from 'vitest';
import { listenRequest, envelope } from './jezero';

it('keeps wind, rover noise and the first gust distinct', () => {
  expect(listenRequest('Stella, can I hear the wind on Mars?', false)).toBe('filtered');
  expect(listenRequest('Play the original.', true)).toBe('original');
  expect(listenRequest('Filter out the rover noise', true)).toBe('filtered');
  expect(listenRequest('Play the gust', false)).toBe('gust');
  expect(listenRequest('What am I hearing?', true)).toBe('explain');
  expect(listenRequest('Stop the recording', true)).toBe('stop');
  for (const other of [
    'Show me the original image',
    'Find the wheel tracks',
    'Go back to the story',
    'Start flying',
    'Replay',
  ])
    expect(listenRequest(other, false)).toBeUndefined();
});
it('shows the timing and relative size of bursts in the actual samples', () => {
  const samples = new Float32Array(144);
  samples[30] = 0.04;
  samples[100] = 0.2;
  const trace = envelope(samples);
  expect(trace).toHaveLength(72);
  expect(trace[50]).toBeGreaterThan(trace[15]);
  expect(trace[15]).toBeGreaterThan(trace[0]);
  expect(trace.every((h) => h <= 26 && h >= 2)).toBe(true);
});

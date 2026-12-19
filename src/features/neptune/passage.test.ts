import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Passage, passageRequest, duration, flightTime, seekTime } from './passage';
import { approach } from './trajectory';

it('runs continuously through twelve hours and inverts each jump', () => {
  let previous = flightTime(0);
  expect(previous).toBe(approach);
  let min = Infinity,
    max = -Infinity,
    error = 0;
  for (let i = 1; i <= duration * 90; i++) {
    const t = i / 90;
    const now = flightTime(t);
    min = Math.min(min, now - previous);
    max = Math.max(max, now - previous);
    error = Math.max(error, Math.abs(seekTime(now) - t));
    previous = now;
  }
  expect(previous).toBe(approach + 43200);
  expect(min).toBeGreaterThan(0);
  expect(max).toBeLessThan(30);
  expect(error).toBeLessThan(0.000001);
});
it('changes viewpoint independently of time and distinguishes a question from a jump', () => {
  const m = new Passage(false);
  const file = readFileSync('public/data/neptune-1989.bin');
  m.data = new DataView(file.buffer, file.byteOffset, file.byteLength);
  m.command('Look at Neptune', () => {});
  m.advance(0.05);
  const progress = m.elapsed;
  m.command('Why does Triton orbit backwards?', () => {});
  expect(m.elapsed).toBe(progress);
  expect(m.paused).toBe(false);
  m.command('Closest to Neptune', () => {});
  expect(m.reading).toContain('03:55:40 UTC');
  expect(m.paused).toBe(true);
  m.command('Look at Triton', () => {});
  expect(m.reading).toContain('03:55:40 UTC');
  m.command('Closest to Triton', () => {});
  expect(m.reading).toContain('09:10:07 UTC');
  expect(m.view).toBe('triton');
  m.command('Resume', () => {});
  m.command('Whole path', () => {});
  expect(m.paused).toBe(false);
  expect(m.view).toBe('system');
});
it('opens on a named request and leaves Voyager 1 alone', () => {
  expect(passageRequest('Show me Voyager 2 at Neptune')).toBe(true);
  expect(passageRequest('Replay the Triton flyby')).toBe(true);
  expect(passageRequest('Show me Voyager 1', true)).toBe(false);
});
it('can repeat either stop and return to the automatic camera without moving the clock', () => {
  const m = new Passage(true);
  const bytes = readFileSync('public/data/neptune-1989.bin');
  m.data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (const id of ['neptune', 'triton', 'neptune'] as const) {
    expect(m.nextPass).toBe(id);
    m.visit(id);
    expect(m.view).toBe(id);
    const t = m.seconds;
    m.look('system');
    m.ride();
    expect(m.seconds).toBe(t);
    expect(m.view).toBe(id);
    expect(m.paused).toBe(true);
  }
});

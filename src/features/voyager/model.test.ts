import { it, expect, vi, afterEach } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Signal, progress, voyagerRequest } from './model';
import { voyagerReport } from '../../data/voyager';
import { newsItems } from '../../../api/astronomy-news';
import { newsTopic, selectReports } from '../../voice/newsTopic';
afterEach(() => vi.unstubAllGlobals());
it('keeps the unmodified NASA Voyager GLB', () => {
  expect(createHash('sha256').update(readFileSync('public/models/voyager.glb')).digest('hex')).toBe(
    '5338241f2e89e9cfe3ebb82f519b4cad64c97e66883cccba6fdda98667aec731',
  );
});
it('finds Voyager beyond the initial eight items and expires the live report', () => {
  const xml =
    Array.from(
      { length: 13 },
      (_, n) =>
        '<item><title>Planet report</title><link>https://science.nasa.gov/missions/' +
        n +
        '/</link><pubDate>2026-12-02</pubDate></item>',
    ).join('') +
    '<item><title>Voyager 1</title><link>' +
    voyagerReport.link +
    '</link><pubDate>' +
    voyagerReport.published +
    '</pubDate></item>';
  const topic = newsTopic('What’s new with Voyager one?');
  expect(topic).toBe('Voyager 1');
  expect(selectReports(newsItems(xml, Date.parse('2026-12-05')), topic)[0].excerpt).toBe(
    voyagerReport.excerpt,
  );
  expect(selectReports(newsItems(xml, Date.parse('2026-12-21')), topic)).toEqual([]);
});
it('only opens the signal on request', () => {
  expect(voyagerRequest('Show me Voyager 1', false)).toBe(true);
  expect(voyagerRequest('Can we send a signal to Voyager?', false)).toBe(true);
  expect(voyagerRequest('How far is Voyager?', true)).toBe(false);
  expect(voyagerRequest('Do not show me Voyager', false)).toBe(false);
});
it('holds the signal during loading, reduced motion, and inspection', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const s = new Signal();
  expect(s.paused).toBe(true);
  s.play(true);
  s.advance(0.1);
  expect(s.hours).toBe(0);
  s.status = 'ready';
  for (let i = 0; i < 192; i++) s.advance(1 / 24);
  expect(s.hours).toBe(24);
  expect(progress(s.hours)).toBe(1);
  s.command('Inspect Voyager');
  s.advance(0.1);
  expect(s.hours).toBe(24);
  s.command('Send a reply');
  for (let i = 0; i < 193; i++) s.advance(1 / 24);
  expect(s.hours).toBe(48);
  expect(s.paused).toBe(true);
  expect(progress(s.hours)).toBe(0);
  s.command('Replay');
  expect(s.hours).toBe(0);
  expect(progress(12)).toBe(progress(36));
});

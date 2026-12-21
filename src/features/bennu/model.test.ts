import { expect, it, vi } from 'vitest';
import { newsItems } from '../../../api/astronomy-news';
import { bennuReport } from '../../data/bennu';
import { Bennu, bennuCommand, sampleRequest } from './model';

it('opens on deliberate requests, resolving pronouns only on the Bennu report', () => {
  expect(bennuCommand('Stella, could we see the asteroid Bennu?', false)).toBe(true);
  expect(bennuCommand('Show me that', true)).toBe(true);
  expect(bennuCommand('Show me that', false)).toBe(false);
  for (const text of ['What is Bennu?', 'Don’t show me Bennu', 'Show me Bennu facts']) {
    expect(bennuCommand(text, true)).toBe(false);
  }
});

it('limits the sample finding to the dated NASA release', () => {
  const report = (url: string) =>
    '<item><title>Asteroid Bennu</title><pubDate>2026-12-11</pubDate><link>' +
    url +
    '</link><description>A separate story about Bennu.</description></item>';
  const now = Date.parse('2026-12-12');
  expect(newsItems(report(bennuReport.link), now)[0].excerpt).toBe(bennuReport.excerpt);
  expect(newsItems(report(bennuReport.link + 'update/'), now)[0].excerpt).not.toContain('triphosphate');
  expect(newsItems(report(bennuReport.link), Date.parse('2027-02-01'))).toEqual([]);
});

it('points the Recon C vector into the camera and hands control back immediately on drag', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  try {
    const view = new Bennu();
    view.yaw += Math.PI * 8;
    expect(sampleRequest('What did they find at Nightingale?')).toBe(false);
    expect(view.command('Show me the sample site')).toBe(true);
    view.advance(0.4);
    view.tilt(0.01);
    const manual = view.pitch;
    view.advance(2);
    expect(view.pitch).toBe(manual);
    expect(view.site).toBe('orbit');
    view.aim(true);
    view.advance(2);
    const lat = (56.044 * Math.PI) / 180,
      east = (42.051 * Math.PI) / 180;
    const x = Math.cos(lat) * Math.cos(east + view.yaw);
    const y = Math.cos(lat) * Math.sin(east + view.yaw);
    const z = Math.sin(lat);
    const pitch = view.pitch - Math.PI / 2;
    expect(x).toBeCloseTo(0, 8);
    expect(y * Math.cos(pitch) - z * Math.sin(pitch)).toBeCloseTo(0, 8);
    expect(y * Math.sin(pitch) + z * Math.cos(pitch)).toBeCloseTo(1, 8);
    expect(view.site).toBe('nightingale');
    expect(view.paused).toBe(true);
    view.command('reset');
    view.advance(2);
    expect(view.zoom).toBe(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each([false, true])('waits for surface detail before approaching Nightingale (reduced %s)', reduced => {
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
  try {
    const view = new Bennu();
    view.status = 'preview';
    view.command('Change the light');
    view.command('Show me the sample site');
    for (let i = 0; i < 60; ++i) view.tick(0.05);
    expect(view.site).toBe('approach');
    expect(view.zoom).toBe(1);
    expect(view.brief()).toContain('Light from the left');
    expect(view.brief()).not.toContain('Nightingale centered');
    view.status = 'ready';
    for (let i = 0; i < (reduced ? 1 : 60); ++i) view.tick(0.05);
    expect(view.zoom).toBe(21);
    expect(view.brief()).toContain('Nightingale centered');
  } finally {
    vi.unstubAllGlobals();
  }
});

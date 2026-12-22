import { expect, it, vi } from 'vitest';
import { Plumes } from './model';
import { linkedExposure, photoRequest } from './photos';

it('keeps photo navigation local unless Enceladus is named', () => {
  expect(photoRequest('show me what cassini saw', false)).toBeUndefined();
  expect(photoRequest('show the real photo of enceladus', false)).toBe('limb');
  expect(photoRequest('show me the mosaic', true)).toBe('jets');
  expect(photoRequest('what did cassini see', true)).toBeUndefined();
  expect(linkedExposure('?plumes=1&cassini=PIA11688')).toBe('jets');
  for (const query of [
    'cassini=PIA11688',
    'plumes=1&cassini=other',
    'plumes=1&cassini=PIA14599&journey=ocean-worlds',
  ])
    expect(linkedExposure(query)).toBeUndefined();
});

it('returns to the same frame mid-flight and ignores late responses', () => {
  const model = new Plumes(false);
  const back = vi.fn();
  model.go('pass');
  for (let i = 0; i < 150; i++) model.advance(0.05);
  const at = model.crossing;
  expect(at).toBeGreaterThan(0);
  const time = model.time;
  model.command('Show me what Cassini saw', back);
  const first = model.photo!;
  expect(first.exposure).toBe('limb');
  model.command('Next photo', back);
  model.finishPhoto(first, false);
  expect(model.photoFailed).toBe(false);
  const second = model.photo!;
  model.finishPhoto(second, true);
  model.command('Zoom in', back);
  expect(second.zoom).toBeGreaterThan(1);
  model.advance(0.05);
  model.command('Back to the model', back);
  expect(back).not.toHaveBeenCalled();
  expect(model.photo).toBeUndefined();
  expect(model).toMatchObject({ view: 'pass', crossing: at, time, paused: false });
  model.advance(0.05);
  expect(model.crossing).toBeGreaterThan(at);
});

it('keeps a paused model available on failure and allows retry', () => {
  const model = new Plumes(true);
  model.photograph();
  model.finishPhoto(model.photo!, false);
  expect(model).toMatchObject({ photoFailed: true, paused: true, photo: undefined });
  model.photograph();
  expect(model.photoFailed).toBe(false);
  model.leavePhoto();
  expect(model.paused).toBe(true);
});

import { it, expect } from 'vitest';
import { LunarShadow, maximum, lunarRequest } from './lunarShadow';
import { linkedStudy } from './arLink';
import { eclipseStart, eclipseEnd } from '../features/pilot/eclipse';

it('restores a shared eclipse instant without starting a flight', async () => {
  const query = '?scene=eclipse&shadow=earth&viewpoint=1,0,0,1,' + maximum + ',1,0';
  for (const route of ['/', '/ar', '/ar/']) expect(linkedStudy(route + query)).toBe('lunar');
  expect(linkedStudy('/ar' + query + '&scene=orbit')).toBeUndefined();
  expect(linkedStudy('/ar?scene=europa-eclipse')).toBeUndefined();
  const m = new LunarShadow(false, true, query);
  await m.init();
  expect(m.phase).toBe('Totality');
  expect(m.view.perspective).toBe('earth');
  m.tick(0.05);
  expect(m.time).toBe(maximum);
  expect(m.crater).toBe(false);
});
it('keeps one clock through viewpoint changes, pauses at exit and restarts on play', async () => {
  const m = new LunarShadow(true, false);
  await m.init();
  const say = (text: string) => m.command(text, () => false);
  expect(m.paused).toBe(true);
  say('play');
  m.tick(0.05);
  expect(m.time).toBe(eclipseStart + 30000);
  say('show me the Moon from Earth');
  m.tick(0.05);
  expect(m.time).toBe(eclipseStart + 60000);
  expect(say('show me the eclipse from Tycho')).toContain('Choose VR');
  expect(m.crater).toBe(false);
  say('show me totality');
  say('show me the eclipse from space');
  m.tick(0.05);
  expect(m.time).toBe(maximum);
  expect(m.view.perspective).toBe('space');
  m.seek(eclipseEnd - 100, false);
  m.tick(0.1);
  expect(m.time).toBe(eclipseEnd);
  expect(m.paused).toBe(true);
  say('resume');
  expect(m.time).toBe(eclipseStart);
});
it('keeps questions and Europa separate from the replay', () => {
  expect(lunarRequest('Show me a lunar eclipse')).toBe(true);
  expect(lunarRequest('What is a lunar eclipse?')).toBe(false);
  expect(lunarRequest('Show me the Europa eclipse')).toBe(false);
});

it('runs all three demonstrations at one simulated minute per second and holds the endpoint', async () => {
  const model = new LunarShadow(false, true);
  await model.init();
  model.visit('shadow-earth', true);
  expect(model.time).toBe(maximum);
  for (const [demo, end] of [
    ['darken', maximum],
    ['crossing', maximum],
    ['daylight', Date.parse('2025-03-14T09:25Z')],
  ] as const) {
    model.demonstrate(demo);
    const start = model.time;
    model.tick(0.1);
    expect(model.time).toBe(start + 6000);
    model.command('pause', () => false);
    model.visit('shadow-space');
    model.tick(0.1);
    expect(model.time).toBe(start + 6000);
    model.command('resume', () => false);
    model.tick(0.1);
    expect(model.time).toBe(start + 12000);
    model.time = end - 100;
    model.tick(0.1);
    expect(model.time).toBe(end);
    expect(model.paused).toBe(true);
  }
});

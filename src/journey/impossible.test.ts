import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Dawn } from '../features/mercury/dawn';
import { Descent } from '../features/venus/descent';
import { JupiterSection } from '../features/interior/jupiter';
import { Passage } from '../features/neptune/passage';
import { closest, position } from '../features/neptune/trajectory';
import { demonstrateImpossible, impossibleScene } from './impossible';
import { readChapter } from './chapterLink';
import { journeyRequest, startingRoute } from './outerWorlds';

it('waits for terrain and respects reduced motion when returning to first light', () => {
  const sun = new Dawn(true);
  expect(impossibleScene(sun)).toBeUndefined();
  sun.ready();
  expect(impossibleScene(sun)).toBe('dawn');
  sun.compare();
  sun.seek(10);
  demonstrateImpossible(sun, 'rewindDawn', true);
  expect(sun.phase).toBe('First sunrise');
  expect(sun.paused).toBe(true);
  demonstrateImpossible(sun, 'rewindDawn', false);
  expect(sun.paused).toBe(false);
});

it('shows the instruments at one atmosphere and opens Jupiter to the conductor', () => {
  const probe = new Descent(true);
  probe.ready();
  probe.setHeat(true);
  demonstrateImpossible(probe, 'beach', true);
  expect(probe.height).toBeCloseTo(50.4, 1);
  expect(probe.instruments && probe.paused && !probe.heat).toBe(true);
  const model = new JupiterSection(true);
  model.show(undefined, false);
  demonstrateImpossible(model, 'conductor', true);
  expect(model.layer).toBe('metal');
  expect(model.target).toBeGreaterThan(0);
});

it('finds sunlit Triton even after a detour to the whole path', () => {
  const view = new Passage(false);
  expect(impossibleScene(view)).toBeUndefined();
  const file = readFileSync('public/data/neptune-1989.bin');
  const data = (view.data = new DataView(file.buffer, file.byteOffset, file.byteLength));
  view.look('system');
  demonstrateImpossible(view, 'tritonPass', false);
  expect(view.view).toBe('triton');
  expect(view.paused).toBe(true);
  const closestTime = closest(data, 'triton').seconds;
  expect(closestTime - view.seconds).toBeCloseTo(3600, 2);
  function fraction(s: number) {
    const moon = position(data, 'triton', s);
    const probe = position(data, 'voyager', s).sub(moon).normalize();
    return (1 + probe.dot(position(data, 'sun', s).sub(moon).normalize())) / 2;
  }
  expect(fraction(view.seconds)).toBeCloseTo(0.58, 2);
  expect(fraction(closestTime)).toBeCloseTo(0.12, 2);
});

it('rejects conflicting exhibits and starts only on an explicit request', () => {
  const link = '/planets/mercury?dawn=1&journey=impossible-worlds';
  for (const extra of ['&inside=1', '&dawn=1', '&moment=20', '&observation=bennu'])
    expect(readChapter(link + extra)).toBeUndefined();
  expect(readChapter(link.replace('mercury', 'venus'))).toBeUndefined();
  expect(journeyRequest('What are the impossible worlds?', false)).toBeUndefined();
  expect(journeyRequest('Stella, start The Impossible Worlds', false)).toBe('impossible');
  expect(startingRoute('impossible')).toBe('impossible-worlds');
});

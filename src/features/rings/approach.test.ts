import { it, expect } from 'vitest';
import { approachFrame } from './approach';
import { RingVisit, enterEdge, edge } from './edge';
import { linkedStudy } from '../../ar/arLink';

it('keeps one equatorial approach, with the near gap edge in the same direction at both scales', () => {
  let last = approachFrame(0);
  for (let i = 1; i <= 390; i++) {
    const next = approachFrame(i / 390);
    expect(next.range).toBeLessThan(last.range);
    expect(next.globeScale).toBeGreaterThanOrEqual(last.globeScale);
    expect(next.globeScale - last.globeScale).toBeLessThan(0.02);
    expect(next.local).toBeGreaterThanOrEqual(last.local);
    expect(next.sheetY * next.km).toBeCloseTo((-next.globeY * (edge + next.range)) / 280, 6);
    last = next;
  }
  expect(last.globeScale).toBe(1);
  expect(last.local).toBe(1);
  expect(last.range).toBe(0);
});

it('waits for the maps, supports a voice hold, skips and hands control to the local visit', () => {
  const view = new RingVisit(false);
  const ask = (q: string) => view.command(q, () => {});
  view.flyIn();
  view.advance(0.05, false);
  expect(view.approach).toBe(0);
  expect(view.hasSurface).toBe(false);
  view.rendered();
  expect(view.hasSurface).toBe(true);
  expect(view.ready).toBe(false);
  view.advance(0.05, false);
  expect(ask('pause')).toMatch(/Approach paused/);
  const held = view.approach;
  view.advance(0.05, false);
  expect(view.approach).toBe(held);
  ask('resume');
  for (let i = 0; i < 140; i++) view.advance(0.05, false);
  expect(view.ready).toBe(true);
  expect(ask('Replay the approach')).toMatch(/Approaching/);
  expect(ask('Skip approach')).toMatch(/Each piece/);
  expect(view.ready).toBe(true);
  view.flyIn();
  view.openStudy();
  expect(view.approach).toBe(1);
});
it('honors reduced motion and scopes shared links and voice requests', () => {
  const still = new RingVisit(true);
  still.flyIn();
  expect(still.approach).toBe(1);
  expect(still.paused).toBe(true);
  expect(enterEdge('Fly through Saturn’s rings')).toBe(true);
  expect(enterEdge('Can a moon fly through Saturn’s rings?')).toBe(false);
  expect(linkedStudy('/planets/saturn?rings=1')).toBe('rings');
  expect(linkedStudy('/planets/uranus?rings=1')).toBeUndefined();
});

import { expect, it, vi } from 'vitest';
import { Vector4 } from 'three';
import { icePosition, radii, rebound } from './contact';
import { RingVisit } from './edge';

function pair(t: number, coefficient = rebound) {
  const a = new Vector4(), b = new Vector4();
  icePosition(0,t,a,coefficient);
  icePosition(1,t,b,coefficient);
  return { a,b, gap: b.x-a.x-a.w-b.w, slide: b.y-a.y,
    weighted: a.clone().multiplyScalar(radii[0]**3).addScaledVector(b,radii[1]**3) };
}

it('shares the approach and slide while restoring only the normal rebound', () => {
  for (const t of [-4, -1, 0]) expect(pair(t,1)).toEqual(pair(t));
  const elastic = pair(2,1), ice = pair(2);
  expect(elastic.gap).toBeCloseTo(pair(-2).gap);
  expect(ice.gap / elastic.gap).toBeCloseTo(rebound);
  expect(elastic.slide).toBe(ice.slide);
  expect(elastic.weighted.sub(ice.weighted).length()).toBeLessThan(1e-10);
});

it('holds the comparison once and resumes without rewinding the field', () => {
  const view = new RingVisit(false), back = vi.fn();
  view.rendered();
  expect(view.command('Compare the bounces', back)).toContain('blue outlines');
  for (let i=0;i<200;i++) view.advance(.05,false);
  expect(view.paused).toBe(true);
  expect(view.contactTime).toBe(2);
  expect(view.height).toBe(0);
  const drift = view.seconds;
  view.command('Hide the comparison', back);
  expect(view.comparingBounce).toBe(false);
  view.command('What if they bounced perfectly?', back);
  expect(view.comparingBounce).toBe(true);
  expect(view.seconds).toBe(drift);
  view.command('resume',back);
  view.advance(.05,false);
  expect(view.contactTime).toBeGreaterThan(2);
  view.adjustHeight(1);
  expect(view.comparingBounce).toBe(false);
});

it('meets once, keeps the center of mass stationary and loses only normal speed', () => {
  const before = pair(-1), at = pair(0), after = pair(1);
  expect(at.gap).toBeCloseTo(0, 10);
  expect(at.slide).toBe(0);
  expect(at.a.z).toBe(at.b.z);
  expect(after.gap / before.gap).toBeCloseTo(rebound);
  expect(after.slide).toBeCloseTo(-before.slide);
  for (const t of [-9, -1, -.001, .001, 1, 30, 80]) {
    const p = pair(t);
    expect(p.gap).toBeGreaterThan(0);
    expect(p.weighted.sub(at.weighted).length()).toBeLessThan(1e-10);
    for (const body of [p.a,p.b]) expect(-body.z - body.w*1.2).toBeGreaterThan(2.7);
  }
});

it('supports gesture descent, freezing exactly at impact and replay without rewinding the field', () => {
  const view = new RingVisit(false), back = vi.fn();
  view.rendered();
  view.adjustHeight(-15);
  for(let i=0;i<200;i++) view.advance(1/60,false);
  expect(view.height).toBeCloseTo(0);
  expect(view.contactTime).toBeCloseTo(-4);
  view.command('Pause at contact',back);
  view.advance(.04,false);
  expect(view.contactTime).toBe(0);
  const drift = view.seconds;
  view.command('Replay the collision',back);
  view.advance(.04,false);
  expect(view.seconds).toBeGreaterThan(drift);
  expect(view.contactTime).toBeCloseTo(-3.96);
  view.flyIn();
  expect(view.contactTime).toBeUndefined();
  expect(view.command('Show me a collision',back)).toContain('arrival');
  expect(view.target).toBe(10);
});

it('keeps reduced motion still until explicitly played', () => {
  const view = new RingVisit(true);
  view.command('descend',vi.fn());
  view.advance(.05,true);
  expect(view.contactTime).toBe(-4);
  expect(view.height).toBe(0);
  expect(view.command('Do the particles collide?',vi.fn())).toContain('laboratory');
  expect(view.paused).toBe(true);
});

it('lets the screen lens move independently of impact, playback and the comparison', () => {
  const view = new RingVisit(false, 'screen');
  const back = vi.fn();
  view.command('Pause at contact', back);
  for (let i = 0; i < 70; i++) view.advance(.06, false);
  expect(view.height).toBe(0);
  expect(view.command('Zoom in on the ice', back)).toContain('Magnifying');
  view.advance(.05, false);
  expect(view.lens).toBeGreaterThan(1);
  expect(view.lens).toBeLessThan(1.8);
  expect(view.contactTime).toBe(0);
  view.command('resume', back);
  view.frameIce(-3, 3);
  for (let i = 0; i < 16; i++) view.advance(.05, false);
  expect(view.lens).toBe(3);
  expect(view.contactTime).toBeCloseTo(.8);
  view.frameIce(4, .2);
  expect(view.target).toBe(0);
  view.advance(.05, true);
  expect(view.lens).toBe(1);
  view.frameIce(-5, 2);
  view.advance(.05, true);
  expect(view.lens).toBe(2);
  view.compareBounce(true);
  view.advance(.05, false);
  expect(view.lens).toBe(1);
  view.frameIce(4, .7);
  expect(view.target).toBe(4);
  expect(back).not.toHaveBeenCalled();
});

it('keeps headset projection and the impact unchanged during questions about the ice', () => {
  const view = new RingVisit(true);
  view.inspectEncounter(0);
  view.advance(.1, true);
  expect(view.command('Are those cracks real?', vi.fn())).toContain('imagined');
  expect(view.command('Zoom in', vi.fn())).toBeUndefined();
  view.advance(.1, true);
  expect(view.lens).toBe(1);
  expect(view.contactTime).toBe(0);
});

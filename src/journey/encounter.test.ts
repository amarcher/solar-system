import { expect, it } from 'vitest';
import { RingVisit } from '../features/rings/edge';
import { contactSource } from '../features/rings/contact';
import { encounterCue, ringDemo, visitRing } from './rings';

it.each(['moving', 'paused', 'reduced'])('keeps the surrounding %s ice fixed across matched snapshots', mode => {
  const view = new RingVisit(mode === 'reduced');
  view.rendered();
  visitRing(view, 'ice');
  if (mode === 'paused') view.command('pause', () => {});
  expect(encounterCue(view)).toBeUndefined();
  ringDemo(view, 'descend');
  const drift = view.seconds;
  for (const [action, t] of [['iceImpact', 0], ['iceAfter', 2], ['iceBefore', -2], ['iceImpact', 0]] as const) {
    expect(encounterCue(view)).toMatchObject({ action, source: contactSource });
    ringDemo(view, action);
    view.advance(.04, view.reduced);
    expect(view.paused).toBe(true);
    expect(view.contactTime).toBe(t);
    expect(view.seconds).toBe(drift);
  }
  visitRing(view, 'ring-rain');
  expect(view.paused).toBe(mode !== 'moving');
  expect(view.contactTime).toBeUndefined();
  expect(view.comparingBounce).toBe(false);
});

it('accepts voice requests only at the encounter and honors a deliberate pause', () => {
  const view = new RingVisit(false);
  const say = (q: string) => view.command(q, () => {});
  view.rendered();
  expect(say('Two seconds before impact')).toContain('Gold');
  expect(view.contactTime).toBe(-2);
  expect(say('Show me two seconds after the collision.')).toContain('perfectly elastic');
  expect(view.contactTime).toBe(2);
  say('pause');
  visitRing(view, 'ring-pan');
  expect(view.paused).toBe(true);
  expect(say('Two seconds before impact')).toBeUndefined();
  expect(view.contactTime).toBeUndefined();
});

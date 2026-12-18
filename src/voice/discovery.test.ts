import { expect, it } from 'vitest';
import { expeditions, type Expedition } from '../features/pilot/expedition';
import { createTurnGuard, guideRequest, keepView } from './guideRequests';
import { nextDiscovery } from './discovery';

it.each(['Stella, surprise me!', 'Show us something amazing.', 'Can we see another scene?', 'Next scene'])(
  'interprets an explicit invitation: %s',
  (message) => expect(guideRequest(message, false)).toBe('discover'),
);

it.each([
  'What should I see next?',
  'Tell me something amazing',
  'Next story',
  'What surprised you?',
  'Never surprise me',
  'Show me another scene later',
  'Next',
  'What if I said surprise me?',
])('leaves the camera alone: %s', (message) => expect(guideRequest(message, true)).toBeUndefined());

it('prevents a late navigation tool from skipping a stop or overriding a refusal', () => {
  expect(keepView('Don’t surprise me')).toBe(true);
  const turn = createTurnGuard();
  turn.begin('discover');
  for (const operation of ['explore_scene', 'navigate_to_planet', 'go_back', 'switch_view_mode'])
    expect(turn.duplicate(operation)).toBe(true);
  turn.begin();
  expect(turn.duplicate('explore_scene')).toBe(false);
});

it('takes a nearby first stop when the visitor has already selected a world', () => {
  expect(nextDiscovery('screen', undefined, 'earth')).toBe('eclipse');
  expect(nextDiscovery('screen', undefined, 'io')).toBe('io-flex');
  expect(nextDiscovery('screen', undefined, 'jupiter')).toBe('io-transit');
  expect(nextDiscovery('ar', undefined, 'titan')).toBe('io-transit');
});

it('visits every supported stop once before repeating, respecting headset capabilities', () => {
  for (const platform of ['screen', 'vr', 'ar'] as const) {
    const route: Expedition[] = [];
    let scene = nextDiscovery(platform);
    while (!route.includes(scene)) {
      route.push(scene);
      scene = nextDiscovery(platform, scene);
    }
    expect(scene).toBe(route[0]);
    const expected =
      platform === 'screen'
        ? expeditions
        : platform === 'vr'
          ? ['kraken', 'titan', 'europa', 'io-transit', 'europa-eclipse', 'resonance', 'tide-lineup', 'io-flex', 'io-heat', 'io-plains', 'ganymede-grooves', 'callisto-basin']
          : ['io-transit', 'europa-eclipse', 'resonance', 'tide-lineup', 'io-flex', 'io-heat'];
    expect(new Set(route)).toEqual(new Set(expected));
  }
});

it.each(['ar', 'vr'] as const)('connects tidal flexing to Juno measurements in %s', platform => {
  expect(nextDiscovery(platform, undefined, 'io')).toBe('io-flex');
  expect(nextDiscovery(platform, 'tide-lineup')).toBe('io-flex');
  expect(nextDiscovery(platform, 'io-flex')).toBe('io-heat');
});

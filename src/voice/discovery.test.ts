import { expect, it } from 'vitest';
import { expeditions, type Expedition } from '../features/pilot/expedition';
import { createTurnGuard, guideRequest, keepView } from './guideRequests';
import { discoveryHistory, nextDiscovery } from './discovery';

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
          ? ['kraken', 'titan', 'europa', 'io-transit', 'europa-eclipse', 'resonance', 'tide-lineup', 'io-flex', 'io-heat', 'io-plains', 'europa-flex', 'ganymede-flex', 'ganymede-grooves', 'callisto-basin']
          : ['io-transit', 'europa-eclipse', 'resonance', 'tide-lineup', 'io-flex', 'io-heat', 'europa-flex', 'ganymede-flex'];
    expect(new Set(route)).toEqual(new Set(expected));
  }
});

it.each(['ar', 'vr'] as const)('compares the two icy moons without revisiting either in %s', platform => {
  const history = discoveryHistory();
  const next = nextDiscovery(platform, 'europa-flex', 'europa');
  expect(next).toBe('ganymede-flex');
  expect(history.fresh(platform, next, 'europa-flex')).toBe(next);
  history.visit(next);
  expect(history.fresh(platform, next, 'europa-flex')).toBe(platform === 'vr' ? 'ganymede-grooves' : 'io-transit');
  expect(nextDiscovery(platform, 'ganymede-flex', 'ganymede')).toBe(platform === 'vr' ? 'ganymede-grooves' : 'io-transit');
});

it('starts with the selected icy moon in the room', () => {
  expect(nextDiscovery('ar', undefined, 'europa')).toBe('europa-flex');
  expect(nextDiscovery('ar', undefined, 'ganymede')).toBe('ganymede-flex');
});

it.each(['ar', 'vr'] as const)('connects tidal flexing to Juno measurements in %s', platform => {
  expect(nextDiscovery(platform, undefined, 'io')).toBe('io-flex');
  expect(nextDiscovery(platform, 'tide-lineup')).toBe('io-flex');
  expect(nextDiscovery(platform, 'io-flex')).toBe('io-heat');
});

it.each([
  'Stella, show me something I haven’t seen before.',
  'Could we see a place we have not visited yet?',
  'Take me somewhere I’ve never been.',
  'Show us something new!',
])('distinguishes requests for unvisited scenes from continuing the route: %s', message => {
  const request = guideRequest(message, true);
  expect(request).toBe('unseen');
  const turn = createTurnGuard();
  turn.begin(request);
  expect(turn.duplicate('go_back')).toBe(true);
  expect(turn.duplicate('explore_scene')).toBe(true);
});

it.each([
  'What haven’t we seen before?',
  'Don’t show me something new',
  'Never take me somewhere new',
  'Show me something I haven’t seen before and then go home',
  'Show me something new later',
])('keeps refusals and questions in place: %s', message => {
  expect(guideRequest(message, false)).toBeUndefined();
});

it('only skips confirmed visits, across modes, until a new page starts', () => {
  const history = discoveryHistory();
  history.visit('titan');
  expect(history.fresh('screen', 'titan', 'kraken')).toBe('europa');
  expect(history.fresh('vr', 'titan')).toBe('europa');
  expect(history.fresh('ar', 'titan')).toBe('io-transit');
  history.visit('io-transit');
  expect(history.fresh('ar', 'io-transit')).toBe('europa-eclipse');
  expect(discoveryHistory().fresh('screen', 'titan')).toBe('titan');
});

it.each(['screen','ar','vr'] as const)('wraps once and leaves the camera alone at exhaustion in %s', platform => {
  const history = discoveryHistory();
  for (const scene of expeditions) if (scene !== 'io-transit') history.visit(scene);
  expect(history.fresh(platform, 'io-heat')).toBe('io-transit');
  expect(history.fresh(platform, 'io-heat', 'io-transit')).toBeUndefined();
  history.visit('io-transit');
  expect(history.fresh(platform, 'io-heat')).toBeUndefined();
});

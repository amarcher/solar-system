import { expect, it } from 'vitest';
import { createTurnGuard, namedFlight } from './guideRequests';

it.each([
  ['Fly over Mercury', 'mercury'],
  ['Take us over the surface of Venus', 'venus'],
  ['Stella, can we fly through Valles Marineris?', 'mars'],
  ['Take me to Melas Chasma on Mars', 'mars'],
  ['Please fly through the clouds of Jupiter', 'jupiter'],
  ['Take us over Saturn’s cloud tops', 'saturn'],
  ["Fly through Uranus's clouds", 'uranus'],
  ['Fly into the clouds on Neptune', 'neptune'],
])('routes an explicit flight request from any focus: %s', (phrase, world) => {
  expect(namedFlight(phrase)).toBe(world);
});

it.each([
  'What would it be like to fly over Mars?',
  'Do not fly over Mercury',
  'Fly over the terrain',
  'Fly through the clouds',
  'Fly through the clouds of Venus',
  'Fly over Earth',
  'Take me to Jupiter',
  'Fly through Valles Marineris then go to Venus',
  'What is new on Mars?',
])('does not infer a new flight destination from “%s”', (phrase) => {
  expect(namedFlight(phrase)).toBeUndefined();
});

it('blocks duplicate agent navigation until the next turn', () => {
  const guard = createTurnGuard();
  guard.begin('planet-flight');
  for (const name of ['go_back', 'explore_scene', 'navigate_to_planet', 'switch_view_mode'])
    expect(guard.duplicate(name)).toBe(true);
  guard.begin();
  expect(guard.duplicate('go_back')).toBe(false);
});

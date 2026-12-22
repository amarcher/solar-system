import { riseLabel } from './flightEntry';
import type { Expedition } from './expedition';

export const flightTitles = {
  'mercury-flight': 'Fly over Mercury',
  'venus-flight': 'Fly over Venus',
  'uranus-flight': 'Fly through Uranus’s clouds',
  'neptune-flight': 'Fly through Neptune’s clouds',
};

// Gallery order also drives long-press previews and Stella’s numbered replies.
// Keep every image choice here, including studies outside the flight canvas.
const studyTitles = {
  'mercury-dawn': 'Double sunrise',
  prokofiev: 'Ice on Mercury',
  'venus-descent': 'Descent to Venus',
  'earth-year': 'A year on Earth',
  'saturn-year': 'A year on Saturn',
  'uranus-year': 'A year on Uranus',
  'neptune-pass': 'Voyager 2 at Neptune',
  'europa-rise': riseLabel,
  'io-footprint': 'Io’s auroral footprint',
  pale: 'A Pale Blue Dot',
  odyssey: 'Gale Crater from orbit',
  'gale-sunset': 'Sunset on Mars',
  shackleton: 'Shackleton crater',
  'orion-flyby': 'Earthset',
  apollo11: 'Apollo 11',
  ocean: 'Under the ice',
  plumes: 'Enceladus plumes',
};
export type Shortcut =
  | keyof typeof studyTitles
  | keyof typeof flightTitles
  | 'earth-night'
  | 'earth-day'
  | Expedition
  | 'survey'
  | 'phases'
  | 'curiosity'
  | 'perseverance'
  | 'terra';
export const nearby: Record<string, Shortcut[]> = {
  mercury: ['mercury-flight', 'mercury-dawn', 'prokofiev'],
  venus: ['venus-flight', 'venus-descent'],
  uranus: ['uranus-flight', 'uranus-year'],
  neptune: ['neptune-flight', 'neptune-pass'],
  mars: ['curiosity', 'perseverance', 'odyssey', 'gale-sunset'],
  titan: ['kraken', 'titan', 'survey'],
  saturn: ['kraken', 'titan', 'survey', 'saturn-year', 'plumes'],
  jupiter: ['resonance', 'tide-lineup', 'io-flex', 'europa', 'io-footprint', 'europa-rise'],
  europa: ['europa', 'europa-flex', 'io-transit', 'europa-eclipse', 'resonance', 'ocean', 'europa-rise'],
  io: ['io-plains', 'io-heat', 'io-flex', 'resonance', 'io-transit'],
  ganymede: ['ganymede-grooves', 'ganymede-flex', 'resonance'],
  callisto: ['callisto-basin', 'resonance'],
  enceladus: ['plumes', 'ocean'],
  moon: ['phases', 'eclipse', 'apollo11', 'shackleton', 'orion-flyby'],
  earth: ['earth-night', 'earth-day', 'phases', 'eclipse', 'terra', 'pale', 'earth-year'],
};

export const titles: Record<Shortcut, string> = {
  ...flightTitles,
  ...studyTitles,
  'earth-night': 'Night',
  'earth-day': 'Day',
  'io-plains': 'Volcanic plains',
  'ganymede-grooves': 'Grooved ice',
  'callisto-basin': 'Impact basin',
  terra: 'Terra · 2000–2026',
  perseverance: 'Perseverance’s panorama',
  curiosity: 'Curiosity’s panorama',
  kraken: 'Kraken Mare',
  survey: 'Coastal flight',
  titan: 'Titan’s dunes',
  europa: 'Europa’s ice',
  'europa-eclipse': 'Eclipse on Europa',
  'io-transit': 'Io crosses Jupiter',
  'io-heat': 'Io’s volcanoes',
  'io-flex': 'Io’s tides',
  'europa-flex': 'Europa’s tides',
  'ganymede-flex': 'Ganymede’s tides',
  'tide-lineup': 'Compare tides',
  resonance: 'Moon resonance',
  phases: 'Moon phases',
  eclipse: 'Eclipse at Tycho',
};

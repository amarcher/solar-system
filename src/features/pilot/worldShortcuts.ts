import type { Expedition } from './expedition';

export const flightTitles = {
  'mercury-flight': 'Fly over Mercury',
  'venus-flight': 'Fly over Venus',
  'uranus-flight': 'Fly through Uranus’s clouds',
  'neptune-flight': 'Fly through Neptune’s clouds',
};

export type Shortcut = keyof typeof flightTitles | 'earth-night' | 'earth-day' | Expedition | 'survey' | 'phases' | 'curiosity' | 'perseverance' | 'terra';
export const nearby: Record<string, Shortcut[]> = {
  mercury: ['mercury-flight'],
  venus: ['venus-flight'],
  uranus: ['uranus-flight'],
  neptune: ['neptune-flight'],
  mars: ['curiosity','perseverance'],
  titan: ['kraken', 'titan', 'survey'],
  saturn: ['kraken', 'titan', 'survey'],
  jupiter: ['resonance', 'tide-lineup', 'io-flex', 'europa'],
  europa: ['europa', 'europa-flex', 'io-transit', 'europa-eclipse', 'resonance'],
  io: ['io-plains', 'io-heat', 'io-flex', 'resonance', 'io-transit'],
  ganymede: ['ganymede-grooves', 'ganymede-flex', 'resonance'],
  callisto: ['callisto-basin', 'resonance'],
  moon: ['phases', 'eclipse'],
  earth: ['earth-night', 'earth-day', 'phases', 'eclipse', 'terra'],
};

export const titles: Record<Shortcut, string> = {
  ...flightTitles,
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

import type { Flyover } from './expedition';

export type MoonEntry = 'europa' | Flyover;
export type FlightEntry = 'tide-lineup' | 'eclipse' | 'resonance' | 'europa-rise' | MoonEntry;

// Keep the HTML bootstrap in index.html in sync for cold shared links.
export function flightEntry(id?: string | null, rise?: string | null): FlightEntry | undefined {
  switch (id) {
    case 'resonance':
      return rise === 'europa' ? 'europa-rise' : 'resonance';
    case 'europa-rise':
    case 'tide-lineup':
    case 'eclipse':
    case 'europa':
    case 'io-plains':
    case 'ganymede-grooves':
    case 'callisto-basin':
      return id;
  }
}

export const riseLink = '/?scene=resonance&rise=europa';
export const riseLabel = 'Rise from Europa';
export const riseRequest = (text: string) =>
  /^(?:stella,? )?(?:(?:can|could|would) (?:we|you) |let['’]s |please )?(?:rise|lift off|launch|fly up|pull back) from (?:the (?:ice|surface) (?:of|on) )?europa(?: to (?:orbit|the resonant moons))?[.!?]?$/i.test(
    text.trim(),
  );

import type { Flyover } from './expedition';

export type MoonEntry = 'europa' | Flyover;
export type FlightEntry = 'tide-lineup' | 'eclipse' | MoonEntry;

// Keep the HTML bootstrap in index.html in sync for cold shared links.
export function flightEntry(id?: string | null): FlightEntry | undefined {
  switch (id) {
    case 'tide-lineup':
    case 'eclipse':
    case 'europa':
    case 'io-plains':
    case 'ganymede-grooves':
    case 'callisto-basin':
      return id;
  }
}

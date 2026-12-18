import { Body, Illumination, MoonPhase, SearchMoonPhase } from 'astronomy-engine';

export const DAY = 86_400_000;
const names = ['New Moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous',
  'Full Moon', 'Waning gibbous', 'Last quarter', 'Waning crescent', 'New Moon'];

export function phaseAt(time: number) {
  const date = new Date(time);
  // Longitude identifies the phase. Illumination accounts for
  // the Moon's latitude, so a new Moon can have a sliver of light.
  const degrees = MoonPhase(date);
  const quarter = Math.round(degrees / 90);
  const name = names[Math.abs(degrees - quarter * 90) < 1 ? 2 * quarter : 2 * Math.floor(degrees / 90) + 1];
  const fraction = Illumination(Body.Moon, date).phase_fraction;
  return { name, angle: degrees * Math.PI / 180, fraction };
}

export function cycleAt(time: number) {
  const start = SearchMoonPhase(0, new Date(time), -32)!.date.getTime();
  const from = new Date(start + DAY);
  const [first, full, last, end] = [90, 180, 270, 0].map(angle => SearchMoonPhase(angle, from, 32)!.date.getTime());
  return { start, first, full, last, end };
}

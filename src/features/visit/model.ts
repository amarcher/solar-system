import { getMoonsByPlanet } from '../../data/moons';

export interface Visit {
  pilot?: import('../pilot/model').Pilot;
  view: 'orbit' | 'sky' | 'follow' | 'surface';
  moonId?: string;
  sunlight: boolean;
  atEarthDistance: boolean;
  paused: boolean;
}

export function readVisit(search: string): Visit | null {
  const params = new URLSearchParams(search);
  const view = params.get('explore');
  if (view !== 'orbit' && view !== 'sky' && view !== 'follow' && view !== 'surface') return null;
  const atEarthDistance = params.get('distance') === '1au';
  return {
    view,
    moonId: params.get('moon') || undefined,
    atEarthDistance,
    sunlight: atEarthDistance || params.get('light') === '1',
    paused: false,
  };
}

export function writeVisit(url: URL, visit: Visit | null) {
  if (visit) url.searchParams.set('explore', visit.view);
  else url.searchParams.delete('explore');
  if (visit?.moonId) url.searchParams.set('moon', visit.moonId);
  else url.searchParams.delete('moon');
  if (visit?.sunlight) url.searchParams.set('light', '1');
  else url.searchParams.delete('light');
  if (visit?.atEarthDistance) url.searchParams.set('distance', '1au');
  else url.searchParams.delete('distance');
}

export function lighting(distance: number, visit: Visit) {
  const au = visit.atEarthDistance ? 1 : distance;
  return { au, flux: 1 / (au * au) };
}

// Never resolve a moon from a different planet, even for a hand-edited link.
export function planetVisit(planetId: string, visit: Visit): Visit {
  const moons = getMoonsByPlanet(planetId);
  const target = moons.find((m) => m.id === visit.moonId);
  const needsTarget = visit.view === 'follow' || visit.view === 'surface';
  if (target || (!visit.moonId && !needsTarget)) return visit;
  if (needsTarget && !visit.moonId && moons.length) return { ...visit, moonId: moons[0].id };
  return { ...visit, view: needsTarget ? 'orbit' : visit.view, moonId: undefined };
}

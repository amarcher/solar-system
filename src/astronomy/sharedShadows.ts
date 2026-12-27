import { getHorizontalPosition } from './AstronomyService';
import { halfPass } from './skyShadow';
import { twinShadowView } from './twinShadows';
import { DEFAULT_OBSERVER, type ObserverLocation } from './types';

// Share a UTC observing window only. Never serialize the sender's location,
// current route, journal, camera pose or browser query string.
export function shadowPath(center: Date) {
  return '/?sky=twins&at=' + center.toISOString().slice(0, 16) + 'Z';
}

export function readShadowTime(pathname: string, search: string) {
  if (pathname !== '/') return;
  const params = new URLSearchParams(search);
  if (params.get('sky') !== 'twins' || params.getAll('sky').length !== 1 || params.getAll('at').length !== 1)
    return;
  for (const key of params.keys()) {
    if (!['sky', 'at', 'fbclid', 'gclid'].includes(key) && !key.startsWith('utm_')) return;
  }
  const stamp = params.get('at')!;
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/.test(stamp)) return;
  const center = new Date(stamp);
  if (Number.isFinite(+center) && center.toISOString().slice(0, 16) + 'Z' === stamp) return center;
}

// Choose a common Earth view from the event time alone. Prefer Greenwich
// when the pair is clear there, otherwise try a fixed geographic grid.
export function sharedShadowSite(center: Date) {
  const fits = (site: ObserverLocation) => {
    if (!twinShadowView(center, site)) return false;
    return [-halfPass, halfPass].every((offset) => {
      const at = new Date(+center + offset);
      return (
        getHorizontalPosition('jupiter', at, site).altitude > 10 &&
        getHorizontalPosition('sun', at, site).altitude < -6
      );
    });
  };
  if (fits(DEFAULT_OBSERVER)) return DEFAULT_OBSERVER;
  for (const latitude of [0, 30, -30, 60, -60]) {
    for (let longitude = -180; longitude < 180; longitude += 15) {
      const site = { latitude, longitude, elevation: 0 };
      if (fits(site)) return site;
    }
  }
}

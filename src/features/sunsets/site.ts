import type { ObserverLocation } from '../../astronomy/types';

export type Sample = number | 'Polar day' | 'Polar night' | 'Sunrise only';

export async function sunsetSamples(site: ObserverLocation, year: number) {
  const A = await import('astronomy-engine');
  const observer = new A.Observer(site.latitude, site.longitude, 0);
  const samples: Sample[] = [];
  for (let i = 0; i <= 12; i++) {
    // Local mean solar midnight, independent of the visitor's civil time zone.
    const start = Date.UTC(year - 1, 11 + i, 21) - Math.round(site.longitude * 240000);
    const event = (direction: number) => {
      const t = A.SearchRiseSet(A.Body.Sun, observer, direction, new Date(start), 1);
      return t && t.date.getTime() < start + 86400000 ? t : null;
    };
    const set = event(-1);
    const t = set ?? new A.AstroTime(new Date(start + 43200000));
    const eq = A.Equator(A.Body.Sun, t, observer, true, true);
    const sky = A.Horizon(t, observer, eq.ra, eq.dec);
    samples.push(
      set ? sky.azimuth : event(1) ? 'Sunrise only' : sky.altitude > -0.833 ? 'Polar day' : 'Polar night',
    );
  }
  return samples;
}

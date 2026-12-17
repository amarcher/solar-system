import { getHorizontalPosition, loadedEngine } from './AstronomyService';
import type { ObserverLocation } from './types';

const minute = 60_000;
export const halfPass = 50 * minute;
export const shadowRate = 600;

// Closest approach of the shadow axis to Jupiter's center, in Jupiter
// equatorial radii. Use the same emission time as the telescope.
export function ioShadowDistance(date: Date, observer: ObserverLocation) {
  const A = loadedEngine();
  const site = new A.Observer(observer.latitude, observer.longitude, observer.elevation);
  const { dist } = A.Equator(A.Body.Jupiter, date, site, false, true);
  const at = A.MakeTime(date).AddDays(-dist / A.C_AUDAY);
  const j = A.HelioVector(A.Body.Jupiter, at);
  const m = A.JupiterMoons(at).io;
  const towardSun = -(j.x * m.x + j.y * m.y + j.z * m.z) / j.Length();
  if (towardSun <= 0) return Infinity;
  return (
    (Math.sqrt(Math.max(0, m.x * m.x + m.y * m.y + m.z * m.z - towardSun * towardSun)) * A.KM_PER_AU) /
    A.JUPITER_EQUATORIAL_RADIUS_KM
  );
}

// Look for a good observing window, not ingress or egress predictions.
// Discard low, daylight and grazing passes. Sampling every half hour is
// sufficient to bracket the minimum of a central Io passage.
export function nextIoShadow(start: Date, observer: ObserverLocation) {
  const step = 30 * minute;
  const last = +start + 30 * 86_400_000;
  const distance = (time: number) => ioShadowDistance(new Date(time), observer);
  const viewable = (time: number) => {
    const date = new Date(time);
    return (
      getHorizontalPosition('jupiter', date, observer).altitude > 10 &&
      getHorizontalPosition('sun', date, observer).altitude < -6
    );
  };
  let before = Infinity;
  let current = distance(+start);
  for (let t = +start; t <= last; t += step) {
    const next = distance(t + step);
    if (current < 0.85 && current <= before && current < next && viewable(t)) {
      let a = t - step,
        b = t + step;
      for (let i = 0; i < 12; i++) {
        const d = (b - a) / 3;
        if (distance(a + d) < distance(b - d)) b -= d;
        else a += d;
      }
      const center = Math.round((a + b) / 2000) * 1000;
      if (
        center - halfPass >= +start &&
        center <= last &&
        distance(center) < 0.75 &&
        viewable(center - halfPass) &&
        viewable(center) &&
        viewable(center + halfPass)
      )
        return new Date(center);
    }
    before = current;
    current = next;
  }
  return null;
}

// Find a full passage through the umbra with the Moon clear of the
// skyline throughout. Screening the endpoints alone fails near the poles.
export function nextLunarPass(start: Date, observer: ObserverLocation) {
  const A = loadedEngine();
  let event = A.SearchLunarEclipse(start);
  const limit = +start + 12 * 365.25 * 86400000;
  while (+event.peak.date < limit) {
    if (event.kind === A.EclipseKind.Total) {
      const center = event.peak.date;
      const half = Math.round((event.sd_partial + 10) * minute);
      let visible = +center - half >= +start;
      for (let i = -8; visible && i <= 8; i++) {
        const date = new Date(+center + (half * i) / 8);
        visible = getHorizontalPosition('moon', date, observer).altitude > 6;
      }
      if (visible) return { center, half };
    }
    event = A.NextLunarEclipse(event.peak);
  }
  return null;
}

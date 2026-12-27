import { Vector3 } from 'three';
import { getHorizontalPosition, loadedEngine } from './AstronomyService';
import { halfPass } from './skyShadow';
import { polarRatio, telescopeFrame } from './telescope';
import type { ObserverLocation } from './types';

const minute = 60000;
const day = 1440 * minute;
const period = 1.769 * day;

// Score the actual cloud hits in the telescope's light-time corrected frame.
// Stretch the polar axis to intersect the sunlight with an oblate Jupiter.
export function twinShadowView(date: Date, observer: ObserverLocation) {
  const { altitude, azimuth } = getHorizontalPosition('jupiter', date, observer);
  if (altitude <= 10 || getHorizontalPosition('sun', date, observer).altitude >= -6) return;
  const alt = (altitude * Math.PI) / 180,
    az = (azimuth * Math.PI) / 180;
  const line = new Vector3(Math.cos(alt) * Math.sin(az), Math.sin(alt), -Math.cos(alt) * Math.cos(az));
  const { offsets, pole, sunlight, moonRadii } = telescopeFrame('jupiter', date, observer, line);
  if (!sunlight) return;
  const stretch = (v: Vector3) => v.clone().addScaledVector(pole, v.dot(pole) * (1 / polarRatio - 1));
  const sun = stretch(sunlight);
  const spots: Vector3[] = [];
  let score = 1;
  for (const moon of offsets.slice(0, 2)) {
    const m = stretch(moon);
    const depth = m.dot(sun) / sun.lengthSq();
    const chord = 1 - m.addScaledVector(sun, -depth).lengthSq();
    if (depth <= 0 || chord <= 0) return;
    const spot = moon.clone().addScaledVector(sunlight, Math.sqrt(chord / sun.lengthSq()) - depth);
    const facing = -stretch(stretch(spot)).normalize().dot(line);
    if (facing < 0.35) return;
    // A foreground satellite can conceal a shadow from Earth.
    for (const [i, body] of offsets.entries()) {
      const delta = body.clone().sub(spot);
      if (delta.dot(line) < 0 && delta.cross(line).length() < moonRadii[i] + 0.04) return;
    }
    spots.push(spot);
    score = Math.min(score, facing);
  }
  const delta = spots[0].sub(spots[1]);
  const right = new Vector3(-line.z, 0, line.x).normalize();
  const x = delta.dot(right),
    y = delta.dot(right.cross(line));
  const gap = Math.hypot(x, y);
  if (gap < 0.1) return;
  const direction =
    Math.abs(x) > Math.abs(y) ? (x > 0 ? 'to the right of' : 'to the left of') : y > 0 ? 'above' : 'below';
  return { score: Math.min(score, gap * 3), direction };
}

function twinShadowScore(date: Date, observer: ObserverLocation) {
  return twinShadowView(date, observer)?.score ?? 0;
}

// Step from one sunward Io passage to the next. The approximate circular
// phase and 43 min light time only narrow the search, never date a hit.
export function nextTwinShadows(start: Date, observer: ObserverLocation) {
  const A = loadedEngine();
  const limit = +start + 730 * day;
  let guess = +start;
  while (guess < limit + period) {
    const time = new Date(guess);
    const j = A.HelioVector(A.Body.Jupiter, time);
    const { io } = A.JupiterMoons(time);
    const r = Math.hypot(io.x, io.y, io.z);
    const v = Math.hypot(io.vx, io.vy, io.vz);
    const phase = Math.atan2(
      -(io.vx * j.x + io.vy * j.y + io.vz * j.z) / v,
      -(io.x * j.x + io.y * j.y + io.z * j.z) / r,
    );
    const pass = guess + (period * phase) / (2 * Math.PI);
    guess = pass + period;
    const { europa } = A.JupiterMoons(new Date(pass));
    const dot = -(europa.x * j.x + europa.y * j.y + europa.z * j.z);
    // Allow over three hours of Europa motion either side of the alignment.
    if (dot < 0.97 * j.Length() * Math.hypot(europa.x, europa.y, europa.z)) continue;
    const center = Math.round(pass / minute + 43) * minute;
    // Reject whole passages well below the horizon or in daylight before
    // computing the telescope frame at individual ten-minute samples.
    const near = new Date(center);
    if (
      getHorizontalPosition('jupiter', near, observer).altitude < -7 ||
      getHorizontalPosition('sun', near, observer).altitude > 11
    )
      continue;
    let best = 0,
      when = 0;
    for (let t = center - 60 * minute; t <= center + 60 * minute; t += 10 * minute) {
      if (t - halfPass < +start || t + halfPass > limit) continue;
      const score = twinShadowScore(new Date(t), observer);
      if (score <= best) continue;
      if (
        ![-halfPass, halfPass].every((delta) => {
          const at = new Date(t + delta);
          return (
            getHorizontalPosition('jupiter', at, observer).altitude > 10 &&
            getHorizontalPosition('sun', at, observer).altitude < -6
          );
        })
      )
        continue;
      if (![-10, 10].every((n) => twinShadowScore(new Date(t + n * minute), observer) > 0)) continue;
      best = score;
      when = t;
    }
    if (best) return new Date(when);
  }
  return null;
}

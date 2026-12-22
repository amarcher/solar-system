import { MathUtils, Quaternion, Vector3 } from 'three';
import { galileanStates } from './galileanOrbit';
import { sun } from '../data/sun';
import { loadedEngine } from './AstronomyService';
import { referencePole } from './moonOrbitShape';
import type { Comparison } from './jovianMeetings';

export const trio = ['io', 'europa', 'ganymede'] as const;
export type Orbiter = (typeof trio)[number];
const local = new Quaternion().setFromUnitVectors(referencePole('jupiter'), new Vector3(0, 1, 0));
const equatorial = ({ x, y, z }: { x: number; y: number; z: number }) =>
  new Vector3(x, z, -y).applyQuaternion(local).multiplyScalar(loadedEngine().KM_PER_AU);

export function moonCenters(time: number) {
  const A = loadedEngine(),
    states = galileanStates(time),
    rotation = A.Rotation_EQJ_ECL();
  return trio.map((id) => equatorial(A.RotateState(rotation, states[id])));
}

// Geometric UTC positions, in km in Jupiter's equatorial frame. The projected
// limb of an oblate spheroid is an ellipse. Expand its axes by perspective
// and inset them by the Sun's projected radius to estimate the umbra.
export function eclipseAt(center: Vector3, solar: Vector3, radius: number) {
  const A = loadedEngine(),
    a = A.JUPITER_EQUATORIAL_RADIUS_KM,
    b = A.JUPITER_POLAR_RADIUS_KM;
  const distance = solar.length(),
    axis = solar.clone().divideScalar(distance);
  const depth = -center.dot(axis);
  if (depth <= 0) return { clearance: a, light: 1, edge: new Vector3(), offset: 2, blur: 0 };
  const projected = center.clone().addScaledVector(axis, depth);
  const north = new Vector3(0, 1, 0).projectOnPlane(axis).normalize();
  const y = north.dot(projected);
  const scale = depth / distance;
  const major = a * (1 + scale);
  const minor = Math.sqrt(b * b + (a * a - b * b) * axis.y * axis.y) * (1 + scale);
  const penumbra = (scale * sun.diameter) / 2;
  // Use the normal to the projected limb for a local shadow edge across
  // the moon. The display radius never participates in these calculations.
  const edge = projected
    .clone()
    .divideScalar(major ** 2)
    .addScaledVector(north, y * (1 / minor ** 2 - 1 / major ** 2));
  const norm = Math.sqrt(Math.max(0, projected.dot(edge)));
  const offset = norm === 0 ? -minor : ((norm - 1) * norm) / edge.length();
  const width = radius + penumbra;
  return {
    clearance: offset + penumbra,
    light: MathUtils.smoothstep(offset, -width, width),
    edge: edge.normalize(),
    offset: offset / radius,
    blur: penumbra / radius,
  };
}

function illumination(time: number) {
  const A = loadedEngine();
  const solar = equatorial(
    A.RotateVector(A.Rotation_EQJ_ECL(), A.HelioVector(A.Body.Jupiter, new Date(time))),
  ).negate();
  const centers = moonCenters(time);
  const radii = [A.IO_RADIUS_KM, A.EUROPA_RADIUS_KM, A.GANYMEDE_RADIUS_KM];
  const shadows = centers.map((p, i) => eclipseAt(p, solar, radii[i]));
  return { time, centers, shadows, direction: solar.normalize() };
}
let last: ReturnType<typeof illumination> | undefined;
export function jovianLight(time: number) {
  if (last?.time !== time) last = illumination(time);
  return last;
}

type Passage = { id: Orbiter; start: number; end: number };
const cache = new WeakMap<Comparison, Passage[]>();
export function shadowPassages(event: Comparison) {
  const known = cache.get(event);
  if (known) return known;
  const { opposition, alignment } = event;
  const found: Passage[] = [];
  const inside = (time: number, i: number) => jovianLight(time).shadows[i].clearance <= 0;
  const open = trio.map((_, i) => (inside(opposition, i) ? opposition : undefined));
  for (let t = opposition; t < alignment;) {
    const next = Math.min(alignment, t + 1800000);
    const sample = jovianLight(next);
    trio.forEach((id, i) => {
      const dark = sample.shadows[i].clearance <= 0;
      if (dark === (open[i] !== undefined)) return;
      let lo = t,
        hi = next;
      while (hi - lo > 1000) {
        const mid = Math.round((lo + hi) / 2);
        if (inside(mid, i) === dark) hi = mid;
        else lo = mid;
      }
      if (dark) open[i] = hi;
      else {
        found.push({ id, start: open[i]!, end: lo });
        open[i] = undefined;
      }
    });
    t = next;
  }
  open.forEach((start, i) => {
    if (start !== undefined) found.push({ id: trio[i], start, end: alignment });
  });
  found.sort((a, b) => a.start - b.start);
  cache.set(event, found);
  return found;
}
export const midpoint = (p: Passage) => Math.round((p.start + p.end) / 2);
export function nextShadow(event: Comparison, time: number, id?: Orbiter) {
  const matches = shadowPassages(event).filter((p) => !id || p.id === id);
  return matches.find((p) => midpoint(p) > time + 1) ?? matches[0];
}
export const moonName = (id: Orbiter) => id[0].toUpperCase() + id.slice(1);
export function inShadow(time: number) {
  const shadows = jovianLight(time).shadows;
  return trio
    .filter((_, i) => shadows[i].clearance <= 0)
    .map(moonName)
    .join(' and ');
}
export function shadowCommand(
  message: string,
  event: Comparison,
  time: number,
  seek: (fraction: number) => void,
) {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/[.?!]+$/, '')
    .replaceAll('’', "'");
  const reason =
    'Amber points toward the Sun. Blue traces where Jupiter blocks direct sunlight, projected on the equator. The short colored bars trace when each moon’s center is inside the estimated umbra. Enlarged bodies and faint fill light keep them visible.';
  if (
    /^(?:which moon is in (?:jupiter's )?shadow|why (?:is|did) (?:io|europa|ganymede|that moon) (?:dark|go dark))$/.test(
      text,
    )
  ) {
    const names = inShadow(time);
    return (
      (names ? names + ' in Jupiter’s shadow. ' : 'No moon center in this trio is in Jupiter’s umbra now. ') +
      reason
    );
  }
  if (
    /^(?:show(?: me| us)?|pause (?:at|on)) (?:the |a )?(?:double eclipse|two moons in (?:jupiter's )?shadow)$/.test(
      text,
    )
  ) {
    const passes = shadowPassages(event);
    for (const [i, first] of passes.entries()) {
      const second = passes[i + 1];
      if (!second || first.end <= second.start) continue;
      const at = Math.round((second.start + Math.min(first.end, second.end)) / 2);
      seek((at - event.opposition) / (event.alignment - event.opposition));
      return (
        'Paused with ' +
        inShadow(at) +
        ' in Jupiter’s shadow together at ' +
        new Date(at).toISOString() +
        '. ' +
        reason
      );
    }
    return 'No overlapping eclipses in this approach. Time unchanged.';
  }
  const match = text.match(
    /^(show(?: me| us)?|pause (?:at|on)|when is) (?:the )?(?:next )?(?:(io|europa|ganymede)(?:'s)? )?(?:eclipse|in jupiter's shadow|shadow passage)$/,
  );
  if (!match) return;
  const pass = nextShadow(event, time, match[2] as Orbiter | undefined);
  if (!pass) return 'No matching eclipse in this approach. Time unchanged.';
  const play = match[1] !== 'when is';
  if (!play && midpoint(pass) <= time) return 'No later matching eclipse in this approach. Clock unchanged.';
  const at = midpoint(pass);
  if (play) seek((at - event.opposition) / (event.alignment - event.opposition));
  return (
    (play ? 'Paused on ' : 'Clock unchanged. ') +
    inShadow(at) +
    ' in Jupiter’s shadow near ' +
    new Date(at).toISOString().slice(0, 16).replace('T', ' ') +
    ' UTC in this approach. ' +
    reason
  );
}

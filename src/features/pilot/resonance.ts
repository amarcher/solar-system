import { Quaternion, Vector3, MathUtils } from 'three';
import { solveElliptic } from '../../astronomy/keplerOrbit';
import type { MoonOrbitShape } from '../../astronomy/moonOrbitShape';

// One staged Laplace cycle. The offset keeps all three from lining up
// on the same side. Angles are mean longitudes in Jupiter's equator.
export const cycleSeconds = 32;
export const sweepDuration = cycleSeconds / 8;
export function conjunctionStrength(angle: number) {
  return 1 - MathUtils.smoothstep(angle, 0.03, 0.48);
}
export const sweepBrief =
  'Offer “play one lap” to count from here. Below each moon the bright rim tracks time through one orbit. A solid dot counts a completed orbit. Offer “How far has Europa gone?” during the count. Ask “how many laps so far?” or “replay this lap”. ' +
  'In the overview offer “compare Callisto” to add its mint arc to the count. Ask “How far has Callisto gone?” or “hide Callisto”. ' +
  'During a counted lap in the overview, each gold diamond between tracks records one neighboring conjunction. Select a gold mark to pause at that pair’s latest meeting. Ask “Show me the first Io and Europa alignment” or “How many alignments so far?” ' +
  'At a held conjunction ask “Why does this alignment matter?” to compare mutual pull with Jupiter’s tide. “Show their pull” highlights the aligned pair. ' +
  'The bright arcs trace equal intervals of model time behind each moon. Compare fractions of a lap, not lengths. ' +
  'Point at a bright arc to preview where all three moons were together. Select the arc to return them there. This preserves play or pause. Offer “go back half a trail”. ' +
  'On circular tracks Io sweeps half a lap, Europa a quarter and Ganymede an eighth. On ovals each moon speeds up near Jupiter. The arcs are guides, not material trails. ';
export const beats = {
  io: { turns: 4, peri: 0, offset: 0, color: '#ffb457', bulge: 0.19 },
  europa: { turns: 2, peri: Math.PI, offset: Math.PI, color: '#95ecff', bulge: 0.115 },
  ganymede: { turns: 1, peri: 0, offset: 0, color: '#d5c3ff', bulge: 0.045 },
};
export type ResonantMoon = keyof typeof beats;
export function resonant(id: string): id is ResonantMoon {
  return Object.hasOwn(beats, id);
}
export function laplace(id: ResonantMoon, seconds: number) {
  const beat = beats[id];
  return (Math.PI * 2 * beat.turns * seconds) / cycleSeconds + beat.offset;
}
export const displayEccentricity = (id: ResonantMoon) => (id === 'ganymede' ? 0.026 : 0.085);
// The display compresses distances radially, so longitude still recovers
// the correct Kepler time even when the pointer strays off the line.
export function meanAtLongitude(longitude: number, periapsis: number, e: number) {
  const v = longitude - periapsis;
  const E = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(v), e + Math.cos(v));
  return E - e * Math.sin(E);
}

// Keep the launch moon's longitude. The other two are staged by the 4:2:1 relation.
export function liftPhase(id: ResonantMoon, offset: Vector3, tilt = 0) {
  const beat = beats[id];
  const local = offset.clone().applyAxisAngle(new Vector3(0, 0, 1), -MathUtils.degToRad(tilt));
  const mean = meanAtLongitude(Math.atan2(-local.z, local.x), beat.peri, displayEccentricity(id)) + beat.peri - beat.offset;
  return (MathUtils.euclideanModulo(mean, 2 * Math.PI) * cycleSeconds) / (2 * Math.PI * beat.turns);
}

export function teachingOrbit(shape: MoonOrbitShape, id: ResonantMoon, tilt: number) {
  // Shared plane and magnified eccentricity for an explicitly illustrative
  // view. The dated Orrery retains its measured elements.
  return {
    ...shape,
    frame: new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), MathUtils.degToRad(tilt)),
    eccentricity: displayEccentricity(id),
    periapsis: beats[id].peri,
  };
}
// Use the staged Kepler distance, never the log-compressed scene distance.
// Tidal forcing varies as 1/r³. Map that freely to an exaggerated, constant-
// volume figure. No material response, dissipation or heat rate is simulated.
// https://www.open.edu/openlearn/mod/oucontent/view.php?id=2467&section=1.4
export function stretch(id: ResonantMoon, mean: number, eccentricity = displayEccentricity(id)) {
  const e = displayEccentricity(id);
  const ratio = 1 - eccentricity * Math.cos(solveElliptic(mean, eccentricity));
  const low = (1 + e) ** -3;
  const amount = (ratio ** -3 - low) / ((1 - e) ** -3 - low);
  const x = 1 + beats[id].bulge * (0.1 + 0.9 * amount);
  return { x, side: 1 / Math.sqrt(x), strength: ((1 - e) / ratio) ** 3 };
}

// JUP365 mean eccentricities (rounded by JPL), https://ssd.jpl.nasa.gov/sats/elem/
// Compare two ideal Kepler orbits at the same fraction of a lap. Each
// curve is normalized to its own periapsis, independent of the mesh scale.
export const meanEccentricity = { io: 0.004, europa: 0.009, ganymede: 0.001 };
export function relativeGradient(e: number, fraction: number) {
  const radius = 1 - e * Math.cos(solveElliptic(fraction * 2 * Math.PI, e));
  return ((1 - e) / radius) ** 3;
}
export function tideDrop(e: number) {
  return Number((100 * (1 - relativeGradient(e, 0.5))).toFixed(1)) + '%';
}

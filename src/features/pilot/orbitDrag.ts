import { Matrix4, Plane, Raycaster, Vector2, Vector3, type Camera, type Scene } from 'three';
import { beats, cycleSeconds, resonant, type ResonantMoon } from './resonance';
import type { Pilot } from './model';

// The display compresses distances radially, so longitude still recovers
// the correct Kepler time even when the pointer strays off the line.
export function meanAtLongitude(longitude: number, periapsis: number, e: number) {
  const v = longitude - periapsis;
  const E = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(v), e + Math.cos(v));
  return E - e * Math.sin(E);
}

export function orbitDrag(
  pilot: Pilot,
  id: string,
  scene: Scene,
  camera: Camera,
  el: HTMLCanvasElement,
  x: number,
  y: number,
) {
  const clock = pilot.alignmentClock;
  if (!clock || pilot.place.moon || !resonant(id)) return;
  const frame = scene.getObjectByName('resonance-plane-' + id);
  const orbit = frame?.userData.orbit;
  if (!frame || !orbit) return;
  const world = frame.matrixWorld;
  const ray = new Raycaster();
  const inverse = new Matrix4();
  const plane = new Plane(new Vector3(0, 1, 0));
  const point = new Vector3();
  const cursor = new Vector2();
  function read(px: number, py: number) {
    const box = el.getBoundingClientRect();
    cursor.set((2 * (px - box.left)) / box.width - 1, 1 - (2 * (py - box.top)) / box.height);
    ray.setFromCamera(cursor, camera);
    ray.ray.applyMatrix4(inverse.copy(world).invert());
    // At grazing angles or through Jupiter, longitude is ill-conditioned.
    const { radius, value } = orbit.current;
    if (
      Math.abs(ray.ray.direction.y) < 0.1 ||
      !ray.ray.intersectPlane(plane, point) ||
      point.length() < 0.3 * radius ||
      point.length() > 3 * radius
    )
      return;
    return meanAtLongitude(Math.atan2(-point.z, point.x), value.periapsis, value.eccentricity);
  }
  let previous = read(x, y);
  if (previous === undefined) return;
  const period = cycleSeconds / beats[id].turns;
  let time = clock.portraitTime;
  return {
    clock,
    move(px: number, py: number) {
      const angle = read(px, py);
      if (angle !== undefined && previous !== undefined) {
        const delta = angle - previous;
        time += (period * Math.atan2(Math.sin(delta), Math.cos(delta))) / (2 * Math.PI);
      }
      previous = angle;
      if (clock.counting) clock.scrubPortrait(time);
      else clock.scrub(time);
    },
  };
}

// Take the closest occurrence, so crossing zero never sends Europa or
// Ganymede backwards a lap.
export function phaseAt(id: ResonantMoon, time: number, longitude: number, e: number) {
  const { turns, peri, offset } = beats[id];
  const period = cycleSeconds / turns;
  const tau = Math.PI * 2;
  const mean = meanAtLongitude(longitude, peri, e) + peri - offset;
  const delta = mean - (tau * time) / period;
  return time + (period * Math.atan2(Math.sin(delta), Math.cos(delta))) / tau;
}

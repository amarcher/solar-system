import { type Mesh, Vector3 } from 'three';
import { advanceRotors, rotorMotion, type RotorMotion } from './rotors';
import { sampleScout, scoutDuration, scoutFlight } from './scout';
import { advanceWash, washState } from './washField';

export function seekRequest(q: string) {
  if (
    /^(?:show(?: me| us)?|go to|jump to|pause at|hold at) (?:the |its |dragonfly['’]s )?(?:highest point|top of the (?:flight|loop)|maximum altitude)$/.test(
      q,
    )
  )
    return scoutDuration / 2;
  if (/^(?:show(?: me| us)?|go to|jump to|rewind to) (?:the )?(?:lift[ -]?off|take[ -]?off)$/.test(q))
    return 3.5;
  if (/^(?:show(?: me| us)?|go to|jump to) (?:the )?(?:landing|final approach)$/.test(q)) return 23;
  const match =
    /^(?:jump to|go to|pause at|rewind to|skip to) (\d+(?:\.\d+)?) (?:s|seconds?)(?: into the flight)?$/.exec(
      q,
    );
  if (match) return Number(match[1]);
}

// Rebuild transient rotor and dust motion without undoing permanent sand marks.
// Only run on a deliberate seek. Keep the live sound source vectors intact.
export function seekScout(bearing: number, fixed: boolean, seconds: number, motion: RotorMotion) {
  const next = scoutFlight(bearing, fixed);
  const blades = rotorMotion();
  const wash = washState();
  const end = Math.max(0, Math.min(seconds, scoutDuration));
  for (let i = 1; i <= Math.ceil(end * 30); i++) {
    const time = Math.min(i / 30, end);
    const dt = time - next.seconds;
    sampleScout(next, time);
    advanceRotors(blades, true, dt, next.blur, Math.min(1, scoutDuration - time));
    advanceWash(wash, dt, blades.speed, next.height);
  }
  motion.speed = blades.speed;
  motion.angle = blades.angle;
  motion.thrust = blades.thrust;
  return { ...next, guide: true, wash };
}

// The ribbon expands in the vertex shader. Test its centerline instead,
// ignoring the separate vertical ruler and the stationary ends at the pad.
export function pathPicker(): Mesh['raycast'] {
  const a = new Vector3(),
    b = new Vector3(),
    point = new Vector3(),
    closest = new Vector3();
  return function (this: Mesh, { ray, near, far }, hits) {
    const positions = this.geometry.getAttribute('position');
    const stations = this.geometry.getAttribute('station');
    let best = 0.024 ** 2,
      distance = Infinity,
      time = -1;
    for (let i = 2; i < positions.count && stations.getY(i) >= 0; i += 2) {
      a.fromBufferAttribute(positions, i - 2).applyMatrix4(this.matrixWorld);
      b.fromBufferAttribute(positions, i).applyMatrix4(this.matrixWorld);
      const length = a.distanceTo(b);
      if (length < 1e-7) continue;
      const miss = ray.distanceSqToSegment(a, b, point, closest);
      const d = ray.origin.distanceTo(point);
      if (d < near || d > far || !d) continue;
      const score = miss / (d * d);
      if (score > best || (score === best && d >= distance)) continue;
      best = score;
      distance = d;
      time =
        stations.getY(i - 2) +
        (stations.getY(i) - stations.getY(i - 2)) * Math.min(1, a.distanceTo(closest) / length);
    }
    if (time >= 0)
      hits.push({
        object: this,
        distance,
        point: ray.at(distance, new Vector3()),
        index: Math.round(time * 1000),
      });
  };
}

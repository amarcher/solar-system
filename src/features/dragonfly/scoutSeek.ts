import { type Mesh, Vector3 } from 'three';
import { advanceRotors, type RotorMotion } from './rotors';
import { sampleScout, scoutDuration, scoutFlight, type ScoutFlight } from './scout';
import { advanceWash } from './washField';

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

// Blade angle and wash depend only on elapsed time and height above the
// sand. Both are independent of the chosen bearing. Cache whole 30 Hz
// steps lazily so a controller sweep never replays the entire flight per hit.
const checkpoints = [{ angle: 0, speed: 0, strength: 0, seconds: 0 }];
function restorePose(f: ScoutFlight, seconds: number, motion: RotorMotion) {
  const end = Math.max(0, Math.min(seconds, scoutDuration));
  const index = Math.floor(end * 30);
  let i = Math.min(index, checkpoints.length - 1);
  const start = checkpoints[i];
  motion.angle = start.angle;
  motion.speed = start.speed;
  const wash = { seconds: start.seconds, strength: start.strength };
  const step = (time: number, dt: number) => {
    sampleScout(f, time);
    advanceRotors(motion, true, dt, f.blur, Math.min(1, scoutDuration - time));
    advanceWash(wash, dt, motion.speed, f.height);
  };
  while (i < index) {
    step((i + 1) / 30, (i + 1) / 30 - i / 30);
    checkpoints.push({ angle: motion.angle, speed: motion.speed, ...wash });
    i++;
  }
  step(end, end - index / 30);
  f.wash = wash;
  f.guide = true;
  f.stopAtTop = false;
  return wash;
}

export function seekScout(bearing: number, fixed: boolean, seconds: number, motion: RotorMotion) {
  const next = scoutFlight(bearing, fixed);
  const wash = restorePose(next, seconds, motion);
  return { ...next, guide: true, wash };
}

// Update the same live pose the renderer reads during playback. Publish
// the final selection to React and Stella once, even if a ray left the line.
export function scoutDrag(publish: (flight: ScoutFlight) => void) {
  let owner: number | undefined;
  let selected: ScoutFlight | undefined;
  return {
    time: () => selected?.seconds,
    active: (flight: ScoutFlight) => selected === flight,
    start(pointer: number, flight: ScoutFlight) {
      if (!flight.guide || selected) return false;
      owner = pointer;
      selected = flight;
      return true;
    },
    move(pointer: number, flight: ScoutFlight | undefined, time: number | undefined, motion: RotorMotion) {
      if (
        !flight?.guide ||
        selected !== flight ||
        pointer !== owner ||
        time === undefined ||
        !Number.isFinite(time) ||
        Math.abs(time - flight.seconds) < 0.005
      )
        return;
      restorePose(flight, time, motion);
    },
    end(pointer?: number) {
      if (!selected || (pointer !== undefined && pointer !== owner)) return;
      const last = selected;
      selected = undefined;
      owner = undefined;
      publish(last);
    },
  };
}

// The ribbon expands in the vertex shader. Test its centerline instead,
// ignoring the separate vertical ruler and the stationary ends at the pad.
export function pathPicker(dragTime?: () => number | undefined): Mesh['raycast'] {
  const a = new Vector3(),
    b = new Vector3(),
    point = new Vector3(),
    closest = new Vector3();
  return function (this: Mesh, { ray, near, far }, hits) {
    const positions = this.geometry.getAttribute('position');
    const stations = this.geometry.getAttribute('station');
    const previous = dragTime?.();
    let best = Infinity,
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
      const angle = miss / (d * d);
      if (angle > 0.024 ** 2) continue;
      const candidate =
        stations.getY(i - 2) +
        (stations.getY(i) - stations.getY(i - 2)) * Math.min(1, a.distanceTo(closest) / length);
      // Launch and landing share the vertical stretch beside the pad.
      // Favor the held leg at a crossing, but allow a deliberate jump.
      const otherLeg = previous !== undefined && Math.abs(previous - candidate) > 4;
      const score = angle + (otherLeg ? 0.012 ** 2 : 0);
      if (score > best || (score === best && d >= distance)) continue;
      best = score;
      distance = d;
      time = candidate;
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

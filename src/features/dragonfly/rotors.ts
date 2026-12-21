import { Vector3, type BufferGeometry } from 'three';

// In local metres, from the four shaft centres of the printable model.
// Upper/lower handedness and rate are illustrative.
export const shafts = [-1, 1].flatMap((side) =>
  [true, false].map((front) => ({
    // One blade points outboard on both decks of each printed rotor.
    side,
    x: side * (front ? 1.245 : 1.22),
    z: front ? 0.49 : -1,
    top: front ? 1.12 : 1.1,
  })),
);

export function rotorMotion() {
  return { thrust: 0, angle: 0, speed: 0, sources: shafts.map(() => new Vector3()) };
}
export type RotorMotion = ReturnType<typeof rotorMotion>;

export function advanceRotors(motion: RotorMotion, run: boolean, dt: number, thrust = 0, target = 1) {
  motion.thrust = thrust;
  const step = Math.min(dt, 0.08);
  const goal = run ? target : 0;
  const speed = motion.speed + Math.max(-step / .86, Math.min(step / .86, goal - motion.speed));
  // Slow enough to read three blades independently, even at 30fps.
  motion.angle = (motion.angle + (speed + motion.speed) * 0.5 * 3.6 * step) % (2 * Math.PI);
  motion.speed = speed;
}

// The printable GLB joins the blades, hubs and fixed spars into one mesh.
// Find the disconnected, wide three-blade pieces by triangle connectivity.
// Updating the actual positions keeps pointer hits in sync in both renderers.
export function movingBlades(g: BufferGeometry) {
  const p = g.getAttribute('position'),
    n = g.getAttribute('normal'),
    f = g.getAttribute('_finish');
  if (!p || !n || !f || !g.index) return;
  const indices = g.index.array;
  const parent = new Int32Array(p.count).fill(-1);
  const root = (i: number) => {
    while (parent[i] !== -1) {
      i = parent[i];
    }
    return i;
  };
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      part = f.getZ(a);
    if (part < 7 || part > 10) continue;
    const r = root(a);
    for (const j of [i + 1, i + 2]) {
      const other = root(indices[j]);
      if (other !== r) parent[other] = r;
    }
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < p.count; i++) {
    if (f.getZ(i) < 7 || f.getZ(i) > 10) continue;
    const r = root(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r)!.push(i);
  }
  const blades = [...groups.values()]
    .filter((ids) => {
      let lo = Infinity,
        hi = -Infinity;
      for (const i of ids) {
        lo = Math.min(lo, p.getZ(i));
        hi = Math.max(hi, p.getZ(i));
      }
      return hi - lo > 1;
    })
    .map((ids) => {
      const { x, z, top, side } = shafts[f.getZ(ids[0]) - 7];
      const sign = p.getY(ids[0]) > 1 ? 1 : -1;
      const y = sign > 0 ? top : 0.865;
      // Fade the opaque core across the chord, keeping each blade at
      // full reach as the swept exposure takes over. Cache the nearest
      // of the three radial axes in the model's resting pose.
      const step = (2 * Math.PI) / 3;
      const vertices = ids.map((i) => {
        const dx = p.getX(i) - x, dz = p.getZ(i) - z;
        const axis = Math.round(Math.atan2(side * dz, side * dx) / step) * step;
        const c = Math.cos(axis), s = Math.sin(axis);
        const along = dx * c + dz * s;
        return { i, x: p.getX(i), y: p.getY(i), z: p.getZ(i), nx: n.getX(i), nz: n.getZ(i),
          chordX: dx - along * c, chordZ: dz - along * s };
      });
      return { x, y, z, sign, vertices };
    });
  if (blades.length !== 8) return;
  const ids = blades.flatMap((blade) => blade.vertices.map((v) => v.i));
  const start = Math.min(...ids),
    count = Math.max(...ids) - start + 1;
  let last = 0;
  let previousBlur = 0;
  return (angle: number, blur = 0) => {
    if ((angle === last && blur === previousBlur) || (blur === 1 && previousBlur === 1)) return;
    previousBlur = blur;
    last = angle;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (const blade of blades) {
      const { x, y, z, sign } = blade,
        sin = sign * s;
      for (const v of blade.vertices) {
        if (blur === 1) {
          // Degenerate triangles leave no depth or picking footprint.
          p.setXYZ(v.i, x, y, z);
          continue;
        }
        p.setY(v.i, v.y + blur * (y - v.y));
        if (angle === 0 && !blur) {
          p.setX(v.i, v.x);
          p.setZ(v.i, v.z);
          n.setX(v.i, v.nx);
          n.setZ(v.i, v.nz);
          continue;
        }
        const dx = v.x - x - blur * v.chordX,
          dz = v.z - z - blur * v.chordZ;
        p.setX(v.i, x + c * dx + sin * dz);
        p.setZ(v.i, z + c * dz - sin * dx);
        n.setX(v.i, c * v.nx + sin * v.nz);
        n.setZ(v.i, c * v.nz - sin * v.nx);
      }
    }
    for (const attribute of [p, n]) {
      if ('addUpdateRange' in attribute) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(start * 3, count * 3);
      }
      attribute.needsUpdate = true;
    }
  };
}

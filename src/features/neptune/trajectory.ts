import { Vector3 } from 'three';
export const epoch = Date.UTC(1989, 7, 22);
export const approach = 72 * 3600;
export const span = 7 * 86400;
export type ObjectId = 'sun' | 'triton' | 'proteus' | 'voyager';
const tracks = { sun: 0, triton: 169, proteus: 338, voyager: 507 };
const stride = 24;
// Neptune-relative geometric vectors in scene axes, km and km/s, UTC.
// Generated from Horizons by scripts/build-neptune.py. Use the spacecraft's
// denser pass near periapsis. The two intervals share the exact endpoints.
export function position(data: DataView, id: ObjectId, seconds: number, out = new Vector3()) {
  const t = Math.min(span, Math.max(0, seconds));
  const dense = id === 'voyager' && t >= approach && t <= approach + 43200;
  const step = dense ? 60 : 3600;
  const sample = (dense ? t - approach : t) / step;
  const i = Math.min(Math.floor(sample), dense ? 719 : 167);
  const u = sample - i,
    v = 1 - u;
  const base = stride * ((dense ? 676 : tracks[id]) + i);
  const a = (1 + 2 * u) * v * v,
    b = (1 + 2 * v) * u * u,
    c = step * u * v * v,
    d = -step * v * u * u;
  for (let axis = 0; axis < 3; axis++) {
    const p = base + 4 * axis;
    out.setComponent(
      axis,
      a * data.getFloat32(p, true) +
        b * data.getFloat32(p + stride, true) +
        c * data.getFloat32(p + 12, true) +
        d * data.getFloat32(p + stride + 12, true),
    );
  }
  return out;
}
export function closest(data: DataView, to: 'neptune' | 'triton') {
  const planet = new Vector3(),
    probe = new Vector3();
  const distance = (t: number) => {
    if (to === 'triton') position(data, 'triton', t, planet);
    return position(data, 'voyager', t, probe).distanceTo(planet);
  };
  let lo = approach,
    hi = approach + 43200;
  for (let i = 0; i < 36; i++) {
    const dt = (hi - lo) / 3;
    if (distance(lo + dt) < distance(hi - dt)) hi -= dt;
    else lo += dt;
  }
  const t = (lo + hi) / 2;
  return { seconds: t, date: new Date(epoch + t * 1000), distance: distance(t) };
}
export async function loadEncounter() {
  const r = await fetch('/data/neptune-1989.bin', { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw Error('Neptune encounter unavailable');
  const bytes = await r.arrayBuffer();
  if (bytes.byteLength !== 1397 * stride) throw Error('Invalid Neptune encounter track');
  return new DataView(bytes);
}

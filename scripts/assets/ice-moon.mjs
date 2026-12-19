// Rebuild with node scripts/assets/ice-moon.mjs. No imagery or telemetry.
// Local corotating Hill frame in metres and seconds. +x along the orbit,
// +z outward, +y normal to the ring. Saturn GM from JPL SAT441
// https://ssd.jpl.nasa.gov/sats/phys_par/ (km^3 s^-2). The two circular
// orbits use local synchronous initial conditions and identical packing.
import { writeFileSync } from 'node:fs';
const gm = 37931206.23;
const G = 6.6743e-11;
const density = 900;
let seed = 247;
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const distance = [83000, 215000];
const dt = 6;
const interval = 60;
const frames = 181;
const parts = [];
// Drop irregularly sized spheres into an isolated cloud, then settle under
// their own gravity before making two copies of the same initial rubble pile.
while (parts.length < 603) {
  const r = 16 + random() * 40;
  const x = (random() - 0.5) * 1450,
    y = (random() - 0.5) * 1450,
    z = (random() - 0.5) * 1450;
  if (
    x * x + y * y + z * z > 725 ** 2 ||
    parts.some((b) => (x - b.x) ** 2 + (y - b.y) ** 2 + (z - b.z) ** 2 < (r + b.r) ** 2)
  )
    continue;
  parts.push({ x, y, z, r, m: (4 * Math.PI * r ** 3 * density) / 3, u: 0, v: 0, w: 0 });
}
const count = parts.length;
const field = new Float64Array(count * 3);
const total = parts.reduce((m, p) => m + p.m, 0);

// Mutual gravity and frictionless, dissipative soft contacts. Split
// Coriolis rotations around a leapfrog kick to preserve speeds in a turn.
function step(p, n, settling = false) {
  const c = Math.cos(dt * n),
    s = Math.sin(dt * n);
  field.fill(0);
  for (let i = 0; i < count; i++) {
    const a = p[i];
    for (let j = i + 1; j < count; j++) {
      const b = p[j];
      const x = b.x - a.x,
        y = b.y - a.y,
        z = b.z - a.z;
      const d2 = x * x + y * y + z * z,
        d = Math.sqrt(d2);
      let f = G / (d2 * d);
      const overlap = a.r + b.r - d;
      if (overlap > 0) {
        const radial = ((b.u - a.u) * x + (b.v - a.v) * y + (b.w - a.w) * z) / d;
        f -= Math.max(0, 0.00035 * overlap - 0.009 * radial) / ((a.m + b.m) * d);
      }
      field[3 * i] += f * b.m * x;
      field[3 * i + 1] += f * b.m * y;
      field[3 * i + 2] += f * b.m * z;
      field[3 * j] -= f * a.m * x;
      field[3 * j + 1] -= f * a.m * y;
      field[3 * j + 2] -= f * a.m * z;
    }
  }
  for (let i = 0; i < count; i++) {
    const a = p[i];
    const u = a.u * c - a.w * s + field[3 * i] * dt;
    const w = a.w * c + a.u * s + (field[3 * i + 2] + 3 * n * n * a.z) * dt;
    a.u = c * u - s * w;
    a.w = c * w + s * u;
    a.v += (field[3 * i + 1] - n * n * a.y) * dt;
    if (settling) {
      a.u *= 0.995;
      a.v *= 0.995;
      a.w *= 0.995;
    }
    a.x += a.u * dt;
    a.y += a.v * dt;
    a.z += a.w * dt;
  }
}

for (let i = 0; i < 3900; i++) step(parts, 0, true);
for (const k of ['x', 'y', 'z']) {
  const center = parts.reduce((m, p) => m + p.m * p[k], 0) / total;
  for (const a of parts) a[k] -= center;
}
for (const p of parts) p.u = p.v = p.w = 0;
const radius = Math.max(...parts.map((p) => Math.hypot(p.x, p.y, p.z) + p.r));
console.log({ count, radius, mass: total, bulk: total / ((4 * Math.PI * radius ** 3) / 3) });
// Estimate illumination for the illustrated fixed side light. Project
// neighbours onto a disk perpendicular to the light, with a soft penumbra.
// The low byte stores direct light and the high byte stores sky visibility.
function lighting(a, p) {
  let sky = 0,
    beam = 1;
  for (const b of p) {
    if (b === a) continue;
    const x = b.x - a.x,
      y = b.y - a.y,
      z = b.z - a.z;
    const d2 = x * x + y * y + z * z;
    const depth = -0.8 * x + 0.48 * y + 0.36 * z;
    sky += (b.r * b.r) / d2;
    if (depth <= 0) continue;
    const r = Math.sqrt(Math.max(0, d2 - depth * depth));
    const width = a.r + 0.025 * depth;
    const edge = Math.min(1, Math.max(0, 0.5 + (0.5 * (r - b.r)) / width));
    beam *= 1 - (1 - edge * edge * (3 - 2 * edge)) * Math.min(1, (b.r * b.r) / (width * width));
  }
  return Math.round(255 * beam) + 256 * Math.round(255 * Math.exp(-sky * 0.23));
}
const light = [];
const tracks = [];
for (const km of distance) {
  const p = structuredClone(parts);
  const n = Math.sqrt(gm / km ** 3);
  for (let t = 0; t < frames; t++) {
    if (t % 30 === 0) {
      const spans = ['x', 'y', 'z'].map((k) =>
        Math.round(Math.max(...p.map((a) => a[k])) - Math.min(...p.map((a) => a[k]))),
      );
      console.log(km, t, spans);
    }
    for (const a of p) {
      tracks.push(a.x, a.y, a.z);
      light.push(lighting(a, p));
    }
    for (let i = 0; i < interval / dt; i++) step(p, n);
  }
}
const bytes = new Int16Array(4 + count + 4 * light.length);
const scale = 4; // samples per metre
bytes.set([count, frames, interval, scale]);
for (let i = 0; i < count; i++) bytes[4 + i] = Math.round(parts[i].r * 100);
for (let i = 0; i < tracks.length; i++) {
  const v = Math.round(tracks[i] * scale);
  if (!Number.isFinite(v) || Math.abs(v) > 32767) throw Error('Outside quantization range ' + v);
  bytes[4 + count + i + Math.floor(i / 3)] = v;
  if (i % 3 === 2) bytes[4 + count + i + Math.floor(i / 3) + 1] = light[Math.floor(i / 3)];
}
writeFileSync('public/models/ice-moon.bin', bytes);

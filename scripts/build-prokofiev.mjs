// node scripts/build-prokofiev.mjs [local HDEM_75N_250M.IMG]
// MESSENGER MLA GDR v2. See the accompanying .lbl for registration and units.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
const url =
  'https://pds-geosciences.wustl.edu/messenger/mess-e_v_h-mla-3_4-cdr_rdr-data-v2/messmla_2101/gdr/img/hdem_75n_250m.img';
const raw = process.argv[2] ? readFileSync(process.argv[2]) : Buffer.from(await (await fetch(url)).arrayBuffer());
if (
  createHash('sha256').update(raw).digest('hex') !==
  '314a1e3aaab5a201d1539fcb1920fc5788a92c49f6baa0dbc4098b670d985ad1'
)
  throw Error('Unexpected MLA product');
const source = new Int16Array(raw.buffer, raw.byteOffset, 5120 * 5120);
const rad = Math.PI / 180,
  lat = 85.77 * rad,
  lon = 62.92 * rad;
const n = 321,
  half = 160,
  step = 0.5,
  angles = 96;
function at(data, width, x, y) {
  const col = Math.floor(x),
    row = Math.floor(y),
    k = row * width + col;
  x -= col;
  y -= row;
  return (
    (1 - y) * ((1 - x) * data[k] + x * data[k + 1]) + y * ((1 - x) * data[k + width] + x * data[k + width + 1])
  );
}
// Local east and south in km. Map the tangent patch onto the reference
// sphere then project into MLA's north polar stereographic raster.
function terrain(east, south) {
  const up = Math.sqrt(2439.4 ** 2 - east * east - south * south);
  const radial = up * Math.cos(lat) + south * Math.sin(lat);
  const pole = up * Math.sin(lat) - south * Math.cos(lat);
  const scale = (2 * 2439.4) / (2439.4 + pole) / 0.25;
  const x = 2559.5 + scale * (radial * Math.sin(lon) + east * Math.cos(lon));
  const y = 2559.5 + scale * (radial * Math.cos(lon) - east * Math.sin(lon));
  return at(source, 5120, x, y) * 0.0005 + up - 2439.4;
}
// Sample 160 km past the visible bounds for low-angle occluders.
const size = 965,
  mid = 482;
const dem = Float32Array.from({ length: size * size }, (_, i) =>
  terrain(((i % size) - mid) * step, (Math.floor(i / size) - mid) * step),
);
const h = new Int16Array(n * n),
  shadow = new Uint8Array(n * n * angles),
  never = new Uint8Array(n * n).fill(255);
for (let i = 0; i < h.length; i++)
  h[i] = Math.round(1000 * dem[(mid + Math.floor(i / n) - half) * size + mid + (i % n) - half]);
for (let a = 0; a < angles; a++) {
  // Sun in the equatorial plane. At local noon it lies due south.
  const t = (a * 2 * Math.PI) / angles;
  const dx = -Math.sin(t),
    dz = Math.sin(lat) * Math.cos(t),
    slope = Math.cos(lat) * Math.cos(t);
  const rim = 0.0152; // use the widest apparent solar radius for a conservative mask
  for (let i = 0; i < h.length; i++) {
    const x = (i % n) - half + mid,
      y = Math.floor(i / n) - half + mid;
    const base = dem[y * size + x];
    let horizon = -1;
    for (let r = 1; r <= 320; r += r < 32 ? 1 : r < 100 ? 2 : 4) {
      const diff = at(dem, size, x + r * dx, y + r * dz) - base;
      horizon = Math.max(horizon, diff / (step * r));
      if (horizon >= slope + rim) break;
    }
    const exposure = Math.round(255 * Math.max(0, Math.min(1, 0.5 + (0.5 * (slope - horizon)) / rim)));
    shadow[a * n * n + i] = exposure;
    if (exposure) never[i] = 0;
  }
}
const payload = gzipSync(Buffer.concat([Buffer.from(h.buffer), never, shadow]), { level: 9 });
writeFileSync('public/terrain/prokofiev.bin', payload);
console.log({
  bytes: payload.length,
  center: h[half * n + half],
  low: Math.min(...h),
  high: Math.max(...h),
  dark: never.filter(Boolean).length,
});

// node scripts/build-shackleton.mjs [local LDEM_85S_40M.IMG]
// NASA LRO LOLA polar grid. See the accompanying PDS label for scale and registration.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
const url = 'https://imbrium.mit.edu/DATA/LOLA_GDR/POLAR/IMG/LDEM_85S_40M.IMG';
const raw = process.argv[2]
  ? readFileSync(process.argv[2])
  : Buffer.from(await (await fetch(url)).arrayBuffer());
if (
  createHash('sha256').update(raw).digest('hex') !==
  '1609e9b860748e0b9952a7239c51b37d3b2a799d35e9fc3c258526711cc1e51d'
)
  throw Error('Unexpected lunar DEM');
const n = 321,
  half = 160,
  step = 0.2,
  angles = 96;
const source = new Int16Array(raw.buffer, raw.byteOffset, 7584 * 7584);
function at(data, width, x, y) {
  const col = Math.floor(x),
    row = Math.floor(y),
    k = row * width + col;
  x -= col;
  y -= row;
  return (
    (1 - y) * ((1 - x) * data[k] + x * data[k + 1]) +
    y * ((1 - x) * data[k + width] + x * data[k + width + 1])
  );
}
// The origin is the south pole. Project tangent-plane coordinates back
// into the stereographic grid, including lunar curvature in the ray tests.
const radius = 1737.4,
  mid = 740,
  size = 2 * mid + 1;
const dem = Float32Array.from({ length: size * size }, (_, i) => {
  const x = ((i % size) - mid) * step,
    z = (Math.floor(i / size) - mid) * step;
  const up = Math.sqrt(radius ** 2 - x * x - z * z);
  const scale = (2 * radius) / (radius + up) / 0.04;
  const elevation = at(source, 7584, 3791.5 + x * scale, 3791.5 + z * scale) * 0.0005;
  return up * (1 + elevation / radius) - radius;
});
const h = new Int16Array(n * n),
  shadow = new Uint8Array(n * n * angles),
  dark = new Uint8Array(n * n).fill(255);
for (let i = 0; i < h.length; i++)
  h[i] = Math.round(1000 * dem[(mid + Math.floor(i / n) - half) * size + mid + (i % n) - half]);
// Hold the Sun 1.5 degrees above the polar horizon, then sample a complete
// circuit. Visibility uses a linear approximation across the solar disk.
const rad = Math.PI / 180;
for (let a = 0; a < angles; a++) {
  const t = (2 * Math.PI * a) / angles,
    dx = Math.sin(t),
    dz = -Math.cos(t);
  const top = Math.tan(1.77 * rad),
    bottom = Math.tan(1.23 * rad);
  for (let i = 0; i < h.length; i++) {
    const x = mid + (i % n) - half,
      y = mid + Math.floor(i / n) - half,
      base = dem[y * size + x];
    let horizon = -Infinity;
    for (let r = 1; r <= 570; r += r < 100 ? 1 : 2) {
      horizon = Math.max(horizon, (at(dem, size, x + r * dx, y + r * dz) - base) / (step * r));
      if (horizon >= top) break;
    }
    const exposure = Math.round(255 * Math.max(0, Math.min(1, (top - horizon) / (top - bottom))));
    shadow[a * n * n + i] = exposure;
    if (exposure) dark[i] = 0;
  }
}
const payload = gzipSync(Buffer.concat([Buffer.from(h.buffer), dark, shadow]), { level: 9 });
writeFileSync('public/terrain/shackleton.bin', payload);
console.log({
  bytes: payload.length,
  center: h[half * n + half],
  min: Math.min(...h),
  max: Math.max(...h),
  dark: dark.filter(Boolean).length,
});

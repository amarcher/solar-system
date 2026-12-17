// node scripts/tycho.mjs [local copy of the byte range below]
// SLDEM2015 V2, 512 pixels/degree, east-positive pixel centers, km relative
// to 1737.4 km. See public/terrain/README.md for label and attribution.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const url = 'https://imbrium.mit.edu/DATA/SLDEM2015/TILES/FLOAT_IMG/SLDEM2015_512_60S_30S_315_360_FLOAT.IMG';
const start = 509607936,
  end = 745537535;
async function download() {
  const response = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } });
  if (response.status !== 206) throw Error('Expected a partial SLDEM2015 response');
  return Buffer.from(await response.arrayBuffer());
}
const source = process.argv[2] ? readFileSync(process.argv[2]) : await download();
if (source.length !== end - start + 1) throw Error('Incomplete source');
const size = 1024,
  output = Buffer.alloc(size * size * 2);
// Gnomonic square, 128 m spacing at its center. Columns east, rows south.
const rad = Math.PI / 180,
  lat = -43.3 * rad,
  lon = 348.78;
const read = (x, y) => source.readFloatLE(4 * (y * 23040 + x) - start);
let min = Infinity,
  max = -Infinity;
for (let j = 0; j < size; j++)
  for (let i = 0; i < size; i++) {
    const e = ((i - 511.5) * 0.128) / 1737.4,
      n = ((511.5 - j) * 0.128) / 1737.4;
    const z = Math.cos(lat) - n * Math.sin(lat);
    const x = (lon + Math.atan2(e, z) / rad - 315) * 512 - 0.5;
    const y = (-30 - Math.atan2(Math.sin(lat) + n * Math.cos(lat), Math.hypot(e, z)) / rad) * 512 - 0.5;
    const a = Math.floor(x),
      b = Math.floor(y),
      u = x - a,
      v = y - b;
    const h = Math.round(
      1000 *
        ((1 - v) * ((1 - u) * read(a, b) + u * read(a + 1, b)) +
          v * ((1 - u) * read(a, b + 1) + u * read(a + 1, b + 1))),
    );
    if (!Number.isFinite(h) || h < -6111 || h > 2426) throw Error('Invalid elevation');
    min = Math.min(min, h);
    max = Math.max(max, h);
    output.writeInt16LE(h, 2 * (j * size + i));
  }
console.log(min, max, createHash('sha256').update(output).digest('hex'));
writeFileSync('public/terrain/tycho.bin', output);

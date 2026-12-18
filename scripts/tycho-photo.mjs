// Node 22+ and cwebp. Supply the raw byte range as argv[2] to reuse a download.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
const url =
  'https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/EXTRAS/BROWSE/NAC_DTM/TYCHOPK/NAC_DTM_TYCHOPK_MOSAIC_80CM.TIF';
const source = process.argv[2] ? readFileSync(process.argv[2]) : await download();
async function download() {
  const response = await fetch(url, { headers: { Range: 'bytes=1007325785-1518941064' } });
  if (response.status !== 206) throw Error('Expected partial TIFF');
  return Buffer.from(await response.arrayBuffer());
}
if (
  createHash('sha256').update(source).digest('hex') !==
  'fe74584a80f2bc30112b8e46c7b8831ad0ca53908c1cf385672fe82ca8a68a05'
)
  throw Error('Unexpected LROC strip. Verify the TIFF grid and strip offsets.');
const out = 'public/terrain/tycho-photo';
mkdirSync(out, { recursive: true });
function encode(name, x, y, width, height, scale = 1) {
  width /= scale;
  height /= scale;
  const header = Buffer.from(`P5\n${width} ${height}\n255\n`);
  const input = Buffer.alloc(header.length + width * height);
  header.copy(input);
  for (let row = 0; row < height; row++) {
    const start = (40 + y + row * scale) * 30599 + 12160 + x;
    if (scale === 1) source.copy(input, header.length + row * width, start, start + width);
    else
      for (let i = 0; i < width; i++) {
        let total = 0;
        for (let j = 0; j < scale; j++)
          for (let k = 0; k < scale; k++) total += source[start + i * scale + 30599 * j + k];
        input[header.length + row * width + i] = Math.round(total / (scale * scale));
      }
  }
  const result = spawnSync(
    'cwebp',
    ['-quiet', '-q', '88', '-m', '4', '-o', out + '/' + name + '.webp', '--', '-'],
    { input, stdio: ['pipe', 'inherit', 'inherit'] },
  );
  if (result.status !== 0) throw Error('cwebp encoding failed');
}
// An overview and 6 x 13 tiles at the source scale with 16 pixels of overlap on each edge.
encode('overview', 0, 0, 7680, 16640, 5);
for (let y = 0; y < 13; y++)
  for (let x = 0; x < 6; x++) {
    encode(x + '-' + y, 1280 * x - 16, 1280 * y - 16, 1312, 1312);
  }

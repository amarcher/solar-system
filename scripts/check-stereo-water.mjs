// Capture using TITAN_ONLY=1 SEA_FRAMES=/tmp/sea node scripts/check-headset.mjs
// then run node scripts/check-stereo-water.mjs /tmp/sea. For comparisons,
// use the same device, route and capture cadence (about 4 s for 120 frames).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const width = 1400,
  height = 700,
  frame = width * height;
const pixels = execFileSync(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-i',
    join(process.argv[2], '%d.jpg'),
    '-frames:v',
    '120',
    '-vf',
    'format=rgb24,extractplanes=g',
    '-pix_fmt',
    'gray',
    '-f',
    'rawvideo',
    '-',
  ],
  { maxBuffer: frame * 121 },
);
assert.equal(pixels.length, frame * 120);
for (const [label, left, right, top, bottom] of [
  ['glint', 152, 342, 330, 465],
  ['foreground', 32, 324, 415, 552],
]) {
  for (const offset of [0, width / 2]) {
    let n = 0,
      jumps = 0,
      change = 0,
      second = 0,
      detail = 0;
    for (let t = 2; t < 120; t++) {
      for (let y = top; y < bottom; y += 2) {
        for (let x = offset + left; x < offset + right; x += 2) {
          const i = t * frame + y * width + x;
          const delta = pixels[i] - pixels[i - frame];
          n++;
          change += Math.abs(delta);
          second += Math.abs(delta - (pixels[i - frame] - pixels[i - 2 * frame]));
          if (Math.abs(delta) > 28) jumps++;
          detail += Math.abs(pixels[i] - pixels[i + 4]);
        }
      }
    }
    console.log(offset ? 'right' : 'left', label, {
      delta: change / n,
      percentJumps: (100 * jumps) / n,
      second: second / n,
      detail: detail / n,
    });
    // Check both motion and retained texture so a static or blurred image cannot pass.
    assert.ok(change / n > 1 && detail / n > (label === 'glint' ? 4 : 2), 'missing waves or surface detail');
    assert.ok(second / n < 7.2 && jumps / n < (label === 'glint' ? 0.015 : 0.01), 'rapid reflection changes');
  }
}

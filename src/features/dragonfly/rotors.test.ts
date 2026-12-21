import { readFileSync } from 'node:fs';
import { type Mesh } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { rotorMotion, advanceRotors, movingBlades, shafts } from './rotors';

it('moves eight three-blade assemblies around their respective shafts and leaves the rest of the GLB fixed', async () => {
  const bytes = readFileSync('public/models/dragonfly.glb');
  const asset = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');
  const g = (asset.scene.children[0] as Mesh).geometry;
  const p = g.getAttribute('position'),
    n = g.getAttribute('normal'),
    f = g.getAttribute('_finish');
  const start = p.array.slice(),
    normals = n.array.slice();
  const rotate = movingBlades(g)!;
  rotate(Math.PI / 2);
  const moved = new Array(8).fill(0);
  let worst = 0;
  for (let i = 0; i < p.count; i++) {
    if (p.getX(i) === start[3 * i] && p.getZ(i) === start[3 * i + 2]) continue;
    const index = f.getZ(i) - 7;
    const hub = shafts[index];
    const upper = p.getY(i) > 1;
    const sign = upper ? 1 : -1;
    worst = Math.max(
      worst,
      Math.abs(p.getX(i) - hub.x - sign * (start[3 * i + 2] - hub.z)),
      Math.abs(p.getZ(i) - hub.z + sign * (start[3 * i] - hub.x)),
    );
    moved[2 * index + Number(upper)]++;
  }
  expect(worst).toBeLessThan(1e-6);
  expect(moved.every((n) => n > 400 && n < 510)).toBe(true);
  for (const blur of [0.5, 0.9]) {
    rotate(1.2, blur);
    const span = new Array(8).fill(0);
    for (let i = 0; i < p.count; i++) {
      if (p.getX(i) === start[3 * i] && p.getZ(i) === start[3 * i + 2]) continue;
      const index = f.getZ(i) - 7;
      const hub = shafts[index];
      const deck = 2 * index + Number(p.getY(i) > 1);
      span[deck] = Math.max(span[deck], Math.hypot(p.getX(i) - hub.x, p.getZ(i) - hub.z));
    }
    expect(span.every(r => r > 0.65 && r < 0.66)).toBe(true);
  }
  rotate(1.4, 1);
  const uploaded = ('version' in p ? p : p.data).version;
  rotate(1.6, 1);
  expect(('version' in p ? p : p.data).version).toBe(uploaded);
  rotate(0);
  expect(Buffer.compare(Buffer.from(start.buffer), Buffer.from(p.array.buffer))).toBe(0);
  expect(Buffer.compare(Buffer.from(normals.buffer), Buffer.from(n.array.buffer))).toBe(0);
});
it('ramps up and coasts to rest consistently across frame rates', () => {
  const angles = [30, 60, 90].map((hz) => {
    const m = rotorMotion();
    for (let i = 0; i < 2 * hz; i++) advanceRotors(m, true, 1 / hz);
    expect(m.speed).toBe(1);
    for (let i = 0; i < hz; i++) advanceRotors(m, false, 1 / hz);
    expect(m.speed).toBe(0);
    const angle = m.angle;
    advanceRotors(m, false, 2);
    expect(m.angle).toBe(angle);
    return angle;
  });
  expect(Math.max(...angles) - Math.min(...angles)).toBeLessThan(0.001);
});

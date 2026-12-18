import { expect, it } from 'vitest';
import { advanceFlight, launch, adjustHeight, duneApproach, landHere } from './flight';
import { neutral } from './model';
import { carveGullies, coastline, shore, width, length as coastLength } from './kraken';
import { titanFloor, swells } from './titan';

it('starts over liquid and clears both the wave envelope and the coast', () => {
  const cruise = launch('titan', true);
  const aim = { ...neutral(), cruise, mare: true };
  expect(shore(0, 0)).toBeLessThan(0);
  expect(cruise.height).toBeCloseTo(1.65);
  const highestWave = swells.reduce((sum, w) => sum + w.amplitude, 0);
  adjustHeight('titan', cruise, 0.01);
  let land = false,
    sea = false;
  for (let i = 0; i < 1400; i++) {
    if (i === 400) aim.yaw = -Math.PI / 2;
    advanceFlight('titan', aim, 0.05);
    const ground = titanFloor(cruise.east, cruise.south, true);
    land ||= ground > 1;
    sea ||= ground === 0;
    expect(cruise.height - Math.max(ground, highestWave)).toBeGreaterThan(1);
  }
  expect(land && sea).toBe(true);
});
it('uses Titan gravity for long-wave phase speeds', () => {
  for (const wave of swells) expect(wave.omega ** 2 / Math.hypot(wave.x, wave.z)).toBeCloseTo(1.35, 9);
});

it('keeps the entire default heading over open liquid, including the tile seam', () => {
  for (let j = 0; j <= coastLength; j++) {
    for (let x = -3; x <= 3; x++) expect(shore(x, -j)).toBeLessThan(-0.34);
  }
  expect(shore(13, 0)).toBe(shore(13 + width, -coastLength));
});
it('starts climbing before the bank crosses eye level', () => {
  const cruise = launch('titan', true);
  const aim = { ...neutral(), cruise, mare: true, yaw: -Math.PI / 2 };
  cruise.south = -36;
  adjustHeight('titan', cruise, 0.1);
  let peak = 0;
  for (let i = 0; i < 500; i++) {
    const before = cruise.height;
    advanceFlight('titan', aim, 0.033);
    expect(Math.abs(cruise.height - before)).toBeLessThan(0.19);
    expect(cruise.height - shore(cruise.east + 2, cruise.south)).toBeGreaterThan(0);
    peak = Math.max(peak, shore(cruise.east, cruise.south));
  }
  expect(peak).toBeGreaterThan(10);
});

it.each([15, 30, 60])('skims the channel then lifts over the exposed headland at %i fps', (fps) => {
  const cruise = launch('titan', true);
  cruise.south = -1062;
  cruise.height = 3.8;
  cruise.speed = 1;
  adjustHeight('titan', cruise, 0.01);
  const aim = { ...neutral(), cruise, mare: true, yaw: -Math.PI / 2 };
  let lowest = Infinity;
  let crest = Infinity;
  for (let i = 0; i < 14 * fps; i++) {
    const before = cruise.height;
    advanceFlight('titan', aim, 1 / fps);
    const { east, south, height } = cruise;
    expect(Math.abs(height - before) * fps).toBeLessThan(5.51);
    if (east < 22) lowest = Math.min(lowest, height);
    const ground = shore(east, south);
    if (ground > 22) crest = Math.min(crest, height - ground);
  }
  expect(lowest).toBeGreaterThan(1.5);
  expect(lowest).toBeLessThan(1.7);
  expect(Number.isFinite(crest)).toBe(true);
  expect(crest).toBeGreaterThan(2.4);
});

it('holds the arrival line at different frame rates and settles at eye level', () => {
  for (const hz of [20, 30, 60, 90]) {
    const aim = duneApproach(false);
    const f = aim.cruise!;
    const start = f.height;
    let previous = start;
    for (let step = 0; step < 8 * hz; step++) {
      advanceFlight('titan', aim, 1 / hz);
      expect(f.height).toBeLessThanOrEqual(previous);
      expect(f.height - titanFloor(f.east, f.south)).toBeGreaterThan(1.649);
      previous = f.height;
    }
    expect(aim.grounded).toBe(true);
    expect(aim.descent).toBeUndefined();
    expect(aim.pitch).toBeCloseTo(0);
    expect(Math.abs(f.east) + Math.abs(f.south)).toBe(0);
    expect(f.height).toBeCloseTo(titanFloor(0, 0) + 1.65);
  }
});
it('can interrupt the approach and settle directly beneath the camera', () => {
  const aim = duneApproach(false);
  for (let step = 0; step < 80; step++) advanceFlight('titan', aim, 1 / 30);
  const { east, south } = aim.cruise!;
  const landing = landHere(aim, false);
  advanceFlight('titan', aim, 1 / 30);
  expect(aim.cruise).toMatchObject({ east, south });
  for (let step = 0; step < 300; step++) advanceFlight('titan', landing, 1 / 30);
  expect(landing.cruise).toMatchObject({ east, south, moving: false });
  expect(landing.cruise!.height).toBeCloseTo(titanFloor(east, south) + 1.65);
  expect(duneApproach(true).descent).toBeUndefined();
});
it('keeps land-here unavailable over the sea', () => {
  const aim = { ...neutral(), mare: true, cruise: launch('titan', true) };
  expect(landHere(aim, false)).toBe(aim);
  expect(aim.cruise.moving).toBe(true);
});

it('follows both near-mesh triangles across quarter-metre cells and tile seams', () => {
  for (const [x, z] of [
    [3, -768],
    [-512.25, 511.75],
    [31.25, -37.75],
    [-29, -91.5],
  ]) {
    const lo = shore(x, z),
      hi = shore(x + 0.25, z + 0.25);
    for (const [u, v] of [
      [0.12, 0.8],
      [0.8, 0.12],
      [0.5, 0.5],
    ]) {
      const side = u > v ? shore(x + 0.25, z) : shore(x, z + 0.25);
      const expected = lo * (1 - Math.max(u, v)) + Math.abs(u - v) * side + hi * Math.min(u, v);
      expect(shore(x + 0.25 * u, z + 0.25 * v)).toBeCloseTo(expected, 9);
      expect(shore(x + 0.25 * u - width, z + 0.25 * v + coastLength)).toBeCloseTo(expected, 9);
    }
  }
});

it('skims the long dunes from both sides without hitting a slip face or stalling', () => {
  for (const yaw of [-2, 1.14, 0, Math.PI]) {
    const cruise = launch('titan');
    adjustHeight('titan', cruise, 0.01);
    const aim = { ...neutral(), cruise, yaw };
    let peak = 0;
    let rise = 0;
    let margin = Infinity;
    for (let i = 0; i < 1400; i++) {
      const start = cruise.height;
      advanceFlight('titan', aim, 0.05);
      const { height, east, south } = cruise;
      peak = Math.max(peak, titanFloor(east, south));
      rise = Math.max(rise, (height - start) / 0.05);
      margin = Math.min(margin, height - titanFloor(east - 2 * Math.sin(yaw), south - 2 * Math.cos(yaw)));
    }
    expect(peak).toBeGreaterThan(10);
    expect(margin).toBeGreaterThan(0);
    expect(rise).toBeLessThan(6);
    expect(Math.hypot(cruise.east, cruise.south)).toBeGreaterThan(600);
  }
});

it('clears the parked Dragonfly at low cruise and holds a landing requested over the rotors', () => {
  for (const hz of [20, 30, 60, 90]) {
    const cruise = launch('titan');
    adjustHeight('titan', cruise, 0.01);
    const aim = { ...neutral(), cruise };
    let peak = 0,
      covered = false;
    for (let step = 0; step < 2 * hz; step++) {
      const prior = cruise.height;
      advanceFlight('titan', aim, 1 / hz);
      peak = Math.max(peak, Math.abs(cruise.height - prior) * hz);
      if (Math.abs(cruise.south + 6.5) < 2.6) {
        covered = true;
        expect(cruise.height).toBeGreaterThan(4.35);
        const hold = landHere({ ...aim, cruise: { ...cruise } }, false);
        expect(hold.descent).toBeUndefined();
        expect(hold.cruise?.moving).toBe(false);
      }
    }
    expect(covered).toBe(true);
    expect(peak).toBeLessThan(6);
  }
});

it('changes the coast on each kilometre and joins across the rectangular texture boundary', () => {
  const profiles = [0, 1024, 2048, 3072].map((north) =>
    Array.from({ length: 101 }, (_, i) => shore(i * 2 - 100, -north)),
  );
  for (let i = 0; i < profiles.length; i++)
    for (let j = 0; j < i; j++)
      expect(Math.max(...profiles[i].map((h, k) => Math.abs(h - profiles[j][k])))).toBeGreaterThan(5);
  for (const x of [-57, 0, 14, 75])
    expect(shore(x, -2048 + 0.0001)).toBeCloseTo(shore(x, 2048 - 0.0001), 2);
});


it('preserves submerged channels while cutting and shading joints in the exposed coast', () => {
  const map = coastline();
  let deep = 0, cut = 0, uncut = 0, maxRemoval = 0;
  // Sample across every passage on a grid incommensurate with the joint tile.
  for (let i = 0; i < map.length; i += 4 * 137) {
    const height = (map[i] * 256 + map[i + 1]) / 1024 - 20;
    const loss = map[i + 3] * 1.5 / 255;
    if (height < -3) {
      deep++;
      if (loss !== 0) throw new Error('Deep sea floor has a cliff shadow');
    }
    if (height > 0 && loss > .2) cut++;
    if (height > 0 && loss === 0) uncut++;
    maxRemoval = Math.max(maxRemoval, loss);
  }
  expect(deep).toBeGreaterThan(100);
  expect(cut).toBeGreaterThan(100);
  expect(uncut).toBeGreaterThan(100);
  expect(maxRemoval).toBeGreaterThan(1);
  expect(maxRemoval).toBeLessThan(1.5);
});

it('leaves a separate rock stack at the headland even at the lowest swell', () => {
  const peak = shore(42, -1105);
  expect(peak).toBeGreaterThan(15);
  // Flood the connected rock above the trough, including diagonal links.
  // Reaching the boundary would mean it still joins the main cliff.
  const pending = [1105 * width + 42];
  const visited = new Set<number>();
  while (pending.length) {
    const cell = pending.pop()!;
    if (visited.has(cell)) continue;
    visited.add(cell);
    const x = cell % width;
    const north = Math.floor(cell / width);
    if (shore(x, -north) < -0.33) continue;
    if (x < 10 || x > 60 || north < 1060 || north > 1130)
      throw new Error('Headland channel closed');
    for (const step of [-1, 1, width, -width, width + 1, width - 1, 1 - width, -1 - width])
      pending.push(cell + step);
  }
});

it('keeps side walls below eye level through low turns across Kraken Mare', () => {
  // The turn starting at -2112 m used to graze a slope at eye level.
  for (const south of [-1105, -1200, -2112, -2176, -3208]) {
    const cruise = launch('titan', true);
    cruise.south = south;
    adjustHeight('titan', cruise, 0.01);
    const aim = { ...neutral(), cruise, mare: true, yaw: -Math.PI / 2 };
    let margin = Infinity;
    let rise = 0;
    for (let i = 0; i < 400; i++) {
      if (i === 120 || i === 260) aim.yaw += 1.4;
      const before = cruise.height;
      advanceFlight('titan', aim, 0.1);
      rise = Math.max(rise, cruise.height - before);
      for (let n = 0; n < 12; n++) {
        const angle = (n * Math.PI) / 6;
        const ground = shore(cruise.east + Math.cos(angle), cruise.south + Math.sin(angle));
        margin = Math.min(margin, cruise.height - ground);
      }
    }
    expect(margin).toBeGreaterThan(1);
    expect(rise).toBeLessThan(0.56);
    expect(Math.hypot(cruise.east, cruise.south - south)).toBeGreaterThan(30);
  }
});

it('merges tributaries across the coast seam without cutting underwater or raising terrain', () => {
  // Two sources drain diagonally into a common channel on row zero.
  const cells = width * 8;
  const map = new Uint8Array(cells * 4).fill(255);
  const flow = new Uint8Array(cells);
  const put = (i: number, metres: number, source = false) => {
    map[4 * i] = (20 + metres) * 4;
    map[4 * i + 1] = 0;
    if (source) map[4 * i + 2] = 0;
  };
  put(cells - width + 1, 8, true);
  put(cells - width + 3, 8, true);
  put(2, 6);
  put(width + 2, 3);
  put(2 * width + 2, 0.5);
  put(3 * width + 2, -1);
  const before = map.slice();
  carveGullies(map, flow);
  expect(flow[2]).toBeGreaterThan(0);
  expect(flow[width + 2]).toBeGreaterThan(flow[2]);
  expect(map[4 * (width + 2)]).toBeLessThan(before[4 * (width + 2)]);
  expect(map[4 * (2 * width + 2)]).toBeGreaterThanOrEqual(80);
  expect(map[4 * (3 * width + 2)]).toBe(76);
  for (let i = 0; i < map.length; i += 4) {
    if (map[i] * 256 + map[i + 1] > before[i] * 256 + before[i + 1])
      throw new Error('Raised a saved flight position');
  }
  map.set(before);
  map[4 * (cells - width + 3) + 2] = 255;
  const merged = flow[2];
  carveGullies(map, flow);
  expect(flow[2]).toBe(merged / 2);
});

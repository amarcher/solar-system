// An invented flooded valley, not a Cassini elevation product. One metre
// per texel in a periodic local patch. Both rendering and flight sample it.
export const width = 1024;
export const length = 4096;

// Keep the original inlet around the starting point and the VR shore.
// Older links may have travelled through many copies of that inlet.
export function inletCoordinate(z: number) {
  return z - width * Math.floor((z + 704) / width);
}

function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

// Reuse the original fractal relief as rock texture, sampled across the
// old channel instead of along it. A second, slower band breaks up the
// 1 km rhythm. Profile widths and heights below are artistic, in metres.
function* extendInlet(inlet: Uint8Array, relief: Float32Array) {
  const map = new Uint8Array(width * length * 4);
  const mask = width - 1;
  const trench = Float32Array.from({ length: width }, (_, i) =>
    Math.exp(-((i - width / 2) ** 2) / 160));
  for (let row = 0; row < length; row++) {
    if ((row & 15) === 0) yield;
    const north = (length / 2 - row) & (length - 1);
    const old = ((row + width / 2) & mask) * width * 4;
    const start = row * width * 4;
    map.set(inlet.subarray(old, old + width * 4), start);
    const blend = smooth((north - 860) / 130) * smooth((length - north - 360) / 160);
    if (!blend) continue;

    // A steep headland, a broad drowned basin, a broken causeway and
    // finally a winding, narrow sound approaching the original coast.
    const basin = smooth((north - 1250) / 260) * smooth((2230 - north) / 300);
    const sound = smooth((north - 2630) / 270) * smooth((3610 - north) / 240);
    const bend = 17 * Math.sin(north / 76) + 10 * Math.sin(north / 31);
    const span = 39 + 64 * basin - 21 * sound + 9 * Math.sin(north / 48);
    const cliff = 24 + 10 * Math.cos(north / 93) - 11 * basin;
    const island = 17 * Math.exp(-(((north - 1760) / 72) ** 2));
    const ridge = smooth((north - 2180) / 100) * smooth((2630 - north) / 110);
    const crest = 52 * Math.sin(north / 59);
    const wall = 22 * Math.exp(-(((north - 1060) / 78) ** 2));
    const slow = (north / 4) | 0;
    const f = (north % 4) / 4;
    for (let i = 0; i < width; i++) {
      const x = i - width / 2;
      const k = i * width;
      const rough = relief[k + (north & mask)] * 0.72 +
        (relief[k + slow] * (1 - f) + relief[k + ((slow + 1) & mask)] * f) * 0.56;
      const bank = smooth((Math.abs(x - bend) - span + 11) / (42 - 20 * sound));
      const bed = -10 + cliff * bank + rough +
        wall * smooth(1 - Math.abs(x - 56) / 52) +
        island * smooth(1 - Math.abs(x + 49) / 32) +
        ridge * (19 + 6 * Math.sin(north / 10)) * smooth(1 - Math.abs(x - crest) / 25);
      // Leave room for the waves and for cubic interpolation at the edges.
      const h = Math.min(bed, 0.22 * x * x - 8) - 8 * trench[i];
      const j = start + i * 4;
      const base = map[j] * 256 + map[j + 1];
      const value = Math.max(0, Math.min(65535, Math.round(base + blend * ((20 + h) * 1024 - base))));
      map[j] = value >>> 8;
      map[j + 1] = value & 255;
    }
  }
  return map;
}

// The headland has two broad plateaus. Cut oblique slots into their
// seaward edges, leaving a detached stack and a broken line of spurs.
// Each slot runs from (east, north) along a tilted fracture. Dimensions
// are artistic, in metres. Keep this local to the illustrated headland.
function splitHeadland(map: Uint8Array) {
  function slot(east: number, north: number, angle: number, reach: number, span: number, depth: number) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const radius = Math.ceil(reach + span);
    for (let n = north - radius; n <= north + radius; n++) {
      const bend = 1.8 * Math.sin(n * .17 + east) + .65 * Math.sin(n * .51);
      for (let x = east - radius; x <= east + radius; x++) {
        const i = index(x, -n);
        const h = (map[i] * 256 + map[i + 1]) / 1024 - 20;
        if (h < -1) continue;
        const along = (x - east) * c + (n - north) * s;
        const across = (n - north) * c - (x - east) * s + bend;
        const edge = 1 - Math.abs(across) / span;
        const end = 1 - Math.abs(along) / reach;
        if (edge <= 0 || end <= 0) continue;
        const strength = smooth(edge * 1.25) * smooth(end * 1.8);
        const cut = strength * Math.min(h + 1, depth);
        const value = Math.round((20 + h - cut) * 1024);
        map[i] = value >>> 8;
        map[i + 1] = value & 255;
      }
    }
  }
  slot(53, 1084, 1.47, 91, 14, 34);
  slot(44, 1066, .32, 66, 15, 21);
  slot(55, 1110, -.47, 72, 14, 36);
  slot(78, 1143, .52, 49, 9, 13);
  slot(-51, 1048, -.43, 53, 16, 20);
  slot(-65, 1092, .29, 67, 26, 26);
  slot(-43, 1124, -.28, 55, 11, 15);
}

// Illustrative runoff. Trace sparse tributaries downhill on the fractured
// height field. A shared outlet gets a deeper cut than its headwaters.
export function carveGullies(map: Uint8Array, drainage: Uint8Array) {
  finish(gullies(map, drainage));
}

function* gullies(map: Uint8Array, drainage: Uint8Array) {
  drainage.fill(0);
  const xMask = width - 1;
  const mask = map.length / 4 - 1;
  const height = (i: number) => map[4 * i] * 256 + map[4 * i + 1];
  const sea = 20 * 1024;
  for (let seed = 0; seed <= mask; seed++) {
    if ((seed & 16383) === 0) yield;
    if (map[4 * seed + 2] >= 5 || height(seed) < sea + 3072) continue;
    let cell = seed;
    for (let step = 0; step < 64; step++) {
      const h = height(cell);
      if (h <= sea) break;
      const x = cell & xMask;
      let next = cell;
      let steepest = 0;
      for (let dz = -1; dz <= 1; dz++) {
        const row = (cell - x + dz * width) & mask;
        for (let dx = -1; dx <= 1; dx++) {
          const k = row + ((x + dx) & xMask);
          const drop = (h - height(k)) * (dx && dz ? Math.SQRT1_2 : 1);
          if (drop > steepest) {
            next = k;
            steepest = drop;
          }
        }
      }
      if (next === cell) break;
      drainage[cell] = Math.min(255, drainage[cell] + Math.min(65, step * 8));
      cell = next;
    }
  }
  // The same cubic reconstruction used by the camera and GPU rounds
  // metre-wide channels. Taper at sea level to preserve dry landing sites.
  for (let i = 0; i <= mask; i++) {
    if ((i & 32767) === 0) yield;
    const flow = drainage[i];
    if (!flow) continue;
    const h = height(i);
    const cut = Math.min((h - sea) * 0.55, 1800 * Math.sqrt(flow / 255));
    const value = h - Math.round(cut);
    map[4 * i] = value >>> 8;
    map[4 * i + 1] = value & 255;
  }
}

// Cut open joints into exposed banks before building the mip chain.
// Subtraction keeps old saved viewpoints above the new terrain. The
// flight sampler, mesh, rocks and reflection rays all read this same map.
function* erodeBanks(map: Uint8Array) {
  // A periodic field of irregular blocks. Rotate two scales against one
  // another to avoid repeating the same silhouettes down a long inlet.
  const size = 256;
  const joints = new Float32Array(size * size);
  const random = (i: number, j: number) => map[index(i & 63, j & 63) + 2] / 255;
  for (let z = 0; z < size; z++) {
    if ((z & 31) === 0) yield;
    for (let x = 0; x < size; x++) {
      const u = x / 4,
        v = z / 4;
      let first = 10,
        second = 10;
      for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
        for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
          const dx = i + 0.15 + 0.7 * random(i, j) - u;
          const dz = j + 0.15 + 0.7 * random(i + 13, j + 17) - v;
          const r = dx * dx + dz * dz;
          if (r < first) {
            second = first;
            first = r;
          } else if (r < second) second = r;
        }
      }
      joints[z * size + x] = 1 - smooth((Math.sqrt(second) - Math.sqrt(first)) / 0.38);
    }
  }
  const field = (x: number, z: number) => joints[(z & 255) * size + (x & 255)];
  const count = width * length;
  // Stage erosion in the free alpha channel so every slope sees the
  // unmodified heights and both sides of the wrapping seam agree.
  const sample = (i: number) => map[(i & (count - 1)) * 4] / 4 - 20;
  for (let i = 0; i < count; i++) {
    if ((i & 16383) === 0) yield;
    const altitude = sample(i);
    const x = i & (width - 1),
      z = Math.floor(i / width);
    const east = i - x;
    const dx = sample(east + ((x + 1) & (width - 1))) - sample(east + ((x - 1) & (width - 1)));
    const dz = sample(i + width) - sample(i - width);
    const slope = smooth((dx * dx + dz * dz - 0.38) * 0.43);
    const exposed = smooth((altitude + 1.2) * 0.65);
    const cut =
      slope * exposed * (0.83 * field(x, z) + 0.38 * field(x + z, z - x) + (0.21 * map[4 * i + 2]) / 255);
    map[4 * i + 3] = Math.round((255 * cut) / 1.5);
  }
  for (let k = 0; k < map.length; k += 4) {
    if ((k & 131071) === 0) yield;
    const value = map[k] * 256 + map[k + 1] - Math.round(map[k + 3] * ((1.5 * 1024) / 255));
    map[k] = value >>> 8;
    map[k + 1] = value & 255;
  }
}

export const photographic = new URLSearchParams(globalThis.location?.search ?? '').get('look') !== 'classic';
let cached: Uint8Array | undefined;
// The worker transfers its backing store. Never swap out a field already
// in use by a flight or GPU texture if a direct landing won the race.
export function acceptCoastline(data: unknown) {
  if (cached || !(data instanceof Uint8Array) || data.length !== width * length * 4) return false;
  cached = data;
  return true;
}

export const coastReady = () => !!cached;

// Workers run the generator straight through. With a blocked or stalled
// worker, yield between row batches so tracking and Leave keep responding.
// No partial map is published, even if another consumer wins the race.
function finish<T>(steps: Generator<void,T>) {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

export function coastline(): Uint8Array {
  return cached ??= finish(buildCoast());
}

export async function prepareInSlices(
  pause: () => Promise<void> = () => new Promise(resolve => setTimeout(resolve, 0)),
) {
  const steps = buildCoast();
  while (!cached) {
    const until = performance.now() + 3;
    do {
      const step = steps.next();
      if (step.done) {
        acceptCoastline(step.value);
        return;
      }
    } while (performance.now() < until);
    await pause();
  }
}

function* buildCoast() {
  let state = 13587;
  const field = new Float32Array(width * width);
  const relief = new Float32Array(width * width);
  // A warped channel, small offshore outcrops and low headlands. Higher
  // frequencies break up the rim but mostly leave the drowned floor smooth.
  for (let y = 0; y < width; y++) {
    if ((y & 31) === 0) yield;
    const z = y - width / 2;
    const t = (z * 2 * Math.PI) / width;
    const bend = 14 * Math.sin(t * 6) + 8 * Math.sin(t * 13) + 19 * Math.sin(t * 3);
    const span = 46 - 19 * Math.cos(t * 4) + 12 * Math.sin(t * 11);
    for (let x = 0; x < width; x++) {
      const d = Math.abs(x - width / 2 - bend + 12);
      const bank = Math.min(1, (d - span) / 65);
      field[y * width + x] = bank * 17 - 3;
    }
  }
  relief.set(field);
  for (let n = 8; n <= width; n *= 2) {
    const noise = new Float32Array(n * n);
    for (let i = 0; i < noise.length; i++) {
      if ((i & 65535) === 0) yield;
      state = (Math.imul(state, 1664525) + 1013904223) | 0;
      noise[i] = state / 2147483648;
    }
    const amplitude = 14 * Math.pow(8 / n, 0.73);
    for (let y = 0; y < width; y++) {
      if ((y & 31) === 0) yield;
      const py = (y * n) / width,
        iy = Math.floor(py),
        a = iy * n,
        b = ((iy + 1) % n) * n;
      let v = py - iy;
      v *= v * (3 - 2 * v);
      for (let x = 0; x < width; x++) {
        const px = (x * n) / width,
          i = Math.floor(px),
          j = (i + 1) % n;
        let u = px - i;
        u *= u * (3 - 2 * u);
        field[y * width + x] +=
          amplitude *
          ((1 - v) * ((1 - u) * noise[a + i] + u * noise[a + j]) +
            v * ((1 - u) * noise[b + i] + u * noise[b + j]));
      }
    }
  }
  // Pack the elevation into RG at 1/1024 m per unit. Linear interpolation
  // commutes with decoding the two bytes. B supplies periodic sub-grid relief.
  // A holds the amount removed by erodeBanks for shading and reflections.
  const data = new Uint8Array(field.length * 4);
  for (let i = 0; i < field.length; i++) {
    if ((i & 8191) === 0) yield;
    const x = (i % width) - width / 2,
      z = ((i / width) | 0) - width / 2;
    relief[i] = field[i] - relief[i];
    const depth =
      field[i] -
      11 * Math.exp((-x * x) / 740 - (z * z) / 24000) -
      Math.min(23, Math.max(0, (Math.abs(z) - 145) * 0.25)) * Math.exp((-x * x) / 128) +
      3.8 * Math.exp(-((x - 25) ** 2 / 34 + (z + 122) ** 2 / 28)) +
      33 * Math.exp(-((x + 64) ** 2 / 940 + (z + 102) ** 2 / 370)) +
      19 * Math.exp(-((x - 36) ** 2 / 510 + (z + 119) ** 2 / 150));
    const elevation = depth * 0.7 + Math.max(depth - 3, 0) * 0.45;
    const code = Math.min(65535, Math.max(0, Math.round((20 + elevation) * 1024)));
    data[i * 4] = code >>> 8;
    data[i * 4 + 1] = code & 255;
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    data[i * 4 + 2] = state >>> 24;
  }
  const map = yield* extendInlet(data, relief);
  yield* erodeBanks(map);
  // Cut last so the slope-dependent joint pass cannot raise old viewpoints.
  // Recycle the inlet scratch buffer for one byte per coast sample.
  yield* gullies(map, new Uint8Array(relief.buffer, 0, width * length));
  yield;
  splitHeadland(map);
  return map;
}
// Cubic B-spline weights at the four possible offsets on the near grid.
// The renderer folds adjacent weights into bilinear texture lookups.
const weights = Array.from({ length: 4 }, (_, i) => {
  const u = i / 4;
  return [(1 - u) ** 3, 4 - 6 * u * u + 3 * u ** 3, 1 + 3 * u + 3 * u * u - 3 * u ** 3, u ** 3].map(
    (v) => v / 6,
  );
});
function index(x: number, z: number) {
  return 4 * (((x + width / 2) & (width - 1)) + width * ((z + length / 2) & (length - 1)));
}
function vertex(data: Uint8Array, x: number, z: number) {
  const wx = weights[x & 3],
    wz = weights[z & 3];
  let h = 0;
  for (let j = 0; j < 4; j++) {
    let row = 0;
    for (let i = 0; i < 4; i++) {
      const k = index((x >> 2) + i - 1, (z >> 2) + j - 1);
      row += wx[i] * (data[k] * 256 + data[k + 1]);
    }
    h += wz[j] * row;
  }
  return h / 1024 - 20 + (data[index(x, z) + 2] / 255 - 0.5) * 0.088;
}
export function shore(x: number, z: number) {
  const data = coastline();
  const i = Math.floor(x * 4),
    j = Math.floor(z * 4);
  const u = x * 4 - i,
    v = z * 4 - j;
  // Same plane diagonal as the generated Three.js mesh.
  return (
    (1 - Math.max(u, v)) * vertex(data, i, j) +
    Math.min(u, v) * vertex(data, i + 1, j + 1) +
    Math.abs(u - v) * (u > v ? vertex(data, i + 1, j) : vertex(data, i, j + 1))
  );
}

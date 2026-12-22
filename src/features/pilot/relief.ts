import { melasWeight } from './melas';
import { rockyWorld, rocks, terrainMeters, type RockyWorld } from './rockyWorld';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Companion } from './galileanSky';
import { peakDistance, peakGround } from './peak';
import { elevation, lunarRadius } from './tycho';
import {
  Color,
  Sphere,
  Vector3,
  MathUtils,
  IcosahedronGeometry,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  BufferGeometry,
} from 'three';

// Site axes are fixed to the synchronous moon. The tile curves back into
// the globe outside the horizon. No geographic survey is implied.
export const siteUp = new Vector3(-0.6, 0.8, 0);
const forward = new Vector3(-0.8, -0.6, 0);
export function eyeHeight(id: string) {
  return id === 'moon' ? 1.0095 : 1.0068;
}
const smooth = MathUtils.smoothstep;
function rand(i: number) {
  let x = Math.imul(i, 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = i + 8191 * j;
  const a = smooth(x - i, 0, 1),
    b = smooth(y - j, 0, 1);
  return (
    (1 - b) * ((1 - a) * rand(k) + a * rand(k + 1)) + b * ((1 - a) * rand(k + 8191) + a * rand(k + 8192))
  );
}
const bowls = [
  // The initial heading crosses one bowl and skirts the next rim.
  [0.011, 0.0025, 0.0068],
  [0.032, -0.007, 0.0075],
  [0.049, -0.033, 0.023],
  [0.077, 0.052, 0.016],
  [0.115, -0.005, 0.049],
  [-0.032, -0.024, 0.012],
  [-0.065, 0.055, 0.041],
];
for (let i = 1; i <= 58; i++) {
  const a = rand(71 * i) * Math.PI * 2,
    r = 0.008 + 0.12 * rand(107 * i);
  const x = Math.cos(a) * r,
    y = Math.sin(a) * r;
  const size = 0.00065 + 0.007 * rand(i * 13) ** 3;
  if (
    Math.hypot(x - bowls[0][0], y - bowls[0][1]) > size + bowls[0][2] + 0.0003 &&
    Math.hypot(x - bowls[1][0], y - bowls[1][1]) > size + bowls[1][2] + 0.0003
  )
    bowls.push([x, y, size]);
}
const cracks = [
  [0.0075, 0.45],
  [0.029, -0.64],
  [0.046, 0.15],
  [0.076, 0.18],
  [0.103, -0.51],
  [-0.02, 0.7],
  [-0.062, 0.08],
  [0.007, 2.9],
  [-0.035, -1.9],
].map(([offset, slope]) => ({ offset, slope, scale: 1 / Math.hypot(1, slope) }));
const ice = new Color('#6ab9d3'),
  frost = new Color('#f1faff'),
  salt = new Color('#923b21'),
  basalt = new Color('#999591');
function roundedMin(a: number, b: number) {
  const overlap = Math.max(0, 0.00042 - Math.abs(a - b));
  return Math.min(a, b) - (overlap * overlap) / (4 * 0.00042);
}
function landingSite(u: number, v: number, europa: boolean, color: Color) {
  const d = Math.hypot(u, v);
  const coarse = noise(u * 64 + 90, v * 64 + 17),
    middle = noise(u * 280, v * 280),
    fine = noise(u * 1410, v * 1410);
  const rough = middle * 0.00029 + fine * 0.00013;
  let h = 0.004 + rough;
  if (europa) {
    let fault = 1;
    const warp = 0.0022 * (coarse - 0.5) + 0.00048 * (middle - 0.5) + 0.00014 * (fine - 0.5);
    for (const { offset, slope, scale } of cracks) {
      fault = roundedMin(fault, Math.abs((u - offset + slope * v) * scale + warp));
    }
    const seam = 1 - smooth(fault, 0.0001, 0.00095);
    const banks = 1 - smooth(Math.abs(fault - 0.0017), 0, 0.00135);
    h += coarse * 0.00046 + (0.00041 + fine * 0.0003) * banks - 0.00035 * seam;
    color
      .copy(ice)
      .lerp(frost, 0.22 + 0.28 * coarse + 0.45 * banks)
      .lerp(salt, 0.82 * seam + 0.17 * (1 - smooth(fault, 0, 0.004)))
      .multiplyScalar(0.67 + 0.36 * fine);
  } else {
    let rim = 0,
      bowl = 0;
    for (const [x, y, r] of bowls) {
      if (Math.abs(x - u) > 1.7 * r || Math.abs(y - v) > 1.7 * r) continue;
      const t = Math.hypot(x - u, y - v) / r + 0.045 * (middle - 0.5);
      const crest = 1 - smooth(Math.abs(t - 1), 0, 0.32);
      rim = Math.max(rim, crest);
      const floor = 1 - smooth(t, 0.24, 0.96);
      bowl = Math.max(bowl, floor);
      h += Math.min(0.003, r * 0.23) * (0.24 * crest - 0.78 * floor);
    }
    h += 0.00038 * coarse + smooth(d, 0.045, 0.12) * (0.007 * coarse + 0.0013 * middle);
    color.copy(basalt).multiplyScalar(0.62 + fine * 0.51 + 0.3 * rim - 0.41 * bowl + 0.14 * coarse);
  }
  return h;
}

// A single, body-fixed relief field. Coordinates are unit directions in the
// landing basis (forward, right-handed cross axis, up), never tile-local UVs.
function field(p: Vector3, frequency: number) {
  const x = p.x * frequency,
    y = p.y * frequency,
    z = p.z * frequency;
  return (noise(x + z * 0.71, y - z * 0.32) + noise(z + x * 0.36, y + x * 0.77)) * 0.5;
}
function crater(u: number, v: number, scale: number) {
  const a = u * scale,
    b = v * scale;
  const i = Math.floor(a),
    j = Math.floor(b);
  const k = i + 8191 * j + scale * 317;
  const x = a - i - 0.5 + 0.19 * (rand(k) - 0.5),
    y = b - j - 0.5 + 0.19 * (rand(k + 1237) - 0.5);
  const radius = 0.09 + 0.21 * rand(k + 783);
  const t = Math.sqrt(x * x + y * y) / radius;
  return (0.35 * (1 - smooth(Math.abs(t - 1), 0, 0.28)) - (1 - smooth(t, 0.2, 0.95))) * radius;
}
function impacts(x: number, y: number) {
  return 0.009 * crater(x, y, 22) + 0.0045 * crater(x, y, 57) + 0.0019 * crater(x, y, 155);
}
export type TerrainId = 'moon' | Companion | RockyWorld;

// Local illustrations, never registered geography. Work in body-fixed
// coordinates so that the formations survive recrossing a cube face.
const sulfur = new Color('#e6be6a'),
  oxide = new Color('#a53f23'),
  lava = new Color('#392b30');
const darkIce = new Color('#71695f'),
  brokenIce = new Color('#c8ced6'),
  oldIce = new Color('#877d78');
function jovianGround(p: Vector3, id: 'io' | 'callisto' | 'ganymede', color: Color) {
  const { x, y, z } = p;
  const broad = field(p, 23),
    ridges = field(p, 108),
    rubble = field(p, 550);
  const base = 0.0028 + 0.00054 * rubble + 0.00062 * ridges + 0.00014 * field(p, 1640);
  if (id === 'io') {
    // Dark lobate flows wind across sulfur-colored plains below scarps.
    const flow = field(p, 51) + 0.31 * (ridges - 0.5) + 0.085 * (rubble - 0.5);
    const crust = 1 - smooth(flow, 0.32, 0.41);
    const shelf = smooth(broad + 0.09 * ridges, 0.56, 0.66);
    color
      .copy(sulfur)
      .lerp(oxide, 0.78 * (1 - smooth(Math.abs(flow - 0.43), 0.01, 0.13)))
      .lerp(lava, crust)
      .multiplyScalar(0.57 + 0.68 * rubble);
    return base + 0.0024 * shelf + 0.00034 * crust + 0.00044 * broad;
  }
  const a = x ** 6,
    b = y ** 6,
    c = z ** 6;
  const relief = (a * impacts(y, z) + b * impacts(z, x) + c * impacts(x, y)) / (a + b + c);
  if (id === 'callisto') {
    // Weathered rings and pale exposed ice around the impact rims.
    // Skirt a degraded impact basin at the opening viewpoint.
    const r = Math.hypot(x - 0.015, y + 0.003, z - 1) + 0.0011 * (ridges - 0.5);
    const wall = 1 - smooth(Math.abs(r - 0.009), 0.0003, 0.0024);
    const depression = 1 - smooth(r, 0.004, 0.0088);
    const rim = Math.max(wall, smooth(relief, 0.00004, 0.00055));
    // Eroded ice stands above a darker mantle in irregular clusters.
    const remnants = smooth(rubble + .27 * ridges, .55, .91);
    const knobs = remnants * smooth(field(p, 1130) + .3 * rubble, .46, .98);
    color
      .copy(oldIce)
      .lerp(brokenIce, Math.max(0.82 * rim, knobs))
      .multiplyScalar(0.29 + 0.56 * rubble + 0.42 * broad + Math.max(-0.2, relief * 310));
    return base + 0.00142 * broad + 1.18 * relief + 0.0012 * wall - 0.00142 * depression + .00023 * knobs;
  }
  // Grooved bands cross darker impact terrain. Vary the direction of
  // the grooves across domains, keeping their phase continuous.
  const band = smooth(field(p, 34) + 0.17 * ridges, 0.31, 0.5);
  const fault = (0.68 * x + y - 0.31 * z + 0.005 * broad + 0.00068 * ridges) * 1340;
  const rib = 0.5 + 0.5 * Math.cos(fault + 0.62 * Math.sin(0.31 * fault));
  // Smaller, interrupted sets of ridges run along the broad swells.
  const rift = Math.abs(Math.sin(2.24 * fault + 1.84 * rubble + 1.34 * ridges));
  const ledge = band * (1 - rift) * smooth(rubble + .25 * broad, .18, .76);
  color
    .copy(darkIce)
    .lerp(brokenIce, band * (0.31 + 0.43 * rib) + .23 * ledge)
    .multiplyScalar(0.61 + 0.6 * rubble + Math.max(-0.24, relief * 255));
  return base + 0.0013 * broad + 0.00105 * band * rib + .00019 * ledge + relief * (1 - 0.75 * band);
}
const original = new Color();
const body = new Vector3();
function sample(p: Vector3, id: TerrainId, color: Color) {
  if (rockyWorld(id)) {
    const q = toBody(p, body);
    const lon = Math.atan2(-q.z, q.x), lat = Math.asin(MathUtils.clamp(q.y, -1, 1));
    const meters = terrainMeters(id, lon, lat);
    // Lift the entire datum above the base globe. Sub-grid relief and colours
    // are illustrative and fixed to the same body frame as the altimetry.
    const floor = .002 + (meters - rocks[id].base) / rocks[id].radius;
    const plain = field(q, 96), bed = field(q, 370), dust = field(q, 1460);
    const grain = (dust - .5) * .00017 + (bed - .5) * .0004;
    if (id === 'mercury') {
      const bowls = q.x*q.x*impacts(q.y,q.z)+q.y*q.y*impacts(q.z,q.x)+q.z*q.z*impacts(q.x,q.y);
      color.setRGB(.074,.071,.069).multiplyScalar(.42 + plain*.48 + dust*.5 + bowls*190);
      return floor + grain + bowls*.52;
    }
    if (id === 'venus') {
      const ridge = Math.abs(plain-.48 + (bed-.5)*.32);
      color.setRGB(.172,.085,.031).multiplyScalar(.24+ridge+bed*.47+dust*.48);
      return floor + (.32-ridge)*.002 + grain;
    }
    const bluff = smooth(plain + .18*(bed-.5), .46, .64);
    color.setRGB(.34,.112,.049).multiplyScalar(.63 + .55*dust + .36*bed - .48*bluff);
    return floor + (1-melasWeight(lon,lat,lat > 0 ? 'olympus' : 'melas'))*(.00082*bluff + grain*.72);
  }
  if (id !== 'moon' && id !== 'europa') return jovianGround(p, id, color);
  const europa = id === 'europa';
  if (!europa) {
    const dem = elevation(toBody(p, body));
    if (dem) {
      // A uniform lift keeps negative elevations above the underlying sphere.
      const height = 0.004 + dem.meters / lunarRadius;
      const albedo = 0.8 + dem.meters * 0.00006;
      color.copy(basalt).multiplyScalar(albedo);
      if (dem.weight === 1) return height;
      original.copy(color);
      const background = globalSample(p, false, color, dem.weight);
      return MathUtils.lerp(background, height, dem.weight);
    }
  }
  const near = p.z > 0.999 ? 1 : smooth(p.z, 0.996, 0.999);
  if (near > 0) {
    const h = landingSite(p.x / p.z, p.y / p.z, europa, color);
    if (near === 1) return h;
    original.copy(color);
    return h * near + (1 - near) * globalSample(p, europa, color, near);
  }
  return globalSample(p, europa, color, 0);
}
function globalSample(p: Vector3, europa: boolean, color: Color, near: number) {
  const { x, y, z } = p;
  const broad = field(p, 9),
    coarse = field(p, 48),
    fine = field(p, 630);
  let h = 0.0042 + 0.00042 * fine;
  if (europa) {
    const warp = 0.009 * (coarse - 0.5) + 0.0012 * (field(p, 230) - 0.5);
    const dist = roundedMin(
      roundedMin(
        Math.abs(Math.sin((x + 0.4 * y - 0.31 * z + warp) * 73)) / 73,
        Math.abs(Math.sin((y - 0.65 * x + 0.45 * z + warp) * 91)) / 91,
      ),
      Math.abs(Math.sin((z + 0.27 * x + 0.6 * y - warp) * 54)) / 54,
    );
    const seam = 1 - smooth(dist, 0, 0.0011);
    const rim = 1 - smooth(Math.abs(dist - 0.002), 0, 0.0014);
    h += 0.0005 * coarse + 0.0008 * broad + (0.00048 + 0.00034 * fine) * rim - 0.00031 * seam;
    color
      .copy(ice)
      .lerp(frost, 0.16 + 0.3 * coarse + 0.46 * rim)
      .lerp(salt, seam * 0.86)
      .multiplyScalar(0.62 + 0.55 * fine);
  } else {
    // Blend projections by direction to avoid stretched craters at any pole.
    const a = x ** 6,
      b = y ** 6,
      c = z ** 6;
    const bowl = (a * impacts(y, z) + b * impacts(z, x) + c * impacts(x, y)) / (a + b + c);
    h += 0.003 * broad + 0.001 * coarse + bowl;
    color
      .copy(basalt)
      .multiplyScalar(0.52 + 0.55 * fine + 0.38 * broad + MathUtils.clamp(290 * bowl, -0.37, 0.35));
  }
  if (near) color.lerp(original, near);
  return h;
}
const scratchColor = new Color();

// Equiangular cube faces. Shared edge samples use identical integer indices.
export const tilesAcross = 48;
const segments = 40;
export const fineSegments = segments * 4;

// At skimming height the analytic depression can be deeper than its triangulated
// floor. Invert direction() and interpolate the same diagonal as buildTile.
// The sub-cell spherical curvature is negligible at this grid spacing.
const vertexDirection = new Vector3();
function fineVertex(id: TerrainId, face: number, i: number, j: number) {
  return sample(direction(face, i / fineSegments, j / fineSegments, vertexDirection), id, scratchColor);
}
export function groundHeight(site: Vector3, id: TerrainId) {
  if (id === 'moon') {
    const detailed = peakGround(toBody(site, body));
    if (detailed !== undefined) return detailed;
  }
  const { x, y, z } = site;
  const major = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
  let face: number, a: number, b: number;
  if (Math.abs(z) === major) {
    face = z > 0 ? 0 : 1;
    a = x / z;
    b = y / major;
  } else if (Math.abs(x) === major) {
    face = x > 0 ? 2 : 3;
    a = -z / x;
    b = y / major;
  } else {
    face = y > 0 ? 4 : 5;
    a = x / major;
    b = -z / y;
  }
  const size = tilesAcross * fineSegments;
  const u = (0.5 + (2 / Math.PI) * Math.atan(a)) * size;
  const v = (0.5 + (2 / Math.PI) * Math.atan(b)) * size;
  const i = Math.min(size - 1, Math.floor(u)),
    j = Math.min(size - 1, Math.floor(v));
  const du = u - i,
    dv = v - j;
  const right = fineVertex(id, face, i + 1, j),
    down = fineVertex(id, face, i, j + 1);
  return du + dv <= 1
    ? (1 - du - dv) * fineVertex(id, face, i, j) + du * right + dv * down
    : (du + dv - 1) * fineVertex(id, face, i + 1, j + 1) + (1 - dv) * right + (1 - du) * down;
}
export function direction(face: number, u: number, v: number, target: Vector3) {
  const a = Math.tan(((u / tilesAcross - 0.5) * Math.PI) / 2);
  const b = Math.tan(((v / tilesAcross - 0.5) * Math.PI) / 2);
  switch (face) {
    case 0:
      target.set(a, b, 1);
      break;
    case 1:
      target.set(-a, b, -1);
      break;
    case 2:
      target.set(1, b, -a);
      break;
    case 3:
      target.set(-1, b, a);
      break;
    case 4:
      target.set(a, 1, -b);
      break;
    default:
      target.set(a, -1, b);
  }
  return target.normalize();
}
export type Tile = { face: number; u: number; v: number; center: Vector3; key: number };
export function catalog() {
  const result: Tile[] = [];
  for (let face = 0; face < 6; face++)
    for (let v = 0; v < tilesAcross; v++)
      for (let u = 0; u < tilesAcross; u++) {
        result.push({
          face,
          u,
          v,
          key: result.length,
          center: direction(face, u + 0.5, v + 0.5, new Vector3()),
        });
      }
  return result;
}
export function toBody(p: Vector3, target: Vector3) {
  return target.copy(siteUp).multiplyScalar(p.z).addScaledVector(forward, p.x).setZ(p.y);
}
export function toSite(p: Vector3, target: Vector3) {
  return target.set(forward.dot(p), p.z, siteUp.dot(p)).normalize();
}
const block = new IcosahedronGeometry(1, 0);
// Share the corners of Io's subdivided rocks. Their smoother normals
// cost fewer vertices than the flat-shaded 20-face blocks.
const clinker = mergeVertices(new IcosahedronGeometry(1, 1).deleteAttribute('uv').deleteAttribute('normal'));
const rockCount = 24;
function gridIndices(steps: number, rock: BufferGeometry = block) {
  const indices: number[] = [];
  for (let row = 0; row < steps; row++)
    for (let col = 0; col < steps; col++) {
      const a = row * (steps + 1) + col,
        b = a + steps + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const start = (steps + 1) ** 2;
  for (let r = 0; r < rockCount; r++) {
    const base = start + r * rock.attributes.position.count;
    if (rock.index) for (const i of rock.index.array) indices.push(base + i);
    else for (let i = 0; i < rock.attributes.position.count; i++) indices.push(base + i);
  }
  return new Uint16BufferAttribute(indices, 1);
}
const indices = gridIndices(segments);
let fineIndices: Uint16BufferAttribute | undefined;
let ioIndices: Uint16BufferAttribute | undefined;
let ioFineIndices: Uint16BufferAttribute | undefined;

export function buildTile(tile: Tile, radius: number, id: TerrainId, coarse?: BufferGeometry) {
  const steps = coarse ? fineSegments : segments;
  const { face, u, v, key } = tile;
  const shapedRocks = id !== 'moon' && id !== 'europa';
  const vertex = (shapedRocks ? clinker : block).attributes.position;
  const n = steps + 1,
    count = n * n;
  const positions = new Float32BufferAttribute(new Float32Array((count + rockCount * vertex.count) * 3), 3);
  const colors = new Float32BufferAttribute(new Float32Array(positions.array.length), 3);
  const p = new Vector3(),
    dir = new Vector3(),
    color = new Color();
  let i = 0;
  for (let j = 0; j < n; j++)
    for (let k = 0; k < n; k++) {
      direction(face, u + k / steps, v + j / steps, dir);
      const height = sample(dir, id, color);
      toBody(dir, p);
      // Recess the regional mesh beneath the NAC patch, preserving the
      // original surface outside its blended boundary.
      const recess = id !== 'moon' ? 0 : 0.0016 * MathUtils.smoothstep(peakDistance(p), 0, 650);
      p.multiplyScalar((1 + height - recess) * radius);
      positions.setXYZ(i, p.x, p.y, p.z);
      colors.setXYZ(i++, color.r, color.g, color.b);
    }
  const tris = shapedRocks
    ? coarse ? (ioFineIndices ??= gridIndices(fineSegments, clinker)) : (ioIndices ??= gridIndices(segments, clinker))
    : coarse ? (fineIndices ??= gridIndices(fineSegments)) : indices;
  const base = new Vector3(),
    normal = new Vector3();
  const along = new Vector3(), across = new Vector3();
  for (let r = 0; r < rockCount; r++) {
    const seed = 1 + key * rockCount + r;
    direction(face, u + rand(seed * 71), v + rand(seed * 73), dir);
    sample(dir, id, color);
    toBody(dir, normal);
    const mapped = id === 'mars' ? melasWeight(Math.atan2(-normal.z, normal.x),
      Math.asin(normal.y), normal.y > 0 ? 'olympus' : 'melas') : 0;
    const size = (1 - mapped) *
      (id === 'moon' && elevation(toBody(dir, body)) ? 0 : 1) *
      (0.00009 + 0.00038 * rand(seed * 97) ** 5) *
      (id === 'europa' ? 0.55 : 1);
    base.copy(normal).multiplyScalar(1 + groundHeight(dir, id) - size * 0.23);
    color.multiplyScalar(0.39 + 0.41 * rand(seed * 43));
    const angle = rand(seed) * 6.28;
    const breadth = .52 + .43 * rand(seed * 31);
    const height = .63 + .24 * rand(seed * 17);
    if (shapedRocks) {
      along.set(0, 1, 0);
      if (Math.abs(normal.y) > .98) along.set(1, 0, 0);
      along.cross(normal).normalize().applyAxisAngle(normal, angle);
      across.crossVectors(normal, along);
    }
    for (let j = 0; j < vertex.count; j++) {
      p.fromBufferAttribute(vertex, j);
      if (shapedRocks) {
        // A canted cap, chipped shoulders and a wide buried foot. Keep
        // relief below the flight clearance even for the largest slab.
        const chip = .8 + .3 * rand(seed * 151 + j);
        const x = p.x * chip, y = p.y * chip;
        const top = Math.min(.71, p.z * chip + .17 * x - .12 * y);
        p.copy(along).multiplyScalar(1.12 * x)
          .addScaledVector(across, y * breadth)
          .addScaledVector(normal, top * height);
      } else p.applyAxisAngle(normal, angle);
      p.multiplyScalar(size).add(base).multiplyScalar(radius);
      positions.setXYZ(i, p.x, p.y, p.z);
      colors.setXYZ(i, color.r, color.g, color.b);
      i++;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colors);
  geometry.setIndex(tris.clone());
  geometry.computeVertexNormals();
  // The triangle fan at a boundary only sees one side. Use symmetric
  // samples in the same tangent basis on both sides, including cube corners.
  const tangent = new Vector3(),
    bitangent = new Vector3(),
    probe = new Vector3();
  const step = coarse ? 0.00019 : 0.00074;
  const slope = (along: Vector3) => {
    const h1 = sample(probe.copy(dir).addScaledVector(along, step).normalize(), id, color);
    const h2 = sample(probe.copy(dir).addScaledVector(along, -step).normalize(), id, color);
    return (h1 - h2) / (2 * step);
  };
  for (let row = 0; row < n; row++)
    for (let col = 0; col < n; col++) {
      if (row > 0 && row < steps && col > 0 && col < steps) continue;
      direction(face, u + col / steps, v + row / steps, dir);
      if (Math.abs(dir.z) > 0.85) tangent.set(0, 1, 0);
      else tangent.set(0, 0, 1);
      tangent.cross(dir).normalize();
      bitangent.crossVectors(dir, tangent);
      normal
        .copy(dir)
        .addScaledVector(tangent, -slope(tangent))
        .addScaledVector(bitangent, -slope(bitangent))
        .normalize();
      toBody(normal, p);
      geometry.attributes.normal.setXYZ(row * n + col, p.x, p.y, p.z);
    }
  geometry.boundingSphere = new Sphere(
    toBody(tile.center, new Vector3()).multiplyScalar(radius),
    radius * 0.04,
  );
  if (coarse) addCoarseSurface(geometry, coarse);
  return geometry;
}

// Each fine triangle lies inside one original triangle. Reconstruct the
// original surface at its vertices so distance blending preserves the
// coarse silhouette, lighting and color when a tile leaves the near set.
function addCoarseSurface(fine: BufferGeometry, coarse: BufferGeometry) {
  const ratio = fineSegments / segments;
  for (const name of ['position', 'normal', 'color']) {
    const source = coarse.getAttribute(name).array;
    const attr = fine.getAttribute(name).clone();
    const out = attr.array;
    let index = 0;
    for (let row = 0; row <= fineSegments; row++) {
      const j = Math.min(segments - 1, Math.floor(row / ratio));
      const v = row / ratio - j;
      for (let col = 0; col <= fineSegments; col++) {
        const i = Math.min(segments - 1, Math.floor(col / ratio));
        const u = col / ratio - i;
        const a = 3 * (j * (segments + 1) + i),
          b = a + 3 * (segments + 1);
        for (let k = 0; k < 3; k++) {
          out[index++] =
            u + v <= 1
              ? (1 - u - v) * source[a + k] + u * source[a + 3 + k] + v * source[b + k]
              : (u + v - 1) * source[b + 3 + k] + (1 - v) * source[a + 3 + k] + (1 - u) * source[b + k];
        }
      }
    }
    fine.setAttribute('base_' + name, attr);
  }
}

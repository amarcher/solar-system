import { BufferGeometry, Float32BufferAttribute, PlaneGeometry, Vector2 } from 'three';

import { marsRegions, parallel, summitPair, type MarsRegion } from '../features/pilot/melas';

export const melasPlate = {
  instrument: 'mola',
  src: '/terrain/melas.bin',
  label: 'Melas Chasma',
  credit: 'NASA / MGS MOLA · Gridded elevations include interpolation. Illustrated color and light.',
  source:
    'https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg128/megt00n270hb.xml',
} as const;

export const olympusPlate = {
  ...melasPlate,
  src: '/terrain/olympus.bin',
  label: 'Olympus Mons',
  source:
    'https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg128/megt44n180hb.xml',
} as const;

// A subset of the same signed, north-first crop used by the browser.
// Use each sample once. Longitude contracts at the central latitude.
const cols = 256,
  rows = 192;
const step = 0.006;
export const regionWidth = (region?: MarsRegion) => step * (cols - 1) * parallel(region);
export const width = regionWidth();
export const height = step * (rows - 1);
export const metre = step / 463.0576672;
export type Relief = { region?: MarsRegion; raised: boolean; marks: Vector2[]; grid?: DataView };
export function reliefView(region: MarsRegion = 'melas'): Relief {
  return { region, raised: true, marks: [] };
}
export function samplePoint(u: number, v: number, grid: DataView, region: MarsRegion = 'melas') {
  const x = Math.round(Math.min(1, Math.max(0, u)) * (cols - 1));
  const y = Math.round((1 - Math.min(1, Math.max(0, v))) * (rows - 1));
  const elevation = grid.getInt16(2 * ((128 + y) * 768 + 128 + x));
  return {
    index: y * cols + x,
    x: regionWidth(region) * (x / (cols - 1) - 0.5),
    y: height * (0.5 - y / (rows - 1)),
    elevation,
    relief: elevation - marsRegions[region].datum,
  };
}
export function canyonGeometry(grid: DataView, region?: MarsRegion) {
  const geometry = new PlaneGeometry(regionWidth(region), height, cols - 1, rows - 1);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    position.setZ(i, metre * samplePoint(uv.getX(i), uv.getY(i), grid, region).relief);
  }
  geometry.computeVertexNormals();
  return geometry;
}
// Close the exposed edges down to a cut plane below the lowest sample.
// The side walls are a model base, not inferred subsurface geology.
export function sectionGeometry(top: PlaneGeometry) {
  const rim = [];
  for (let x = 0; x < cols - 1; x++) rim.push(x);
  for (let y = 0; y < rows - 1; y++) rim.push(y * cols + cols - 1);
  for (let x = cols - 1; x > 0; x--) rim.push((rows - 1) * cols + x);
  for (let y = rows - 1; y > 0; y--) rim.push(y * cols);
  const pos = top.attributes.position;
  const vertices = [],
    indices = [];
  for (const index of rim) {
    const x = pos.getX(index),
      y = pos.getY(index);
    const i = vertices.length / 3,
      j = (i + 2) % (rim.length * 2);
    vertices.push(x, y, pos.getZ(index), x, y, -0.048);
    indices.push(i, j, i + 1, i + 1, j, j + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  return geometry;
}

export function readings(view: Relief) {
  const grid = view.grid;
  return grid ? view.marks.map((uv) => samplePoint(uv.x, uv.y, grid, view.region)) : [];
}
export function summitMarks() {
  return summitPair
    .split('-')
    .map(Number)
    .map((i) => new Vector2((i % 256) / 255, 1 - Math.floor(i / 256) / 191));
}
export function melasPair(view: Relief) {
  const [a, b] = readings(view);
  if (!a || !b || a.index === b.index) return;
  return a.index + '-' + b.index;
}
export function melasLink(view: Relief) {
  const pair = melasPair(view);
  if (pair) return '/planets/mars?scene=orbit&terrain=1&' + (view.region ?? 'melas') + '=' + pair;
}
export function reliefCaption(view: Relief) {
  const [a, b] = readings(view);
  const scale = view.raised ? '5× height' : 'True scale';
  if (!a) return marsRegions[view.region ?? 'melas'].label + ' · ' + scale;
  if (!b) return (a.elevation / 1000).toFixed(2) + ' km · ' + scale;
  return 'Δ ' + (Math.abs(a.elevation - b.elevation) / 1000).toFixed(2) + ' km · ' + scale;
}
export function reliefBrief(view: Relief, platform: 'xr' | 'vr' | 'browser' = 'xr') {
  const [a, b] = readings(view);
  return (
    (view.region === 'olympus'
      ? 'Olympus Mons summit calderas on Mars. '
      : 'Melas Chasma in Valles Marineris on Mars. ') +
    (platform !== 'browser' ? 'A stationary 3D relief map in front of you. ' : 'A shaded elevation map. ') +
    melasPlate.credit +
    ' ' +
    (platform === 'browser'
      ? ''
      : view.raised
        ? 'Height exaggerated fivefold. Offer “true scale”. '
        : 'Height at map scale. Offer “raise the terrain”. ') +
    (a && b
      ? 'The two selected points differ by about ' +
        (Math.abs(a.elevation - b.elevation) / 1000).toFixed(2) +
        ' km in elevation. This is the difference between these points only. Tap to start a new pair.'
      : a
        ? 'The first point is about ' +
          (a.elevation / 1000).toFixed(2) +
          ' km relative to the Martian reference level. Select a second point.'
        : 'Select the rim and floor to compare their elevations. Measurements use unexaggerated data.') +
    (platform === 'vr' && !a
      ? view.region === 'olympus'
        ? ' Offer “enter the caldera” for a stationary hover facing the western rim.'
        : ' Offer “enter the canyon” for a stationary hover on a suggested route up the scarp.'
      : '') +
    (melasPair(view)
      ? platform === 'browser'
        ? ' Say “fly this route” to follow the selected path.'
        : platform === 'vr'
          ? ' Offer “fly this route” for a stationary hover at the first pin, facing the second. Wait for consent.'
          : ' After leaving XR, choose Fly this route to travel from the first point to the second in the browser.'
      : '') +
    ' Say “back” to return.'
  );
}

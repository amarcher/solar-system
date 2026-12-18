import { MathUtils, Vector2, Vector3 } from 'three';
import { elevation, lunarRadius, tycho } from './tycho';

// NAC_DTM_TYCHOPK v1.9 GeoTIFF. Original 2 m pixel centers, starting
// at column 4864 and row 13176. Use the TIFF projection, not Tycho's
// slightly different IAU center or the regional tangent plane.
export const columns = 3073,
  rows = 6657;
const parallel = lunarRadius * Math.cos(MathUtils.degToRad(-43.3));
const meridian = MathUtils.degToRad(-11.4);
const west = -11842 + 2 * 4864 + 1,
  north = -1284704 - 2 * 13176 - 1;
export function peakBody(x: number, y: number, out: Vector3) {
  const lon = meridian + (west + 2 * x) / parallel;
  const lat = (north - 2 * y) / lunarRadius;
  return out.set(-Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
}
export const summit = peakBody(1539, 1607, new Vector3());
export function peakPixel(p: Vector3, out: Vector2) {
  return out.set(
    ((Math.atan2(p.z, -p.x) - meridian) * parallel - west) / 2,
    (north - Math.asin(p.y) * lunarRadius) / 2,
  );
}
export function edgeDistance(x: number, y: number) {
  return 2 * Math.min(x, y, columns - 1 - x, rows - 1 - y);
}
let grid: Int16Array | undefined;
let request: Promise<void> | undefined;
export function hasPeak() {
  return !!grid && !!elevation(tycho);
}
export function loadPeak() {
  return (request ??= fetch('/terrain/tycho-peak.bin')
    .then(async (response) => {
      if (!response.ok || !response.body) throw Error('Peak unavailable');
      const bytes = await new Response(
        response.body.pipeThrough(new DecompressionStream('gzip')),
      ).arrayBuffer();
      if (bytes.byteLength !== columns * rows * 2) throw Error('Incomplete peak data');
      const a = new Int16Array(bytes);
      for (let i = columns; i < a.length; i++) a[i] += a[i - columns];
      for (let j = 0; j < a.length; j += columns) for (let i = j + 1; i < j + columns; i++) a[i] += a[i - 1];
      grid = a;
    })
    .catch((error) => {
      request = undefined;
      throw error;
    }));
}
const coord = new Vector2();
export function peakDistance(p: Vector3) {
  if (!grid || p.dot(tycho) < 0.9998 || !hasPeak()) return -Infinity;
  const { x, y } = peakPixel(p, coord);
  return edgeDistance(x, y);
}
export function peakMeters(x: number, y: number) {
  return grid![y * columns + x] / 4;
}
// Same diagonal as the native-resolution mesh beneath the camera.
export function peakGround(p: Vector3) {
  const edge = peakDistance(p);
  if (edge <= 0) return;
  const { x, y } = coord,
    i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j;
  const right = peakMeters(i + 1, j),
    down = peakMeters(i, j + 1);
  const h =
    u + v <= 1
      ? (1 - u - v) * peakMeters(i, j) + u * right + v * down
      : (u + v - 1) * peakMeters(i + 1, j + 1) + (1 - v) * right + (1 - u) * down;
  return 0.004 + blendPeak(p, h, edge) / lunarRadius;
}
export function blendPeak(p: Vector3, h: number, edge: number) {
  if (edge >= 520) return h;
  return MathUtils.lerp(elevation(p)!.meters, h, MathUtils.smoothstep(edge, 0, 520));
}

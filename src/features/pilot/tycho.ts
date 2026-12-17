import { MathUtils, Vector3 } from 'three';

// The pilot Moon's -X meridian faces Earth, +Z is east and +Y is north.
const lat = MathUtils.degToRad(-43.3),
  lon = MathUtils.degToRad(-11.22);
export const tycho = new Vector3(
  -Math.cos(lat) * Math.cos(lon),
  Math.sin(lat),
  Math.cos(lat) * Math.sin(lon),
);
export const east = new Vector3(Math.sin(lon), 0, Math.cos(lon));
export const lunarNorth = new Vector3().crossVectors(tycho, east);
export const lunarRadius = 1737400;
// Land south of the central massif, on the floor rather than the summit.
export const floorSite = tycho
  .clone()
  .addScaledVector(east, -3200 / lunarRadius)
  .addScaledVector(lunarNorth, -10500 / lunarRadius)
  .normalize();
export function hitsTycho(point: Vector3, portrait = false) {
  return point.dot(tycho) > Math.cos(portrait ? 0.12 : 0.055);
}
let pixels: DataView | undefined;
let request: Promise<void> | undefined;
export function loadTycho() {
  return (request ??= fetch('/terrain/tycho.bin')
    .then(async (response) => {
      if (!response.ok) throw Error('Tycho unavailable');
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength !== 1024 * 1024 * 2) throw Error('Incomplete Tycho terrain');
      pixels = new DataView(bytes);
    })
    .catch((error) => {
      request = undefined;
      throw error;
    }));
}
export function elevation(body: Vector3, data = pixels) {
  const d = body.dot(tycho);
  if (!data || d < 0.998) return;
  const scale = lunarRadius / (128 * d);
  const x = 511.5 + body.dot(east) * scale,
    y = 511.5 - body.dot(lunarNorth) * scale;
  const edge = Math.max(Math.abs(x - 511.5), Math.abs(y - 511.5));
  if (edge >= 511) return;
  const i = Math.floor(x),
    j = Math.floor(y),
    offset = (j * 1024 + i) * 2;
  const top = MathUtils.lerp(data.getInt16(offset, true), data.getInt16(offset + 2, true), x - i);
  const bottom = MathUtils.lerp(
    data.getInt16(offset + 2048, true),
    data.getInt16(offset + 2050, true),
    x - i,
  );
  return { meters: MathUtils.lerp(top, bottom, y - j), weight: 1 - MathUtils.smoothstep(edge, 404, 511) };
}

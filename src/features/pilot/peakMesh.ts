import { peakPhotos, photoPixel } from './peakPhoto';
import {
  BufferGeometry,
  Float32BufferAttribute,
  MathUtils,
  Mesh,
  Vector2,
  Vector3,
  type Group,
  type MeshStandardMaterial,
} from 'three';
import { blendPeak, columns, edgeDistance, hasPeak, peakBody, peakMeters, peakPixel, rows } from './peak';
import { lunarRadius, tycho } from './tycho';

const cells = 64,
  stride = cells + 1;
const faces: number[] = [];
for (let j = 0; j < cells; j++)
  for (let i = 0; i < cells; i++) {
    const a = j * stride + i,
      b = a + stride;
    faces.push(a, b, a + 1, a + 1, b, b + 1);
  }
// Short vertical skirts cover the edges between adjacent sample spacings.
const perimeter: number[] = [];
for (let i = 0; i < cells; i++) perimeter.push(i);
for (let i = 0; i < cells; i++) perimeter.push(cells + i * stride);
for (let i = 0; i < cells; i++) perimeter.push(stride * stride - 1 - i);
for (let i = 0; i < cells; i++) perimeter.push((cells - i) * stride);
const indices = faces.slice();
perimeter.forEach((a, i) => {
  const j = (i + 1) % perimeter.length,
    b = perimeter[j],
    c = stride * stride;
  indices.push(a, b, c + i, b, c + j, c + i);
});
export function peakTile(x0: number, y0: number, step: number, radius: number) {
  const count = stride * stride + perimeter.length;
  const positions = new Float32BufferAttribute(count * 3, 3),
    colors = new Float32BufferAttribute(count * 3, 3);
  // Keep projection coordinates within a tile of zero. At floor height,
  // subtracting a lunar radius in a float32 model-view transform produces
  // centimetres of apparent movement as the camera rotates.
  const mid = (cells * step) / 2;
  const origin = new Vector3();
  peakBody(x0 + mid, y0 + mid, origin);
  origin.multiplyScalar(radius * (1.004 + peakMeters(x0 + mid, y0 + mid) / lunarRadius));
  const body = new Float32BufferAttribute(count * 3, 3);
  const p = new Vector3();
  function storeVertex(index: number) {
    body.setXYZ(index, p.x, p.y, p.z);
    positions.setXYZ(index, p.x - origin.x, p.y - origin.y, p.z - origin.z);
  }
  const uv = new Float32BufferAttribute(count * 2, 2),
    pixel = new Vector2();
  let k = 0;
  for (let j = 0; j <= cells; j++)
    for (let i = 0; i <= cells; i++) {
      const x = x0 + i * step,
        y = y0 + j * step;
      photoPixel(x, y, pixel);
      uv.setXY(k, pixel.x, pixel.y);
      peakBody(x, y, p);
      const edge = edgeDistance(x, y);
      const h = blendPeak(p, peakMeters(x, y), edge);
      const shade = 0.315 * (0.8 + h * 0.00006);
      // Tuck the very edge under the regional mesh.
      p.multiplyScalar(radius * (1.004 + (h - 200 * (1 - MathUtils.smoothstep(edge, 0, 180))) / lunarRadius));
      storeVertex(k);
      colors.setXYZ(k++, shade, shade * 0.945, shade * 0.89);
    }
  for (const a of perimeter) {
    p.fromBufferAttribute(positions, a)
      .add(origin)
      .multiplyScalar(1 - (4 * step) / lunarRadius);
    storeVertex(k);
    uv.copyAt(k, uv, a);
    colors.setXYZ(k++, colors.getX(a), colors.getY(a), colors.getZ(a));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('moonPosition', body);
  geometry.setAttribute('uv', uv);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colors);
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute('normal');
  // Use samples on both sides of each tile boundary. One-sided triangle
  // normals otherwise reveal a rectangular grid on sunlit slopes.
  const east = new Vector3(),
    south = new Vector3(),
    temp = new Vector3();
  function surface(x: number, y: number, v: Vector3) {
    x = MathUtils.clamp(x, 0, columns - 1);
    y = MathUtils.clamp(y, 0, rows - 1);
    peakBody(x, y, v);
    return v.multiplyScalar(lunarRadius * 1.004 + blendPeak(v, peakMeters(x, y), edgeDistance(x, y)));
  }
  perimeter.forEach((a, i) => {
    const x = x0 + (a % stride) * step,
      y = y0 + Math.floor(a / stride) * step;
    surface(x + step, y, east).sub(surface(x - step, y, temp));
    surface(x, y + step, south).sub(surface(x, y - step, temp));
    p.crossVectors(south, east).normalize();
    normals.setXYZ(a, p.x, p.y, p.z);
    normals.setXYZ(stride * stride + i, p.x, p.y, p.z);
  });
  geometry.setIndex(indices);
  return { geometry, origin };
}

// Split only the blocks near the observer. Cache unchanged geometry as the
// camera moves. At level zero each triangle spans original NAC samples.
export function peakStream() {
  const active = new Map<string, Mesh>(),
    keep = new Set<string>();
  const pixel = new Vector2(),
    last = new Vector2(Infinity, Infinity);
  let lastDetail = 0;
  let photos: ReturnType<typeof peakPhotos> | undefined;
  function clear() {
    photos?.dispose();
    photos = undefined;
    for (const mesh of active.values()) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    active.clear();
    last.set(Infinity, Infinity);
  }
  function update(
    group: Group,
    material: MeshStandardMaterial,
    p: Vector3,
    radius: number,
    detailMeters = 0,
  ) {
    if (!hasPeak() || p.dot(tycho) < 0.989) {
      if (active.size) clear();
      return;
    }
    peakPixel(p, pixel);
    if (lastDetail === detailMeters && last.distanceToSquared(pixel) < 16 ** 2) return;
    lastDetail = detailMeters;
    const atlas = (photos ??= peakPhotos(material));
    last.copy(pixel);
    keep.clear();
    function visit(x: number, y: number, step: number) {
      const side = cells * step,
        half = side / 2;
      const dx = Math.max(0, Math.abs(pixel.x - x - half) - half),
        dy = Math.max(0, Math.abs(pixel.y - y - half) - half);
      if (step > 1 && dx * dx + dy * dy < Math.max(side, detailMeters / 2) ** 2) {
        visit(x, y, step / 2);
        visit(x + half, y, step / 2);
        visit(x, y + half, step / 2);
        visit(x + half, y + half, step / 2);
        return;
      }
      const key = x + ':' + y + ':' + step;
      keep.add(key);
      const surface = atlas.material(x, y, step, dx * dx + dy * dy);
      const previous = active.get(key);
      if (previous) {
        previous.material = surface;
        return;
      }
      const { geometry, origin } = peakTile(x, y, step, radius);
      const mesh = new Mesh(geometry, surface);
      mesh.position.copy(origin);
      mesh.userData.destination = { kind: 'moon', id: 'moon', name: 'The Moon' };
      active.set(key, mesh);
      group.add(mesh);
    }
    for (let y = 0; y < rows - 1; y += 1024)
      for (let x = 0; x < columns - 1; x += 1024)
        if (y + 1024 < rows) visit(x, y, 16);
        else {
          visit(x, y, 8);
          visit(x + 512, y, 8);
        }
    atlas.trim();
    for (const [key, mesh] of active)
      if (!keep.has(key)) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        active.delete(key);
      }
  }
  return { update, clear };
}

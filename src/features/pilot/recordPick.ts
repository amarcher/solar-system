import { Mesh, Ray, ShaderMaterial, Vector3, type Camera, type Scene, type Vector4 } from 'three';

// The stroke is widened in the vertex shader. Its flat source plane is
// neither the hit region nor a reliable indicator of visibility.
export function recordCenter(line: Mesh, camera: Camera, width: number, height: number) {
  if (!line.visible || !(line.material instanceof ShaderMaterial)) return;
  for (let node = line.parent; node; node = node.parent) if (!node.visible) return;
  const center = line.getWorldPosition(new Vector3());
  const origin = new Vector3().setFromMatrixPosition(camera.matrixWorld);
  const ray = new Ray(origin, center.clone().sub(origin).normalize());
  const { jupiter, disks } = line.material.uniforms;
  const masked = (disk: Vector4, pad: number) =>
    disk.w > 0 && ray.distanceToPoint(new Vector3(disk.x, disk.y, disk.z)) < disk.w * pad;
  if (masked(jupiter.value, 1.02) || disks.value.some((disk: Vector4) => masked(disk, 1.1))) return;
  const point = (y: number) => {
    const p = line.localToWorld(new Vector3(0, y, 0)).project(camera);
    return p.set((1 + p.x) * width / 2, (1 - p.y) * height / 2, p.z);
  };
  const mid = point(0);
  if (Math.abs(mid.z) > 1 || point(-0.5).distanceTo(point(0.5)) < 14) return;
  return mid;
}

export function pickRecord(scene: Scene, camera: Camera, el: HTMLCanvasElement, x: number, y: number) {
  const box = el.getBoundingClientRect();
  let distance = 20;
  let hit: 'io' | 'europa' | undefined;
  for (const id of ['io', 'europa'] as const) {
    const line = scene.getObjectByName('Conjunction count ' + id);
    if (!(line instanceof Mesh)) continue;
    const mid = recordCenter(line, camera, box.width, box.height);
    if (!mid) continue;
    const d = Math.hypot(x - box.left - mid.x, y - box.top - mid.y);
    if (d < distance) {
      distance = d;
      hit = id;
    }
  }
  return hit;
}

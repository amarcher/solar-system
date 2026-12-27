import { galilean } from '../pilot/galileanSky';
import { pickIoSite, type IoSite } from '../pilot/ioHeat';
import { hitsTycho } from '../pilot/tycho';
import { sourcePoint } from './lens';
import { Points, Mesh, Raycaster, Vector2, type Camera, type Scene, type Vector3 } from 'three';

export interface Destination {
  kind: 'planet' | 'moon' | 'sun';
  id: string;
  name: string;
  caster?: import('../pilot/ioTransit').Caster;
  groundPoint?: number[];
  site?: number[];
  hotSpot?: IoSite;
  craftPart?: import('../dragonfly/parts').CraftPart;
  feature?: 'tycho'|'dragonfly'|'return-site';
}

// Test the rendered surfaces, excluding the enlarged invisible hit spheres,
// labels, beam planes and halos. The nearest solid surface blocks taps.
export function createPicker(scene: Scene, camera: Camera, el: HTMLCanvasElement) {
  const ray = new Raycaster();
  const point = new Vector2();
  const bodies: Mesh[] = [];
  const ground: Mesh[] = [];
  const local = new Vector2();
  return (x: number, y: number, shadowAt?: (point: Vector3) => Destination['caster']): Destination | undefined => {
    const rect = el.getBoundingClientRect();
    point.set(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2);
    // Avoid exact sphere vertices where both adjacent triangles can miss
    // the central ray due to floating point rounding.
    point.addScalar(1e-7);
    ground.length = 0;
    bodies.length = 0;
    scene.traverseVisible((object) => {
      if (!(object instanceof Mesh) || !object.userData.destination) return;
      if (camera.userData.groundId && object.userData.destination.id === camera.userData.groundId)
        ground.push(object);
      else bodies.push(object);
    });
    if (ground.length) {
      ray.setFromCamera(local.copy(point).multiplyScalar(camera.userData.moonLens.y), camera);
      const surface = ray.intersectObjects(ground, false)[0];
      if (surface) {
        const body = surface.object.userData.destination;
        if (galilean(body.id) && surface.object.parent?.name === 'surface-tiles-' + body.id)
          return { ...body, groundPoint: surface.object.worldToLocal(surface.point).normalize().toArray() };
        return body;
      }
    }
    if (camera.userData.moonLens) sourcePoint(point, rect.width / rect.height, camera.userData.moonLens);
    ray.setFromCamera(point, camera);
    const hit = ray.intersectObjects(bodies, false)[0];
    if (!hit) return;
    const body = hit.object.userData.destination;
    if (body.id === 'jupiter' && shadowAt) {
      const caster = shadowAt(hit.point);
      if (caster) return { ...body, caster };
    }
    if (body.id === 'io') {
      const map = hit.object.children.find((child) => child instanceof Points && child.userData.ioHeat);
      if (map instanceof Points && map.visible) {
        const hotSpot = pickIoSite(map, camera, point, rect.width, rect.height);
        if (hotSpot) return { ...body, hotSpot };
      }
    }
    const terrain = body.kind === 'moon' && (body.id === 'moon' || galilean(body.id));
    if ((!terrain && body.kind !== 'planet') || hit.object.name === 'rings') return body;
    const site = hit.object.worldToLocal(hit.point).normalize();
    if (hit.object.userData.lunarGlobe && hitsTycho(site, rect.width / rect.height < 0.8))
      return { ...body, feature: 'tycho', name: 'Tycho' };
    return { ...body, site: site.toArray() };
  };
}

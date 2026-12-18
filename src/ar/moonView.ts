import { Quaternion, Vector3 } from 'three';
import { galilean } from '../features/pilot/galileanSky';
import { launch } from '../features/pilot/flight';
import { toBody } from '../features/pilot/relief';
import { readView } from '../features/pilot/viewpoint';
import { SkyFrame } from '../features/pilot/skyFrame';
import { moonSite } from './moonSite';

// Installed links carry the original moon path. A browser transfer carries
// the same identifier in /ar's query, since the pathname changes there.
export function moonView(link: string) {
  if (link.length > 8192) return;
  const address = link.split('#', 1)[0];
  const path = address.split('?', 1)[0];
  const browser = path === '/ar' || path === '/ar/';
  const match = /^\/planets\/jupiter\/moons\/([a-z]+)\/?$/.exec(path);
  if (!match && !browser) return;
  const search = address.slice(path.length);
  const params = new URLSearchParams(search);
  const id = match?.[1] ?? params.get('moon') ?? undefined;
  if (!galilean(id) || params.get('scene') !== 'orbit' || !params.has('viewpoint')) return;
  for (const key of ['moon', 'viewpoint', 'scene', 'phases'])
    if (params.getAll(key).length > 1) return;
  const view = readView('orbit', search, id);
  if (!view || (params.has('phases') && !view.phases)) return;

  const cruise = view.aim.cruise ?? launch(id);
  const orientation = new Quaternion().fromArray(cruise.orientation).normalize();
  const normal = toBody(new Vector3(0, 0, 1).applyQuaternion(orientation), new Vector3());
  // Compose only horizontal yaw. The headset supplies pitch, roll and optics.
  orientation.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), view.aim.yaw));
  return {
    id, normal, paused: view.paused,
    frame: () => new SkyFrame(view.phases),
    enter(head: Vector3, facing: Vector3) {
      const anchor = moonSite(id, head, facing);
      Object.assign(anchor.cruise, {
        orientation: orientation.toArray(), height: cruise.height, clearance: cruise.clearance,
      });
      return anchor;
    },
  };
}

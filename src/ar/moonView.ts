import { Quaternion, Vector3 } from 'three';
import { galilean, type Companion } from '../features/pilot/galileanSky';
import { launch, type Cruise } from '../features/pilot/flight';
import { toBody } from '../features/pilot/relief';
import { readView, viewLink } from '../features/pilot/viewpoint';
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
  const site = { ...cruise, orientation: orientation.toArray() };
  return {
    id, normal, site, paused: view.paused,
    meanSky: view.meanSky,
    frame: () => new SkyFrame(view.phases),
    enter(head: Vector3, facing: Vector3) {
      const anchor = moonSite(id, head, facing);
      Object.assign(anchor.cruise, {
        orientation: [...site.orientation], height: cruise.height, clearance: cruise.clearance,
      });
      return anchor;
    },
  };
}

// Return just the simulated flight frame. The physical tracking origin,
// headset attitude, room offsets and controller poses never enter the URL.
export function moonReturn(origin: string, id: Companion, cruise: Cruise, skyFrame: SkyFrame, meanSky = false) {
  const link = viewLink(origin, { planet: 'jupiter', moon: id, level: 'surface' }, {
    aim: { cruise, yaw: 0, pitch: 0, zoom: 1, manual: true },
    skyFrame, meanSky, paused: true,
  });
  if (link && readView('orbit', new URL(link).search, id)) return { href: link, moon: id };
}

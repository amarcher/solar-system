import { Quaternion, Vector3 } from 'three';
import { galilean, type Companion } from '../features/pilot/galileanSky';
import { launch, type Cruise } from '../features/pilot/flight';
import { toBody } from '../features/pilot/relief';
import { readView, viewLink, type MoonDisplay } from '../features/pilot/viewpoint';
import { SkyFrame } from '../features/pilot/skyFrame';
import { flyoverWorld, isFlyover } from '../features/pilot/expedition';
import { moonLaunch } from '../features/pilot/moonLaunch';
import { moonSite } from './moonSite';

// Installed links carry the original moon path. A browser transfer carries
// the same identifier in /ar's query, since the pathname changes there.
export function moonView(link: string) {
  if (link.length > 8192) return;
  const address = link.split('#', 1)[0];
  const path = address.split('?', 1)[0];
  const browser = path === '/ar' || path === '/ar/';
  const match = /^\/planets\/jupiter\/moons\/([a-z]+)\/?$/.exec(path);
  if (!match && !browser && path !== '/') return;
  const search = address.slice(path.length);
  const params = new URLSearchParams(search);
  for (const key of ['moon', 'viewpoint', 'scene', 'phases', 'rise'])
    if (params.getAll(key).length > 1) return;
  const scene = params.get('scene') ?? '';
  // Start at the film's launch site. Only the viewer initiates motion in XR.
  const rise = scene === 'resonance' && params.get('rise') === 'europa';
  if (rise && ['journey', 'follow', 'pull', 'alignment', 'compare', 'section'].some(key => params.has(key))) return;
  const named = rise ? 'europa' : scene === 'europa' ? scene : isFlyover(scene) ? flyoverWorld[scene] : undefined;
  if (named) {
    if (match || params.has('moon') || params.has('viewpoint') || params.has('phases')) return;
  } else if (path === '/' || scene !== 'orbit' || !params.has('viewpoint')) return;
  const id = named ?? match?.[1] ?? params.get('moon') ?? undefined;
  if (!galilean(id)) return;
  const view: ReturnType<typeof readView> = named
    ? { aim: moonLaunch(id, true), paused: false }
    : readView('orbit', search, id);
  if (!view || (params.has('phases') && !view.phases)) return;

  return {
    ...moonPose(id, view.aim.cruise ?? launch(id), view.aim.yaw),
    rise,
    paused: view.paused,
    meanSky: view.meanSky,
    localTide: view.localTide,
    frame: () => new SkyFrame(view.phases),
  };
}

// Capture the current simulated site without carrying flight momentum,
// room offsets or physical head rotation back into the model.
export function moonPose(id: Companion, cruise: Cruise, yaw = 0) {
  const orientation = new Quaternion().fromArray(cruise.orientation).normalize();
  const normal = toBody(new Vector3(0, 0, 1).applyQuaternion(orientation), new Vector3());
  // Compose only horizontal yaw. The headset supplies pitch, roll and optics.
  orientation.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), yaw));
  const site = { ...cruise, moving: false, speed: 0, orientation: orientation.toArray() };
  return {
    id, normal, site,
    enter(head: Vector3, facing: Vector3) {
      const anchor = moonSite(id, head, facing);
      Object.assign(anchor.cruise, {
        orientation: [...site.orientation], height: site.height, clearance: site.clearance,
      });
      return anchor;
    },
  };
}

// Return just the simulated flight frame. The physical tracking origin,
// headset attitude, room offsets and controller poses never enter the URL.
export function moonReturn(origin: string, id: Companion, cruise: Cruise, skyFrame: SkyFrame, display?: MoonDisplay) {
  const link = viewLink(origin, { planet: 'jupiter', moon: id, level: 'surface' }, {
    aim: { cruise, yaw: 0, pitch: 0, zoom: 1, manual: true },
    skyFrame, meanSky: display?.meanSky, localTide: display?.localTide, paused: true,
  });
  if (link && readView('orbit', new URL(link).search, id)) return { href: link, moon: id };
}

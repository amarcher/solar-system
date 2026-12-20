import type { Companion } from './galileanSky';
import { launch, siteCruise } from './flight';
import { ioPlainsSite } from './ioEruption';
import { siteUp } from './relief';

// Shared headings in the rotating surface frame. Look along the lava field,
// across the grooves, and toward the far wall of the Callisto basin.
export const moonFraming = {
  io: { yaw: .19, pitch: -.48, clearance: .00078 },
  europa: { yaw: 0, pitch: 0, clearance: .00068 },
  ganymede: { yaw: .52, pitch: -.82, clearance: .0035 },
  callisto: { yaw: -.12, pitch: -.85, clearance: .0038 },
};

export function moonLaunch(id: Companion, headset: boolean) {
  const { yaw, pitch, clearance } = moonFraming[id];
  // Keep the original moving web approach. In a headset start at rest
  // above the local ground, with room to lean, and leave pitch to tracking.
  const height = headset ? Math.max(.002, clearance) : clearance;
  const cruise = id === 'io' || headset
    ? siteCruise(id, id === 'io' ? ioPlainsSite() : siteUp, undefined, height)
    : launch(id);
  cruise.clearance = height;
  cruise.tilt = 1;
  cruise.moving = false;
  return { cruise, yaw, pitch: headset ? 0 : pitch, zoom: 1 };
}

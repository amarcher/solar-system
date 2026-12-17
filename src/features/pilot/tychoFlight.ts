import { summit, hasPeak } from './peak';
import { siteCruise } from './flight';
import { floorSite, lunarNorth, lunarRadius } from './tycho';

export function tychoArrival(heightMeters = 60, bearing = hasPeak() ? summit : lunarNorth, site = floorSite) {
  const cruise = siteCruise('moon', site, bearing, heightMeters / lunarRadius);
  cruise.tilt = 1;
  cruise.peak = hasPeak();
  cruise.clearance = cruise.peak ? 85 / lunarRadius : 0.0005;
  cruise.takeoff = 0;
  return { yaw: 0, pitch: -0.16, zoom: 1, cruise };
}

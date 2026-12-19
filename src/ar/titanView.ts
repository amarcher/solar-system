import { inspectFrom } from '../features/dragonfly/inspection';
import type { CraftPart } from '../features/dragonfly/parts';
import { launch } from '../features/pilot/flight';
import { neutral } from '../features/pilot/model';
import { lander, titanFloor } from '../features/pilot/titan';
import type { TitanAnchor } from './titanSite';
import { readView, viewLink } from '../features/pilot/viewpoint';

export function titanView(search: string) {
  const site = new URLSearchParams(search).get('scene');
  if (site !== 'kraken' && site !== 'titan') return;
  const view = readView(site, search);
  const cruise = view?.aim.cruise;
  if (!view || !cruise) return;
  return {
    site, x: cruise.east, z: cruise.south, eye: cruise.height,
    inspection: view.aim.dragonfly, yaw: view.aim.yaw, grounded: !!view.aim.grounded,
    seconds: view.seaTime ?? 0, paused: view.paused, ...(view.rain?{rain:true}:{}),
  } as const;
}

export type TitanView = NonNullable<ReturnType<typeof titanView>>;

// The browser uses a standard eye height above the simulated rig. Do not
// export a headset transform, controller pose or physical eye height.
export function titanReturn(origin: string, anchor: TitanAnchor, seconds: number, inspecting: boolean, part?: CraftPart, rain=false) {
  const { x, z, mare, motion } = anchor;
  const grounded = !mare && motion === 'ground';
  const floor = titanFloor(x, z, mare);
  const height = grounded ? floor + 1.65 : Math.max(floor + 1.45, anchor.screenEye ?? anchor.height + 1.65);
  const aim = neutral();
  aim.mare = mare;
  aim.grounded = grounded;
  aim.yaw = anchor.bearing;
  aim.pitch = grounded ? -.08 : -.14;
  aim.cruise = { ...launch('titan', mare), east: x, south: z, height, moving: false };
  if (inspecting && grounded) {
    const inspection = inspectFrom(aim);
    if (inspection) {
      inspection.yaw = Math.atan2(x - lander.x, z - lander.z);
      // Keep the side the visitor chose. A preset close-up can flip
      // to the opposite side or jump above the craft on XR exit.
      aim.dragonfly = { ...inspection, part };
    }
  }
  const href = viewLink(origin, { level: 'surface', planet: 'saturn', moon: 'titan' },
    { aim, paused: true, seaTime: seconds,rain });
  if (!href || !titanView(new URL(href).search)) return;
  return { href, label: mare ? 'Continue over Kraken Mare' : aim.dragonfly ? 'Inspect Dragonfly' : 'Continue on Titan' };
}

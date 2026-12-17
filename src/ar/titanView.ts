import { readView } from '../features/pilot/viewpoint';

export function titanView(search: string) {
  const site = new URLSearchParams(search).get('scene');
  if (site !== 'kraken' && site !== 'titan') return;
  const view = readView(site, search);
  const cruise = view?.aim.cruise;
  if (!view || !cruise) return;
  return {
    site, x: cruise.east, z: cruise.south, eye: cruise.height,
    inspection: view.aim.dragonfly, yaw: view.aim.yaw, grounded: !!view.aim.grounded,
    seconds: view.seaTime ?? 0, paused: view.paused,
  } as const;
}

export type TitanView = NonNullable<ReturnType<typeof titanView>>;

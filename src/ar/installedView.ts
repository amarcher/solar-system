import { linkedViewSearch } from '../utils/sharedView';
import { inspectFrom } from '../features/dragonfly/inspection';
import { readPull } from '../features/pilot/pullGuide';
import { neutral } from '../features/pilot/model';
import { viewLink } from '../features/pilot/viewpoint';

// For a named scene without a saved pose, offer a stationary, room-scale
// starting point. Generate the same snapshot the web viewer would share.
export function installedView(link: string | null) {
  const search = linkedViewSearch(link);
  if (!search) return;
  const params = new URLSearchParams(search);
  const scene = params.get('scene');
  if (params.has('viewpoint') || scene === 'europa-eclipse' || scene === 'io-transit') return search;

  const aim = neutral();
  const origin = 'https://spaceexplorer.tech';
  if (scene === 'titan' || scene === 'kraken') {
    aim.mare = scene === 'kraken';
    if (!aim.mare) aim.dragonfly = inspectFrom(aim);
    const url = viewLink(origin, { level: 'surface', planet: 'saturn', moon: 'titan' }, { aim, paused: true, rain:params.get('rain')==='1' });
    return url && new URL(url).search;
  }
  const moon = scene === 'europa-flex' ? 'europa' : scene === 'ganymede-flex' ? 'ganymede'
    : scene === 'io-flex' || scene === 'io-heat' ? 'io' : undefined;
  const url = viewLink(origin, {
    level: 'orbit', planet: 'jupiter', moon, feature: scene === 'tide-lineup' ? 'tide-lineup' : undefined,
  }, { aim, paused: true, phase: 0,
    pullPair: scene === 'resonance' ? readPull(params.get('pull')) : undefined,
    acceleration: params.get('quantity') === 'acceleration',
    reference: !!moon && scene !== 'io-heat', insideIo:scene==='io-flex' && params.get('section')==='io', heat: scene === 'io-heat' });
  return url && new URL(url).search;
}

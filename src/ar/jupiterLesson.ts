import { linkedSite } from '../features/pilot/ioHeat';
import { readView } from '../features/pilot/viewpoint';
import { readPull } from '../features/pilot/pullGuide';

// Accept the same bounded snapshot as the flat viewer. Never import its
// camera transform into tracking space, or start an immersive session here.
export function jupiterLesson(search: string) {
  const params = new URLSearchParams(search);
  const scene = params.get('scene');
  if (scene !== 'resonance' && scene !== 'io-flex' && scene !== 'io-heat' &&
      scene !== 'tide-lineup' && scene !== 'europa-flex' && scene !== 'ganymede-flex') return;
  const view = readView(scene, search);
  if (view?.phase === undefined) return;
  const target = scene === 'io-flex' || scene === 'io-heat' ? 'io'
    : scene === 'europa-flex' ? 'europa' : scene === 'ganymede-flex' ? 'ganymede'
    : view.follow ?? 'jupiter';
  // Io can have both the dashed reference and a selected infrared
  // measurement on screen. In XR the latter needs the inspection layer.
  const site = target === 'io' && view.heat ? linkedSite(search) : undefined;
  const lineup = scene === 'tide-lineup';
  const pull = params.get('pull');
  return {
    ioForcing: view.ioForcing,
    insideIo:scene==='io-flex' && params.get('section')==='io' && !view.heat,
    portraitHeat: !!view.portraitHeat, target, lineup, phase: view.phase, elapsed: view.lapElapsed, callisto: view.callisto, pace: view.pace ?? 1,
    circular: !!view.circular, flex: scene === 'io-flex' && !site, site,
    tideSource:view.tideSource,
    tides: target !== 'jupiter' && pull === 'tides',
    acceleration: params.get('quantity') === 'acceleration' && !!(!lineup && target === 'jupiter' ? readPull(pull) : view.fromPair),
    gravity: !lineup && target === 'jupiter' ? readPull(pull) : view.fromPair,
  };
}

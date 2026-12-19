import type { RingVisit } from '../features/rings/edge';
import { rainSource } from '../features/rings/rain';

const cassini = 'https://science.nasa.gov/mission/cassini/faq/';
export const ringChapters = [
  {
    scene: 'ring-wide',
    title: 'A moon held together',
    demo: 'wide',
    source: cassini,
    line: 'Imagine building a moon from 603 loose blocks of ice. Nothing glues them together. What keeps them from drifting apart? Let three hours pass here, far from Saturn.',
    discovery:
      'The pile barely changes. Each piece pulls on every other piece. Try moving the moon closer to Saturn at the same moment. Will the same gravity still hold it together?',
  },
  {
    scene: 'ring-close',
    title: 'A moon comes apart',
    demo: 'tear',
    source: cassini,
    line: 'Start the same pile much closer to Saturn. Now the difference in Saturn’s pull across the pile matters. Follow two pieces as it stretches. Which one races ahead?',
    discovery:
      'Gold started closer to Saturn and pulls ahead of blue. Rewind to watch the split again. This stream is one way a ring could begin. We still don’t know how Saturn got its rings.',
  },
  {
    scene: 'ring-pan',
    title: 'The shepherd',
    demo: 'shepherd',
    source: 'https://science.nasa.gov/resource/revealing-pans-influence/',
    line: 'Now visit a real gap in the rings. You’re moving alongside Pan. The inside lane overtakes the moon. Pan overtakes the outside lane. Find the ripples, then switch off Pan’s pull.',
    discovery:
      'Pan’s tugs make waves along both edges. Tap Pan to bring them back. The model starts with the gap open, so it shows how Pan disturbs the passing ice. The moon and waves are enlarged.',
  },
  {
    scene: 'ice',
    title: 'Inside the A ring',
    demo: 'descend',
    source: cassini,
    line: 'Move down to the edge of Pan’s gap. Look for a single piece of ice and follow it with your eyes. Does it move like part of a solid wheel?',
    discovery:
      'Every piece has its own orbit. From here the inner particles pass us. The drift runs twenty times faster in this imagined close-up. Look back at Saturn. Where might some of this material end up?',
  },
  {
    scene: 'ring-rain',
    title: 'Rain from space',
    demo: 'paths',
    source: rainSource,
    line: 'Pull back to see the whole planet. Some material leaves the rings and reaches Saturn’s upper atmosphere. Trace one route tiny electrically charged grains could take.',
    discovery:
      'The blue paths follow a simplified magnetic field. The glow makes the motion visible. Scientists find evidence of ring rain in Saturn’s upper atmosphere. How long the rings will last is still an open question.',
  },
] as const;
export type RingStop = (typeof ringChapters)[number]['scene'];
export function isRingStop(scene?: string | null): scene is RingStop {
  return ringChapters.some((stop) => stop.scene === scene);
}
export function visitRing(view: RingVisit, scene: RingStop) {
  if (scene === 'ring-rain') {
    view.openRain(false);
    return;
  }
  if (scene === 'ring-wide' || scene === 'ring-close') {
    if (!view.study) view.openStudy();
    const study = view.study!;
    study.chapter = scene;
    study.wide = scene === 'ring-wide';
    study.trails = false;
    study.seek(0);
    return;
  }
  view.setPan(scene === 'ring-pan');
  if (view.pan) view.togglePull(true);
  else view.target = 10;
}
export function ringScene(view: RingVisit) {
  if (view.rain) return 'ring-rain';
  if (view.pan) return 'ring-pan';
  if (view.study) return view.study.status === 'ready' ? view.study.chapter : undefined;
  return view.ready ? 'ice' : undefined;
}
export function ringDemo(view: RingVisit, demo: string) {
  if (demo === 'wide' && view.study) {
    view.study.compare(true);
    view.study.seek(180);
    return view.brief();
  }
  if (demo === 'tear' && view.study) {
    view.study.compare(false);
    view.study.trace(true);
    view.study.replay();
    return view.brief();
  }
  if (demo === 'shepherd' && view.pan) {
    view.togglePull(false);
    return view.brief();
  }
  if (demo === 'descend' && !view.diagram) return view.command('descend', () => {});
  if (demo === 'paths' && view.rain) {
    view.setPaths(true);
    return view.brief();
  }
}

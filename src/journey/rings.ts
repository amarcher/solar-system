import { panSource, ringPhotos, plateReading, type PanPlate } from '../features/rings/pan';
import type { RingVisit } from '../features/rings/edge';
import { compareTime, contactSource } from '../features/rings/contact';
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
    source: panSource,
    line: 'Ride alongside Pan. Amber ice overtakes the moon. Pan overtakes the blue ice. Follow the bright grains past Pan. What makes the edges ripple?',
    discovery:
      'With Pan’s pull switched off, the ripples disappear. Saturn still pulls on the ice, so the lanes keep sliding past each other. Both versions start with the gap open.',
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
  view.leaveEncounter();
  if (scene === 'ring-rain') {
    view.openRain(false);
    return;
  }
  if (scene === 'ring-wide' || scene === 'ring-close') {
    if (!view.study) view.openStudy();
    const study = view.study!;
    study.chapter = scene;
    study.compare(scene === 'ring-wide');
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
// Pan is a change of scale inside the Outer Worlds ice chapter. Both
// routes read the actual switch, including taps on Pan and voice commands.
const shepherd = ringChapters[2];
export function wakeCue(gravity: boolean, plate?: PanPlate) {
  if (plate) return { source: ringPhotos[plate.waves ? 'shadows' : plate.photo].source, action: 'modelPan' as const, line: plateReading(plate) };
  return {
    source: shepherd.source,
    action: gravity ? shepherd.demo : ('restorePan' as const),
    line: gravity ? shepherd.line : shepherd.discovery,
  };
}
// The two snapshots change only the staged pair. Keep the rest of the
// field fixed so the gap can be compared against the same background.
export function encounterCue(view: Pick<RingVisit, 'target' | 'contactTime' | 'paused' | 'comparingBounce'>) {
  const t = view.contactTime;
  if (view.target !== 0 || t === undefined) return;
  const source = contactSource;
  if (view.paused && t === 0) return {
    source, action: 'iceAfter' as const,
    line: 'The two pieces are touching. Two seconds from now, will they be as far apart as they were two seconds ago?',
  };
  if (view.paused && view.comparingBounce && t === compareTime) return {
    source, action: 'iceBefore' as const,
    line: 'Two seconds later. Blue shows a perfect bounce. The gold gap is only 45 percent as wide. We used the average rebound from a lab experiment with ice spheres. Real bounces vary.',
  };
  if (view.paused && view.comparingBounce && t === -compareTime) return {
    source, action: 'iceImpact' as const,
    line: 'Two seconds before contact. Remember the width of the gold line. It measures the gap along the direction of the impact. Now freeze the instant the ice touches.',
  };
  return {
    source, action: 'iceImpact' as const,
    line: 'Each piece follows its own orbit. Look toward Saturn. We staged a collision between two pieces of ice. Freeze the instant they touch.',
  };
}
export function ringDemo(view: RingVisit, demo: string) {
  if (demo === 'iceImpact') return view.inspectEncounter(0);
  if (demo === 'iceBefore') return view.inspectEncounter(-1);
  if (demo === 'iceAfter') return view.inspectEncounter(1);
  if (demo === 'modelPan' && view.plate) {
    view.photograph(false);
    return view.brief();
  }
  if (demo === 'pan' && !view.diagram) {
    view.setPan(true);
    return view.brief();
  }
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
  if ((demo === 'shepherd' || demo === 'restorePan') && view.pan) {
    view.togglePull(demo === 'restorePan');
    return view.brief();
  }
  if (demo === 'descend' && !view.diagram) return view.command('descend', () => {});
  if (demo === 'paths' && view.rain) {
    view.setPaths(true);
    return view.brief();
  }
}

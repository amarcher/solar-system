import { chapterRequest } from './chapters';
import { europaOceanIntent, oceanLesson } from './europaOcean';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { Sunlight, sunlightRequest, solarLine, sunlightSource } from './sunlight';
import { ioPhoto } from '../features/pilot/ioPhotos';
import { compareIo, openPeak, useTideGuide } from './tideGuide';
import type { TideSource } from '../features/pilot/tideSource';
import { titanCue, type TitanView } from './titanGuide';
import { encounterCue, wakeCue } from './rings';
import { useLapGuide } from './lapGuide';
import type { ResonanceClock } from '../features/pilot/alignment';
import { useEffect, useEffectEvent, useState } from 'react';
import type { ChapterLink } from './chapterLink';
import { destination, startingRoute, invitation, journeyRequest, type Action } from './outerWorlds';
import { dissolveChapters, routes, demonstrations, type Demo, type Chapter, type RouteId, type Stop } from './routes';

const sendLight = { icon: 'light', label: 'Send a flash from the Sun', prompt: 'Send a flash' } as const;
const hideLight = { icon: 'occultation', label: 'Hide the flash', prompt: 'Hide the flash' } as const;
export type Journey = ReturnType<typeof useJourney>;
export function useJourney({
  moonClock, circular, insideIo, lokiSelected, plumePaths, seafloor, ringView, titanView, tideSource,
  planetReady,
  available: exploring,
  here,
  visit,
  demonstrate,
  linked,
  room = false,
  previewChapter,
  stageDive,
  session,
}: {
  titanView?: TitanView;
  tideSource?: TideSource;
  moonClock?: ResonanceClock;
  circular?: boolean;
  seafloor?: boolean;
  lokiSelected?: boolean;
  plumePaths?: boolean;
  insideIo?: boolean;
  ringView?: import('../features/rings/edge').RingVisit;
  room?: boolean;
  previewChapter?: (scene: Stop, route: RouteId) => boolean;
  stageDive?: (body: 'europa' | 'enceladus') => boolean;
  planetReady?: (scene: Stop) => boolean;
  available: boolean;
  here?: string;
  visit: (target: Stop, restart?: boolean) => void;
  linked?: { id: RouteId; index: number };
  demonstrate: (demo: Demo, prompt: string) => string | undefined;
  session?: XRSession | null;
}) {
  const [place, setPlace] = useState({
    id: linked?.id ?? ('outer-worlds' as RouteId),
    index: linked?.index ?? -1,
    paused: false,
    session,
  });
  const [shown, setShown] = useState<typeof place>();
  const { id } = place;
  const { title, chapters: stops } = routes[id];
  const index = place.session === session ? place.index : -1;
  const stop: Chapter = stops[index];
  const active = !!stop;
  const inSky = here === 'home-sky' && active && id === 'long-way-home';
  const exhibit = active && (id === 'human-footprint' || id === 'impossible-worlds') && here === stop.scene;
  const available = exploring || inSky || exhibit;
  const immersive = ['shadow-tycho', 'europa', 'ice', 'kraken', 'europa-ocean', 'enceladus-ocean'];
  const needsSpace = room && active && immersive.includes(stops[index + 1]?.scene) && !(id==='outer-worlds' && previewChapter);
  const atPan = here === 'ring-pan' && ringView?.pan &&
    (stop?.scene === 'ring-pan' || (id === 'outer-worlds' && stop?.scene === 'ice'));
  const titan = id === 'outer-worlds' && stop?.scene === 'kraken' && titanView
    ? titanCue(here, titanView) : undefined;
  const onDunes = !!titan && here === 'titan';
  const onPlains = id === 'dance-of-moons' && stop?.scene === 'io-heat' && (here === 'io-plains' || here === 'io');
  const sideTrip = atPan || onDunes || onPlains;
  const stopTitle = onPlains ? 'Above the volcanic plains' : onDunes ? 'Dragonfly on Titan' : stop?.title;
  const present = active && available && (here === stop.scene || sideTrip);
  // Give the matching scene a paint before offering an arrival cue. A
  // detour cancels the pending cue and never triggers automatic navigation.
  const framed = useEffectEvent(() =>
    !stop || id !== 'long-way-home' || stop.scene === 'home-sky' || !planetReady || planetReady(stop.scene)
  );
  const [paint, setPaint] = useState<typeof place>();
  useEffect(() => {
    let frame = 0;
    const clock = session ?? window;
    const check = () => {
      frame = clock.requestAnimationFrame(framed() ? () => setPaint(place) : check);
    };
    if (present) frame = clock.requestAnimationFrame(check);
    else frame = clock.requestAnimationFrame(() => setPaint(undefined));
    return () => clock.cancelAnimationFrame(frame);
  }, [place, present, session]);
  const ready = present && paint === place && !place.paused;
  const last = index === stops.length - 1;
  // Keep the maps leased across the handoff, until the destination has
  // painted. A detour, paused journey or session change cancels preparation.
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  const canPrepare = navigator.onLine && !connection?.saveData && !connection?.effectiveType?.endsWith('2g');
  const prepareJupiter =
    canPrepare && id === 'outer-worlds' && active && !place.paused &&
    ((stop.scene === 'ice' && ready) || (stop.scene === 'resonance' && present && !ready));
  const lap = useLapGuide(ready ? stop.demo : undefined, moonClock, circular);
  const wake = atPan ? wakeCue(ringView.gravity,ringView.plate) : undefined;
  const cue = wake ?? lap;
  const tide = useTideGuide(ready ? stop.demo : undefined, moonClock, tideSource, insideIo, circular);
  const loki = ready && stop.demo === 'loki' && lokiSelected ? {
    action: 'lokiPhoto' as const,
    line: 'Open the spacecraft images. Look inside the green box on the left. Can you find the same two islands in dark blue on the right?',
    source: ioPhoto('JRM207')?.source,
  } : undefined;
  const diving = ready && stop.demo === 'seaFloor';
  const dive = diving ? {
    action: seafloor ? 'iceRoof' as const : 'seaFloor' as const,
    line: seafloor ? stop.discovery : stop.line,
    source: stop.source,
  } : undefined;
  const plume = ready && onPlains ? {
    action: plumePaths ? 'hidePaths' as const : 'comparePaths' as const,
    line: plumePaths
      ? 'Both grains move sideways just as fast. Watch gold fall first. Blue travels farther because it stays up longer. Galileo saw these heights at two different volcanoes.'
      : 'Look left of Jupiter for the illustrated plume. How far would a grain fly if it rose nearly twice as high? Compare two heights Galileo saw on Io.',
    source: ioPhoto('PIA00703')?.source,
  } : undefined;
  const encounter = ready && here === 'ice' && stop.scene === 'ice' && ringView ? encounterCue(ringView) : undefined;
  const live = encounter ?? plume ?? titan ?? tide ?? loki ?? dive;
  const actionId = ready ? (live ? live.action : cue?.action ?? stop.demo) : undefined;
  const reduced = useReducedMotion();
  const canFlash = ready && id === 'long-way-home' && !inSky;
  const [flash, setFlash] = useState<Sunlight>();
  if (flash && (!canFlash || flash.scene !== stop.scene || flash.reduced !== reduced)) setFlash(undefined);
  const demo = canFlash
    ? flash ? hideLight : sendLight
    : actionId ? demonstrations[actionId] : undefined;
  const followScene = id === 'outer-worlds' && stop?.scene === 'kraken';
  const narrative = ready
    ? flash ? solarLine(reduced) : live?.line ?? cue?.line ?? (shown === place && stop.discovery && !followScene ? stop.discovery : stop.line)
    : undefined;
  const brief = !active
    ? available
      ? room
        ? (previewChapter ? 'Offer “start Outer Worlds” to preview Titan in a window. ' : '') + 'Offer “start The Impossible Worlds” from Mercury to Triton. Offer “start The Human Footprint” for robotic exploration. Offer “start The Long Way Home” from Neptune to Earth. Offer “start Standing in the Shadow” for a lunar eclipse. Offer “start The Ocean Worlds”, “start the Dance of the Moons” or “start the Life and Death of Rings” on the room model. Only the visitor can enter space.'
        : invitation
      : ''
    : ready
      ? '[' +
        title +
        ' ' +
        (index + 1) +
        ' of ' +
        stops.length +
        '] ' +
        stopTitle +
        '. Use this observation in your own words when guiding. ' +
        narrative +
        (stop.scene === 'io-heat' && !onPlains && !room ? ' Offer “show me the plume on Io” to visit an imagined vent away from Loki within this chapter.' : '') +
        (canFlash ? flash ? ' Offer “Where is the flash?” or “Hide the flash”.' : ' Offer “Send a flash from the Sun”.' : '') +
        (demo && !canFlash ? ' Offer “show me this step” to run this action here: ' + demo.label + '.' : '') +
        (needsSpace ? id==='standing-in-shadow' ? ' Only the visitor can choose Enter Tycho for the crater.' : ' The next stop is immersive. Select Go to space before advancing.' : '') +
        ' Answer questions in place. Wait for “' +
        (last ? 'end journey' : 'next stop') +
        '”, “previous stop” or “pause journey”. You can also offer “list the stops” or “jump to stop three”. Do not move automatically.'
      : title +
        ' bookmark at ' +
        stopTitle +
        '. ' +
        (room && stop.scene==='shadow-tycho' && !place.paused
          ? 'Wait for the visitor to select Enter Tycho in the room.'
          : place.paused
          ? 'Journey paused.'
          : 'Wait for the matching view before narrating. Stay with the visitor on detours.') +
        ' Offer “resume journey”.';
  // Commit a window's chapter only after the visitor enters it. The window
  // already owns the running scene, so visiting again would reset its clock.
  function joinChapter(link: ChapterLink) {
    setPlace({...link, paused:false, session});
  }
  function openChapter(link: ChapterLink) {
    if (!available) return false;
    const scene = routes[link.id].chapters[link.index].scene;
    if (room && immersive.includes(scene)) {
      if (scene === 'shadow-tycho') visit('shadow-space');
      else if (scene === 'enceladus-ocean' || scene === 'europa-ocean') {
        if (!stageDive?.(scene === 'europa-ocean' ? 'europa' : 'enceladus')) return false;
      } else return previewChapter?.(scene, link.id) ?? false;
    } else visit(scene);
    joinChapter(link);
    return true;
  }
  function light(show: boolean) {
    setFlash(show ? new Sunlight(stop.scene, reduced) : undefined);
    return show ? solarLine(reduced) : 'Light comparison closed. Stay on this planet.';
  }
  function act(action: Action | number) {
    const jump = typeof action === 'number';
    if (jump) {
      if (!active || !stops[action]) return 'No such stop. Stay here.';
      if (place.paused) return 'Journey paused. Offer “resume journey”.';
      if (!ready) return 'Wait for the current stop or offer “resume journey” on a detour.';
      if (action === index && !sideTrip) return 'Already at this stop. Keep the current view and clock.';
    }
    if (action === 'demonstrate') {
      if (canFlash) return light(!flash);
      if (!ready || !demo || !actionId) return 'No demonstration ready here. Stay with the visitor.';
      if (actionId === 'finishTide') return moonClock?.finishTideApproach()
        ? moonClock.snapshot() : 'The approach is no longer running.';
      if (moonClock && actionId === 'ioPeak') {
        return openPeak(moonClock, prompt => demonstrate(actionId, prompt)) ?? 'The cutaway is unavailable here.';
      }
      if (moonClock && (actionId === 'roundIo' || actionId === 'ovalIo')) {
        return compareIo(moonClock, actionId === 'ovalIo');
      }
      const result = demonstrate(actionId, demo.prompt);
      if (actionId === 'returnPull' && result) {
        return demonstrate('europaPull', demonstrations.europaPull.prompt) ?? result;
      }
      if (actionId === 'meeting' && moonClock?.heldPair === 'io-europa' && result) {
        const pull = demonstrate(actionId, 'Show me their pull');
        return result + (pull ? ' ' + pull : '');
      }
      if (!result) return 'The demonstration is unavailable in this view.';
      setShown(place);
      return result;
    }
    if (action === 'repeat') return ready ? brief : 'Say “resume journey” first.';
    if (action === 'pause') {
      setPlace({ ...place, paused: true });
      return 'Guide paused. Leave the scene and its clock alone. Say “resume journey” to rejoin.';
    }
    const nextId = jump ? id : startingRoute(action) ?? id;
    if (!exploring && exhibit && nextId !== id) return 'Close this observation before starting another journey.';
    if (!exploring && inSky && nextId !== id) return 'Leave the sky before starting a different journey.';
    const route = routes[nextId];
    const next = jump ? action : destination(index, action, route.chapters.length);
    if (next < 0) {
      setPlace({ id, index: -1, paused: false, session });
      return title + ' ended. Stay here for independent exploration.';
    }
    if (place.paused && action === 'next') return 'Journey paused. Offer “resume journey”.';
    if (room && nextId === 'outer-worlds' && previewChapter) {
      const scene = routes['outer-worlds'].chapters[next].scene;
      if (immersive.includes(scene) && previewChapter(scene, nextId))
        return 'Outer Worlds preview in the room. Select the star to enter this chapter or Back to cancel. Wait for arrival.';
    }
    if (room && route.chapters[next].scene==='shadow-tycho') {
      if (!available) return 'Return to exploration first. No journey movement made.';
      if (here!=='shadow-space') visit('shadow-space');
      if (action==='resume' || jump) joinChapter({id:nextId,index:next});
      return 'Only the visitor can enter Tycho. Select the Enter Tycho star to continue.';
    }
    if (room && immersive.includes(route.chapters[next].scene))
      return 'Choose Go to space first. Only the visitor can switch. Then repeat the request.';
    if (!available) return 'Return to exploration first. No journey movement made.';
    const target = route.chapters[next];
    const move = () => {
      if (action === 'shadow') visit(target.scene, true);
      else if (action === 'rings' || (target.scene !== here && !(action === 'resume' && sideTrip))) visit(target.scene);
      setPlace({ id: nextId, index: next, paused: false, session });
    };
    // Blend the outgoing screen into the live chapter. The Titan crossing
    // already flies through the haze. Never snapshot an immersive XR view.
    if (!session && !reduced && present && nextId === id &&
        (jump || action === 'next' || action === 'previous') &&
        dissolveChapters(stop.scene, target.scene) && document.startViewTransition &&
        typeof ViewTransition !== 'undefined' && 'types' in ViewTransition.prototype) {
      // Set the type after capture. Only the outgoing frame becomes an
      // overlay, so the live canvas can receive a tap even during the fade.
      const transition = document.startViewTransition(() => {
        transition.types.add('journey');
        move();
      });
    } else move();
    return (
      route.title +
      ' requested ' +
      (action === 'resume' && (onDunes || onPlains) ? stopTitle : target.title) +
      '. Wait for arrival confirmation. No further navigation tools needed.'
    );
  }
  function selectLight(world:string) {
    if(!canFlash || !flash)return;
    const target=stops.findIndex(s=>s.scene==='home-'+world);
    if(target===index)return light(!reduced);
    if(target>=0 && openChapter({id,index:target}))return title+' requested '+stops[target].title+'. Wait for arrival.';
  }
  function showOceanLesson() {
    if (!exploring || !openChapter(oceanLesson)) return 'Return to exploration first. No journey movement made.';
    return 'Requested The Dance of the Moons at Europa’s tides. Wait for arrival confirmation. No further navigation tools needed.';
  }
  function command(message: string) {
    const ocean = europaOceanIntent(message, here);
    if (ocean === 'visit') return showOceanLesson();
    if (ocean) return 'Answer in place. ' + ocean + ' Source: NASA Europa Facts.' +
      (exploring ? ' Offer “Show me why Europa has an ocean” to follow the tides down to the ice and ocean.' : '');
    if (canFlash) {
      const request = sunlightRequest(message);
      if (typeof request==='object' && flash)return selectLight(request.id);
      if (request === 'play') return light(true);
      if (request === 'hide' && flash) return light(false);
      if (request === 'read' && flash) return flash.report();
    }
    if (active) {
      const chapter = chapterRequest(message, stops, index);
      if (chapter !== undefined) return typeof chapter === 'number' ? act(chapter) : chapter;
    }
    const action = journeyRequest(message, active);
    if (action) return act(action);
  }
  return {
    id,
    joinChapter,
    openChapter,
    showOceanLesson,
    title,
    stops,
    demo,
    index,
    active,
    ready,
    arriving: (id === 'long-way-home' || id === 'human-footprint' || id === 'impossible-worlds') && present && !place.paused && !ready,
    last,
    stop,
    brief,
    narrative,
    stopTitle,
    onDunes,
    diving,
    flash,
    selectLight,
    source: flash ? sunlightSource : live?.source ?? wake?.source ?? stop?.source,
    act,
    command,
    needsSpace,
    requiresSpace: (scene: Stop) => !!room && immersive.includes(scene),
    available,
    canPrepare,
    prepareJupiter,
    paused: place.paused,
  };
}

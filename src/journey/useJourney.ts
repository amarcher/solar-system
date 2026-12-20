import { useTideGuide } from './tideGuide';
import type { TideSource } from '../features/pilot/tideSource';
import { titanCue, type TitanView } from './titanGuide';
import { wakeCue } from './rings';
import { useLapGuide } from './lapGuide';
import type { ResonanceClock } from '../features/pilot/alignment';
import { useEffect, useEffectEvent, useState } from 'react';
import type { ChapterLink } from './chapterLink';
import { destination, startingRoute, invitation, journeyRequest, type Action } from './outerWorlds';
import { routes, demonstrations, type Demo, type Chapter, type RouteId, type Stop } from './routes';

export type Journey = ReturnType<typeof useJourney>;
export function useJourney({
  moonClock, circular, panView, titanView, tideSource,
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
  panView?: Pick<import('../features/rings/edge').RingVisit,'gravity'|'plate'>;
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
  const atPan = here === 'ring-pan' && panView !== undefined &&
    (stop?.scene === 'ring-pan' || (id === 'outer-worlds' && stop?.scene === 'ice'));
  const titan = id === 'outer-worlds' && stop?.scene === 'kraken' && titanView
    ? titanCue(here, titanView) : undefined;
  const onDunes = !!titan && here === 'titan';
  const stopTitle = onDunes ? 'Dragonfly on Titan' : stop?.title;
  const present = active && available && (here === stop.scene || atPan || onDunes);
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
  const prepareJupiter =
    id === 'outer-worlds' && active && !place.paused &&
    ((stop.scene === 'ice' && ready) || (stop.scene === 'resonance' && present && !ready)) &&
    navigator.onLine && !connection?.saveData && !connection?.effectiveType?.endsWith('2g');
  const lap = useLapGuide(ready ? stop.demo : undefined, moonClock, circular);
  const wake = atPan ? wakeCue(panView.gravity,panView.plate) : undefined;
  const cue = wake ?? lap;
  const tide = useTideGuide(ready ? stop.demo : undefined, moonClock, tideSource);
  const live = titan ?? tide;
  const actionId = ready ? (live ? live.action : cue?.action ?? stop.demo) : undefined;
  const demo = actionId ? demonstrations[actionId] : undefined;
  const followScene = id === 'outer-worlds' && stop?.scene === 'kraken';
  const narrative = ready
    ? live?.line ?? cue?.line ?? (shown === place && stop.discovery && !followScene ? stop.discovery : stop.line)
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
        (demo ? ' Offer “show me this step” to run this action here: ' + demo.label + '.' : '') +
        (needsSpace ? id==='standing-in-shadow' ? ' Only the visitor can choose Enter Tycho for the crater.' : ' The next stop is immersive. Select Go to space before advancing.' : '') +
        ' Answer questions in place. Wait for “' +
        (last ? 'end journey' : 'next stop') +
        '”, “previous stop” or “pause journey”. Do not move automatically.'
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
  function act(action: Action) {
    if (action === 'demonstrate') {
      if (!ready || !demo || !actionId) return 'No demonstration ready here. Stay with the visitor.';
      if (actionId === 'finishTide') return moonClock?.finishTideApproach()
        ? moonClock.snapshot() : 'The approach is no longer running.';
      const result = demonstrate(actionId, demo.prompt);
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
    const nextId = startingRoute(action) ?? id;
    if (!exploring && exhibit && nextId !== id) return 'Close this observation before starting another journey.';
    if (!exploring && inSky && nextId !== id) return 'Leave the sky before starting a different journey.';
    const route = routes[nextId];
    const next = destination(index, action, route.chapters.length);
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
      if (action==='resume') joinChapter({id:nextId,index:next});
      return 'Only the visitor can enter Tycho. Select the Enter Tycho star to continue.';
    }
    if (room && immersive.includes(route.chapters[next].scene))
      return 'Choose Go to space first. Only the visitor can switch. Then repeat the request.';
    if (!available) return 'Return to exploration first. No journey movement made.';
    const target = route.chapters[next];
    if (action === 'shadow') visit(target.scene, true);
    else if (action === 'rings' || (target.scene !== here && !(action === 'resume' && (atPan || onDunes)))) visit(target.scene);
    setPlace({ id: nextId, index: next, paused: false, session });
    return (
      route.title +
      ' requested ' +
      (action === 'resume' && onDunes ? stopTitle : target.title) +
      '. Wait for arrival confirmation. No further navigation tools needed.'
    );
  }
  function command(message: string) {
    const action = journeyRequest(message, active);
    if (action) return act(action);
  }
  return {
    id,
    joinChapter,
    openChapter,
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
    source: titan?.source ?? tide?.source ?? wake?.source ?? stop?.source,
    act,
    command,
    needsSpace,
    available,
    prepareJupiter,
    paused: place.paused,
  };
}

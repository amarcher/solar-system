import { useEffect, useState } from 'react';
import { destination, invitation, journeyRequest, type Action } from './outerWorlds';
import { routes, demonstrations, type Demo, type Chapter, type RouteId, type Stop } from './routes';

export type Journey = ReturnType<typeof useJourney>;
export function useJourney({
  available,
  here,
  visit,
  demonstrate,
  linked,
  room = false,
  session,
}: {
  room?: boolean;
  available: boolean;
  here?: string;
  visit: (target: Stop) => void;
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
  const canGuide = available && (!room || id !== 'outer-worlds');
  const immersive = ['europa', 'ice', 'kraken', 'europa-ocean', 'enceladus-ocean'];
  const needsSpace = room && active && immersive.includes(stops[index + 1]?.scene);
  const present = active && canGuide && here === stop.scene;
  // Give the matching scene a paint before offering an arrival cue. A
  // detour cancels the pending cue and never triggers automatic navigation.
  const [paint, setPaint] = useState<typeof place>();
  useEffect(() => {
    let frame = 0;
    const clock = session ?? window;
    if (present)
      frame = clock.requestAnimationFrame(() => {
        frame = clock.requestAnimationFrame(() => setPaint(place));
      });
    else frame = clock.requestAnimationFrame(() => setPaint(undefined));
    return () => clock.cancelAnimationFrame(frame);
  }, [place, present, session]);
  const ready = present && paint === place && !place.paused;
  const last = index === stops.length - 1;
  const demo = ready && stop.demo ? demonstrations[stop.demo] : undefined;
  const narrative = ready ? (shown === place && stop.discovery ? stop.discovery : stop.line) : undefined;
  const brief = !active
    ? available
      ? room
        ? 'Offer “start The Ocean Worlds”, “start the Dance of the Moons” or “start the Life and Death of Rings” on the room model. Only the visitor can enter space.'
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
        stop.title +
        '. Use this observation in your own words when guiding. ' +
        narrative +
        (demo ? ' Offer “show me this step” to run this action here: ' + demo.label + '.' : '') +
        (needsSpace ? ' The next stop is immersive. Select Go to space before advancing.' : '') +
        ' Answer questions in place. Wait for “' +
        (last ? 'end journey' : 'next stop') +
        '”, “previous stop” or “pause journey”. Do not move automatically.'
      : title +
        ' bookmark at ' +
        stop.title +
        '. ' +
        (place.paused
          ? 'Journey paused.'
          : 'Wait for the matching view before narrating. Stay with the visitor on detours.') +
        ' Offer “resume journey”.';
  function act(action: Action) {
    if (action === 'demonstrate') {
      if (!ready || !demo || !stop.demo) return 'No demonstration ready here. Stay with the visitor.';
      const result = demonstrate(stop.demo, demo.prompt);
      if (!result) return 'The demonstration is unavailable in this view.';
      setShown(place);
      return result;
    }
    if (action === 'repeat') return ready ? brief : 'Say “resume journey” first.';
    if (action === 'pause') {
      setPlace({ ...place, paused: true });
      return 'Guide paused. Leave the scene and its clock alone. Say “resume journey” to rejoin.';
    }
    const nextId =
      action === 'oceans'
        ? 'ocean-worlds'
        : action === 'rings'
          ? 'life-of-rings'
          : action === 'dance'
            ? 'dance-of-moons'
            : action === 'start'
              ? 'outer-worlds'
              : id;
    const route = routes[nextId];
    const next = destination(index, action, route.chapters.length);
    if (next < 0) {
      setPlace({ id, index: -1, paused: false, session });
      return title + ' ended. Stay here for independent exploration.';
    }
    if (room && (nextId === 'outer-worlds' || immersive.includes(route.chapters[next].scene)))
      return 'Choose Go to space first. Only the visitor can switch. Then repeat the request.';
    if (!available) return 'Return to exploration first. No journey movement made.';
    if (place.paused && action === 'next') return 'Journey paused. Offer “resume journey”.';
    const target = route.chapters[next];
    if (target.scene !== here || action === 'rings') visit(target.scene);
    setPlace({ id: nextId, index: next, paused: false, session });
    return (
      route.title +
      ' requested ' +
      target.title +
      '. Wait for arrival confirmation. No further navigation tools needed.'
    );
  }
  function command(message: string) {
    const action = journeyRequest(message, active);
    if (action) return act(action);
  }
  return {
    id,
    title,
    stops,
    demo,
    index,
    active,
    ready,
    last,
    stop,
    brief,
    narrative,
    act,
    command,
    needsSpace,
    available: canGuide,
    paused: place.paused,
  };
}

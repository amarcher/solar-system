import { useEffect, useState } from 'react';
import { destination, invitation, journeyRequest, stops, type Action, type Stop } from './outerWorlds';

export type Journey = ReturnType<typeof useJourney>;
export function useJourney({
  available,
  here,
  visit,
  linked = false,
  session,
}: {
  available: boolean;
  here?: string;
  visit: (target: Stop) => void;
  linked?: boolean;
  session?: XRSession | null;
}) {
  const [place, setPlace] = useState({ index: linked ? 0 : -1, paused: false, session });
  const index = place.session === session ? place.index : -1;
  const stop = stops[index];
  const active = !!stop;
  const present = active && available && here === stop.scene;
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
  const narrative = ready ? stop.line : undefined;
  const brief = !active
    ? available
      ? invitation
      : ''
    : ready
      ? '[Outer Worlds ' +
        (index + 1) +
        ' of ' +
        stops.length +
        '] ' +
        stop.title +
        '. Use this observation in your own words when guiding. ' +
        stop.line +
        ' Answer questions in place. Wait for “' +
        (last ? 'end journey' : 'next stop') +
        '”, “previous stop” or “pause journey”. Do not move automatically.'
      : 'Outer Worlds bookmark at ' +
        stop.title +
        '. ' +
        (place.paused
          ? 'Journey paused.'
          : 'Wait for the matching view before narrating. Stay with the visitor on detours.') +
        ' Offer “resume journey”.';
  function act(action: Action) {
    if (action === 'repeat') return ready ? brief : 'Say “resume journey” first.';
    if (action === 'pause') {
      setPlace({ ...place, paused: true });
      return 'Guide paused. Leave the scene and its clock alone. Say “resume journey” to rejoin.';
    }
    const next = destination(index, action);
    if (next < 0) {
      setPlace({ index: -1, paused: false, session });
      return 'Outer Worlds ended. Stay here for independent exploration.';
    }
    if (!available) return 'Return to exploration first. No journey movement made.';
    if (place.paused && action === 'next') return 'Journey paused. Offer “resume journey”.';
    const target = stops[next];
    if (target.scene !== here) visit(target.scene);
    setPlace({ index: next, paused: false, session });
    return (
      'Outer Worlds requested ' +
      target.title +
      '. Wait for arrival confirmation. No further navigation tools needed.'
    );
  }
  function command(message: string) {
    const action = journeyRequest(message, active);
    if (action) return act(action);
  }
  return { index, active, ready, last, stop, brief, narrative, act, command, available, paused: place.paused };
}

import { pad, sampleScout, scoutDuration, scoutFlight, type ScoutFlight } from './scout';

export const guideNote =
  'The solid line traces the flight so far. Dashes show the rest of the loop. Select a point on the line to pause there. The marks below Dragonfly are one meter apart, starting at the sand. The ground ring is two meters across. This is a simulated flight.';
export const flightCue =
  'Offer “show the flight path” or “how high is Dragonfly?”. Select the line or say “show me the highest point”, “jump to 10 seconds” or “show the landing” to pause there. “Pause at the highest point” waits for the top during the climb. “Cancel the stop” keeps flying. Use only the latest simulated reading for the aircraft.';

export function guideRequest(q: string) {
  const match =
    /^(show|trace|draw|hide|clear|remove|turn on|turn off)(?: me| us)? (?:the |its |dragonfly['’]s )?(?:flight (?:path|track|trail)|scouting (?:path|route)|altitude guide)$/.exec(
      q,
    );
  if (match) return !['hide', 'clear', 'remove', 'turn off'].includes(match[1]);
}

// Sample the authored path, independent of rendering speed or dropped frames.
// Keep the renderer's live pose untouched even when a question arrives mid-frame.
export function scoutDistance(f: ScoutFlight) {
  const p = scoutFlight(f.bearing, true);
  const previous = pad.clone();
  let distance = 0;
  for (let i = 1; i <= Math.ceil(f.seconds * 20); i++) {
    sampleScout(p, Math.min(i / 20, f.seconds));
    distance += previous.distanceTo(p.position);
    previous.copy(p.position);
  }
  return distance;
}

export function scoutReading(q: string, f: ScoutFlight | undefined, paused: boolean) {
  const text = q.replaceAll('’', "'").replace(/(?:the (?:aircraft|rotorcraft|drone)|dragonfly)/g, 'it');
  const height =
    /^(?:how high (?:up )?is it(?: flying)?(?: (?:above|over|off) (?:the )?(?:sand|dunes|ground|surface))?|what(?:'s| is) (?:it's|its) (?:height|altitude))$/.test(
      text,
    );
  const speed =
    /^(?:how fast is it(?: flying| moving| going)?|what(?:'s| is) (?:it's|its) (?:flight )?speed)$/.test(
      text,
    );
  const range =
    /^how far (?:away )?is it from (?:its |the )?(?:start|starting point|pad|landing site|takeoff(?: point)?)$/.test(
      text,
    );
  const distance = /^how far has it (?:flown|traveled|travelled)(?: so far)?$/.test(text);
  if (!height && !speed && !range && !distance) return;
  if (!f)
    return /dragonfly|rotorcraft|aircraft|drone/.test(q)
      ? 'No scouting flight in progress. Start “fly Dragonfly” beside the model on the dunes for simulated readings.'
      : undefined;
  const intro = paused
    ? 'Paused simulated flight. At this point in the replay, '
    : 'At the time of the question in this simulated flight, ';
  if (height)
    return (
      intro +
      'the middle of Dragonfly’s landing gear is about ' +
      f.height.toFixed(1) +
      ' meters above the dunes.'
    );
  if (range)
    return (
      intro +
      'Dragonfly is about ' +
      Math.hypot(f.position.x - pad.x, f.position.z - pad.z).toFixed(1) +
      ' meters horizontally from takeoff.'
    );
  if (distance)
    return (
      intro + 'Dragonfly has flown about ' + scoutDistance(f).toFixed(1) + ' meters along its curved path.'
    );
  const start = Math.max(0, f.seconds - 0.025),
    end = Math.min(scoutDuration, f.seconds + 0.025);
  const a = sampleScout(scoutFlight(f.bearing, true), start);
  const b = sampleScout(scoutFlight(f.bearing, true), end);
  return (
    intro +
    'Dragonfly’s speed along the path is about ' +
    (a.position.distanceTo(b.position) / (end - start)).toFixed(1) +
    ' meters per second.'
  );
}

import { pad, scoutLeg, summit, type ScoutFlight } from '../features/dragonfly/scout';
import { scoutDistance } from '../features/dragonfly/scoutGuide';
import { source } from '../features/dragonfly/mission';
import { sampleSource } from '../features/dragonfly/parts';
import type { RotorDrive } from '../features/dragonfly/useRotorDrive';
import type { Demo } from './routes';

export type TitanView = {
  raining?: boolean;
  approaching?: boolean;
  nearby?: boolean;
  drive?: Pick<RotorDrive, 'flight' | 'sampling' | 'paused'> & { landed?: boolean };
};

type Cue = { action?: Demo; line: string; source: string };
const flightSource = 'https://science.nasa.gov/mission/dragonfly/';

function flightCue(f: ScoutFlight, paused: boolean): Cue {
  const source = flightSource;
  if (paused) {
    const range = Math.hypot(f.position.x - pad.x, f.position.z - pad.z);
    const height = f.height.toFixed(1);
    const line =
      f.guide && f.seconds === summit
        ? 'At the top of our imagined loop, the skids are ' +
          height +
          ' meters above the sand. The ring below is two meters across. The launch site is ' +
          range.toFixed(0) +
          ' meters away horizontally.'
        : 'Paused in our imagined flight. The skids are ' +
          height +
          ' meters above the dunes. Dragonfly has flown ' +
          scoutDistance(f).toFixed(1) +
          ' meters along the loop.';
    return { action: 'resumeScout', line, source };
  }
  if (f.stopAtTop)
    return {
      action: 'keepFlying',
      line: 'Watch the ticks beneath Dragonfly. Each one is a meter. We’ll pause at the top.',
      source,
    };
  const leg = scoutLeg(f.seconds);
  if (leg === 'out')
    return f.guide
      ? {
          action: 'stopScout',
          line: 'The solid line follows Dragonfly. Dashes show the way ahead. How high will it climb?',
          source,
        }
      : {
          action: 'traceScout',
          line: 'Follow this imagined scouting loop. Flying lets one laboratory sample different places.',
          source,
        };
  return {
    action: f.guide ? 'hideScout' : 'traceScout',
    line:
      leg === 'turn'
        ? f.guide
          ? 'The ring on the sand is two meters across. Watch it move under the skids.'
          : 'Watch Dragonfly bank as it turns back toward the landing site.'
        : f.guide
          ? 'Look for the dashes shrinking as Dragonfly heads home. Watch the sand as the skids come down.'
          : 'Watch the sand under the rotors as Dragonfly comes back to its tracks.',
    source,
  };
}

// Follow what is actually on screen, including manual visits and pilot
// controls. There is no timer and no automatic landing or takeoff.
export function titanCue(here: string | undefined, view: TitanView): Cue | undefined {
  if (here === 'kraken' && view.raining)
    return {
      action: 'dunes',
      line: 'Look down at the spreading rings. The rain here is imagined. Where would you land a flying laboratory? NASA chose dunes near Titan’s equator, far from this northern sea.',
      source,
    };
  if (here !== 'titan') return;
  const flight = view.drive?.flight;
  if (flight) return flightCue(flight, !!view.drive?.paused);
  if (view.drive?.landed)
    return {
      action: view.drive.paused ? undefined : 'scout',
      line: 'Back on the same tracks. On Titan, water ice can form solid ground. At our next stop, look for pieces of ice flying around Saturn.',
      source: flightSource,
    };
  if (view.drive?.sampling)
    return {
      action: view.drive.paused ? 'unpauseCraft' : 'scout',
      line: 'Follow the gold grains from the landing skid. Dragonfly will use Titan’s air to carry drilled material to a sample cup. The glowing path is an illustration.',
      source: sampleSource,
    };
  if (view.approaching)
    return {
      line: 'We’ve left the northern sea for Titan’s equatorial dunes. Look for the rotorcraft as we descend. This is an imagined approach.',
      source,
    };
  return {
    action: view.nearby ? 'collectGrains' : undefined,
    line: view.nearby
      ? 'NASA plans to land Dragonfly in Ahmakiq Undae, a field of dunes near Selk Crater. Here on our imagined landing site, look under the craft. How would you bring a grain of sand into a lab?'
      : 'These imagined dunes are inspired by Ahmakiq Undae, the region NASA chose for Dragonfly near Titan’s equator.',
    source,
  };
}

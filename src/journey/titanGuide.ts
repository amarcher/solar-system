import { source } from '../features/dragonfly/mission';
import { sampleSource } from '../features/dragonfly/parts';
import type { RotorDrive } from '../features/dragonfly/useRotorDrive';
import type { Demo } from './routes';

export type TitanView = {
  raining?: boolean;
  approaching?: boolean;
  nearby?: boolean;
  drive?: Pick<RotorDrive, 'flight' | 'sampling' | 'paused'>;
};

type Cue = { action?: Demo; line: string; source: string };
const flightSource = 'https://science.nasa.gov/mission/dragonfly/';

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
  if (flight)
    return {
      action: flight.guide ? 'hideScout' : 'traceScout',
      line: flight.guide
        ? 'The solid line follows Dragonfly’s flight so far. Dashes mark the remaining path. Each tick below the craft measures one meter above the sand.'
        : 'Follow Dragonfly over the dunes. Flying lets one laboratory sample different places. This short scouting loop is imagined.',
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

import type { CraftPart } from './parts';
import { guideNote, guideRequest, rotorBalance, rotorKey, rotorTrackRequest, scoutReading } from './scoutGuide';
import { sandNote, sandRequest } from './washField';
import { useState } from 'react';
import { scoutDrag, seekRequest, seekScout } from './scoutSeek';
import { advanceScout, summit, scoutDuration, scoutNote, scoutRequest, type ScoutFlight } from './scout';
import { rotorMotion } from './rotors';

export const rotorNote =
  'The paired rotors turn in opposite directions. The slow speed and optional mechanical sounds are artistic interpretations. The model stays in place.';

export function useRotorDrive(
  available: boolean,
  paused: boolean,
  part: CraftPart | undefined,
  highlight: () => void,
  launch?: () => ScoutFlight,
  setHeld?: (paused: boolean) => void,
  reframe?: 'tracked' | ((flight: ScoutFlight, fixed: boolean) => void),
) {
  const sampling = part === 'skids' || part === 'dragns';
  const [visit, setVisit] = useState({ available, motion: rotorMotion() });
  if (visit.available !== available) setVisit({ available, motion: rotorMotion() });
  const motion = visit.motion;
  const [marked, setMarked] = useState(false);
  const [before, setBefore] = useState(false);
  if ((!available || !launch) && marked) setMarked(false);
  const [gentle, setGentle] = useState(false);
  const [running, setRunning] = useState(false);
  const [landed, setLanded] = useState(false);
  if (landed && (!available || sampling || running)) setLanded(false);
  const [flight, setFlight] = useState<ScoutFlight>();
  const [scrub] = useState(() => scoutDrag(last => {
    setFlight(current => current === last ? { ...last } : current);
  }));
  const [traceRotors, setTraceRotors] = useState(false);
  if (!flight && traceRotors) setTraceRotors(false);
  if ((!marked || running || flight) && before) setBefore(false);
  const compareBed = marked && !running && !flight && !!launch;
  const bedHint = compareBed
    ? before
      ? 'Showing the original sand. Say “show the sand marks” to see what changed.'
      : 'Darker patches and pale streaks illustrate displaced grains. Say “show the original sand” to compare.'
    : '';
  if ((!available || sampling) && running) setRunning(false);
  if (flight && (!available || !launch)) setFlight(undefined);
  const startFlight = (alongside: boolean) => {
    if (!launch || !available)
      return 'Inspect the vehicle on Titan’s dunes first. The room model stays in place.';
    if (flight) return 'A scouting loop is already in progress.';
    if (paused) return 'Resume the simulation first.';
    setRunning(false);
    setLanded(false);
    const next = launch();
    if (alongside && reframe === 'tracked') next.fixed = false;
    setFlight(next);
    return 'Starting the scouting flight. ' +
      (alongside && !next.fixed ? 'Following Dragonfly over the dunes. ' : '') + scoutNote;
  };
  const depart = () => startFlight(false);
  function seek(seconds: number) {
    if (!flight || !setHeld) return;
    if (!Number.isFinite(seconds) || seconds < 0 || seconds > scoutDuration)
      return 'Choose a time from 0 to ' + scoutDuration + ' seconds. The flight is unchanged.';
    const next = seekScout(flight.bearing, flight.fixed, seconds, motion);
    setFlight(next);
    setHeld(true);
    return (
      'Paused at ' +
      seconds.toFixed(1) +
      ' seconds in the simulated flight. Dragonfly is ' +
      next.height.toFixed(1) +
      ' meters above the dunes. Say “resume flight” to continue.'
    );
  }
  function showGuide(guide: boolean) {
    if (!flight) return 'Start a scouting flight beside Dragonfly on Titan first.';
    if (flight.guide !== guide) setFlight({ ...flight, guide, stopAtTop: guide && flight.stopAtTop });
    if (!guide) return 'Flight path hidden.';
    if (reframe === 'tracked' && !flight.fixed)
      return 'Select a point to jump there and pause. To drag through the loop, first say “watch from the dunes”.';
    return guideNote;
  }
  const watch = (fixed: boolean) => {
    if (!flight) return;
    if (!reframe) return 'Reduced motion is on. Watch from the dunes and turn your head to follow Dragonfly.';
    if (fixed !== flight.fixed) {
      if (scrub.active(flight)) return 'Release the flight path before changing views.';
      if (reframe !== 'tracked') reframe(flight, fixed);
      setFlight({ ...flight, fixed });
    }
    return fixed ? 'Watching from the dunes.' : 'Following Dragonfly over the dunes.';
  };
  const change = (on: boolean) => {
    if (flight) return 'The rotors are supporting Dragonfly. Offer “pause flight” instead.';
    if (!available) return 'Inspect Dragonfly first. No rotor change.';
    if (on && paused) return 'Resume the simulation first. The blades are still.';
    if (on) highlight();
    setGentle(false);
    setRunning(on);
    return on ? 'Starting the rotor demonstration. ' + rotorNote : 'Rotor demonstration off.';
  };
  const adjust = (low: boolean) => {
    if (!available || !launch || flight || !running)
      return 'Start the sand experiment beside the parked vehicle first.';
    if (paused) return 'Resume first.';
    setGentle(low);
    return low
      ? 'Slowing the rotors. Watch the haze settle while a few grains still hop. Offer “more rotor wash”.'
      : 'Increasing the airflow. Watch the dust spread farther from the hubs. Offer “less rotor wash”.';
  };
  return {
    motion,
    gentle: gentle && running,
    marked,
    setMarked,
    before,
    compareBed,
    bedHint,
    bedLabel: before ? 'Show sand marks' : 'Show original sand',
    toggleBed: () => setBefore(!before),
    washLabel: gentle ? 'More rotor wash' : 'Less rotor wash',
    toggleWash: () => adjust(!gentle),
    sampling: available && part === 'skids' && !flight,
    detecting: available && part === 'dragns' && !flight,
    flight,
    traceRotors,
    depart,
    scrub,
    grabPath(pointer: number, seconds: number) {
      if (!flight || !setHeld || !scrub.start(pointer, flight)) return;
      setHeld(true);
      scrub.move(pointer, flight, seconds, motion);
    },
    seek,
    guideLabel: flight?.guide ? 'Hide flight path' : 'Show flight path',
    toggleGuide: () => showGuide(!flight?.guide),
    watch,
    landed,
    advance(dt: number) {
      if (!flight || paused || scrub.active(flight)) return;
      switch (advanceScout(flight, dt)) {
        case 'land':
          setFlight(undefined);
          setLanded(true);
          break;
        case 'hold':
          setFlight({ ...flight, stopAtTop: false });
          setHeld?.(true);
          break;
        case 'leg':
          // Publish only chapter boundaries, never every rendered tick.
          setFlight({ ...flight });
          break;
      }
    },
    running: running || !!flight,
    paused,
    label: running ? 'Stop the rotors' : 'Spin the rotors',
    toggle: () => change(!running),
    command(text: string) {
      const q = text
        .toLowerCase()
        .trim()
        .replace(/[.!?]+$/, '')
        .replace(/^(?:stella,? )?(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
      const tracks = rotorTrackRequest(q);
      if (available && tracks === 'explain') return rotorBalance;
      if (flight && tracks) {
        setTraceRotors(tracks === 'show');
        return tracks === 'show' ? rotorKey + ' ' + rotorBalance : 'Rotor tracks hidden.';
      }
      if (flight && setHeld) {
        if (
          /^(?:pause|stop|hold) (?:the flight |dragonfly )?at (?:the |its )?(?:highest point|top of the loop)$/.test(
            q,
          )
        ) {
          if (paused || flight.seconds >= summit) return seek(summit);
          setFlight({ ...flight, guide: true, stopAtTop: true });
          return 'The scouting flight will pause at the highest point. Say “cancel the stop” to keep flying.';
        }
        if (flight.stopAtTop && /^(?:cancel (?:the )?stop|keep flying)$/.test(q)) {
          setFlight({ ...flight, stopAtTop: false });
          return 'The stop is canceled.';
        }
      }
      const seconds = flight && seekRequest(q);
      if (seconds !== undefined) return seek(seconds);
      const guide = guideRequest(q);
      if (guide !== undefined) return showGuide(guide);
      const reading = scoutReading(q, flight, paused);
      if (reading) return reading;
      if (flight && /^(?:(?:watch|look|see it|watch dragonfly) from|(?:go )?back to) (?:the )?(?:ground|dunes)$/.test(q))
        return watch(true);
      if (/^(?:fly with|fly alongside) dragonfly$/.test(q) && !flight) {
        if (!reframe && launch) return 'Reduced motion is on. Say “fly Dragonfly” to watch from the ground.';
        return startFlight(true);
      }
      if (flight && /^(?:follow|fly with|fly alongside) (?:dragonfly|the aircraft|the rotorcraft|it)$/.test(q))
        return watch(false);
      const sand = sandRequest(q);
      if (sand === 'before' || sand === 'after') {
        if (!compareBed)
          return 'Inspect Dragonfly on the dunes, test the sand, then stop the rotors to compare.';
        setBefore(sand === 'before');
        return sand === 'before'
          ? 'Showing the original sand. Say “show the sand marks” to return.'
          : 'Showing the sand marks again. ' + sandNote;
      }
      if (sand === 'gentle' || sand === 'strong') return adjust(sand === 'gentle');
      if (sand === 'explain')
        return (
          sandNote +
          ' A Johns Hopkins APL mission concept proposed testing how much airflow starts moving surface grains.'
        );
      if (sand) {
        if (!available || !launch)
          return 'Inspect Dragonfly on the Titan dunes first. The tabletop model has no sand.';
        if (flight) return 'Watch the sand on touchdown. The rotor experiment needs the parked vehicle.';
        if (sand === 'stop') return change(false);
        if (paused) return 'Resume the simulation before testing the sand.';
        change(true);
        return 'Starting the sand experiment. ' + sandNote + ' Offer “less rotor wash” or “stop the rotors”.';
      }
      const request = scoutRequest(q);
      if (request === 'launch') return depart();
      if (flight && setHeld && (request || /^(pause|resume|play|stop)$/.test(q))) {
        const hold = request === 'pause' || q === 'pause' || q === 'stop';
        setHeld(hold);
        return hold ? 'Scouting flight paused.' : 'Scouting flight resuming.';
      }
      const match =
        /^(spin(?: up)?|start|turn on|stop|turn off) (?:(?:the|its|dragonfly['’]s) )?(?:rotors|blades|propellers)$/.exec(
          q,
        );
      if (match) return change(!['stop', 'turn off'].includes(match[1]));
      if (
        /^(?:are the rotors (?:on|turning|spinning)|how fast are (?:the rotors|they) (?:turning|spinning))$/.test(
          q,
        )
      )
        return flight
          ? scoutNote
          : (paused ? 'Paused. ' : running ? 'Demonstration on. ' : 'Demonstration off. ') + rotorNote;
    },
  };
}
export type RotorDrive = ReturnType<typeof useRotorDrive>;

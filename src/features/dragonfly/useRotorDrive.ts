import { useState } from 'react';
import { scoutNote, scoutRequest, type ScoutFlight } from './scout';
import { rotorMotion } from './rotors';

export const rotorNote =
  'The paired rotors turn in opposite directions. The slow speed and optional mechanical sounds are artistic interpretations. The model stays in place.';

export function useRotorDrive(
  available: boolean,
  paused: boolean,
  sampling: boolean,
  highlight: () => void,
  launch?: () => ScoutFlight,
  setHeld?: (paused: boolean) => void,
  reframe?: (flight: ScoutFlight, fixed: boolean) => void,
) {
  const [visit, setVisit] = useState({ available, motion: rotorMotion() });
  if (visit.available !== available) setVisit({ available, motion: rotorMotion() });
  const motion = visit.motion;
  const [running, setRunning] = useState(false);
  const [flight, setFlight] = useState<ScoutFlight>();
  if ((!available || sampling) && running) setRunning(false);
  if (flight && (!available || !launch)) setFlight(undefined);
  const depart = () => {
    if (!launch || !available)
      return 'Inspect the vehicle on Titan’s dunes first. The room model stays in place.';
    if (flight) return 'A scouting loop is already in progress.';
    if (paused) return 'Resume the simulation first.';
    setRunning(false);
    setFlight(launch());
    return 'Starting the scouting flight. ' + scoutNote;
  };
  const watch = (fixed: boolean) => {
    if (!flight) return;
    if (!reframe) return 'In VR the visitor stays on the dunes and can turn their head to follow Dragonfly.';
    if (fixed !== flight.fixed) {
      reframe(flight, fixed);
      setFlight({ ...flight, fixed });
    }
    return fixed ? 'Watching from the dunes.' : 'Following Dragonfly over the dunes.';
  };
  const change = (on: boolean) => {
    if (flight) return 'The rotors are supporting Dragonfly. Offer “pause flight” instead.';
    if (!available) return 'Inspect Dragonfly first. No rotor change.';
    if (on && paused) return 'Resume the simulation first. The blades are still.';
    if (on) highlight();
    setRunning(on);
    return on ? 'Starting the rotor demonstration. ' + rotorNote : 'Rotor demonstration off.';
  };
  return {
    motion,
    sampling: available && sampling && !flight,
    flight,
    depart,
    watch,
    touchdown: () => setFlight(undefined),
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
      if (flight && /^(?:watch|look|see it|watch dragonfly) from (?:the )?(?:ground|dunes)$/.test(q))
        return watch(true);
      if (flight && /^follow (?:dragonfly|the aircraft|the rotorcraft|it)$/.test(q)) return watch(false);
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

import { useState } from 'react';
import { rotorMotion } from './rotors';

export const rotorNote =
  'The paired rotors turn in opposite directions. The slow speed and optional mechanical sounds are artistic interpretations. The model stays in place.';

export function useRotorDrive(available: boolean, paused: boolean, highlight: () => void) {
  const [visit, setVisit] = useState({ available, motion: rotorMotion() });
  if (visit.available !== available) setVisit({ available, motion: rotorMotion() });
  const motion = visit.motion;
  const [running, setRunning] = useState(false);
  if (!available && running) setRunning(false);
  const change = (on: boolean) => {
    if (!available) return 'Inspect Dragonfly first. No rotor change.';
    if (on && paused) return 'Resume the simulation first. The blades are still.';
    if (on) highlight();
    setRunning(on);
    return on ? 'Starting the rotor demonstration. ' + rotorNote : 'Rotor demonstration off.';
  };
  return {
    motion,
    running,
    paused,
    label: running ? 'Stop the rotors' : 'Spin the rotors',
    toggle: () => change(!running),
    command(text: string) {
      const q = text
        .toLowerCase()
        .trim()
        .replace(/[.!?]+$/, '')
        .replace(/^(?:stella,? )?(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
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
        return (paused ? 'Paused. ' : running ? 'Demonstration on. ' : 'Demonstration off. ') + rotorNote;
    },
  };
}
export type RotorDrive = ReturnType<typeof useRotorDrive>;

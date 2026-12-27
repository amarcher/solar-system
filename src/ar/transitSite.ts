import type { Vector3 } from 'three';
import { eyeHeight } from '../features/pilot/relief';
import { moonSite } from './moonSite';

// The cone is measured from siteUp at a fixed radius, not at cruise
// clearance. Match its vertex exactly when the viewer changes perspective.
// Keep the tracked offset so leaning after arrival still moves the eye.
export function transitSite(head: Vector3, facing: Vector3) {
  const anchor = moonSite('europa', head, facing);
  anchor.cruise.height = eyeHeight('europa') - 1;
  return anchor;
}

export function transitRequest(message: string) {
  const q = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:we|you|i) /, '')
    .replace(/^please /, '');
  if (
    /^(?:why|which|what|where|is|are|whose|how) .*\b(?:shadows?|dark (?:patch(?:es)?|spots?|circles?))\b/.test(
      q,
    )
  )
    return 'shadows';
  if (
    /^(?:(?:(?:watch|see|show(?: me| us)?) (?:it |this |(?:the )?(?:io )?transit )?)?from (?:europa|the ice|europa['’]s surface)|(?:take me|go|fly|step) (?:down )?(?:to|onto) (?:the ice|the tip of the cone))$/.test(
      q,
    )
  )
    return 'ice';
  if (
    /^(?:(?:go |take me )?back to (?:the )?(?:model|cone|transit model|orbit)|pull back|show(?: me| us)? the (?:cone|transit model))$/.test(
      q,
    )
  )
    return 'model';
}

export function transitShadows(status: string) {
  return (
    'Here is the view from the Europa marker when you asked. ' +
    status +
    ' A transit follows your sightline. A shadow follows the sunlight, so Io can move off the disk while its shadow stays. ' +
    'When both centers face Europa, the larger footprint belongs to Europa in this scaled model. ' +
    'An edge can graze the planet or a moon can hide a spot. Do not assume both spots are in view.'
  );
}

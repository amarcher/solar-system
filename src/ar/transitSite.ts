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

import { ringFrame } from '../data/ringBands';
import type { Planet } from '../types/celestialBody';

export function planetRingOuterMultiplier(planetId: string): number {
  const frame = ringFrame(planetId);
  return frame ? frame.outer / frame.radius : 1;
}

export function planetDisplayExtent(planet: Planet): number {
  return planet.visualRadius * planetRingOuterMultiplier(planet.id);
}

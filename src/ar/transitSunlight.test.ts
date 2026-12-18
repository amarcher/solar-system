import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getMoonById } from '../data/moons';
import { getPlanetById } from '../data/planets';
import { moonOrbitShape } from '../astronomy/moonOrbitShape';
import { shadowCenter } from '../features/pilot/ioTransit';
import { transitFrame } from './transitSunlight';

it('keeps the staged shadow on the near hemisphere over a full turn of the viewer', () => {
  const io = getMoonById('io')!;
  const pole = new Vector3(0, 1, 0).applyQuaternion(moonOrbitShape(io).frame);
  const radius = getPlanetById('jupiter')!.visualRadius;
  const hit = new Vector3();
  for (let i = 0; i < 36; i++) {
    const yaw = (i * Math.PI) / 18;
    const viewer = new Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(4);
    const { bearing, sunlight } = transitFrame(new Vector3(Math.cos(yaw), 0, -Math.sin(yaw)));
    const position = bearing.clone().projectOnPlane(pole).setLength(io.orbitRadius);
    expect(sunlight.length()).toBeCloseTo(1);
    expect(shadowCenter(position, new Vector3(), sunlight, radius, hit)).toBe(true);
    expect(hit.dot(viewer.sub(hit))).toBeGreaterThan(0);
  }
});

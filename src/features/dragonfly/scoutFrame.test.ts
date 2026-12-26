import { expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { InspectionCamera } from './inspection';
import { duneHeight } from '../pilot/titan';
import { shafts } from './rotors';
import { sampleScout, scoutFlight } from './scout';
import { ScoutFrame } from './scoutFrame';

it('keeps the full route, ruler and banked rotors in a frozen drag projection', () => {
  const frame = new ScoutFrame();
  const eye = new PerspectiveCamera(72, 1, .04, 2500);
  const inspection = new InspectionCamera();
  const pixel = new Vector3();
  for (const bearing of [0, 1.6, 3.9, 5.5]) {
    const flight = scoutFlight(bearing, false);
    for (const aspect of [.46, 1, 1.6, 2.4])
      for (const elevation of [.09, .34, .9, 1.54])
        for (const side of [0, 1.57, 3.14, 4.71]) {
          eye.aspect = aspect;
          inspection.apply(eye, { yaw: bearing + side, elevation, zoom: 1 }, .016, true);
          frame.apply(eye, bearing, 1, inspection.naturalFov);
          eye.position.y = Math.max(eye.position.y, duneHeight(eye.position.x, eye.position.z) + .54);
          eye.updateProjectionMatrix();
          eye.updateMatrixWorld();
          let edge = 0;
          function check() {
            pixel.project(eye);
            edge = Math.max(edge, Math.abs(pixel.x), Math.abs(pixel.y), Math.abs(pixel.z));
          }
          for (let i = 0; i <= 112; i++) {
            const { position, rotation, height } = sampleScout(flight, i / 4);
            pixel.copy(position);
            pixel.y -= height;
            check();
            for (const shaft of shafts)
              for (const x of [-.62, .62])
                for (const z of [-.62, .62]) {
                  pixel.set(shaft.x + x, shaft.top, shaft.z + z).applyQuaternion(rotation).add(position);
                  check();
                }
          }
          expect(edge, JSON.stringify({ bearing, aspect, elevation, side })).toBeLessThan(1);
        }
  }
});

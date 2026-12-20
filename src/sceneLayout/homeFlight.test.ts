import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { HomeFlight } from './homeFlight';

describe('The Long Way Home', () => {
  it.each([390 / 844, 16 / 9])('keeps a moving subject in frame at aspect %f', (aspect) => {
    const camera = new PerspectiveCamera(50, aspect, 0.01, 2000);
    const halfFov = Math.atan(Math.min(1, aspect) * Math.tan((25 * Math.PI) / 180));
    const a = new Vector3(),
      b = new Vector3();
    const start = new Vector3(-1, 3, -9),
      end = new Vector3(0.3, 0, -2);
    const flight = new HomeFlight('neptune', start);
    flight.aim(end);
    function visible(point: Vector3) {
      const { x, y, z } = point.clone().project(camera);
      return Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) <= 1;
    }
    for (let i = 0; i <= 146; i++) {
      a.set(90 - i / 3, 0, 4);
      b.set(-8, 0, 0.1 * i);
      flight.advance(i ? 1 / 60 : 0, a, b, halfFov);
      camera.position.copy(flight.eye);
      camera.lookAt(flight.target);
      camera.updateMatrixWorld();
      expect(visible(a) || visible(b)).toBe(true);
      if (i === 0) expect(flight.eye.distanceTo(a.clone().add(start))).toBeLessThan(1e-6);
      if (i === 72) {
        expect(visible(a) && visible(b)).toBe(true);
        expect(flight.reveal).toBe(1);
        expect(flight.eye.z).toBeLessThan(flight.target.z); // Short turn across the yaw seam
      }
    }
    expect(flight.reveal).toBe(0);
    expect(flight.eye.distanceTo(b.add(end))).toBeLessThan(1e-6);
  });

  it('does not skip the entire crossing after a stalled frame', () => {
    const flight = new HomeFlight('earth', new Vector3(0, 0, 3));
    flight.aim(new Vector3(4, 2, 8));
    flight.advance(5, new Vector3(), new Vector3(70, 0, 0), 0.3);
    expect(flight.progress).toBeLessThan(0.02);
    expect(flight.target.length()).toBe(0);
  });
});

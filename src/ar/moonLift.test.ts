import { Object3D, Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { moonOrbitPoint, moonOrbitShape } from '../astronomy/moonOrbitShape';
import { getMoonById } from '../data/moons';
import { laplace, teachingOrbit } from '../features/pilot/resonance';
import { moonVisualRadius } from '../utils/moonFraming';
import { createView, originForView, scenePosition } from './arPlacement';
import { liftPhase } from '../features/pilot/resonance';
import { moonLift } from './moonLift';
import { moonSite, saveMoonView } from './moonSite';

const up = new Vector3(0, 1, 0);
const head = new Vector3(0.17, 1.21, -0.25);
const forward = new Vector3(0.6, 0, -0.8);
const parent = new Vector3(14, 0, -12);
for (const id of ['io', 'europa', 'ganymede'] as const) {
  const moon = getMoonById(id)!;
  const orbit = teachingOrbit(moonOrbitShape(moon), id, 3.13);
  const radius = moonVisualRadius(moon.diameter);
  it('matches ' + id + ' longitude when entering the teaching model', () => {
    for (let i = 0; i < 32; i++) {
      const offset = new Vector3(1, 0, 0).applyAxisAngle(up, (2 * Math.PI * i) / 32);
      const phase = liftPhase(id, offset);
      const pos = moonOrbitPoint(
        orbit,
        moon.orbitRadius,
        laplace(id, phase) - orbit.periapsis,
        new Vector3(),
      );
      expect(pos.normalize().distanceTo(offset)).toBeLessThan(0.000001);
    }
  });
  it('keeps ' + id + ' clear across polar and equatorial departures and hands off without a jump', () => {
    for (const normal of [
      new Vector3(-1, 0, 0),
      new Vector3(1, 0, 0),
      up,
      up.clone().negate(),
      new Vector3(-0.6, 0.8, 0),
    ]) {
      const anchor = moonSite(id, head, forward, { id, normal });
      const origin = new Object3D();
      const rotation = new Quaternion();
      const center = parent.clone().add(new Vector3(moon.orbitRadius, 0, 0));
      origin.scale.setScalar(anchor.update(origin, center, rotation, radius, 0));
      const eye = origin.localToWorld(head.clone());
      const spot = saveMoonView(
        id,
        eye,
        forward.clone().applyQuaternion(origin.quaternion),
        center,
        rotation,
        radius,
      );
      const lift = moonLift(spot, origin, head, forward, center, rotation, 0.9);
      lift.update(origin, center, rotation, parent, 0);
      expect(origin.localToWorld(head.clone()).distanceTo(eye)).toBeLessThan(1e-10);
      let minimum = Infinity;
      for (let i = 1; i <= 865; i++) {
        rotation.setFromAxisAngle(up, laplace(id, i / 72) - laplace(id, 0));
        center.set(moon.orbitRadius, 0, 0).applyQuaternion(rotation).add(parent);
        const scale = lift.update(origin, center, rotation, parent, 1 / 72);
        const p = origin.localToWorld(head.clone());
        minimum = Math.min(
          minimum,
          (p.distanceTo(center) - radius) / scale,
          (p.distanceTo(parent) - 0.9) / scale,
        );
      }
      expect(minimum).toBeGreaterThan(0.3);
      expect(lift.done).toBe(true);
      const model = createView();
      lift.finish(origin, model, parent);
      expect(originForView(model).distanceTo(origin.position)).toBeLessThan(1e-9);
      expect(scenePosition(model, lift.anchor).distanceTo(parent)).toBeLessThan(1e-9);
    }
  });
}

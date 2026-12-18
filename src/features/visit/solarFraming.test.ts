import { expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { planets } from '../../data/planets';
import { solarFraming } from './solarFraming';
import { orbitContextZoom, wholeOrbitZoom } from '../pilot/model';

it.each(planets)('keeps $name and the Sun in frame, then fits the solar orbit', (planet) => {
  const frame = solarFraming();
  const center = new Vector3(planet.orbitRadius, 0, 0),
    sun = new Vector3();
  for (const aspect of [0.48, 1.6]) {
    const camera = new PerspectiveCamera(50, aspect, 0.001, 1000);
    const visible = (p: Vector3) => {
      const projected = p.clone().project(camera);
      expect(Math.max(Math.abs(projected.x), Math.abs(projected.y), Math.abs(projected.z))).toBeLessThan(1);
    };
    const distance = (planet.visualRadius * 7.2) / Math.min(1, aspect);
    for (const zoom of [1.1, 1.45, 1.8, orbitContextZoom, wholeOrbitZoom]) {
      camera.position.copy(center).add(new Vector3(-distance * zoom, 0, 0));
      camera.lookAt(center);
      frame(camera, center, sun, aspect, zoom, distance * zoom, 0, 0);
      camera.updateMatrixWorld();
      visible(center);
      expect(camera.position.distanceTo(center)).toBeGreaterThan(planet.visualRadius);
      if (zoom >= orbitContextZoom) visible(sun);
      if (zoom === wholeOrbitZoom)
        for (let i = 0; i < 64; i++)
          visible(center.clone().applyAxisAngle(new Vector3(0, 1, 0), (i * Math.PI) / 32));
    }
  }
});

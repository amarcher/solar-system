import { expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { distantGlobeScale, overviewRadii, systemFraming } from './systemFraming';

for (const orrery of [true, false]) {
  it('fits the far sides and near edge of the ' + (orrery ? 'Orrery' : 'Explore') + ' orbits', () => {
    for (const aspect of [0.4, 0.56, 1, 1.3, 1.6, 2.2]) {
      const camera = new PerspectiveCamera(50, aspect, 0.001, 600);
      const { y, z } = systemFraming(orrery, aspect, camera.fov);
      camera.position.set(0, y, z);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const radius = orrery ? 13.5 : 40;
      let width = 0,
        height = 0;
      for (let i = 0; i < 360; i++) {
        const angle = (i * Math.PI) / 180;
        const p = new Vector3(radius * Math.cos(angle), 0, radius * Math.sin(angle)).project(camera);
        width = Math.max(width, Math.abs(p.x));
        height = Math.max(height, Math.abs(p.y));
      }
      expect(width).toBeLessThan(0.92);
      expect(height).toBeLessThan(0.83);
      expect(Math.max(width, height)).toBeGreaterThan(0.8);
    }
  });
}

it('grows the smallest targets without moving their centers or overtaking the Sun', () => {
  const bodies = [
    { id: 'sun', radius: 14, visualRadius: 2.16, x: 0, y: 0, extent: 1 },
    { id: 'pluto', radius: 1.5, visualRadius: 0.15, x: 70, y: -90, extent: 1 },
    { id: 'jupiter', radius: 8, visualRadius: 0.9, x: -70, y: 90, extent: 1 },
  ];
  const [sun, pluto, jupiter] = overviewRadii(bodies, 390);
  expect(sun).toBe(14);
  expect(pluto).toBe(5);
  expect(jupiter).toBeCloseTo(9.8);
  expect(bodies[1]).toMatchObject({ x: 70, y: -90, radius: 1.5 });
});

it('shares available sky between a ringed planet and its neighbour at conjunction', () => {
  for (let separation = 0; separation < 80; separation += 0.25) {
    const [saturn, earth] = overviewRadii(
      [
        { id: 'saturn', x: 0, y: 0, radius: 7, visualRadius: 0.8, extent: 2.4 },
        { id: 'earth', x: separation, y: 0, radius: 3, visualRadius: 0.32, extent: 1 },
      ],
      600,
    );
    expect(saturn).toBeGreaterThanOrEqual(7);
    expect(earth).toBeGreaterThanOrEqual(3);
    expect(saturn * 2.4 + earth).toBeLessThanOrEqual(Math.max(7 * 2.4 + 3, separation - 2) + 1e-8);
  }
});

it('enlarges isolated satellites but leaves a transit and the parent disk intact', () => {
  const bodies = [
    { id: 'saturn', x: 0, y: 0, radius: 20, visualRadius: 0.8, extent: 1 },
    { id: 'titan', x: 80, y: 0, radius: 2, visualRadius: 0.18, extent: 1 },
    { id: 'mimas', x: 19, y: 0, radius: 1, visualRadius: 0.04, extent: 1 },
  ];
  const [saturn, titan, mimas] = overviewRadii(bodies, 390, 'saturn');
  expect(saturn).toBe(20);
  expect(titan).toBeCloseTo(5.4);
  expect(mimas).toBe(1);
});

it('keeps distant rings small in local views and restores them on solar pullback', () => {
  const extent = 0.8 * 2.4;
  for (const aspect of [390 / 844, 1, 960 / 600]) {
    const camera = new PerspectiveCamera(50, aspect, 0.001, 600);
    const scale = (depth: number, reveal: number) =>
      distantGlobeScale(depth, extent, camera.projectionMatrix.elements, reveal);
    expect(scale(0, 0)).toBeGreaterThan(0);
    for (const depth of [1, 12, 24, 60]) {
      const local = scale(depth, 0);
      const rim = new Vector3(extent * local, extent * local, -depth).project(camera);
      expect(Math.max(rim.x, rim.y)).toBeLessThanOrEqual(0.030001);
      expect(scale(depth, 0.5)).toBeCloseTo((local + 1) / 2);
      expect(scale(depth, 1)).toBe(1);
    }
  }
});

import { it, expect } from 'vitest';
import { Vector3, Quaternion, Points, BufferAttribute, BufferGeometry } from 'three';
import { ioTurn } from './ioTurn';
import { createView, roomPosition } from './arPlacement';
import { ioSources, sites } from '../features/pilot/ioHeat';
import { laplace, teachingOrbit, stretch, type ResonantMoon } from '../features/pilot/resonance';
import { moonOrbitPoint, moonOrbitShape } from '../astronomy/moonOrbitShape';
import { getMoonById } from '../data/moons';
import { moonVisualRadius } from '../utils/moonFraming';
const map = new Points(
  new BufferGeometry().setAttribute('position', new BufferAttribute(ioSources().positions, 3)),
);
function place(id: ResonantMoon) {
  const body = getMoonById(id)!;
  const orbit = teachingOrbit(moonOrbitShape(body), id, 3.13);
  return (time: number, circular = false) => {
    const mean = laplace(id, time) - orbit.periapsis;
    const shape = circular ? { ...orbit, eccentricity: 0 } : orbit;
    const p = moonOrbitPoint(shape, body.orbitRadius, mean, new Vector3());
    const bulge = stretch(id, mean, shape.eccentricity);
    const q = new Quaternion()
      .setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-p.z, p.x))
      .premultiply(orbit.frame);
    const scale = new Vector3(bulge.x, bulge.side, bulge.side).multiplyScalar(
      moonVisualRadius(body.diameter),
    );
    return { p: p.applyQuaternion(orbit.frame), q, scale };
  };
}
const io = place('io'),
  europa = place('europa');
const head = new Vector3(0.3, 1.65, -0.1);
function setup() {
  const view = createView();
  view.scale = 0.416;
  view.anchor.set(0.3, 1.5, -1.7);
  view.turn.setFromAxisAngle(new Vector3(1, 2, 1).normalize(), 0.43);
  return view;
}
it.each([false, true])(
  'keeps requested sites visible in both eyes through a full cycle (circular=%s)',
  (circular) => {
    const path = Array.from({ length: 512 }, (_, i) => ({
      body: io(i / 16, circular),
      neighbor: europa(i / 16, circular),
    }));
    let facing = 1,
      margin = Infinity;
    const observer = new Vector3(),
      ray = new Vector3(),
      vertex = new Vector3(),
      offset = new Vector3();
    for (const site of sites) {
      const view = setup(),
        turn = ioTurn(site.index);
      for (const { body, neighbor } of path) {
        map.position.copy(body.p);
        map.quaternion.copy(body.q);
        map.scale.copy(body.scale);
        view.focus.copy(body.p);
        turn(map, view, head, 0.06, true);
        vertex
          .fromBufferAttribute(map.geometry.attributes.position, site.index)
          .applyMatrix4(map.matrixWorld);
        for (const side of [-0.032, 0.032]) {
          observer.copy(head);
          observer.x += side;
          observer
            .sub(view.anchor)
            .multiplyScalar(view.scale)
            .applyQuaternion(view.turn.clone().invert())
            .add(view.focus);
          ray.subVectors(observer, vertex);
          const len = ray.length();
          ray.normalize();
          // A stretched globe's shading normal differs from the radial
          // direction. Use the same local visibility test as the JIRAM pick.
          const local = offset.fromBufferAttribute(map.geometry.attributes.position, site.index);
          const sight = map.worldToLocal(observer.clone()).sub(local).normalize();
          facing = Math.min(facing, sight.dot(local));
          // Distance from the eye-to-site segment to each bounding sphere.
          for (const [p, r] of [
            [neighbor.p, neighbor.scale.x],
            [new Vector3(), 0.9],
          ] as const) {
            offset.subVectors(p, vertex);
            margin = Math.min(
              margin,
              offset.addScaledVector(ray, -Math.max(0, Math.min(len, offset.dot(ray)))).length() - r,
            );
          }
        }
      }
    }
    // The sprite reaches full brightness at a cosine of .26. Keep it
    // within about 45 degrees and leave room for its halo on the sightline.
    expect(facing).toBeGreaterThan(0.7);
    expect(margin).toBeGreaterThan(0.015);
  },
);
it('leaves room parallax intact after acquiring a moving site', () => {
  const view = setup(),
    turn = ioTurn(0);
  const body = io(3);
  map.position.copy(body.p);
  map.quaternion.copy(body.q);
  map.scale.copy(body.scale);
  view.focus.copy(body.p);
  const start = view.turn.clone();
  expect(turn(map, view, head, 0)).toBe(false);
  expect(start.angleTo(view.turn)).toBeLessThan(1e-6);
  for (let i = 0; i < 90; i++) turn(map, view, head, 1 / 60);
  const held = view.turn.clone();
  turn(map, view, head.clone().add(new Vector3(0.12, 0, 0)), 1 / 60);
  expect(held.angleTo(view.turn)).toBeLessThan(1e-6);
  expect(roomPosition(view, map.position).distanceTo(view.anchor)).toBeLessThan(1e-6);
});

it('reframes an out-of-reach globe once and honors instant motion', () => {
  const view = setup();
  view.anchor.copy(head);
  const turn = ioTurn(8);
  expect(turn(map, view, head, 0.01, true, new Vector3(1, 0, 0))).toBe(true);
  expect(view.anchor.x).toBeCloseTo(head.x + 1.6);
  expect(view.anchor.z).toBeCloseTo(head.z);
  expect(Number.isFinite(view.scale)).toBe(true);
});

import { expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import { InspectionCamera, inspectFrom, showPart } from './inspection';
import { neutral } from '../pilot/model';
import { duneHeight } from '../pilot/titan';
import { launch } from '../pilot/flight';
import { readView, viewLink } from '../pilot/viewpoint';

it('keeps the eye above the dunes through full turns and restores the observer', () => {
  const camera = new PerspectiveCamera();
  const rig = new InspectionCamera();
  const view = inspectFrom(neutral())!;
  function render(active: boolean) {
    camera.position.set(0, duneHeight(0, 0) + 1.65, 0);
    camera.rotation.set(-0.12, 0.3, 0, 'YXZ');
    camera.fov = 68;
    rig.apply(camera, active ? view : undefined, 1 / 60, false);
    const { x, y, z } = camera.position;
    expect(y - duneHeight(x, z)).toBeGreaterThan(0.15);
  }
  for (const elevation of [0.09, 0.44, 1.55]) {
    view.elevation = elevation;
    for (let i = 0; i < 360; i++) {
      view.yaw += Math.PI / 180;
      render(true);
    }
  }
  for (let i = 0; i < 50; i++) render(false);
  expect(camera.position.toArray()).toEqual([0, duneHeight(0, 0) + 1.65, 0]);
  expect(camera.rotation.y).toBe(0.3);
  expect(camera.fov).toBe(68);
});
it('shares both the close-up and the original observer, only near the parked vehicle', () => {
  const aim = { ...neutral(), yaw: 0.67, grounded: true, dragonfly: inspectFrom(neutral())! };
  aim.dragonfly.part = 'antenna';
  aim.dragonfly.yaw = 4 * Math.PI + 0.82;
  const url = new URL(
    viewLink(
      'https://example.org',
      { level: 'surface', moon: 'titan', planet: 'saturn' },
      { aim, paused: true },
    )!,
  );
  expect(readView('titan', url.search)?.aim).toMatchObject({
    yaw: 0.67,
    grounded: true,
    dragonfly: { yaw: 0.82, zoom: 1 },
  });
  expect(readView('kraken', url.search)).toBeUndefined();
  expect(readView('titan', url.search + ',5')).toBeUndefined();
  expect(readView('titan',url.search)?.aim.dragonfly?.part).toBe('antenna');
  url.searchParams.set('part','other');
  expect(readView('titan',url.search)?.aim.dragonfly?.part).toBeUndefined();
  const cruise = launch('titan');
  expect(inspectFrom({ ...aim, cruise: { ...cruise, moving: true } })).toBeUndefined();
  expect(inspectFrom({ ...aim, cruise: { ...cruise, moving: false, east: 50 } })).toBeUndefined();
  expect(inspectFrom({ ...aim, mare: true })).toBeUndefined();
});

it('turns smoothly to the dish, with the same final pose for reduced motion and shared links', () => {
  const initial = inspectFrom(neutral())!;
  const dish = showPart(initial, 'antenna');
  const camera = new PerspectiveCamera(68, 390 / 844);
  const rig = new InspectionCamera();
  const render = (view: typeof initial, instant: boolean) => {
    camera.position.set(0, duneHeight(0, 0) + 1.65, 0);
    camera.rotation.set(-0.12, 0.3, 0, 'YXZ');
    camera.fov = 68;
    rig.apply(camera, view, 1 / 60, instant);
    return camera.quaternion.clone();
  };
  let last = render(initial, true);
  for (let i = 0; i < 120; i++) {
    const next = render(dish, false);
    expect(next.angleTo(last)).toBeLessThan(0.08);
    last = next;
  }
  const fov = camera.fov;
  const instant = render({ ...dish, framing: undefined }, true);
  expect(last.angleTo(instant)).toBeLessThan(0.001);
  expect(camera.fov).toBeCloseTo(fov, 3);
  expect(initial.part).toBeUndefined();
});

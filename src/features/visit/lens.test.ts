import { expect, it } from 'vitest';
import { MathUtils, Vector2, PerspectiveCamera, Scene, Mesh, SphereGeometry } from 'three';
import { configureLens, sourcePoint } from './lens';
import { createPicker } from './picking';

it.each([0.46, 1, 1.48, 2.2])('keeps screen samples inside the render at aspect %s', (aspect) => {
  const params = new Vector2();
  for (const t of [0, 0.2, 0.5, 1]) {
    const fov = configureLens(params, 104, aspect, t);
    if (!t) expect(fov).toBe(104);
    const corner = sourcePoint(new Vector2(1, 1), aspect, params);
    expect(corner.x).toBeCloseTo(1, 9);
    const top = sourcePoint(new Vector2(0, 1), aspect, params);
    expect(top.y).toBeLessThanOrEqual(1);
    if (!t) expect(top.y).toBe(1);
  }
});

it('renders equal angular steps near the top with nearly equal horizontal and vertical scales', () => {
  const params = new Vector2(),
    aspect = 1.48;
  const fov = configureLens(params, 104, aspect, 1);
  const slope = Math.tan(MathUtils.degToRad(fov / 2));
  function angle(y: number) {
    return Math.atan(sourcePoint(new Vector2(0, y), aspect, params).y * slope);
  }
  const y = 0.9;
  const vertical = (angle(y + 0.001) - angle(y - 0.001)) / 0.002;
  const horizontal = Math.sin(angle(y)) / y;
  expect(Math.abs(vertical / horizontal - 1)).toBeLessThan(0.04);
});

it('picks a small target near the left edge using the displayed lens', () => {
  const scene = new Scene(),
    params = new Vector2(),
    aspect = 1.48;
  const camera = new PerspectiveCamera(configureLens(params, 104, aspect, 1), aspect, 0.01, 100);
  camera.userData.moonLens = params;
  const body = new Mesh(new SphereGeometry(0.08));
  body.userData.destination = { id: 'io', kind: 'moon' };
  const source = sourcePoint(new Vector2(-0.82, 0.14), aspect, params);
  const slope = Math.tan(MathUtils.degToRad(camera.fov / 2));
  body.position.set(source.x * aspect * slope, source.y * slope, -1).multiplyScalar(5);
  scene.add(body);
  scene.updateMatrixWorld();
  const pick = createPicker(scene, camera, {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1480, height: 1000 }),
  } as HTMLCanvasElement);
  expect(pick(0.09 * 1480, 430)?.id).toBe('io');
  delete camera.userData.moonLens;
  expect(pick(0.09 * 1480, 430)).toBeUndefined();
});

it('uses a straight foreground horizon to occlude targets in the corrected sky', () => {
  const params = new Vector2();
  const camera = new PerspectiveCamera(configureLens(params, 104, 1, 1), 1, 0.01, 100);
  camera.userData = { moonLens: params, groundId: 'europa' };
  const scene = new Scene();
  const slope = Math.tan(MathUtils.degToRad(camera.fov / 2));
  const ice = new Mesh(new SphereGeometry(0.04));
  ice.userData.destination = { id: 'europa', kind: 'moon' };
  ice.position.set(0.8 * slope * params.y, -0.3 * slope * params.y, -1);
  const io = new Mesh(new SphereGeometry(0.1));
  io.userData.destination = { id: 'io', kind: 'moon' };
  const source = sourcePoint(new Vector2(0.8, -0.3), 1, params);
  io.position.set(source.x * slope, source.y * slope, -1).multiplyScalar(5);
  scene.add(ice, io);
  scene.updateMatrixWorld();
  const pick = createPicker(scene, camera, {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 1000 }),
  } as HTMLCanvasElement);
  expect(pick(900, 650)?.id).toBe('europa');
  ice.visible = false;
  expect(pick(900, 650)?.id).toBe('io');
});

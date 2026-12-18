import { expect, it } from 'vitest';
import { Mesh, PerspectiveCamera, Scene, SphereGeometry } from 'three';
import { createPicker } from './picking';

it('picks the visible foreground disk and ignores hidden hit targets and glow', () => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(60, 1, 0.01, 100);
  function disk(id: string | null, z: number) {
    const mesh = new Mesh(new SphereGeometry(1));
    if (id) mesh.userData.destination = { id };
    mesh.position.z = z;
    scene.add(mesh);
    return mesh;
  }
  disk('io', -7);
  const parent = disk('jupiter', -4);
  disk(null, -3);
  disk('invisible', -2).visible = false;
  scene.updateMatrixWorld();
  const pick = createPicker(scene, camera, {
    getBoundingClientRect: () => ({ left: 10, top: 10, width: 100, height: 100 }),
  } as HTMLCanvasElement);
  expect(pick(60, 60)?.id).toBe('jupiter');
  parent.visible = false;
  expect(pick(60, 60)?.id).toBe('io');
  expect(pick(11, 11)).toBeUndefined();
});

import assert from 'node:assert/strict';

// Hold totality fixed and sample the center of both bodies in each eye
// before and after loading. The material prop alone can report a map
// even if the compiled program still uses a null sampler.
export async function checkEclipseMaps(page, release) {
  const sample = (loaded) =>
    page.evaluate(
      (loaded) =>
        new Promise((resolve) => {
          const after = scene.onAfterRender;
          let frames = 0;
          scene.onAfterRender = function (renderer, ...args) {
            after.call(this, renderer, ...args);
            const bodies = ['Shadow Earth', 'Shadow Moon'].map((name) => scene.getObjectByName(name));
            const [earth, moon] = bodies.map((mesh) => renderer.properties.get(mesh.material).uniforms);
            if (!earth || !moon) return;
            const maps = [earth.albedo, earth.clouds, earth.night, moon.albedo].map(
              (u) => u.value?.image.width ?? 0,
            );
            if (loaded && maps.includes(0) && ++frames < 300) return;
            scene.onAfterRender = after;
            const gl = renderer.getContext();
            const eyes = eye.cameras.map((camera) =>
              bodies.map((mesh) => {
                const center = mesh.getWorldPosition(mesh.position.clone()).project(camera);
                const { x, y, z: w, w: h } = camera.viewport;
                const bytes = new Uint8Array(12 * 12 * 4);
                gl.readPixels(
                  Math.floor(x + ((center.x + 1) * w) / 2) - 6,
                  Math.floor(y + ((center.y + 1) * h) / 2) - 6,
                  12,
                  12,
                  gl.RGBA,
                  gl.UNSIGNED_BYTE,
                  bytes,
                );
                return Array.from(bytes);
              }),
            );
            resolve({ maps, eyes, offset: moon.offset.value.toArray() });
          };
        }),
      loaded,
    );
  const before = await sample(false);
  release();
  assert.deepEqual(before.maps, [0, 0, 0, 0]);
  const after = await sample(true);
  assert.ok(
    after.maps.every((w) => w > 0),
    JSON.stringify(after.maps),
  );
  assert.deepEqual(after.offset, before.offset);
  assert.equal(after.eyes.length, 2);
  const changes = after.eyes.map((eye, i) =>
    eye.map(
      (pixels, j) =>
        pixels.reduce((sum, v, k) => sum + (k % 4 === 3 ? 0 : Math.abs(v - before.eyes[i][j][k])), 0) /
        (12 * 12 * 3),
    ),
  );
  console.log('Eclipse maps', after.maps, 'mean RGB changes per eye [Earth, Moon]', changes);
  assert.ok(changes.flat().every((delta) => delta > 1));
}

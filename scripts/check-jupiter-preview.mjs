import assert from 'node:assert/strict';

// Delay both the base globe and the independent Hubble overlay. Check
// the GPU binding, since the material can change before the next draw.
export async function delayJupiter(page) {
  const gate = Promise.withResolvers();
  const requested = new Set();
  await page.route(/\/(jupiter_diffuse\.jpg|jupiter-2019\.png)$/, async route => {
    requested.add(new URL(route.request().url()).pathname);
    await gate.promise;
    await route.continue();
  });
  return async () => {
    try {
      assert.ok(requested.has('/textures/2k/jupiter_diffuse.jpg'));
      await page.waitForFunction(boundMap, 512, {timeout: 4000});
    } finally {
      gate.resolve();
    }
    await page.waitForFunction(boundMap, 2048, {timeout: 12000});
    console.log('Jupiter GPU preview → diffuse map, 512 → 2048');
  };
}

function boundMap(width) {
  const scene = window.jovianScenes?.find(s => s.__r3f) ?? window.scene;
  const globe = scene?.getObjectByName('planet-axis-jupiter')?.children.find(
    m => m.userData.destination?.id === 'jupiter',
  );
  if (!globe) return false;
  const gl = scene.__r3f.root.getState().gl;
  const map = gl.properties.get(globe.material).uniforms?.map?.value;
  return map?.image?.width === width && !!gl.properties.get(map).__webglTexture;
}

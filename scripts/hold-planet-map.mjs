import assert from 'node:assert/strict';

export function observePlanets() {
  window.__THREE_DEVTOOLS__ ??= new EventTarget();
  window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
    if (detail.isScene) (window.planetScenes ??= []).push(detail);
  });
}

// Delay the base globe and, for Jupiter, the independent Hubble overlay.
// Check the GPU binding since a material can change before the next draw.
export async function delayPlanet(page, id) {
  const gate = Promise.withResolvers();
  const path = '/textures/2k/' + id + '_diffuse.jpg';
  let requested = false;
  await page.route(url => url.pathname === path ||
    (id === 'jupiter' && url.pathname === '/textures/hubble/jupiter-2019.png'), async route => {
    if (new URL(route.request().url()).pathname === path) requested = true;
    await gate.promise;
    await route.continue();
  });
  const width = id === 'jupiter' ? 512 : id === 'earth' ? 384 : 256;
  return async (inspect) => {
    try {
      await page.waitForFunction(boundMap, {id, width}, {timeout: 8000});
      await inspect?.();
    } finally {
      gate.resolve();
    }
    await page.waitForFunction(boundMap, {id, width: 2048}, {timeout: 12000});
    // A prewarmed preview can draw before the browser schedules the JPEG.
    assert.ok(requested, 'Expected a request for ' + path);
    console.log(id, 'GPU preview → diffuse map', width, '→ 2048');
  };
}

function boundMap({id, width}) {
  const scene = window.planetScenes?.find(s => s.__r3f) ?? window.scene;
  const globe = scene?.getObjectByName('planet-axis-' + id)?.children.find(
    m => m.userData.destination?.id === id,
  );
  if (!globe) return false;
  const gl = scene.__r3f.root.getState().gl;
  const map = gl.properties.get(globe.material).uniforms?.map?.value;
  return map?.image?.width === width && !!gl.properties.get(map).__webglTexture;
}

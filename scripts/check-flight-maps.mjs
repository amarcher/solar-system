import assert from 'node:assert/strict';

// Compare the textures actually used in stereo against the original HTML
// loader. Run outside timing checks since GPU readback stalls the renderer.
export async function checkFlightMaps(page, releaseSky) {
  const skyReady = width => page.waitForFunction(width => {
    const g = scene.__r3f.root.getState().gl;
    let ready = false;
    scene.traverseVisible(m => {
      if (!m.material?.uniforms?.uHorizon) return;
      const map = g.properties.get(m.material).uniforms?.uMap?.value;
      if (map?.image?.width === width && g.properties.get(map).__webglTexture) ready = true;
    });
    return ready;
  }, width, {polling: 80});
  await skyReady(2048);
  releaseSky();
  await Promise.all([skyReady(4096), page.waitForFunction(() => jupiterClouds())]);
  await compareFlightMaps(page);
}

export async function compareFlightMaps(page,selection='stereo'){
  const results = await page.evaluate(async selection => {
    const renderer = scene.__r3f.root.getState().gl;
    const gl = renderer.getContext();
    const maps = new Map();
    scene.traverseVisible(m => {
      if (!m.material) return;
      const u = renderer.properties.get(m.material).uniforms;
      if (selection === 'earth') {
        if (u?.blackMarble?.value) maps.set('nasa/BlackMarble_2016_01deg_gray.jpg', u.blackMarble.value);
        return;
      }
      if (u?.opalClouds?.value) maps.set('hubble/jupiter-2019.png', u.opalClouds.value);
      if (selection === 'stereo' && u?.uMap?.value && u.uHorizon) {
        if (u.uMap.value !== m.material.uniforms.uMap.value) throw Error('Stale sky binding');
        maps.set('skybox/galaxy_milky_way_4k.jpg', u.uMap.value);
      }
    });
    function read(texture) {
      const {width, height} = texture.image;
      const pixels = new Uint8Array(width * height * 4);
      const previous = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
      const frame = gl.createFramebuffer();
      try {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D,
          renderer.properties.get(texture).__webglTexture, 0);
        if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
          throw Error('Incomplete map framebuffer');
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return pixels;
      } finally {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, previous);
        gl.deleteFramebuffer(frame);
      }
    }
    return Promise.all([...maps].map(async ([path, texture]) => {
      const img = new Image();
      img.src = '/textures/' + path;
      await img.decode();
      const original = new texture.constructor(img);
      original.colorSpace = texture.colorSpace;
      original.needsUpdate = true;
      try {
        renderer.initTexture(original);
        const a = read(original), b = read(texture);
        let max = 0, sum = 0, bright = 0;
        for (let i = 0; i < a.length; i++) {
          if (i % 4 === 3) continue;
          const diff = Math.abs(a[i] - b[i]);
          if (a[i] > 100) bright++;
          max = Math.max(max, diff);
          sum += diff;
        }
        return {path, width: texture.image.width, height: texture.image.height,
          bitmap: texture.image instanceof ImageBitmap, max, sum, bright};
      } finally {
        original.dispose();
      }
    }));
  },selection);
  console.log('Flight maps', results);
  assert.deepEqual(results.map(r => r.width).sort(), selection === 'stereo' ? [3600,4096] : [3600]);
  for (const r of results) {
    assert.equal(r.height, r.width / 2);
    assert.ok(r.bitmap && r.bright > 100 && r.max <= 1);
  }
}

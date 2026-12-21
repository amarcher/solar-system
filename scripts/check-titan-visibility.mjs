import assert from 'node:assert/strict';

// Reconstruct the original full cell lists and compare both stereo buffers
// on consecutive frames at a fixed pose. Nothing in the app toggles culling.
export async function checkTitanVisibility(page, site) {
  const result = await page.evaluate(async site => {
    const ground = scene.getObjectByName('Titan surface');
    const fields = [];
    const grids = [];
    ground.traverseVisible(({ geometry: g }) => {
      if (g?.type === 'SphereGeometry' && g.parameters.widthSegments === 144) {
        const original = new g.constructor(420,144,88);
        grids.push({g, size:'sky', all:original.index.array, saved:g.index.array.slice(),
          count:Math.min(g.drawRange.count,g.index.count)});
        original.dispose();
      }
      if (g?.type === 'PlaneGeometry' && [128, 144, 192].includes(g.parameters.widthSegments)) {
        const size = g.parameters.widthSegments;
        const original = new g.constructor(1, 1, size, size);
        grids.push({
          g,
          size,
          all: original.index.array,
          saved: g.index.array.slice(),
          count: Math.min(g.drawRange.count, g.index.count),
        });
        original.dispose();
      }
      if (!g?.attributes.cell || g.attributes.cell.itemSize !== 2) return;
      const cell = g.attributes.cell;
      const all = [];
      const radius = Math.max(...cell.array.map(Math.abs));
      for (let x = -radius; x <= radius; x++)
        for (let z = -radius; z <= radius; z++) if (Math.hypot(x, z) < radius + 1) all.push(x, z);
      if (all.length !== cell.array.length) throw Error('Unknown stone grid');
      fields.push({ g, cell, all, saved: cell.array.slice(), count: g.instanceCount });
    });
    const triangles = (all) =>
      fields.reduce((n, f) => n + ((all ? f.all.length / 2 : f.count) * f.g.index.count) / 3, 0);
    // Exclude the independent hover animations on the controller panels.
    const keep = new Set();
    ground.traverse((o) => keep.add(o));
    const hidden = [];
    const uniforms = ground.children[1].material.uniforms;
    const fixed = ['seconds', 'lowMist', 'waveExposure', 'mist', 'alpha'].map((key) => [
      uniforms[key],
      uniforms[key].value,
    ]);
    const original = scene.onBeforeRender,
      after = scene.onAfterRender;

    const grab = (full, shift = 0) =>
      new Promise((resolve) => {
        scene.onBeforeRender = function (renderer, s, c, ...rest) {
          original.call(this, renderer, s, c, ...rest);
          if (c !== eye) return;
          scene.traverseVisible((o) => {
            if (!keep.has(o) && (o.isMesh || o.isLine || o.isPoints || o.isSprite)) hidden.push(o);
          });
          for (const o of hidden) o.visible = false;
          for (const [uniform, value] of fixed) uniform.value = value;
          uniforms.gridCenter.value.addScalar(shift);
          if (full === 'noSky') {
            const sky = grids.find(grid=>grid.size==='sky');
            sky.g.setDrawRange(0,0);
          }
          if (full === true)
            for (const { g, all } of grids) {
              g.index.array.set(all);
              g.index.clearUpdateRanges();
              g.index.needsUpdate = true;
              g.setDrawRange(0, all.length);
            }
          if (full)
            for (const f of fields) {
              f.cell.array.set(f.all);
              f.g.instanceCount = full === 'empty' ? 0 : f.all.length / 2;
              f.cell.needsUpdate = true;
            }
        };
        scene.onAfterRender = function (renderer, s, c, ...rest) {
          after.call(this, renderer, s, c, ...rest);
          if (c !== eye) return;
          const gl = renderer.getContext();
          const pixels = eye.cameras.map((cam) => {
            const { x, y, z: w, w: h } = cam.viewport;
            const out = new Uint8Array(w * h * 4);
            gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
            return out;
          });
          uniforms.gridCenter.value.subScalar(shift);
          if (full === 'noSky') {
            const sky = grids.find(grid=>grid.size==='sky');
            sky.g.setDrawRange(0,sky.count);
          }
          if (full === true)
            for (const { g, saved, count } of grids) {
              g.index.array.set(saved);
              g.index.clearUpdateRanges();
              g.index.needsUpdate = true;
              g.setDrawRange(0, count);
            }
          if (full)
            for (const f of fields) {
              f.cell.array.set(f.saved);
              f.g.instanceCount = f.count;
              f.cell.needsUpdate = true;
            }
          for (const o of hidden) o.visible = true;
          hidden.length = 0;
          scene.onBeforeRender = original;
          scene.onAfterRender = after;
          resolve(pixels);
        };
      });
    const actual = await grab(false),
      reference = await grab(true),
      empty = await grab(site.startsWith('turn up') ? 'noSky' : 'empty');
    // Hold the eyes still across a half-metre terrain snap. In the central
    // patch the very same world knots and gravel should shade every pixel.
    if (site === 'underfoot') {
      const shifted = await grab(false, -1e-6);
      const bed = ground.children[1].material;
      const shader = bed.vertexShader;
      bed.vertexShader = shader.replace('stoneLight=cobbleLight(p,sunlit);', 'stoneLight=1.;')
        .replace('if(r>=.003){', 'if(false){');
      bed.needsUpdate = true;
      const plain = await grab(false);
      bed.vertexShader = shader;
      bed.needsUpdate = true;
      const samples = actual.map((pixels, k) => {
        const {z:w,w:h} = eye.cameras[k].viewport;
        let shaded = 0, changed = 0, lit = 0;
        for (let y = Math.floor(h*.3); y < h*.7; y++)
          for (let x = Math.floor(w*.3); x < w*.7; x++) {
            const i = (y*w+x)*4;
            if (pixels[i] > 20) lit++;
            if (plain[k][i]-pixels[i] > 4) shaded++;
            if (Math.abs(shifted[k][i]-pixels[i]) > 2) changed++;
          }
        return {lit, shaded, changed};
      });
      return {samples};
    }
    const eyes = actual.map((data, k) => {
      let changes = 0,
        lit = 0,
        peak = 0,
        control = 0;
      for (let i = 0; i < data.length; i += 4) {
        for (let j = i; j < i + 3; j++) peak = Math.max(peak, Math.abs(data[j] - reference[k][j]));
        if (data[i] > 24) lit++;
        if (Math.abs(data[i] - empty[k][i]) > 2) control++;
        if (
          data[i] !== reference[k][i] ||
          data[i + 1] !== reference[k][i + 1] ||
          data[i + 2] !== reference[k][i + 2]
        )
          changes++;
      }
      return { lit, changes, peak, control };
    });
    return {
      eyes,
      grids: grids.map(({ size, count, all }) => ({
        size,
        submitted: count / 3,
        full: all.length / 3,
      })),
      submitted: triangles(false),
      full: triangles(true),
    };
  }, site);
  console.log('Titan visibility', site, JSON.stringify(result));
  if (site === 'underfoot') {
    assert.equal(result.samples.length, 2);
    for (const { lit, shaded, changed } of result.samples) {
      assert.ok(lit > 10000 && shaded > 100);
      assert.ok(changed < 10);
    }
    return;
  }
  const turned = site.startsWith('turn');
  assert.equal(result.grids.length, site === 'shore' || turned ? 3 : 1);
  if (site === 'shore' || turned) {
    const sky = result.grids.find(g=>g.size==='sky');
    assert.ok(sky.submitted < sky.full * .6);
  }
  for (const grid of result.grids)
    assert.ok(
      grid.submitted > 0 && (turned ? grid.submitted <= grid.full : grid.submitted < grid.full),
    );
  assert.equal(result.eyes.length, 2);
  assert.ok(result.submitted > 0 && result.submitted < (turned ? 1 : 0.7) * result.full);
  for (const { changes, lit, control } of result.eyes) {
    assert.ok(lit > 5000);
    if (site.startsWith('turn up')) assert.ok(control > 200000, 'Removing sky must affect both eyes');
    if (!turned) assert.ok(control > 100, 'Removing all stones must visibly affect each eye');
    assert.equal(changes, 0);
  }
}

// Sample the rendered horizon in both eyes before the XR framebuffer is discarded.
// Synchronous readback is for visibility checks only, never for measuring cadence.
export async function checkTitanFlight(page, { restore = false } = {}) {
  const result = await page.evaluate(
    restore =>
      new Promise((resolve, reject) => {
        const after = scene.onAfterRender;
        const grid =
          scene.getObjectByName('Titan surface').children[1].material.uniforms.gridCenter.value;
        const start = grid.clone();
        const frames = [];
        const timeout = setTimeout(() => {
          scene.onAfterRender = after;
          reject(new Error('Stereo flight stalled at frame ' + frames.length));
        }, 20000);
        scene.onAfterRender = function (renderer, s, c, ...rest) {
          after.call(this, renderer, s, c, ...rest);
          if (c !== eye) return;
          const gl = renderer.getContext();
          frames.push(
            eye.cameras.map(({ viewport: { x, y, z: w, w: h } }) => {
              const strip = new Uint8Array(w * 4);
              gl.readPixels(x, y + Math.floor(h / 2), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, strip);
              let lit = 0;
              for (let i = 0; i < strip.length; i += 4)
                if (strip[i] > 25 && strip[i + 3] > 240) lit++;
              return lit / w;
            }),
          );
          if (frames.length === 180) {
            clearTimeout(timeout);
            scene.onAfterRender = after;
            resolve({ frames, travel: grid.distanceTo(start) });
          }
        };
        // Arm the readback before restoring, including the first stereo draw.
        if (restore) window.restoreTest();
      }),
    restore,
  );
  console.log(
    restore ? 'Kraken restored stereo frames' : 'Kraken stereo frames',
    result.frames.length,
    'travel',
    result.travel,
    'minimum lit horizon fraction per eye',
    [0, 1].map((i) => Math.min(...result.frames.map((row) => row[i]))),
  );
  if (restore) assert.equal(result.travel, 0, 'Flight continued after losing graphics');
  else assert.ok(result.travel > 0, 'No flight during stereo capture');
  for (const [frame, eyes] of result.frames.entries()) {
    assert.equal(eyes.length, 2);
    eyes.forEach((lit, i) =>
      assert.ok(lit > 0.1, 'Dark Kraken horizon at frame ' + frame + ', eye ' + i),
    );
  }
}

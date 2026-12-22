import assert from 'node:assert/strict';

// Reconstruct the original full cell lists and compare both stereo buffers
// on consecutive frames at a fixed pose. Nothing in the app toggles culling.
export async function checkTitanVisibility(page, site) {
  const result = await page.evaluate(async (site) => {
    const ground = scene.getObjectByName('Titan surface');
    const fields = [];
    const grids = [];
    ground.traverseVisible(({ geometry: g }) => {
      if (g?.type === 'SphereGeometry' && g.parameters.widthSegments === 144) {
        const original = new g.constructor(420, 144, 88);
        grids.push({
          g,
          size: 'sky',
          all: original.index.array,
          saved: g.index.array.slice(),
          count: Math.min(g.drawRange.count, g.index.count),
        });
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
            const sky = grids.find((grid) => grid.size === 'sky');
            sky.g.setDrawRange(0, 0);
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
            const sky = grids.find((grid) => grid.size === 'sky');
            sky.g.setDrawRange(0, sky.count);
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
      bed.vertexShader = shader
        .replace('stoneLight=cobbleLight(p,sunlit);', 'stoneLight=1.;')
        .replace('if(r>=.003){', 'if(false){');
      bed.needsUpdate = true;
      const plain = await grab(false);
      bed.vertexShader = shader;
      bed.needsUpdate = true;
      const samples = actual.map((pixels, k) => {
        const { z: w, w: h } = eye.cameras[k].viewport;
        let shaded = 0,
          changed = 0,
          lit = 0;
        for (let y = Math.floor(h * 0.3); y < h * 0.7; y++)
          for (let x = Math.floor(w * 0.3); x < w * 0.7; x++) {
            const i = (y * w + x) * 4;
            if (pixels[i] > 20) lit++;
            if (plain[k][i] - pixels[i] > 4) shaded++;
            if (Math.abs(shifted[k][i] - pixels[i]) > 2) changed++;
          }
        return { lit, shaded, changed };
      });
      return { samples };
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
    const sky = result.grids.find((g) => g.size === 'sky');
    assert.ok(sky.submitted < sky.full * 0.6);
  }
  // Both fields remain inside the eye cone looking down. A regression
  // to submitting the submerged stones costs over 61k triangles here.
  if (site === 'turn down -1.52') assert.ok(result.submitted < 52000, 'Cull off-band shore stones');
  // At this pitch the old horizontal footprint included the entire shore.
  if (site === 'turn down -0.82' || site === 'turn up 0.82')
    assert.ok(result.grids.find((g) => g.size === 192).submitted < 40000, 'Reject offscreen bank tiles');
  const up = site.startsWith('turn up');
  if (up && site.endsWith('1.53')) {
    assert.equal(result.grids.find((g) => g.size === 144).submitted, 0);
    assert.ok(result.grids.find((g) => g.size === 192).submitted < 73728 * 0.7);
    assert.ok(result.submitted < 20000);
  }
  for (const grid of result.grids)
    assert.ok(
      (grid.submitted > 0 || (up && grid.size !== 'sky')) &&
        (turned ? grid.submitted <= grid.full : grid.submitted < grid.full),
    );
  assert.equal(result.eyes.length, 2);
  assert.ok((up || result.submitted > 0) && result.submitted < (turned ? 1 : 0.7) * result.full);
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
    (restore) =>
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
              for (let i = 0; i < strip.length; i += 4) if (strip[i] > 25 && strip[i + 3] > 240) lit++;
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

// Move while pitching through the poles of the sky and water. A horizon
// brightness threshold fails on dark liquid. Track opaque RGB and geometry
// separately, and require the wave mesh to reappear after looking up.
export async function checkKrakenTurn(page) {
  const report = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const ground = scene.getObjectByName('Titan surface');
        const grid = ground.children[1].material.uniforms.gridCenter.value;
        const start = grid.clone(),
          after = scene.onAfterRender;
        const {x,y,z,w} = device.quaternion;
        const sky = ground.children[0].geometry;
        const water = ground.children[2].children.find(
          (m) => m.geometry?.parameters?.widthSegments === 144,
        ).geometry;
        // Count actual WebGL transfers for the two moving grids only. Do
        // not infer traffic from draw counts or include sky and controller data.
        const bed = ground.children[1].geometry;
        const api = WebGL2RenderingContext.prototype;
        const upload = api.bufferSubData;
        let bytes = 0, calls = 0;
        api.bufferSubData = function (target, offset, data, first = 0, count = 0) {
          if (target === this.ELEMENT_ARRAY_BUFFER && (data === bed.index.array || data === water.index.array)) {
            calls++;
            bytes += (count || data.length - first) * data.BYTES_PER_ELEMENT;
          }
          return upload.apply(this, arguments);
        };
        const samples = [];
        const strip = new Uint8Array(4 * Math.max(...eye.cameras.map((cam) => cam.viewport.z)));
        const restore = () => {
          api.bufferSubData = upload;
          scene.onAfterRender = after;
          device.quaternion.set(x,y,z,w);
        };
        const timer = setTimeout(() => {
          restore();
          reject(Error('Turn stalled'));
        }, 45000);
        scene.onAfterRender = function (renderer, s, c, ...rest) {
          after.call(this, renderer, s, c, ...rest);
          if (c !== eye) return;
          const gl = renderer.getContext();
          const light = eye.cameras.map(({ viewport: { x, y, z: w, w: h } }) => {
            let sum = 0;
            for (const row of [0.25, 0.5, 0.75]) {
              gl.readPixels(x, y + Math.floor(h * row), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, strip);
              for (let j = 0; j < w * 4; j += 4)
                if (strip[j + 3] > 200) sum += strip[j] + strip[j + 1] + strip[j + 2];
            }
            return sum / (9 * w);
          });
          let triangles = 0, stones = 0;
          ground.traverseVisible((m) => {
            if (!m.isMesh || m.name === 'Methane shower') return;
            const g = m.geometry;
            if (g.attributes.cell) stones += g.instanceCount * g.index.count / 3;
            triangles +=
              (Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position.count) *
                (g.instanceCount ?? 1)) /
              3;
          });
          const count = (g) => Math.min(g.drawRange.count, g.index.count) / 3;
          samples.push({ light, triangles, stones, sky: count(sky), water: count(water), bytes, calls });
          bytes = calls = 0;
          const angle = (Math.PI * 2 * samples.length) / 360,
            pitch = 1.56 * Math.sin(2 * angle);
          const a = Math.sin(angle / 2),
            b = Math.cos(angle / 2),
            d = Math.sin(pitch / 2),
            e = Math.cos(pitch / 2);
          device.quaternion.set(b * d, a * e, -a * d, b * e);
          if (samples.length === 360) {
            clearTimeout(timer);
            restore();
            resolve({ samples, travel: grid.distanceTo(start) });
          }
        };
      }),
  );
  const { samples, travel } = report;
  const minimum = [0, 1].map((i) => Math.min(...samples.map((s) => s.light[i])));
  const hidden = samples.filter((s) => s.water === 0).length;
  const transfers = samples.map(s => s.bytes).sort((a,b) => a-b);
  const total = transfers.reduce((sum, n) => sum + n, 0);
  console.log('Kraken turn', {
    gridBytes: total, peakBytes: transfers.at(-1), p95Bytes: transfers[Math.floor(transfers.length*.95)],
    uploads: samples.reduce((sum,s) => sum+s.calls,0),
    travel,
    minimum,
    hidden,
    meanStones: samples.reduce((sum, s) => sum + s.stones, 0) / samples.length,
    meanTriangles: samples.reduce((sum, s) => sum + s.triangles, 0) / samples.length,
  });
  // This scripted turn changes both grids. Catch a missing probe, a
  // return to full uploads, or a burst of separate calls per tile.
  assert.ok(total > 0 && total < 24_000_000, 'Kraken grid transfer budget');
  assert.ok(samples.every(s => s.calls <= 4), 'At most two transfers per grid per frame');
  assert.ok(travel > 0 && minimum.every((v) => v > 0));
  assert.ok(samples.every((s) => s.sky > 0));
  assert.ok(hidden > 0 && samples.at(-1).water > 0);
  return report;
}

import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 920, height: 680 },
    reducedMotion: 'reduce',
  });
  p.setDefaultTimeout(8000);
  const errors = [];
  let maskDownloads = 0;
  let downloads = 0;
  p.on('request', (req) => {
    if (req.url().endsWith('/data/sky-coast.bin')) errors.push('Loaded full coast index before Sky');
    if (req.url().endsWith('/data/earth-water-v1.bin')) maskDownloads++;
    if (req.url().includes('BlackMarble_')) downloads++;
  });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /shader|webgl|three\./i.test(m.text())) errors.push(m.text());
  });
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
  await p.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (!s.isScene) return;
      s.onBeforeRender = (renderer, scene, cam) => {
        const mesh = scene
          .getObjectByName('planet-axis-earth')
          ?.children.find((m) => m.userData.destination?.id === 'earth');
        if (!mesh) return;
        const u = renderer.properties.get(mesh.material).uniforms;
        window.earthRendered = !!mesh.material.map;
        window.strength = u?.nightStrength?.value;
        if (!u?.blackMarble?.value) return;
        window.earthScene = scene;
        window.globe = mesh;
        window.eye = cam;
        window.sunRay = u.earthSun.value;
        if (u.waterReady.value) window.water = u.waterMask.value.image;
        if (window.matte) u.waterReady.value = 0;
        if (window.noShadows) u.cloudStrength.value = 0;
        if (window.blackout) u.nightStrength.value = 0;
      };
    });
  });
  await p.clock.setFixedTime(new Date('2026-12-17T19:00:00Z'));
  await p.goto('/', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.earthRendered);
  assert.equal(maskDownloads, 0, 'overview loaded the water mask');
  assert.equal(downloads, 0, 'overview loaded the night map');
  await p.goto('/planets/earth', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.sunRay?.length() > 0.99);
  await p.getByRole('button', { name: 'Time controls' }).click();
  await p.getByRole('radio', { name: 'Paused' }).click();
  await p.keyboard.press('Escape');
  await p.mouse.move(460, 340);
  await p.mouse.wheel(0, -205);
  await p.waitForTimeout(1600);
  await p.waitForFunction(() => !!window.water);
  let reflected = 0,
    shaded = 0;
  for (const turn of [0, 215, 430]) {
    if (turn) {
      await p.mouse.move(710, 340);
      await p.mouse.down();
      await p.mouse.move(495, 340, { steps: 7 });
      await p.mouse.up();
      await p.waitForTimeout(1600);
    }
    const result = await p.evaluate(async () => {
      const w = innerWidth,
        h = innerHeight;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      // Read the fourth Earth draw itself. An independent animation callback
      // can sample a discarded buffer or the previous lighting pass.
      const capture = black => new Promise((resolve, reject) => {
        window.blackout = black;
        const scene = window.earthScene;
        const previous = scene.onAfterRender;
        const timeout = setTimeout(() => reject(Error('No Earth draw')), 5000);
        let draws = 0;
        scene.onAfterRender = function (renderer, ...args) {
          previous.call(this, renderer, ...args);
          if (++draws !== 4) return;
          scene.onAfterRender = previous;
          clearTimeout(timeout);
          ctx.drawImage(renderer.domElement, 0, 0, w, h);
          resolve(ctx.getImageData(0, 0, w, h).data);
        };
      });
      const lit = await capture(false),
        off = await capture(true),
        restored = await capture(false);
      window.matte = true;
      const matte = await capture(false);
      window.matte = false;
      window.noShadows = true;
      const clear = await capture(false);
      window.noShadows = false;
      const restoredWater = await capture(false);
      let reflections = 0,
        shadows = 0,
        invalid = 0,
        wet = 0;
      const center = globe.getWorldPosition(globe.position.clone());
      const radius = globe.geometry.parameters.radius * globe.getWorldScale(globe.position.clone()).x;
      const camera = eye.getWorldPosition(center.clone()),
        toCenter = center.clone().sub(camera);
      const ray = center.clone(),
        normal = center.clone();
      const inv = globe.matrixWorld.clone().invert();
      const localSun = sunRay.clone().transformDirection(inv);
      let count = 0,
        wrongSide = 0,
        drift = 0,
        peak = -1,
        london = 0;
      for (let i = 0; i < lit.length; i += 4) {
        if (Math.abs(lit[i] - restored[i]) > 3) drift++;
        if (Math.abs(lit[i] - restoredWater[i]) > 3) drift++;
        const glint = lit[i] - matte[i] > 12;
        const shade = clear[i] - lit[i] > 4;
        if (!glint && !shade && lit[i] - off[i] < 12) continue;
        const x = (i / 4) % w,
          y = Math.floor(i / 4 / w);
        ray
          .set((2 * (x + 0.5)) / w - 1, 1 - (2 * (y + 0.5)) / h, 0.5)
          .unproject(eye)
          .sub(camera)
          .normalize();
        const b = ray.dot(toCenter),
          d = b * b - toCenter.lengthSq() + radius * radius;
        if (d < 0) continue;
        normal
          .copy(ray)
          .multiplyScalar(b - Math.sqrt(d))
          .sub(toCenter)
          .normalize();
        const altitude = normal.dot(sunRay);
        if (shade) shadows++;
        if (glint) {
          reflections++;
          // Independently reconstruct the mirror direction and sphere UV.
          const reflected = sunRay.clone().negate().reflect(normal);
          if (altitude <= 0 || -reflected.dot(ray) < 0.89) invalid++;
          const local = normal.clone().transformDirection(inv);
          const x = Math.floor((0.5 + Math.atan2(-local.z, local.x) / (2 * Math.PI)) * water.width);
          const y = Math.floor((0.5 + Math.asin(local.y) / Math.PI) * water.height);
          if (water.data[y * water.width + x] > 127) wet++;
          else {
            // The GPU filters coastline texels. Check the immediate
            // neighborhood instead of counting a dry inland pixel as coastal.
            let coastal = false;
            for (let j = y - 1; j <= y + 1; j++)
              for (let k = x - 1; k <= x + 1; k++)
                if (water.data[j * water.width + ((k + water.width) % water.width)] > 127) coastal = true;
            if (!coastal) invalid++;
          }
        }
        if (lit[i] - off[i] < 12) continue;
        if (altitude > 0) wrongSide++;
        peak = Math.max(peak, altitude);
        normal.transformDirection(inv);
        const lon = (Math.atan2(-normal.z, normal.x) * 180) / Math.PI;
        const lat = (Math.asin(normal.y) * 180) / Math.PI;
        if (Math.abs(lon) < 1 && Math.abs(lat - 51.5) < 1) london++;
        count++;
      }
      return {
        count,
        reflections,
        shadows,
        invalid,
        wet,
        wrongSide,
        drift,
        london,
        peak,
        longitude: (Math.atan2(-localSun.z, localSun.x) * 180) / Math.PI,
      };
    });
    console.log(turn, result);
    reflected += result.reflections;
    shaded += result.shadows;
    assert.equal(result.invalid, 0);
    assert.ok(result.wet >= result.reflections * 0.95);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/night-' + turn + '.jpg', quality: 97 });
    assert.ok(Math.abs(result.longitude + 105) < 2 && result.wrongSide === 0 && result.drift === 0);
    if (turn === 215) assert.ok(result.count > 500 && result.london > 2);
  }
  await p.getByRole('button', { name: 'Time controls' }).click();
  assert.ok(reflected > 100 && shaded > 100);
  await p.getByRole('radio', { name: '1 hr/s', exact: true }).click();
  await p.keyboard.press('Escape');
  const animation = await p.evaluate(async (record) => {
    const c = document.createElement('canvas');
    c.width = innerWidth;
    c.height = innerHeight;
    const ctx = c.getContext('2d');
    const frames = [];
    window.shots = [];
    for (let i = 0; i < 190; i++) {
      const time = await new Promise(requestAnimationFrame);
      const local = sunRay.clone().transformDirection(globe.matrixWorld.clone().invert());
      frames.push([time, Math.atan2(-local.z, local.x)]);
      if (record) {
        ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, c.width, c.height);
        shots.push(c.toDataURL('image/jpeg', 0.95).split(',')[1]);
      }
    }
    return frames;
  }, !!process.env.SHOTS);
  const elapsed = (animation.at(-1)[0] - animation[0][0]) / 1000;
  const angle = animation.slice(1).reduce((sum, [, a], i) => {
    const d = a - animation[i][1];
    return sum + Math.atan2(Math.sin(d), Math.cos(d));
  }, 0);
  const speed = (angle * 180) / Math.PI / elapsed;
  console.log('Subsolar motion at 1 hr/s', speed, 'degrees per second');
  assert.ok(Math.abs(speed + 15) < 0.2);
  if (process.env.SHOTS) {
    const { mkdir, writeFile } = await import('node:fs/promises');
    await mkdir('/tmp/earth-film17', { recursive: true });
    for (let i = 0; i < animation.length; i += 10) {
      const batch = await p.evaluate((i) => shots.slice(i, i + 10), i);
      await Promise.all(
        batch.map((data, j) =>
          writeFile('/tmp/earth-film17/' + (i + j) + '.jpg', Buffer.from(data, 'base64')),
        ),
      );
    }
  }
  await p.evaluate(() => {
    window.previous = globe;
  });
  await p.mouse.move(36, 40);
  await p.getByRole('button', { name: 'Change view' }).click();
  await p.getByRole('radio', { name: 'Explore', exact: true }).click();
  await p.waitForFunction(() => globe !== previous && sunRay.length() > 0.99);
  const explore = await p.evaluate(() => {
    const center = globe.getWorldPosition(globe.position.clone());
    return sunRay.dot(center.normalize().negate());
  });
  console.log('Explore Sun alignment', explore);
  assert.ok(explore > 0.9999);
  assert.equal(downloads, 1, 'focused Earth should reuse its map');
  await p.addInitScript(() => Object.defineProperty(navigator.connection, 'saveData', { value: true }));
  await p.goto('/planets/earth', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.earthRendered && window.strength === 0);
  assert.equal(maskDownloads, 1, 'water mask should be reused and skipped with data saver');
  assert.equal(downloads, 1, 'data saver loaded the night map');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

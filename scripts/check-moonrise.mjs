import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const phone of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      hasTouch: phone,
      isMobile: phone,
      reducedMotion: phone ? 'reduce' : 'no-preference',
      viewport: phone ? { width: 390, height: 844 } : { width: 960, height: 600 },
      permissions: ['geolocation'],
    });
    const errors = [],
      requests = [];
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (e.type() === 'error' && /shader|three\.|react/i.test(e.text())) errors.push(e.text());
    });
    await page.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.pathname.includes('sky-coast')) requests.push(url.href);
      return url.origin === baseURL ? r.continue() : r.abort();
    });
    await page.addInitScript((planet) => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return getContext.call(
          this,
          type,
          type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options,
        );
      };
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
        if (!scene.isScene) return;
        scene.onBeforeRender = (_, s, eye) => {
          let u;
          s.traverse((o) => {
            if (o.material?.uniforms?.shores) u = o.material.uniforms;
          });
          if (!u) {
            if (!window.track) return;
            const group = scene.getObjectByProperty('name', 'planet-axis-earth');
            if (!group) return;
            let body;
            scene.traverse((m) => {
              if (m.userData.satelliteId === 'moon') body = m;
            });
            if (!body) return;
            const satellite = body.children.find((m) => m.isGroup);
            const center = satellite?.getWorldPosition(eye.position.clone());
            if (!center) return;
            const range = center.distanceTo(eye.position);
            const globe = (axis) => axis.getWorldPosition(eye.position.clone());
            const earth = globe(group);
            const toEarth = earth.clone().sub(center).normalize();
            const near = eye.position
              .clone()
              .set(1, 0, 0)
              .applyQuaternion(satellite.children.find((m) => m.isMesh).quaternion);
            const facing = near.dot(toEarth);
            const clearance = eye.position.distanceTo(earth);
            center.project(eye);
            window.approach.push({
              facing,
              clearance,
              scale: eye.userData.lunarScale,
              x: center.x,
              y: center.y,
              range,
              progress: scene.getObjectByName('earth-departure')?.material.uniforms.progress.value,
            });
            return;
          }
          window.site = u;
          const moon = scene.getObjectByName(planet ? 'Sky Jupiter' : 'Sky Moon');
          if (window.track) {
            const p = moon.position.clone().project(eye);
            window.framesLog.push({
              alt: planet ? Math.asin(moon.position.y / moon.position.length()) * 180 / Math.PI : moon.userData.altitude,
              visible: moon.visible,
              x: p.x,
              y: p.y,
              zoom: eye.zoom,
              orientation: eye.quaternion.toArray(),
              level: u.illumination.value,
            });
          }
        };
      });
    }, !!process.env.PLANET_RISE);
    await page.clock.setFixedTime(new Date('2026-01-05T04:00:00Z'));
    await page.goto('/planets/earth', { waitUntil: 'networkidle' });
    assert.equal(requests.length, 0);
    const button = (name) => page.getByRole('button', { name });
    await button('Explore scenes at Earth').click();
    await button('Local sky').click();
    await page.waitForFunction(() => window.site);
    async function locate(latitude, longitude) {
      await page.mouse.move(60, 380);
      await page.context().setGeolocation({ latitude, longitude });
      await page.locator('.observer-picker__toggle').click();
      await button('Use my location').click();
      await page.waitForFunction(
        ([lat, lon]) =>
          Math.abs(site.offset.value - (lat * 0.19 + Math.sin((lon * Math.PI) / 180) * 8)) < 0.0001,
        [latitude, longitude],
      );
      await page.locator('.observer-picker__toggle').click();
    }
    await locate(0, -150);

    await button('Find in sky').click();
    await page.screenshot({ path: '/tmp/rise-menu' + phone + '.png' });
    await page.evaluate(() => {
      window.framesLog = [];
      window.approach = [];
      window.track = true;
    });
    if (process.env.PLANET_RISE) {
      const press = (el) => phone ? el.tap() : el.click();
      const rise = button('Watch Jupiter rise');
      assert.match(await rise.innerText(),/04:29/);
      await press(rise);
      await page.waitForFunction(()=>framesLog.at(-1)?.zoom>1);
      if (!phone) {
        assert.ok(await page.evaluate(()=>framesLog.some(f=>f.zoom>1 && !f.visible)));
      }
      await page.waitForFunction(()=>framesLog.at(-1)?.alt>1.5);
      const before = await page.evaluate(()=>framesLog.at(-1));
      assert.ok(await page.evaluate(()=>framesLog.filter(f=>f.zoom>1).every(f=>
        f.orientation.every((v,i)=>Math.abs(v-framesLog.at(-1).orientation[i])<.0001))));
      assert.ok(before.visible && Math.abs(before.x)<1 && Math.abs(before.y)<1);
      if (phone) await page.touchscreen.tap(55,222);
      else await page.mouse.move(50,242);
      await page.screenshot({path:'/tmp/jupiter-rise-'+phone+'.png'});
      await press(button('Fly to Jupiter in the Orrery'));
      await page.waitForURL('**/planets/jupiter');
      await page.waitForTimeout(1800);
      await press(button('Go back'));
      await button('Find in sky').waitFor();
      await page.waitForTimeout(700);
      const after = await page.evaluate(()=>framesLog.at(-1));
      console.log({phone,before,after});
      assert.ok(before.orientation.every((v,i)=>Math.abs(v-after.orientation[i])<.0001));
      assert.ok(Math.abs(before.zoom-after.zoom)<.001);
      if (phone) assert.equal(before.alt,after.alt);
      else assert.ok(after.alt>before.alt);
      await press(button('Find in sky'));
      await press(button('Restore time'));
      await press(button('Time controls'));
      assert.match(await page.locator('.time-controls__display').innerText(),/04:00 UTC/);
      assert.deepEqual(errors,[]);
      await page.close();
      continue;
    }
    const rise = button('Watch moonrise');
    await (phone ? rise.tap() : rise.click());
    await page.mouse.move(48, 200);
    await page.waitForFunction(() => window.framesLog.at(-1)?.zoom > 1);
    if (!phone) {
      await page.waitForFunction(() => window.framesLog.at(-1).alt > -0.12);
      await page.screenshot({ path: '/tmp/rise-contact.png' });
      if (!process.env.TRIP) await page.waitForTimeout(21400);
    } else await page.waitForTimeout(4800);
    if (process.env.TRIP) {
      await page.waitForFunction(() => window.framesLog.at(-1).alt > 0.6);
      if (phone) await page.touchscreen.tap(55, 222);
      else await page.mouse.move(50, 242);
      const fly = button('Fly to Moon in the Orrery');
      const press = (el) => (phone ? el.tap() : el.click());
      await fly.waitFor();
      const before = await page.evaluate(() => framesLog.at(-1));
      await press(fly);
      await page.waitForURL('**/planets/earth/moons/moon');
      await page.waitForTimeout(600);
      await page.screenshot({ path: '/tmp/moon-depart' + phone + '.png' });
      await page.waitForTimeout(1800);
      await page.screenshot({ path: '/tmp/moon-orbit' + phone + '.png' });
      await press(button('Go back'));
      await button('Find in sky').waitFor();
      await page.waitForTimeout(650);
      const after = await page.evaluate(() => framesLog.at(-1));
      const track = await page.evaluate(() => approach);
      console.log({ before, after, first: track[0], last: track.at(-1), length: track.length });
      assert.ok(track.length > 5);
      assert.ok(track.every((f) => Math.hypot(f.x, f.y) < 0.005 && f.facing > 0.999 && f.clearance > 0.34));
      assert.ok(before.orientation.every((v, i) => Math.abs(v - after.orientation[i]) < 0.0001));
      assert.ok(Math.abs(before.zoom - after.zoom) < 0.001);
      if (phone) {
        assert.equal(before.alt, after.alt);
        assert.ok(track.every((f) => f.scale === 1 && f.progress === undefined));
      } else {
        assert.ok(after.alt > before.alt + 1);
        assert.ok(track.some((f) => f.scale === 1));
        assert.ok(track[0].scale < 0.2 && track.at(-1).scale < 0.2);
      }
      await press(button('Find in sky'));
      console.log(await page.locator('.sky-finder').innerText());
      await press(button('Restore time'));
      await press(button('Time controls'));
      assert.match(await page.locator('.time-controls__display').innerText(), /04:00 UTC/);
      assert.deepEqual(errors, []);
      await page.close();
      continue;
    }
    await page.screenshot({ path: '/tmp/rise-end' + phone + '.png' });
    const results = await page.evaluate(() => {
      window.track = false;
      const f = framesLog.filter((x) => x.zoom > 1);
      return {
        first: f[0],
        end: f.at(-1),
        count: f.length,
        partial: f.filter((x) => x.visible && x.alt < 0).length,
        stable: f.every((x) => x.orientation.every((v, i) => Math.abs(v - f[0].orientation[i]) < 0.0001)),
      };
    });
    console.log(phone, results, errors);
    assert.ok(results.stable && results.count > 30);
    if (phone) {
      assert.ok(results.first.visible && results.first.alt > 2);
      assert.equal(results.first.alt, results.end.alt);
    } else {
      assert.ok(!results.first.visible && results.partial > 0);
      assert.ok(results.end.visible && results.end.alt > 7 && results.end.level > 0.6);
      assert.ok(Math.abs(results.end.y) < 0.95);
    }
    await page.mouse.move(55, 250);
    await button('Time controls').click();
    assert.equal(await page.getByRole('radio', { name: 'Paused' }).getAttribute('aria-checked'), 'true');
    assert.ok(await page.getByRole('radio', { name: '2 min/s', exact: true }).isVisible());
    await button('Time controls').click();
    await button('Find in sky').click();
    await button('Restore time').click();
    await button('Time controls').click();
    const time = await page.locator('.time-controls__display').innerText();
    console.log(time);
    assert.match(time, /04:00 UTC/);
    assert.equal(
      await page.getByRole('radio', { name: '1x', exact: true }).getAttribute('aria-checked'),
      'true',
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}

// Exercise the real renderer, scene picker, replay, scale and link restoration.
import { journeyVoice } from './journey-voice.mjs';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
      viewport: touch ? { width: 390, height: 844 } : { width: 1220, height: 840 },
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (e) => {
      if (/Shader Error|GL_INVALID|React error/.test(e.text())) errors.push(e.text());
    });
    p.setDefaultTimeout(15000);
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(journeyVoice, 'controlled');
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (value) => (window.clip = value) },
      });
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = (_gl, scene, camera) => {
          const photo = scene.getObjectByName('Voyager photograph');
          const grid = scene.getObjectByName('Earth diameters');
          if (!photo || !grid) return;
          const u = photo.material.uniforms;
          const e = scene.getObjectByName('Earth at emission');
          const m = scene.getObjectByName('Moon at emission');
          const a = e.getWorldPosition(e.position.clone()),
            b = m.getWorldPosition(a.clone());
          window.dotState = {
            center: u.center.value.slice(),
            zoom: u.zoom.value,
            width: u.photo.value.image.width,
            count: grid.count,
            ruler: grid.parent.visible,
            ratio: a.distanceTo(b) / e.getWorldScale(a.clone()).x,
            beacon: scene.getObjectByName('Voyager beacon').position.toArray(),
            home: e.parent.visible,
            earthX: a.project(camera).x,
            earthY: a.y,
          };
        };
      });
    });
    const press = async (name) => {
      await p.mouse.move(20, 20);
      await p.getByRole('button', { name, exact: true })[touch ? 'tap' : 'click']();
    };
    const shot = async (label) => {
      await p.waitForTimeout(400);
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/blue-' + touch + '-' + label + '.jpg', quality: 96 });
      return p.evaluate(() => dotState);
    };
    try {
      await p.goto(touch ? '/planets/earth?pale=1' : '/planets/earth', { waitUntil: 'networkidle' });
      if (!touch) {
        await press('Explore scenes at Earth');
        await p.waitForTimeout(400);
        if (process.env.SHOTS) await p.screenshot({ path: '/tmp/blue-picker.jpg' });
        await press('A Pale Blue Dot');
      }
      await p.waitForFunction(() => window.dotState?.width === 2048);
      await shot('photo');
      if (!touch) {
        await p.waitForFunction(() => dotState.zoom > 1.1);
        await press('Pause motion');
      } else assert.equal((await shot('still')).zoom, 1);
      await press('Next stop');
      const dot = await shot('dot');
      assert.ok(Math.abs(dot.center[0] - 0.59475744) < 0.00001);
      assert.ok(Math.abs(dot.center[1] - 0.48027815) < 0.00001);
      assert.equal(dot.zoom, 10);
      await press('Next stop');
      const start = await shot('start');
      await press('Resume motion');
      await p.waitForTimeout(570);
      await press('Pause motion');
      assert.notDeepEqual((await shot('moving')).beacon, start.beacon);
      for (const label of ['jupiter', 'saturn', 'back', 'beam', 'moon']) {
        await press('Next stop');
        await shot(label);
      }
      await press('Show true scale');
      await p.waitForFunction(() => dotState.ruler);
      const scale = await shot('gap');
      assert.equal(scale.count, 30);
      assert.ok(Math.abs(scale.ratio - 400569.42 / 6371) < 0.002);
      await press('About A Pale Blue Dot');
      await p.getByText(/Thirty Earths fit/).waitFor();
      await shot('notes');
      await p.keyboard.press('Escape');
      await press('Copy view link');
      const link = await p.evaluate(() => clip);
      assert.ok(link.includes('gap'));
      await p.goto(link, { waitUntil: 'networkidle' });
      await p.waitForFunction(() => window.dotState?.ruler);
      assert.ok(Math.abs((await shot('restored')).ratio - scale.ratio) < 0.002);
      await press('Next stop');
      const home = await shot('home');
      assert.ok(home.home && !home.ruler && Math.hypot(home.earthX, home.earthY) < 1e-6);
      await press('Original photograph');
      await p.waitForFunction(() => !dotState.home && dotState.zoom === 1);
      assert.equal(await p.evaluate(() => readings.length), 0);
      await press('Narrate journey');
      await p.waitForFunction(() => readings.length === 1);
      await press('Next stop');
      await p.waitForFunction(() => readings.length === 2);
      assert.ok(await p.evaluate(() => readings[0].canceled && readings[1].text.startsWith('That blue')));
      await press('About A Pale Blue Dot');
      await p.waitForFunction(() => readings[1].canceled);
      await p.keyboard.press('Escape');
      await press('Original photograph');
      await press('Narrate journey');
      for (let i = 0; i < 9; i++) {
        await p.waitForFunction((n) => readings.length === n, i + 3, { timeout: 35000 });
        const cue = await shot('cue-' + i);
        if (i === 0) assert.equal(cue.zoom, 1);
        if (i === 1) assert.equal(cue.zoom, 10);
        if (i === 8) assert.ok(cue.home);
        await p.evaluate(() => finishReading());
      }
      await p.getByRole('button', { name: 'Narrate journey' }).waitFor();
      assert.ok(await p.evaluate(() => {
        const cues = readings.slice(2);
        return new Set(cues.map(c => c.text)).size === 9 && cues.every(c => c.local && !c.canceled && c.ended);
      }));
      await press('Back to Earth');
      await p.waitForFunction(() => !location.search.includes('pale') && !location.search.includes('moment'));
      assert.deepEqual(errors, []);
      console.log('Blue dot passed', touch, link);
    } finally {
      if (errors.length) console.log(errors.slice(0, 2));
      await p.close();
    }
  }
} finally {
  await browser.close();
}

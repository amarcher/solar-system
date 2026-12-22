// Capture the resonance globe without a frozen arrangement of satellites.
// The Europa ascent instead starts on the ice with its own wide and tall views.
import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const base = new URL(process.env.BASE_URL ?? 'http://localhost:4331');
const browser = await chromium.launch({ channel: 'chrome', args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
try {
  for (const [name, width, height] of [
    ['resonance', 960, 960],
    ['europa-rise', 1440, 810],
    ['europa-rise-portrait', 540, 1080],
  ]) {
    const globe = name === 'resonance';
    const page = await browser.newPage({ viewport: { width, height } });
    await page.route('**/*', route =>
      new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    await page.addInitScript(globe => {
      const context = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return context.call(this, type, type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options);
      };
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
        if (!scene.isScene) return;
        scene.onBeforeRender = () => {
          const jupiter = scene.getObjectByName('planet-axis-jupiter');
          if (!jupiter) return;
          if (globe) {
            for (const id of ['io', 'europa', 'ganymede']) {
              const group = scene.getObjectByName('resonance-plane-' + id);
              if (!group) return;
              group.visible = false;
            }
            scene.getObjectByName('Flight sky').visible = false;
          } else if (!scene.getObjectByName('surface-tiles-europa')) return;
          const body = jupiter.children.find(child => child.userData.destination?.id === 'jupiter');
          if (body?.material.map) window.textured = true;
        };
      });
    }, globe);
    await page.goto(new URL('/?scene=resonance' + (globe ? '' : '&rise=europa'), base).href, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.textured, undefined, { timeout: 6000 });
    await page.waitForTimeout(globe ? 700 : 120);
    const data = await page.locator('[data-solar-canvas] canvas').evaluate(canvas => canvas.toDataURL('image/webp', 0.91));
    assert.ok(data.startsWith('data:image/webp;base64,'));
    await writeFile('public/scenes/arrival/' + name + '.webp', Buffer.from(data.split(',')[1], 'base64'));
    await page.close();
  }
} finally {
  await browser.close();
}

// Run against a built preview. Read the terrain canvas on the first live
// frame, before the browser discards the WebGL buffer. No DOM or HUD.
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';

const base = new URL(process.env.BASE_URL ?? 'http://localhost:4326');
const directory = process.argv[2] ?? 'public/scenes/arrival';
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const rings = process.env.FLIGHT_ENTRY === 'rings';
  const moons = process.env.FLIGHT_ENTRY === 'moons';
  const flights = !!process.env.FLIGHT_ENTRY;
  for (const name of rings ? ['ring-approach', 'ring-ice', 'pan-wakes'] : moons ? ['europa', 'io-plains', 'ganymede-grooves', 'callisto-basin'] : flights ? ['eclipse', 'tide-lineup'] : ['coast', 'dunes', 'reduced-dunes']) {
    for (const portrait of [false, true]) {
      const page = await browser.newPage({
        viewport: portrait ? { width: 540, height: 1080 } : { width: 1440, height: 810 },
        reducedMotion: name === 'reduced-dunes' || name === 'ring-ice' ? 'reduce' : 'no-preference',
      });
      await page.route('**/*', (route) =>
        new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort(),
      );
      if (rings) await page.addInitScript(() => {
        window.__THREE_DEVTOOLS__ = new EventTarget();
        window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
          if (!scene.isScene) return;
          scene.onAfterRender = (renderer) => {
            if (window.arrival || !scene.getObjectByName('Encke Gap')) return;
            const globe = scene.getObjectByName('Saturn from Encke')?.material.uniforms;
            if (globe?.loaded.value && globe.ringMap.value || scene.getObjectByName('Inner wake'))
              window.arrival = renderer.domElement.toDataURL('image/webp', 0.89);
          };
        });
      });
      else await page.addInitScript((flights) => {
        const request = window.requestAnimationFrame.bind(window);
        let covered = false;
        window.requestAnimationFrame = (render) =>
          request((time) => {
            render(time);
            if (document.querySelector(flights ? '[data-solar-canvas] > [data-flight-entry]' : '[data-solar-canvas] > [data-titan-entry]')) {
              covered = true;
              return;
            }
            if (!covered || window.arrival) return;
            const canvas = document.querySelector('[data-solar-canvas] canvas');
            if (!canvas) return;
            const sample = new OffscreenCanvas(64, 36).getContext('2d');
            sample.drawImage(canvas, 0, 0, 64, 36);
            if (sample.getImageData(0, 0, 64, 36).data.some((value, index) => index % 4 === 0 && value > 80))
              window.arrival = canvas.toDataURL('image/webp', 0.89);
          });
      }, flights);
      const scene = flights ? name : name === 'coast' ? 'kraken' : 'titan';
      const path = rings ? '/planets/saturn?' + (name === 'pan-wakes' ? 'pan=1' : 'rings=1') : '/?scene=' + scene;
      await page.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded' });
      const frame = await page.waitForFunction(() => window.arrival);
      const url = await frame.jsonValue();
      if (!url.startsWith('data:image/webp;base64,')) throw Error('WebP encoding unavailable');
      const file = directory + '/' + name + (portrait ? '-portrait' : '') + '.webp';
      await writeFile(file, Buffer.from(url.split(',')[1], 'base64'));
      await page.close();
    }
  }
} finally {
  await browser.close();
}

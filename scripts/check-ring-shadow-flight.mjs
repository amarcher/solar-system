// Exercise the real menu, command parser and shared link. Read the local
// Sun and observer used by the drawn cloud deck, not a scripted camera.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';

const baseURL = process.env.BASE_URL ?? 'http://localhost:4414';
const route = '/planets/saturn?scene=orbit&clouds=1&shot=ring-shadow';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL, hasTouch: touch, isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => {
      if (/Shader Error|GL_INVALID|Maximum update depth/.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', r => new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort());
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async url => { window.copied = url; } },
      });
      window.ms = 0;
      performance.now = () => ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({detail:s}) => {
        if (!s.isScene) return;
        s.onAfterRender = renderer => {
          const deck = s.getObjectByName('weather-saturn');
          if (!deck) return;
          window.source = renderer.domElement;
          window.deck = deck;
        };
      });
      window.advance = async n => {
        for (let i = 0; i < n; i++) {
          ms += 50;
          await new Promise(requestAnimationFrame);
        }
        const { eye, sun, seconds } = deck.material.uniforms;
        const bank = eye.value.clone().setLength(1.008);
        const reach = -bank.y / sun.value.y;
        const radius = bank.addScaledVector(sun.value, reach).length();
        return { radius, reach, clock: seconds.value, visible: deck.visible, sun: sun.value.y };
      };
    });
    const advance = n => p.evaluate(n => advance(n), n);
    const button = name => p.getByRole('button', { name, exact: true }).first();
    const press = async name => {
      if (!await button(name).isVisible()) {
        if (touch) await p.touchscreen.tap(12, 330);
        else await p.keyboard.press('m');
      }
      await button(name)[touch ? 'tap' : 'click']();
    };
    const start = async path => {
      await p.goto(path, {waitUntil:'networkidle'});
      await p.waitForFunction(() => !!window.deck);
      await advance(32);
    };
    try {
      await start('/planets/saturn?scene=orbit&clouds=1');
      if (touch) {
        await press('More');
        await press('Visit ring shadows');
      } else {
        await p.keyboard.press('v');
        const input = p.getByRole('textbox', { name: 'Command' });
        await input.fill('Show me the ring shadows');
        await input.press('Enter');
      }
      const arrival = await advance(30);
      console.log('Shadow arrival', {touch,arrival});
      assert.ok(arrival.visible && arrival.reach > 0 && arrival.radius > 2.025 && arrival.radius < 2.26);
      await press('More');
      await press('Cassini’s photo of Saturn’s ring shadows');
      const image = p.locator('.jupiter-photo[aria-busy="false"] img');
      await image.waitFor();
      const width = (await image.boundingBox()).width;
      assert.equal(await image.evaluate(img => img.naturalWidth), 1010);
      await press('Find Mimas');
      await image.evaluate(img => Promise.all(img.getAnimations().map(a => a.finished)));
      assert.ok((await image.boundingBox()).width >= 4 * width - 1);
      const held = await advance(18);
      assert.equal(held.clock, arrival.clock);
      assert.ok(Math.abs(held.radius - arrival.radius) < 1e-10);
      await press('Return to scene');
      await image.waitFor({state:'detached'});
      assert.ok(Math.abs((await advance(1)).radius - held.radius) < .0001);
      await press('More');
      await press('Copy ring shadow flight link');
      const link = await p.evaluate(() => window.copied);
      assert.equal(link, baseURL + route);
      await press('Flight controls');
      await press('Back');
      const previous = await advance(15);
      assert.ok(Math.abs(previous.sun - arrival.sun) > .05);
      await start(link);
      const restored = await advance(12);
      assert.ok(Math.abs(restored.radius - arrival.radius) < .0001);
      if (touch) assert.equal(restored.clock, 0);
      else assert.ok(restored.clock > 0);
      if (touch) await press('Fly');
      else await p.keyboard.press('f');
      const routeSamples = [];
      const save = !touch && process.env.FRAMES;
      if (save) await mkdir(save, {recursive:true});
      for (let i = 0; i < 19; i++) {
        if (save) {
          const images = await p.evaluate(async () => {
            const shots = [];
            for (let j = 0; j < 10; j++) {
              await advance(1);
              shots.push(source.toDataURL('image/jpeg', .96).split(',')[1]);
            }
            return shots;
          });
          await Promise.all(images.map((img,j) => writeFile(save + '/' + (10*i+j) + '.jpg', Buffer.from(img,'base64'))));
        }
        routeSamples.push(await advance(save ? 0 : 10));
      }
      const radii = routeSamples.map(s => s.radius * 60268);
      console.log('Ring intercepts in km', radii.map(Math.round));
      assert.ok(routeSamples.every(s => s.visible && Math.abs(s.sun - restored.sun) < .0001));
      assert.ok(radii.some(r => r > 117500 && r < 122050));
      assert.ok(radii.at(-1) > 91975 && radii.at(-1) < 117500);
      await press('More');
      await press('Cassini’s photo of Saturn’s ring shadows');
      await image.waitFor();
      const hold = await advance(2);
      const later = await advance(18);
      assert.equal(later.clock, hold.clock);
      assert.ok(Math.abs(later.radius - hold.radius) < 1e-10);
      await press('Return to scene');
      assert.ok((await advance(8)).radius < hold.radius - .001);
      await press('Hover');
      await press('More');
      await press('Return to ring shadows');
      assert.ok(Math.abs((await advance(12)).radius - restored.radius) < .0001);
      await press('More');
      await press('Pull back');
      assert.ok(!(await advance(32)).visible);
      assert.deepEqual(errors, []);
    } catch (e) {
      console.log(errors, await p.locator('.pilot button:visible').evaluateAll(els => els.map(el => el.ariaLabel)));
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}

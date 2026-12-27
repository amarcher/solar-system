import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.argv[2] ?? 'http://localhost:4324';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1150, height: 720 },
    });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|Maximum update depth|React has detected/.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      navigator.clipboard.writeText = async (text) => { window.copiedDive = text; };
      const connect = GainNode.prototype.connect;
      GainNode.prototype.connect = function (target, ...args) {
        if (target === this.context.destination) {
          const splitter = this.context.createChannelSplitter(2);
          connect.call(this, splitter);
          window.channels = [0, 1].map((i) => {
            const meter = this.context.createAnalyser();
            meter.fftSize = 8192;
            splitter.connect(meter, i);
            return meter;
          });
        }
        return connect.call(this, target, ...args);
      };
      window.scenes = [];
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene) scenes.push(s);
      });
      window.find = (name) => scenes.map((s) => s.getObjectByName(name)).find(Boolean);
    });
    const press = async (name, role = 'button') => {
      if (await p.locator('.journey[data-idle],.ice-view[data-idle]').count()) {
        if (touch) await p.touchscreen.tap(15, 300);
        else await p.mouse.move(52, 57);
      }
      await p.getByRole(role, { name, exact: true })[touch ? 'tap' : 'click']();
    };
    try {
      const shot = async (n) => {
        await p.waitForTimeout(800);
        if (process.env.SHOTS) await p.screenshot({ path: '/tmp/seaw-' + touch + n + '.jpg', quality: 95 });
      };
      await p.goto(touch ? '/planets/saturn/moons/enceladus?plumes=1&journey=ocean-worlds' : '/');
      if (!touch) {
        await press('Explore scenes');
        await press('The Ocean Worlds journey', 'link');
      }
      await press('Find the fractures');
      await shot(1);
      await press('Next stop');
      await press('Visit the possible vents');
      await p.waitForFunction(() => find('Beneath the ice of Enceladus')?.position.y === 31);
      const levels = async () => {
        await p.waitForTimeout(800);
        return p.evaluate(() => window.channels.map((meter) => {
          const samples = new Float32Array(meter.fftSize);
          meter.getFloatTimeDomainData(samples);
          return Math.sqrt(samples.reduce((sum, x) => sum + x*x, 0) / samples.length);
        }));
      };
      const enable = 'Enable illustrated ocean sounds';
      await shot(2);
      await press(enable);
      const soft = await levels();
      assert.ok(soft.every(x => x > .001));
      await press('Raise ocean sounds');
      const loud = await levels();
      assert.ok(loud.every((x,i) => x > 1.25 * soft[i]));
      console.log('Enceladus stereo RMS', {soft, loud});
      await press('Pause motion');
      assert.ok((await levels()).every(x => x < .00001));
      if (!touch) {
        await p.keyboard.press('c');
        await p.waitForTimeout(450);
        const a = await p.screenshot();
        await p.waitForTimeout(480);
        assert.ok(a.equals(await p.screenshot()), 'motion continued during pause');
        await p.keyboard.press('c');
      }
      await press('Resume motion');
      assert.ok((await levels()).every(x => x > .001));
      await press('Next stop');
      await p.waitForFunction(() => channels[0].context.state === 'closed');
      await press('Start a methane shower');
      await shot(3);
      await press('Next stop');
      await p.getByTitle('Ice that hides a sea').waitFor();
      await shot(4);
      await press('Next stop');
      await press('See without the probe lamp');
      await p.waitForFunction(
        () => find('Beneath the ice of Europa')?.children[0].material.uniforms.lamp.value < 0.025,
      );
      await press('Turn on the lamp');
      await shot(5);
      await press(enable);
      const ice = await levels();
      assert.ok(ice.every(x => x > .001));
      console.log('Europa stereo RMS', ice);
      await press('Raise ocean sounds');
      await press('Mute ocean sounds');
      await p.waitForFunction(() => channels[0].context.state === 'closed');
      await p.reload();
      await press('About this stop · A hidden conductor');
      await press('Pause journey');
      await press('Resume journey');
      await press('Previous stop');
      await p.getByTitle('Ice that hides a sea').waitFor();
      await press('End journey');
      await p.goto('/planets/jupiter/moons/europa?ocean=1');
      const depth = () => find('Beneath the ice of Europa').position.y;
      await press('Descend to the seafloor');
      await p.waitForFunction(() => find('Beneath the ice of Europa')?.position.y > 8);
      await press('Pause motion');
      const held = await p.evaluate(depth);
      assert.ok(held > 0 && held < 31);
      await p.waitForTimeout(500);
      assert.equal(await p.evaluate(depth), held, 'probe moved while paused');
      await press('Resume motion');
      await p.waitForFunction(() => find('Beneath the ice of Europa').position.y === 31);
      await press('About the ocean');
      await press('Copy ocean link');
      const floor = await p.evaluate(() => window.copiedDive);
      assert.equal(floor, baseURL + '/planets/jupiter/moons/europa?ocean=1&depth=floor');
      await p.goto(floor);
      await p.waitForFunction(() => find('Beneath the ice of Europa')?.position.y === 31);
      await press('Ascend to the ice');
      await p.waitForFunction(() => find('Beneath the ice of Europa').position.y === 0);
      await press('About the ocean');
      await p.getByText(/Artist’s impression under/).waitFor();
      await press('Watch a cryobot break through');
      await p.waitForFunction(() => find('Europa cryobot')?.material.uniforms.nose.value < 5);
      await press('Pause motion');
      const tip = () => find('Europa cryobot').material.uniforms.nose.value;
      const paused = await p.evaluate(tip);
      await p.waitForTimeout(350);
      assert.equal(await p.evaluate(tip), paused);
      assert.ok(paused > 1.41);
      await press('Resume motion');
      await p.waitForFunction(() => find('Europa cryobot').material.uniforms.nose.value < 1.401);
      assert.ok(p.url().includes('cryobot=1'));
      await press('About the ocean');
      await press('Copy ocean link');
      assert.equal(await p.evaluate(() => window.copiedDive),
        baseURL + '/planets/jupiter/moons/europa?ocean=1&cryobot=1');
      await press('Why might Europa’s ocean stay liquid?');
      await p.getByTitle('The return tug').waitFor();
      await press('Show Io’s tide on Europa');
      await p.waitForFunction(() => !!find('io tidal field'));
      await press('Next stop');
      await p.getByTitle('Across the ice').waitFor();
      await press('Next stop');
      await p.getByTitle('Where water meets rock').waitFor();
      await press('End journey');
      await press('Back to Europa');
      await p.waitForFunction(() => !location.search.includes('ocean=1'));
      assert.deepEqual(errors, []);
      console.log('Ocean journey OK', touch);
    } catch (e) {
      console.error(
        p.url(),
        errors,
        await p.locator('.journey button').evaluateAll((a) => a.map((b) => b.ariaLabel)),
      );
      await p.screenshot({ path: '/tmp/ow-fail.jpg' });
      throw e;
    }
    await p.close();
  }
} finally {
  await browser.close();
}

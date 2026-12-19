import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const origin = new URL(process.env.BASE_URL || 'http://localhost:4318').origin;
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1100, height: 670 },
      hasTouch: touch,
      isMobile: touch,
    });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|THREE|react/i.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
    );
    await p.addInitScript((processSelection) => {
      window.time = 0;
      performance.now = () => window.time;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (!detail.isScene) return;
        detail.onBeforeRender = (_gl, scene, eye) => {
          if (!detail.getObjectByName('resonance-plane-io')) return;
          const state = {};
          detail.traverseVisible((m) => {
            if (m.name.startsWith('Gravity toward '))
              state[m.name.slice(15)] = m.material.uniforms.force.value;
          });
          window.pull = state;
          window.response = detail.getObjectByName('Gravity toward io')?.material.uniforms.response.value;
          window.orbits = ['io', 'europa', 'ganymede'].map(id =>
            detail.getObjectByName('resonance-plane-' + id).children.find(o => o.isGroup).position.toArray());
          if (processSelection && eye.isPerspectiveCamera) {
            const io = detail.getObjectByName('resonance-plane-io').children.find((o) => o.isGroup);
            const center = io.getWorldPosition(io.position.clone()).project(eye);
            window.pickIo = [((center.x + 1) * innerWidth) / 2, ((1 - center.y) * innerHeight) / 2];
            window.ioPose = io.position.toArray();
            window.teal = detail.getObjectByName('europa tidal field')?.material.uniforms.strength.value;
            window.field = detail.getObjectByName('Jupiter tidal field')?.material.uniforms.strength.value;
          }
        };
      });
    }, !!process.env.PULL_TRANSITION);
    await p.goto(
      origin + '/?scene=resonance&alignment=opposite-sides' + (touch ? '' : '&pull=io-europa'),
    );
    await p.locator('.pilot').waitFor({ state: 'attached' });
    const step = (seconds) =>
      p.evaluate(async (seconds) => {
        const states = [];
        for (let i = 0; i < seconds * 20; i++) {
          window.time += 50;
          await new Promise(requestAnimationFrame);
          states.push(window.pull);
        }
        return states;
      }, seconds);
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({
          path: '/tmp/' + (touch ? 'phone' : 'desktop') + '-pull-' + name + '.jpg',
          quality: 97,
        });
    };
    await step(5);
    if (touch) {
      await p.touchscreen.tap(30, 130);
      for (const name of ['More', 'Show gravity arrows'])
        await p.getByRole('button', { name, exact: true }).tap();
    }
    const far = (await step(0.45)).at(-1);
    console.log(touch, far, errors);
    await shot('far');
    const initial = await p.evaluate(() => window.orbits);
    const quantity = async (label) => {
      if (touch) await p.touchscreen.tap(30,130);
      else await p.mouse.click(30,130);
      for (const name of ['More', label]) {
        const control = p.getByRole('button', {name, exact:true});
        if (touch) await control.tap();
        else await control.click();
      }
      await step(.35);
      assert.deepEqual(await p.evaluate(() => window.orbits), initial);
    };
    await quantity('Compare accelerations');
    assert.equal(await p.evaluate(() => window.response), 1);
    await shot('response');
    await quantity('Show equal forces');
    assert.equal(await p.evaluate(() => window.response), 0);
    assert.ok(Math.abs(far.io - ((671100 - 421800) / (671100 + 421800)) ** 2) < 1e-6);
    await p.keyboard.press('n');
    if (process.env.FRAMES && !touch && !process.env.PULL_TRANSITION) {
      const folder = process.env.FRAMES;
      await mkdir(folder, { recursive: true });
      const frames = await p.evaluate(async () => {
        const source = document.querySelector('[data-solar-canvas] canvas');
        const canvas = document.createElement('canvas');
        canvas.width = 1100;
        canvas.height = 670;
        const ctx = canvas.getContext('2d');
        const output = [];
        for (let i = 0; i < 180; i++) {
          window.time += 1000 / 30;
          await new Promise(requestAnimationFrame);
          ctx.drawImage(source, 0, 0, 1100, 670);
          output.push(canvas.toDataURL('image/jpeg', 0.97).split(',')[1]);
        }
        return output;
      });
      await Promise.all(
        frames.map((data, i) => writeFile(folder + '/' + i + '.jpg', Buffer.from(data, 'base64'))),
      );
      await p.keyboard.press('Shift+n');
    }
    const approach = await step(7);
    const near = approach.at(-1);
    console.log(near, errors);
    await shot('near');
    assert.ok(approach.every((v) => v.io === v.europa && v.io > 0 && v.io <= 1.00001));
    assert.ok(near.io > 0.9999 && approach.some((v) => v.io > 0.2 && v.io < 0.65));
    assert.deepEqual((await step(0.35)).at(-1), near);
    if (process.env.PULL_TRANSITION) {
      const folder = !touch && process.env.FRAMES;
      let index = 0;
      const record = async (seconds) => {
        if (!folder) return step(seconds);
        for (let i = 0; i < seconds * 20; i++) {
          await step(0.05);
          await p.screenshot({ path: folder + '/' + index++ + '.jpg', quality: 95 });
        }
      };
      if (folder) {
        await mkdir(folder, { recursive: true });
        await record(1.25);
      }
      const [point, held] = await p.evaluate(() => [pickIo, ioPose]);
      console.log('Io', point, held);
      if (touch) await p.touchscreen.tap(...point);
      else await p.mouse.click(...point);
      await record(3);
      await shot('io-tides');
      assert.deepEqual(await p.evaluate(() => ioPose), held);
      assert.ok(await p.evaluate(() => Math.abs(window.field - 1) < 1e-6));
      for (const name of ['Europa','Ganymede','Jupiter']){
        if(touch) await p.touchscreen.tap(195,680);
        else await p.mouse.click(550,540);
        for(const label of ['More','Show '+name+'’s tide on Io']){
          const button=p.getByRole('button',{name:label,exact:true});
          if(touch)await button.tap();
          else await button.click();
        }
        await step(.25);
        await shot('tide-'+name);
        assert.deepEqual(await p.evaluate(()=>ioPose),held);
        assert.equal(await p.evaluate(()=>!!window.field), name==='Jupiter');
        if (name==='Europa' && process.env.TIDE_RANGE) {
          for (const [stop,expected] of [['weakest',(249300/1092900)**3],['strongest',1]]) {
            if(touch) await p.touchscreen.tap(195,680);
            else await p.mouse.click(550,540);
            const control=p.getByRole('button',{name:'Show '+stop+' tide',exact:true});
            if(touch) await control.tap();
            else await control.click();
            await record(5.2);
            const strength=await p.evaluate(()=>teal);
            console.log(touch?'Touch':'Mouse',stop,strength);
            assert.ok(Math.abs(strength-expected)<1e-6);
            await shot(stop+'-tide');
            await step(.3);
            assert.equal(await p.evaluate(()=>teal),strength);
          }
          break;
        }
      }
      if (process.env.TIDE_RANGE) {
        assert.deepEqual(errors, []);
        await p.close();
        continue;
      }
      await p.keyboard.press('Escape');
      await record(3);
      assert.deepEqual(await p.evaluate(() => ioPose), held);
      assert.deepEqual(await p.evaluate(() => pull), near);
      assert.deepEqual(errors, []);
      await p.close();
      continue;
    }
    const ask = async (text) => {
      await p.keyboard.press('v');
      const field = p.getByRole('textbox', { name: 'Command' });
      await field.fill(text);
      await field.press('Enter');
      await field.waitFor({ state: 'hidden' });
    };
    const held = await p.evaluate(() => orbits);
    if (touch) await p.touchscreen.tap(30, 130);
    else await p.mouse.click(30, 130);
    for (const names of ['Europa and Ganymede', 'Io and Ganymede', 'Io and Europa']) {
      const button = p.getByRole('button', { name: 'Switch to ' + names, exact: true });
      if (touch) await button.tap();
      else if (names === 'Io and Ganymede') await p.keyboard.press('Space');
      else await button.click();
      const reading = (await step(0.2)).at(-1);
      assert.deepEqual(Object.keys(reading).sort(), names.toLowerCase().split(' and ').sort());
      assert.deepEqual(await p.evaluate(() => orbits), held);
      assert.ok(await p.evaluate(() => [...document.querySelectorAll('.pilot-panel button')].every(b => {
        const r = b.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth;
      })));
      if (names === 'Europa and Ganymede') await shot('switch');
    }
    await ask('Next pair');
    assert.deepEqual(Object.keys((await step(0.3)).at(-1)).sort(), ['europa', 'ganymede']);
    const compare = async (strength) => {
      const label = 'Show ' + strength + ' pull';
      if (touch) {
        await p.touchscreen.tap(30, 130);
        await p.getByRole('button', { name: label, exact: true }).waitFor();
        if (process.env.SHOTS) {
          await p.waitForTimeout(350);
          await shot('controls');
        }
        await p.getByRole('button', { name: label, exact: true }).tap();
      } else await ask(label);
      const frames = await step(7.5);
      assert.deepEqual((await step(0.25)).at(-1), frames.at(-1));
      return frames.at(-1);
    };
    assert.ok((await compare('strongest')).europa > 0.9999);
    assert.ok(Math.abs((await compare('weakest')).europa - (399300 / 1741500) ** 2) < 1e-6);
    await ask('Show the pull between Io and Ganymede');
    assert.ok(Math.abs((await compare('weakest')).io - (648600 / 1492200) ** 2) < 1e-6);
    assert.ok((await compare('strongest')).io > 0.9999);
    await ask('Hide gravity arrows');
    assert.deepEqual((await step(0.2)).at(-1), {});
    await p.goto(origin + '/?scene=resonance&pull=io-europa&quantity=acceleration');
    await p.locator('.pilot').waitFor({state:'attached'});
    await step(4);
    assert.equal(await p.evaluate(() => window.response), 1);
    await shot('linked');
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}

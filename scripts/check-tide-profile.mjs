import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL(process.argv[2] || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const ids = ['io', 'europa', 'ganymede'];
  for (const id of ids) {
    const touch = id !== 'io';
    const page = await browser.newPage({
      hasTouch: touch, isMobile: touch,
      viewport: touch ? {width:390,height:844} : {width:1060,height:650},
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.stack ?? e.message));
    await page.route('**/*', r => new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort());
    page.setDefaultTimeout(5000);
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({detail: scene}) => {
        if (!scene.isScene) return;
        scene.onBeforeRender = () => {
          const values = {};
          scene.traverseVisible(o => {
            const moon = o.userData.destination?.id;
            if (o.isMesh && ['io','europa','ganymede'].includes(moon)) {
              const {x,z} = o.parent.position;
              values[moon] = {angle:Math.atan2(-z,x), stretch:o.scale.x};
            }
          });
          if (values.io) window.bodies = values;
        };
      });
    });
    await page.goto(new URL('/?scene='+id+'-flex',base).href);
    await page.waitForFunction(()=>window.bodies?.ganymede);
    await page.waitForLoadState('networkidle');
    await page.keyboard.press('i');
    const chart = page.locator('.tide-profile');
    await chart.waitFor();
    let box = await chart.boundingBox();
    const x = part => box.x + (42+260*part)*box.width/310;
    let y = box.y + box.height/2;
    const session = await page.context().newCDPSession(page);
    async function gesture(type, phase) {
      if (touch) return session.send('Input.dispatchTouchEvent', {
        type, touchPoints:type==='touchEnd' ? [] : [{x:x(phase),y}],
      });
      if (type==='touchEnd') return page.mouse.up();
      await page.mouse.move(x(phase),y);
      if (type==='touchStart') await page.mouse.down();
    }
    const sample = async () => {
      await page.waitForTimeout(140);
      return page.evaluate(()=>window.bodies);
    };
    await gesture('touchStart',0);
    const near = await sample();
    await gesture('touchMove',.25);
    const quarter = await sample();
    await gesture('touchMove',.5);
    const far = await sample();
    assert.ok(near[id].stretch > far[id].stretch + .03);
    assert.deepEqual(await sample(), far);
    await gesture('touchMove',1);
    const end = await sample();
    // Convert rendered true longitudes back to mean anomalies independently.
    for (const moon of ids) {
      const e = moon==='ganymede' ? .026 : .085;
      function mean(state) {
        const f = state[moon].angle - (moon==='europa'?Math.PI:0);
        const E = Math.atan2(Math.sqrt(1-e*e)*Math.sin(f),e+Math.cos(f));
        return E-e*Math.sin(E);
      }
      const turns = 2**(ids.indexOf(id)-ids.indexOf(moon));
      for (const [state, part] of [[quarter,.25],[far,.5],[end,1]]) {
        const error = mean(state)-mean(near)-2*Math.PI*turns*part;
        assert.ok(Math.abs(Math.sin(error/2)) < .03, moon+' drifted during '+id+' lap at '+part);
      }
    }
    await gesture('touchEnd');
    assert.notDeepEqual(await sample(),end);
    await page.keyboard.press('Space');
    if (!(await chart.isVisible())) await page.keyboard.press('i');
    await page.waitForTimeout(300); box = await chart.boundingBox(); y = box.y + box.height/2;
    await chart.waitFor();
    await gesture('touchStart',.5);
    await gesture('touchEnd');
    const paused = await sample();
    console.log(id, paused[id],far[id],await chart.getAttribute("aria-valuenow"));
    assert.deepEqual(await sample(),paused);
    assert.ok(Math.abs(paused[id].stretch - far[id].stretch)<1e-6);
    await chart.press('End');
    await sample();
    assert.equal(await chart.getAttribute('aria-valuenow'),'100');
    await chart.press('ArrowLeft');
    await sample();
    assert.equal(await chart.getAttribute('aria-valuenow'),'99');
    assert.deepEqual(errors,[]);
    console.log(id,'near/far',near[id].stretch,far[id].stretch,'lap, resume, pause and keys passed');
    await page.close();
  }
} finally {
  await browser.close();
}

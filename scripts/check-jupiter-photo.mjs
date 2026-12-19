import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await b.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1040, height: 640 },
      hasTouch: touch,
      isMobile: touch,
    });
    p.setDefaultTimeout(6500);
    const errors = [];
    p.on('pageerror', (e) => {
      console.log(e.stack);
      errors.push(e.message);
    });
    p.on('response', (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url().split('?')[0]);
    });
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          const j = scene.getObjectByName('planet-axis-jupiter');
          if (!j || !eye.isPerspectiveCamera) return;
          window.pose = [
            ...eye.matrixWorld.elements,
            eye.fov,
            ...j.matrixWorld.elements,
            ...j.children.find((m) => m.userData.destination?.id === 'jupiter').matrixWorld.elements,
          ];
        };
      });
    });
    const base = process.env.BASE_URL || 'http://localhost:4318';
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === base ? r.continue() : r.abort()));
    await p.goto(base + '/?scene=europa', { waitUntil: 'networkidle' });
    await p.waitForFunction(() => window.pose);
    if (!touch) {
      await p.keyboard.press('f');
      await p.waitForTimeout(1800);
    }
    const press = async (name) => {
      const button = p.getByRole('button', { name, exact: true });
      if (touch) await button.tap();
      else await button.click();
    };
    if (touch) {
      await p.touchscreen.tap(40, 130);
      await press('More');
      await press('Hubble map of Jupiter');
    } else {
      await p.keyboard.press('v');
      const field = p.getByRole('textbox', { name: 'Command' });
      await field.fill('Show me the original Hubble map');
      await field.press('Enter');
    }
    const photo = p.locator('.jupiter-photo img');
    await photo.waitFor();
    await photo.evaluate((i) => i.decode());
    assert.equal(await photo.evaluate((i) => i.naturalWidth), 3600);
    await p.waitForTimeout(350);
    const pose = () => p.evaluate(() => window.pose);
    const held = await pose();
    const start = await photo.boundingBox();
    await press('Great Red Spot');
    const zoomed = await photo.boundingBox();
    assert.ok(zoomed.width > start.width * 3);
    assert.ok(Math.abs(zoomed.x + (zoomed.width * 725) / 3600 - p.viewportSize().width / 2) < 2);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/opal81' + touch + '.jpg', quality: 97 });
    await press('Compare with Earth');
    const slider = p.getByRole('slider', { name: /Slide Earth/ });
    await slider.waitFor();
    await p.locator('.jupiter-photo__earth img').evaluate(i=>i.decode());
    assert.equal(new URL(p.url()).searchParams.get('compare'), 'red-spot');
    const disk = p.locator('.jupiter-photo__earth');
    const initial = await disk.boundingBox();
    const x = initial.x + initial.width/2, y = initial.y + initial.height/2;
    if (touch) {
      const cdp = await p.context().newCDPSession(p);
      for (const [type,dx] of [['touchStart',0],['touchMove',-.5],['touchMove',-1.45],['touchEnd',0]])
        await cdp.send('Input.dispatchTouchEvent', {type,
          touchPoints:type==='touchEnd' ? [] : [{x:x+dx*initial.width,y}]});
    } else {
      await p.mouse.move(x,y);
      await p.mouse.down();
      await p.mouse.move(x-initial.width*1.45,y,{steps:10});
      await p.mouse.up();
    }
    await p.waitForFunction(()=>document.querySelector('.jupiter-photo [role=slider]').ariaValueNow==='0');
    const over = await disk.boundingBox();
    assert.ok(Math.abs(initial.x-over.x-1.36*initial.width)<.2);
    const map = await p.locator('.jupiter-photo__comparison > img').boundingBox();
    assert.ok(Math.abs(map.x+map.width*725/3600-over.x-over.width/2)<.2);
    assert.ok(Math.abs(map.y+map.height*1128/1800-over.y-over.height/2)<.2);
    if (touch) await slider.tap();
    else await p.keyboard.press('End');
    await p.waitForFunction(()=>document.querySelector('.jupiter-photo [role=slider]').ariaValueNow==='100');
    await press('Whole map');
    await p.waitForFunction(()=>!new URL(location.href).searchParams.has('compare'));
    if (touch) {
      const cdp = await p.context().newCDPSession(p);
      for (const [type, d] of [
        ['touchStart', 40],
        ['touchMove', 76],
        ['touchMove', 130],
        ['touchEnd', 0],
      ])
        await cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: d
            ? [
                { x: 195 - d, y: 410 },
                { x: 195 + d, y: 410 },
              ]
            : [],
        });
    } else {
      await p.mouse.move(400, 300);
      await p.mouse.wheel(0, -420);
    }
    await p.waitForTimeout(250);
    const z = await photo.boundingBox();
    assert.ok(z.width > 1.5 * start.width);
    await p.mouse.move(240, 300);
    await p.mouse.down();
    await p.mouse.move(150, 300, { steps: 5 });
    await p.mouse.up();
    assert.ok((await photo.boundingBox()).x < z.x - 50);
    assert.deepEqual(await pose(), held);
    if (touch) await press('Return to scene');
    else await p.keyboard.press('Escape');
    await photo.waitFor({ state: 'detached' });
    await p.waitForTimeout(400);
    assert.notDeepEqual(await pose(), held);
    assert.equal(new URL(p.url()).searchParams.get('scene'), 'europa');
    assert.deepEqual(errors, []);
    console.log('Map, Red Spot, pan, zoom, hold and resume', touch);
    await p.close();
  }
} finally {
  await b.close();
}

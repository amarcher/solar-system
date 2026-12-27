// node scripts/check-ring-ice.mjs http://127.0.0.1:4324
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const base = new URL(process.argv[2] || 'http://127.0.0.1:4324');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 680 },
      hasTouch: touch,
      isMobile: touch,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onAfterRender = (_gl, scene, cam) => {
          const mesh = scene.getObjectByName('A ring ice');
          if (mesh && window.sampleIce) {
            const gl=_gl.getContext();
            const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
            const data=new Uint8Array(w*h*4);
            gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
            let planet=0,ice=0;
            for(let i=0;i<w*h;i++){
              if(i>w*h*.65)planet+=data[i*4];
              if(i>w*h*.18 && i<w*h*.48)ice+=data[i*4+1];
            }
            window.illumination=[planet/(w*h*.35),ice/(w*h*.3)];
            window.sampleIce=false;
          }
          if (mesh)
            window.ring = {
              elastic: scene.getObjectByName('Elastic rebound')?.visible,
              contact: scene.getObjectByName('Ring encounter')?.visible
                ? scene.getObjectByName('Colliding ice 0').material.uniforms.elapsed.value : null,
              sheet: scene.getObjectByName('Approach to Encke')?.visible,
              distance: scene.getObjectByName('Approach to Encke')?.material.uniforms.travel.value,
              scale: scene.getObjectByName('Saturn from Encke').scale.x,
              height: -mesh.parent.position.y,
              t: mesh.material.uniforms.elapsed.value,
              light: mesh.material.uniforms.sunlight.value,
              sun: mesh.material.uniforms.sun.value.toArray(),
              yaw: cam.rotation.y,
              fov: cam.fov,
            };
        };
      });
    });
    await p.goto(new URL('/planets/saturn', base).href);
    const press = (label) => {
      const b = p.getByRole('button', { name: label, exact: true });
      return touch ? b.tap() : b.click();
    };
    await p.waitForTimeout(1800);
    if (!touch) await p.mouse.move(450, 300);
    await press('Explore scenes at Saturn');
    await press('Visit the ring ice');
    await p.waitForFunction(() => window.ring?.t > 0.3);
    const initial = await p.evaluate(() => ring);
    assert.equal(initial.height, 10);
    assert.ok(initial.sheet && initial.distance > 100000 && initial.scale < 0.5);
    await press('Pause approach');
    await p.waitForTimeout(200);
    const held = await p.evaluate(() => ring);
    await p.waitForTimeout(300);
    assert.deepEqual(await p.evaluate(() => ring), held);
    await press('Resume approach');
    await p.waitForFunction(() => ring.distance < 500 && ring.sheet);
    assert.ok(await p.evaluate(() => ring.scale > 0.99));
    await p.waitForFunction(() => !ring.sheet);
    assert.equal(await p.evaluate(() => ring.scale), 1);
    if (touch) await p.touchscreen.tap(190, 320);
    else await p.mouse.move(420, 310);
    const measure = async name=>{
      await p.evaluate(()=>window.sampleIce=true);
      await p.waitForFunction(()=>!sampleIce);
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/encke-'+name+touch+'.jpg',quality:95});
      return p.evaluate(()=>illumination);
    };
    const day=await measure('day');
    await press('Enter Saturn’s shadow');
    await p.waitForFunction(()=>ring.sun[2]<-.52);
    await press('Pause drift');
    const frozen=await p.evaluate(()=>ring);
    await p.waitForTimeout(300);
    assert.deepEqual(await p.evaluate(()=>ring),frozen);
    await press('Resume drift');
    await p.waitForFunction(()=>ring.light===0 && ring.sun[0]>-.18);
    const dark=await measure('shadow');
    console.log({touch,day,dark});
    assert.ok(dark[0]<day[0]*.6 && dark[1]<day[1]*.7 && dark[1]>4);
    if(touch)await p.touchscreen.tap(180,450);else await p.mouse.move(260,280);
    await press('Pause drift');
    await press('Restore sunlight');
    await p.waitForFunction(()=>ring.sun[2]>.18 && ring.light===1);
    const restored=await measure('restored');
    assert.ok(Math.abs(day[0]-restored[0])<1);
    await press('Replay approach');
    await p.waitForFunction(() => ring.distance > 100000 && ring.sheet);
    await press('Skip approach');
    await press('Descend to ring plane');
    await p.waitForFunction(() => ring.height === 0);
    const snap = async (label) => {
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/contact-'+label+touch+'.jpg',quality:95});
    };
    await p.waitForFunction(() => ring.contact !== null && ring.contact > -2);
    await snap('before');
    await p.waitForFunction(() => ring.contact >= 0);
    assert.ok(await p.evaluate(() => ring.contact < .4));
    await snap('meet');
    await p.waitForFunction(() => ring.contact > 2);
    await snap('after');
    if (touch) await p.touchscreen.tap(190, 320);
    else await p.mouse.move(440, 290);
    assert.equal(new URL(p.url()).searchParams.get('collision'),'1');
    await press('Compare with an elastic bounce');
    await p.waitForFunction(() => ring.elastic && ring.contact === 2);
    await p.waitForTimeout(300);
    await snap('comparison');
    assert.equal(new URL(p.url()).searchParams.get('bounce'), 'elastic');
    if (touch) await p.touchscreen.tap(190, 320);
    else await p.mouse.move(445, 293);
    await press('Hide elastic bounce');
    await p.waitForFunction(() => !ring.elastic && ring.contact === 2);
    assert.equal(new URL(p.url()).searchParams.has('bounce'), false);
    await press('Replay ice collision');
    await p.waitForFunction(() => ring.contact < -3);
    if (!touch) await p.mouse.move(430, 295);
    await press('Pause drift');
    await p.waitForTimeout(300);
    const stopped = await p.evaluate(() => ring);
    assert.ok(stopped.t > initial.t + 3);
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => ring.t), stopped.t);
    if (touch) {
      const client = await p.context().newCDPSession(p);
      const drag = (type, x) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 350 }] : [] });
      await drag('touchStart', 100);
      await drag('touchMove', 200);
      await drag('touchEnd');
    } else {
      await p.mouse.move(400, 310);
      await p.mouse.down();
      await p.mouse.move(620, 350);
      await p.mouse.up();
    }
    await p.waitForFunction((y) => Math.abs(ring.yaw - y) > 0.1, initial.yaw);
    await press('Resume drift');
    await p.waitForFunction((t) => ring.t > t, stopped.t);
    if (touch) await press('Back to Saturn');
    else await p.keyboard.press('Escape');
    await p.locator('.ice-view').waitFor({ state: 'detached' });
    await p.locator('[data-world=saturn]').waitFor();
    assert.equal(new URL(p.url()).searchParams.has('collision'),false);
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.goto(new URL('/planets/saturn?rings=1&collision=1',base).href);
    await p.waitForFunction(()=>window.ring?.contact===0 && ring.height===0);
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate(()=>ring.contact),0);
    const wide = await p.evaluate(()=>ring.fov);
    if (touch) {
      const client = await p.context().newCDPSession(p);
      const pinch = (type, d) => client.send('Input.dispatchTouchEvent', {
        type, touchPoints: d ? [195-d,195+d].map((x,id)=>({x,y:420,id})) : [],
      });
      await pinch('touchStart', 60);
      await pinch('touchMove', 105);
      await pinch('touchEnd');
    } else {
      await p.mouse.move(540, 340);
      await p.mouse.wheel(0,-370);
    }
    await p.waitForFunction(w => ring.fov < w * .8, wide);
    assert.equal(await p.evaluate(()=>ring.contact),0);
    await snap('detail');
    if (!touch) {
      const detail = await p.evaluate(()=>ring.fov);
      await press('About the ring ice');
      await p.locator('.ice-view aside').hover();
      await p.mouse.wheel(0, 270);
      await p.waitForFunction(()=>document.querySelector('.ice-view aside').scrollTop>0);
      assert.equal(await p.evaluate(()=>ring.fov),detail);
      await press('About the ring ice');
    }
    await p.keyboard.press('-');
    await p.waitForFunction(w => ring.fov > w * .65, wide);
    await press('Compare with an elastic bounce');
    await p.waitForFunction(w=>ring.elastic && ring.fov >= w, wide);
    await press('Hide elastic bounce');
    await press('Replay ice collision');
    await p.waitForFunction(()=>ring.contact < -2);
    await p.goto(new URL('/planets/saturn?rings=1&collision=1&bounce=elastic',base).href);
    await p.waitForFunction(()=>window.ring?.contact===2 && ring.elastic && ring.height===0);
    assert.deepEqual(errors, []);
    console.log({ touch, initial, stopped });
    await p.close();
  }
} finally {
  await browser.close();
}

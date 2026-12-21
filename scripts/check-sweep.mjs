import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const origin = new URL(process.env.BASE_URL ?? 'http://localhost:4326').origin;
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1100, height: 670 },
      hasTouch: touch,
      isMobile: touch,
    });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === origin ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.time = 0;
      performance.now = () => time;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          if (!eye.isPerspectiveCamera) return;
          const arcs = ['io', 'europa', 'ganymede'].map((id) =>
            scene.getObjectByName(id + ' equal-time arc'),
          );
          if (!arcs.every(Boolean)) return;
          const track = scene.getObjectByName('Callisto comparison');
          if (track) window.trackAt = (fraction) => {
            const a = 2*Math.PI*7.155/16.69*fraction;
            const v = track.position.clone().set(Math.cos(a),0,-Math.sin(a)).multiplyScalar(3.2);
            track.localToWorld(v).project(eye);
            return {
              x:(1+v.x)*innerWidth/2, y:(1-v.y)*innerHeight/2,
              angle:scene.getObjectByName('Callisto lap marker').rotation.y,
              io:scene.getObjectByName('Orbit count io').material.uniforms.completed.value,
            };
          };
          window.read = () =>
            arcs.map((arc) => {
              const path = arc.geometry.attributes.position;
              const point = arc.position.clone().fromBufferAttribute(path, 48);
              const v = arc.localToWorld(point.clone()).project(eye);
              return {
                moon: arc.parent.children.find((c) => c.isGroup).position.toArray(),
                past: point.toArray(),
                xy: [((1 + v.x) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2],
                preview: arc.material.uniforms.preview.value,
              };
            });
        };
      });
    });
    await p.goto(origin + '/?scene=resonance&' + (process.env.CALLISTO_LAP
      ? 'lap=16&compare=callisto&viewpoint=1,0,0,1,1,16,0,1,0'
      : 'alignment=opposite-sides'));
    await p.waitForFunction(() => window.read);
    const step = (ms) =>
      p.evaluate(async (ms) => {
        for (let t = 0; t < ms; t += 50) {
          window.time += 50;
          await new Promise(requestAnimationFrame);
        }
        return read();
      }, ms);
    const before = await step(8500);
    if (process.env.CALLISTO_LAP) {
      const at = fraction => p.evaluate(f => trackAt(f), fraction);
      const select = async fraction => {
        const {x,y} = await at(fraction);
        if (touch) await p.touchscreen.tap(x,y);
        else await p.mouse.click(x,y);
        await step(250);
        const state = await at(fraction);
        console.log(touch ? 'Touch' : 'Mouse', fraction, state);
        assert.equal(state.io, fraction*4);
        assert.ok(Math.abs(state.angle-2*Math.PI*7.155/16.69*fraction)<.001);
      };
      for (const f of [1,.75,.5,.25,0]) await select(f);
      const start = await at(0);
      const cdp = await p.context().newCDPSession(p);
      const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
        type, touchPoints: type==='touchEnd' ? [] : [{x,y,id:1}],
      });
      if (touch) await finger('touchStart',start.x,start.y);
      else { await p.mouse.move(start.x,start.y); await p.mouse.down(); }
      for (const f of [.05,.1,.2,.3,.4,.5,.6,.7,.8,.9,1,.9,.8,.7,.6,.5,.4,.3]) {
        const {x,y} = await at(f);
        if (touch) await finger('touchMove',x,y);
        else await p.mouse.move(x,y);
        await step(100);
        const state = await at(f);
        assert.ok(Math.abs(state.angle-2*Math.PI*7.155/16.69*f)<.055,JSON.stringify({f,state}));
      }
      if(touch) await finger('touchEnd');
      else await p.mouse.up();
      await step(600);
      assert.equal((await at(0)).io,1);
      await p.keyboard.press('Space');
      await step(1000);
      const half = await at(.5);
      if (touch) await p.touchscreen.tap(half.x,half.y);
      else await p.mouse.click(half.x,half.y);
      await step(500);
      const playing = await at(.5);
      assert.equal(playing.io,2);
      await step(700);
      assert.ok((await at(.5)).angle > playing.angle + .02, 'Playback stopped at a mint dot');
      assert.deepEqual(errors,[]);
      await p.close();
      continue;
    }
    const xy = before[0].xy;
    console.log(touch, xy);
    if (!touch) {
      await p.mouse.move(...xy);
      const marks = await step(150);
      console.log(marks.map((m) => m.preview));
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/sweep-web.png' });
      assert.ok(marks.every((m) => Math.abs(m.preview - 0.5) < 0.01));
      await p.mouse.click(...xy);
    } else await p.touchscreen.tap(...xy);
    const after = await step(500);
    const differences = after.map((m, i) => Math.hypot(...m.moon.map((x, j) => x - before[i].past[j])));
    console.log('Position errors', differences);
    assert.ok(differences.every((d) => d < (touch ? 0.3 : 0.01)));
    if (!touch) {
      await p.keyboard.press('Space');
      const playing = await step(2000);
      await p.mouse.click(...playing[0].xy);
      const resumed = await step(500);
      const moved = await step(500);
      for (const [i, moon] of resumed.entries()) {
        const distance = (from,to) => Math.hypot(...from.map((x,j)=>x-to[j]));
        assert.ok(distance(moon.moon,playing[i].past)<distance(moon.moon,playing[i].moon));
        assert.ok(distance(moved[i].moon,moon.moon)>.05);
      }
      console.log('Trail selection during playback kept all three moons moving');
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}

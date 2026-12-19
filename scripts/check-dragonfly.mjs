import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
const folder = process.env.FRAMES;
if (folder) await mkdir(folder, { recursive: true });
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL: base.href,
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', m => {
      if (m.type() === 'error' && /shader|three|gl_invalid/i.test(m.text())) errors.push(m.text().slice(0,500));
    });
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await p.addInitScript(() => {
      window.ms = 0;
      performance.now = () => window.ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (!detail.isScene) return;
        detail.onBeforeRender = (_, root, eye) => {
          const body = root.getObjectByName('Dragonfly LV');
          if (!body?.visible) return;
          if (!window.finishCheck) {
            const coating = body.geometry.getAttribute('_finish');
            if (coating) {
              const parts = new Set();
              let sun = 0, shade = 0;
              for (let i=0; i<coating.count; i++) {
                parts.add(coating.getZ(i));
                if (coating.getX(i) > 220) sun++;
                if (coating.getX(i) < 30) shade++;
              }
              window.finishCheck = { count: parts.size, sun, shade, normalized: coating.normalized };
            }
          }
          const dish = body.localToWorld(body.position.clone().set(0,1.46,-.39)).project(eye);
          window.dish = [innerWidth*(1+dish.x)/2,innerHeight*(1-dish.y)/2];
          window.highlight = body.material.uniforms.craftFocus.value;
          const sample = root.getObjectByName('Titan grains');
          window.grains = sample ? Array.from(sample.instanceMatrix.array) : null;
          const c = body.position.clone();
          c.y += 0.824;
          const radius = c.distanceTo(eye.position);
          c.project(eye);
          window.camera = {
            pose: [...eye.position.toArray(), ...eye.quaternion.toArray(), eye.fov],
            radius,
            x: ((c.x + 1) * innerWidth) / 2,
            y: ((1 - c.y) * innerHeight) / 2,
          };
        };
      });
      window.framesTaken = [];
    });
    await p.goto('/?scene=titan');
    await p.waitForLoadState('networkidle');
    const run = (n, save = true) =>
      p.evaluate(
        async ([n, record]) => {
          for (let i = 0; i < n; i++) {
            window.ms += 1000 / 30;
            await new Promise(requestAnimationFrame);
            if (record)
              window.framesTaken.push(
                document
                  .querySelector('[data-solar-canvas] canvas')
                  .toDataURL('image/jpeg', 0.95)
                  .split(',')[1],
              );
          }
          return window.camera;
        },
        [n, !!folder && !touch && save],
      );
    const tap = ({ x, y }) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
    let start = await run(touch ? 20 : 252, false);
    const finish = await p.evaluate(()=>window.finishCheck);
    assert.ok(finish && !finish.normalized && finish.count === 12 && finish.sun > 500 && finish.shade > 500);
    if (process.env.HOMEWARD) {
      p.setDefaultTimeout(7000);
      const press = async (name) => {
        const button = p.getByRole('button', { name, exact: true });
        if (touch) await button.tap();
        else await button.click();
      };
      const flyHome = async () => {
        await p.keyboard.press('m');
        await press('More');
        await press('Return to Dragonfly');
      };
      await p.keyboard.press('f');
      const away = await run(160, false);
      assert.ok(away.radius > 65);
      await flyHome();
      if (!touch && !folder) {
        await run(56, false);
        await p.keyboard.press('Space');
        const middle = await run(3, false);
        const held = await run(18, false);
        assert.deepEqual(held.pose, middle.pose);
        await p.keyboard.press('Space');
        await run(35, false);
        await p.mouse.move(430, 250);
        await p.mouse.down();
        await p.mouse.move(472, 250, { steps: 5 });
        await p.mouse.up();
        const stopped = await run(6, false);
        const idle = await run(18, false);
        assert.deepEqual(idle.pose.slice(0, 3), stopped.pose.slice(0, 3));
        await p.keyboard.press('v');
        const cmd = p.getByRole('textbox', { name: 'Command' });
        await cmd.fill('Take me back to Dragonfly');
        await cmd.press('Enter');
        await run(12, false);
        await p.keyboard.press('f');
        await run(105, false);
        await flyHome();
      }
      start = await run(touch ? 3 : 390);
      console.log({ touch, away: away.radius, landing: start });
      assert.ok(Math.abs(start.x - (touch ? 195 : 480)) < 3);
      assert.ok(Math.abs(start.y - (touch ? 422 : 300)) < 3);
      assert.ok(start.radius > 6.5 && start.radius < 7);
      if (folder && !touch) {
        const frames = await p.evaluate(() => window.framesTaken);
        await Promise.all(
          frames.map((f, i) => writeFile(folder + '/' + i + '.jpg', Buffer.from(f, 'base64'))),
        );
      }
      await tap(start);
      const inspect = await run(36, false);
      assert.ok(inspect.radius < 4.7);
      assert.deepEqual(errors, []);
      await p.close();
      continue;
    }
    assert.ok(start?.radius > 6, JSON.stringify(start));
    await run(8);
    await tap(start);
    const open = await run(touch ? 3 : 32);
    console.log({ touch, start: start.radius, open: open.radius });
    if (process.env.PARTS) {
      const [x,y] = await p.evaluate(()=>dish);
      for (const expected of [1,0]) {
        await tap({x,y});
        const held = await run(4,false);
        assert.equal(await p.evaluate(()=>highlight),expected);
        assert.deepEqual(held.pose,open.pose);
      }
      const mark = async () => {
        if (touch) {
          const cdp = await p.context().newCDPSession(p);
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
          await p.waitForTimeout(640);
          await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        } else await p.mouse.click(x,y,{button:'right'});
        await run(4,false);
      };
      await mark();
      assert.equal(await p.evaluate(()=>highlight),1);
      await p.getByText('High-gain antenna',{exact:true}).waitFor({timeout:2000});
      if (folder) await p.screenshot({path: folder+'/'+(touch?'phone':'desktop')+'-dish.jpg',quality:96});
      await mark();
      assert.equal(await p.evaluate(()=>highlight),0);
      for (const [label,id] of [['rotors',2],['skids',3],['antenna',1]]) {
        await p.keyboard.press('v');
        const cmd=p.getByRole('textbox',{name:'Command'});
        await cmd.fill('Highlight the '+label);
        await cmd.press('Enter');
        await run(5,false);
        assert.equal(await p.evaluate(()=>highlight),id);
        await p.keyboard.press('Escape');
        const held = await run(3,false);
        assert.deepEqual(held.pose,open.pose);
        if(folder)await p.screenshot({path:folder+'/'+(touch?'phone':'desktop')+'-'+label+'.jpg',quality:95});
      }
      if (!touch) {
        await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{
          writeText:async url=>{window.copiedView=url;},
        }}));
        await p.keyboard.press('m');
        await p.getByRole('button',{name:'More', exact:true}).click();
        await p.getByRole('button',{name:'Copy view link'}).click();
        const url = await p.evaluate(()=>window.copiedView);
        console.log('Shared inspection', url);
        assert.match(new URL(url).pathname,/^\/view\/titan\/[^/]+\/part\/antenna\/$/);
        const recipient = await browser.newPage({ viewport:{width:960,height:600}, reducedMotion:'reduce' });
        await recipient.route('**/*', r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
        await recipient.goto(url);
        await recipient.waitForLoadState('networkidle');
        await recipient.waitForTimeout(1100);
        const cyan = async shown=>recipient.waitForFunction(async shown=>{
          await new Promise(requestAnimationFrame);
          const source=document.querySelector('[data-solar-canvas] canvas');
          if(!source)return false;
          const dst=document.createElement('canvas');
          dst.width=480; dst.height=300;
          const ctx=dst.getContext('2d');
          ctx.drawImage(source,0,0,480,300);
          const data=ctx.getImageData(0,0,480,300).data;
          let count=0, sand=0;
          for(let i=0;i<data.length;i+=4){
            if(data[i+2]>data[i]+45 && data[i+1]>data[i]+35)count++;
            if(data[i]>data[i+2]+45 && data[i]>90)sand++;
          }
          if(sand<22000)return false;
          return shown ? count>100 : count<5;
        },shown,{timeout:6500});
        await cyan(true);
        if(folder)await recipient.screenshot({path:folder+'/shared.jpg',quality:96});
        await recipient.keyboard.press('Escape');
        await cyan(false);
        await recipient.close();
        await p.keyboard.press('Escape');
      }
      for (const [label,id] of [['antenna',1],['rotors',2],['skids',3]]) {
        await p.keyboard.press('v');
        const cmd=p.getByRole('textbox',{name:'Command'});
        await cmd.fill(label==='skids'?'Show me how Dragonfly collects samples':'Show me the '+label);
        await cmd.press('Enter');
        await run(5,false);
        await p.keyboard.press('Escape');
        const framed=await run(touch?3:50,false);
        assert.equal(await p.evaluate(()=>highlight),id);
        assert.notDeepEqual(framed.pose,open.pose);
        if (label==='skids') {
          const before=await p.evaluate(()=>grains);
          assert.ok(before && before.some((x,i)=>i%16===0 && x>0));
          await run(14,false);
          const later=await p.evaluate(()=>grains);
          if(touch)assert.deepEqual(before,later,'reduced motion must keep the route still');
          else assert.notDeepEqual(before,later,'the drill must transport a sample');
        }
        const bounds = await p.evaluate(async () => {
          await new Promise(requestAnimationFrame);
          const canvas = document.createElement('canvas');
          canvas.width = innerWidth;
          canvas.height = innerHeight;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'),0,0,innerWidth,innerHeight);
          const pixels = ctx.getImageData(0,0,innerWidth,innerHeight).data;
          let count = 0, margin = Infinity;
          for (let i=0; i<pixels.length; i+=4) {
            if (pixels[i+2] <= pixels[i]+45 || pixels[i+1] <= pixels[i]+35) continue;
            const x = (i/4)%innerWidth, y = Math.floor(i/4/innerWidth);
            count++;
            margin = Math.min(margin,x,y,innerWidth-1-x,innerHeight-1-y);
          }
          return {count,margin};
        });
        console.log(label,bounds);
        assert.ok(bounds.count>400 && bounds.margin>8, 'Missing or cropped '+label);
        if(folder)await p.screenshot({path:folder+'/'+(touch?'phone':'desktop')+'-show-'+label+'.jpg',quality:95});
      }
      await p.keyboard.press('Escape');
      const back=await run(touch?4:35,false);
      assert.ok(back.pose.every((v,i)=>Math.abs(start.pose[i]-v)<.001));
      await tap(start);
      await run(touch?3:32,false);
      console.log('Direct selection, framing, highlight-only commands and return passed',touch);
    }
    if (touch && folder) await p.screenshot({ path: folder + '/portrait.jpg' });
    assert.ok(open.radius < 4.7);
    if (touch) {
      const cdp = await p.context().newCDPSession(p);
      for (const [type, x] of [
        ['touchStart', 235],
        ['touchMove', 95],
        ['touchEnd', 0],
      ])
        await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 380, id: 1 }] : [] });
    } else {
      await p.mouse.move(715, 300);
      await p.mouse.down();
      for (let i = 1; i <= 54; i++) {
        const t = i / 54;
        await p.mouse.move(715 - 405 * t, 300 + 122 * Math.sin(Math.PI * t));
        await run(1);
      }
      await p.mouse.up();
    }
    const side = await run(touch ? 4 : 14);
    assert.ok(Math.abs(side.pose[0] - open.pose[0]) > 0.4);
    if (touch) {
      const cdp = await p.context().newCDPSession(p);
      for (const [type, d] of [
        ['touchStart', 50],
        ['touchMove', 88],
        ['touchEnd', 0],
      ])
        await cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: d
            ? [
                { x: 195 - d, y: 420, id: 1 },
                { x: 195 + d, y: 420, id: 2 },
              ]
            : [],
        });
      const zoom = await run(4);
      assert.ok(zoom.pose[7] < side.pose[7] * 0.8);
      await tap(zoom);
      await run(3,false);
      assert.equal(await p.evaluate(()=>highlight),2);
      const hull = {x:zoom.x,y:zoom.y+48};
      await tap(hull);
      await run(3,false);
      assert.equal(await p.evaluate(()=>highlight),0);
      await tap(hull);
    } else await p.keyboard.press('Escape');
    const back = await run(touch ? 4 : 35);
    assert.ok(
      back.pose.every((v, i) => Math.abs(start.pose[i] - v) < 0.001),
      JSON.stringify(back),
    );
    if (folder && !touch) {
      const frames = await p.evaluate(() => window.framesTaken);
      await Promise.all(frames.map((f, i) => writeFile(folder + '/' + i + '.jpg', Buffer.from(f, 'base64'))));
    }
    assert.deepEqual(errors, []);
    await p.close();
    console.log('Inspection and return passed');
  }
} finally {
  await browser.close();
}

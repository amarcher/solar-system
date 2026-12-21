// Compare the overhead marker against WebGL scene transforms on every frame.
// Optionally record the composited page so the guide is in the movie too.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const base = new URL(process.argv[2] ?? 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await p.addInitScript(() => {
      window.ms = 0;
      performance.now = () => window.ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_gl, scene, eye) => {
          if (!eye.isPerspectiveCamera) return;
          const el = document.querySelector('.io-orbit-guide');
          if (!el) return;
          const moons = {};
          scene.traverseVisible((o) => {
            const id = o.userData.destination?.id;
            if (!o.isMesh || !['io', 'europa', 'ganymede'].includes(id)) return;
            // The plume and terrain also carry the moon's picking ID.
            // Read the globe attached to the orbit, never a child effect.
            if (o.parent.parent?.name !== 'resonance-plane-' + id) return;
            const pos = o.parent.position,
              angle = Math.atan2(-pos.z, pos.x);
            const group = el.querySelector('[data-moon="' + id + '"]');
            const map = (-group.transform.baseVal.getItem(0).angle * Math.PI) / 180;
            const scale =
              group.querySelector('ellipse').rx.baseVal.value / { io: 6.6, europa: 5, ganymede: 5.4 }[id];
            moons[id] = {
              angle,
              diff: Math.abs(Math.atan2(Math.sin(angle - map), Math.cos(angle - map))),
              scale,
              x: o.scale.x,
              distance: pos.length(),
            };
          });
          if (Object.keys(moons).length === 3)
            window.sample = {
              ...moons.io,
              companion: ['io','europa','ganymede'].find(id=>scene.getObjectByName(id+' tidal field')?.material.uniforms.companion.value),
              tide: scene.getObjectByName('Jupiter tidal field')?.material.uniforms.strength.value,
              moons,
              links: [...el.querySelectorAll('[data-link]')].map((l) => Number(l.getAttribute('opacity'))),
            };
        };
      });
    });
    await p.goto(new URL('/?scene=io-flex', base).href);
    await p.waitForLoadState('networkidle');
    await p.waitForFunction(() => !!window.sample);
    const step = (frames = 1) =>
      p.evaluate(async (n) => {
        let out = [];
        for (let i = 0; i < n; i++) {
          window.ms += 1000 / 24;
          await new Promise(requestAnimationFrame);
          out.push(window.sample);
        }
        return out;
      }, frames);
    await step(48);
    if (process.env.HOLD_SOURCE) {
      const guide=p.locator('.io-orbit-guide');
      const cdp=await p.context().newCDPSession(p);
      const finger=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      const hold=async (id,drag=false)=>{
        const rect=await (id==='jupiter'?guide:guide.locator('[data-moon="'+id+'"] ellipse')).boundingBox();
        const pos={x:rect.x+rect.width/2,y:rect.y+rect.height/2};
        if(touch)await finger('touchStart',pos);
        else{await p.mouse.move(pos.x,pos.y);await p.mouse.down();}
        if(drag===true){
          const point={x:pos.x-22,y:pos.y+27};
          if(touch)await finger('touchMove',point);
          else await p.mouse.move(point.x,point.y);
        }
        await step(8);
        await p.waitForTimeout(500);
        if (drag==='after') {
          await step(3);
          const guideBox=await guide.boundingBox();
          const target={x:guideBox.x+guideBox.width/2,y:guideBox.y+guideBox.height*.18};
          if(touch)await finger('touchMove',target);
          else await p.mouse.move(target.x,target.y,{steps:8});
          await step(3);
          assert.equal(await guide.locator('[data-sweep][d]').count(),3);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/inset-drag-'+touch+'.jpg',quality:96});
          const angle=await p.evaluate(()=>sample.moons.europa.angle);
          assert.ok(Math.abs(angle-Math.PI/2)<.04,'hold-to-drag missed Europa');
        }
        if(touch)await finger('touchEnd');
        else await p.mouse.up();
        await step(2);
        assert.equal(await guide.locator('[data-sweep][d]').count(),0);
        assert.equal(await guide.getAttribute('data-follow'),'io');
        return (await step(8)).at(-1);
      };
      const before=(await step()).at(-1);
      const first=await hold('europa');
      assert.equal(first.companion,'europa');
      assert.equal(before.angle===first.angle,touch);
      const checkLine=()=>guide.evaluate(el=>{
        const line=el.querySelector('[data-tide-link]');
        const center=id=>{
          const group=el.querySelector('[data-moon="'+id+'"]');
          const x=group.querySelector('ellipse').cx.baseVal.value;
          return new DOMPoint(x,0).matrixTransform(group.transform.baseVal.getItem(0).matrix);
        };
        const a=center(el.dataset.follow),b=center(el.dataset.tideSource);
        const gm={io:5959.91547,europa:3202.71210,ganymede:9887.83275};
        const arcs=[...el.querySelectorAll('[data-gradient]')];
        if(arcs.length!==2)return false;
        const lengths=arcs.map(arc=>{
          const id=arc.dataset.gradient;
          const {x,y}=center(id);
          const {e,f}=arc.transform.baseVal.getItem(0).matrix;
          if(Math.hypot(x-e,y-f)>.001)return NaN;
          return arc.querySelector('path').getTotalLength()*gm[id];
        });
        return Math.abs(lengths[0]/lengths[1]-1)<.001 && line.getAttribute('visibility')==='visible' &&
          Math.hypot(line.x1.baseVal.value-a.x,line.y1.baseVal.value-a.y,line.x2.baseVal.value-b.x,line.y2.baseVal.value-b.y)<.001;
      });
      for(let i=0;i<25;i++){await step(3);assert.ok(await checkLine());}
      assert.equal((await hold('ganymede')).companion,'ganymede');
      assert.ok(await checkLine());
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/tide-hold-'+touch+'.jpg',quality:96});
      const off=await hold('ganymede');
      assert.ok(!off.companion && !off.tide);
      assert.equal(await guide.locator('[data-gradient]').count(),0);
      assert.ok((await hold('jupiter')).tide>0);
      assert.ok((await hold('europa',true)).tide>0);
      assert.equal(await guide.getAttribute('data-tide-source'),'jupiter');
      assert.equal((await hold('europa','after')).companion,'europa');
      assert.ok(await checkLine());
      const reverse = async (id, previous) => {
        const box = await guide.locator('[data-moon="' + id + '"] ellipse').boundingBox();
        const x = box.x + box.width / 2, y = box.y + box.height / 2;
        const before = await p.evaluate(() => sample.moons);
        if (touch) await p.touchscreen.tap(x, y);
        else await p.mouse.click(x, y);
        const frame = (await step(20)).at(-1);
        assert.equal(await guide.getAttribute('data-follow'), id);
        assert.equal(frame.companion, previous);
        assert.ok(await checkLine());
        for (const moon of Object.keys(before)) {
          assert.equal(frame.moons[moon].angle === before[moon].angle, touch);
        }
      };
      await reverse('europa', 'io');
      await reverse('io', 'europa');
      assert.deepEqual(errors,[]);
      console.log(touch?'touch':'mouse','reciprocal taps, direct tide choice, tracking, toggle, Jupiter and scrub passed');
      await p.close();
      continue;
    }
    if (process.env.TIDAL_ARROWS) {
      const toggle = async (label) => {
        await p.keyboard.press('m');
        for (const name of ['More',label]) {
          const button = p.getByRole('button',{name,exact:true});
          if (touch) await button.tap();
          else await button.click();
        }
        return (await step(8)).at(-1);
      };
      assert.equal((await step()).at(-1).tide,undefined);
      assert.ok((await toggle('Show tidal arrows')).tide > 0);
      if (touch) await p.screenshot({path:'/tmp/tidal-phone.jpg',quality:95});
      const frames = [];
      const folder = !touch && process.env.FRAMES;
      if (folder) await mkdir(folder,{recursive:true});
      for (let i=0; i<192; i++) {
        frames.push(...await step());
        if (folder) await p.screenshot({path:folder+'/'+i+'.jpg',quality:95});
      }
      const strengths = frames.map(f=>f.tide);
      // Screen distance is log compressed. Recover r/r_peri independently
      // from the rendered true anomaly and the illustrated e = 0.085.
      const inverseCube = frames.map(f=>f.tide*(1.085/(1+.085*Math.cos(f.angle)))**3);
      assert.ok(inverseCube.every(value=>Math.abs(value-1)<1e-6));
      if (touch) assert.equal(new Set(strengths).size,1);
      else {
        assert.ok(Math.min(...strengths)<.61 && Math.max(...strengths)>.999);
        await p.keyboard.press('Space');
        assert.equal(new Set((await step(10)).map(f=>f.tide)).size,1);
        await p.keyboard.press('o');
        await step(24);
        await p.keyboard.press('Space');
        const round = await step(48);
        assert.notEqual(round.at(-1).angle, round[0].angle);
        assert.ok(round.every(f=>Math.abs(f.tide-.915**3)<1e-6));
      }
      assert.equal((await toggle('Hide tidal arrows')).tide,undefined);
      assert.deepEqual(errors,[]);
      console.log(touch?'touch':'mouse',Math.min(...strengths),Math.max(...strengths));
      await p.close();
      continue;
    }
    if (process.env.PACE) {
      const choose = async (name) => {
        await p.keyboard.press('m');
        for (const label of ['More', name]) {
          const button = p.getByRole('button', { name: label, exact: true });
          if (touch) await button.tap();
          else await button.click();
        }
      };
      await choose('Half speed');
      const held = await step(10);
      if (touch) {
        assert.equal(held[0].angle, held.at(-1).angle);
        await p.keyboard.press('m');
        await p.getByRole('button', {name: 'Resume', exact: true}).tap();
      }
      const lap = async (duration) => {
        const count = 24 * duration;
        const output = !touch && duration === 16 && process.env.FRAMES;
        const frames = output ? [] : await step(count + 1);
        if (output) {
          await mkdir(output, { recursive: true });
          for (let i = 0; i <= count; i++) {
            frames.push(...await step());
            if (i < count) await p.screenshot({ path: output + '/' + i + '.jpg', quality: 94 });
          }
        }
        const turns = frames.slice(1).reduce((sum, frame, i) => {
          const a = frame.angle - frames[i].angle;
          return sum + Math.atan2(Math.sin(a), Math.cos(a));
        }, 0) / (2 * Math.PI);
        console.log(touch ? 'touch' : 'mouse', duration, 'seconds, Io laps', turns);
        assert.ok(Math.abs(turns - 1) < .001);
        assert.ok(frames.every(f => Object.values(f.moons).every(m =>
          m.diff < 1e-5 && Math.abs(m.x - m.scale) < 1e-5)));
      };
      await lap(16);
      await choose('Normal speed');
      await lap(8);
      await p.keyboard.press(']');
      await lap(4);
      assert.deepEqual(errors, []);
      await p.close();
      continue;
    }
    const folder = process.env.FRAMES;
    if (!touch) {
      const samples = [];
      if (folder) await mkdir(folder, { recursive: true });
      for (let i = 0; i < 192; i++) {
        samples.push(...(await step()));
        if (folder) await p.screenshot({ path: folder + '/' + i + '.jpg', quality: 94 });
      }
      const all = samples.flatMap((f) => Object.values(f.moons));
      const err = Math.max(...all.map((f) => f.diff));
      console.log('maximum angular error, radians', err);
      assert.ok(err < 1e-5 && all.every((f) => Math.abs(f.scale - f.x) < 1e-5));
      await p.keyboard.press('Space');
    }
    const guide = p.getByRole('slider', { name: /Io orbital/ });
    const box = await guide.boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2,
      unit = box.width / 168;
    const cdp = touch ? await p.context().newCDPSession(p) : null;
    const move = async (type, px, py) => {
      if (cdp)
        return cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py, id: 1 }],
        });
      if (type === 'touchEnd') return p.mouse.up();
      await p.mouse.move(px, py);
      if (type === 'touchStart') await p.mouse.down();
    };
    for (const [id, r, turns] of [
      ['ganymede', 73, 4],
      ['europa', 54, 2],
      ['io', 35, 0.5],
    ]) {
      const frames = [];
      for (let i = 0; i <= 48; i++) {
        const angle = (i * Math.PI * (id === 'io' ? 1 : 2)) / 48;
        // Drift across the other rings while dragging. Selection should stick.
        const d = unit * (i === 0 ? r : 35);
        await move(i ? 'touchMove' : 'touchStart', x + d * Math.cos(angle), y - d * Math.sin(angle));
        frames.push((await step()).at(-1));
      }
      await move('touchEnd');
      const total = (moon) =>
        frames.slice(1).reduce((sum, f, i) => {
          const a = f.moons[moon].angle - frames[i].moons[moon].angle;
          return sum + Math.atan2(Math.sin(a), Math.cos(a)) / (2 * Math.PI);
        }, 0);
      console.log({
        touch,
        id,
        ioTurns: total('io'),
        europaTurns: total('europa'),
        ganymedeTurns: total('ganymede'),
      });
      assert.ok(Math.abs(total('io') - turns) < 0.06);
      assert.ok(
        frames.every((f) =>
          Object.values(f.moons).every((m) => m.diff < 1e-5 && Math.abs(m.scale - m.x) < 1e-5),
        ),
      );
      if (id === 'ganymede') {
        assert.ok(Math.abs(total('europa') - 2) < 0.05 && Math.abs(total('ganymede') - 1) < 0.05);
        for (const [i, n] of [2, 1].entries()) {
          const hits = frames.filter((f, j) => f.links[i] > 0.45 && frames[j - 1]?.links[i] <= 0.45);
          assert.equal(hits.length, n);
        }
      }
    }
    const far = (await step(12)).at(-1);
    assert.ok(far.x < 1.02);
    await guide.focus();
    await p.keyboard.press('Home');
    const near = (await step(12)).at(-1);
    console.log({ touch, far, near });
    assert.ok(near.x > 1.189 && near.distance < far.distance);
    await p.keyboard.press('o');
    await step(18);
    const steady = (await step())[0];
    await p.keyboard.press('End');
    await p.keyboard.press('ArrowRight');
    assert.ok(Math.abs((await step(12)).at(-1).x - steady.x) < 1e-6);
    await p.keyboard.press('c');
    await guide.waitFor({ state: 'hidden' });
    await p.keyboard.press('c');
    await guide.waitFor();
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}

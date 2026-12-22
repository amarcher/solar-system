import { mkdir, writeFile } from 'node:fs/promises';
import { journeyVoice } from './journey-voice.mjs';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.env.SOFTWARE_RENDERING
    ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    : process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const touch of [false, true]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1060, height: 632 };
    const p = await browser.newPage({
      baseURL,
      viewport,
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(process.env.SOFTWARE_RENDERING ? 30000 : 7000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|three|react/i.test(m.text())) errors.push(m.text().slice(-300));
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (url) => {
            window.copied = url;
          },
        },
      });
      window.ms = 0;
      performance.now = () => window.ms;
      // Other Three scenes may mount between readings. Only the sampled
      // frame owns these values, never the last scene to initialize.
      window.seen = {};
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (renderer, scene, eye) => {
          // Check the actual shader input after drawing, including React
          // re-renders that may leave the GPU bound to an old table.
          for (const id of ['io', 'europa', 'ganymede']) {
            const record = scene.getObjectByName('Conjunction count ' + id);
            if (record) record.onAfterRender = () => {
              if (!window.inspectCount) return;
              const gl = renderer.getContext(), program = gl.getParameter(gl.CURRENT_PROGRAM);
              window.seen['record-'+id] = gl.getUniform(program, gl.getUniformLocation(program, 'count'));
            };
            const row = scene.getObjectByName('Orbit count ' + id);
            if (row)
              row.onAfterRender = () => {
                if (!window.inspectCount) return;
                const gl = renderer.getContext(),
                  program = gl.getParameter(gl.CURRENT_PROGRAM);
                window.seen[id] = gl.getUniform(program, gl.getUniformLocation(program, 'completed'));
                window.seen['arc-'+id] = gl.getUniform(program, gl.getUniformLocation(program, 'progress'));
              };
          }
          if (s.getObjectByName('Tide clock io')) window.portraits = s;
          if (s.getObjectByName('resonance-plane-io')) {
            window.system = s;
            window.countEye = eye;
          }
        };
      });
    });
    const frames = (n) =>
      p.evaluate(async (count) => {
        for (let i = 0; i < count; i++) {
          window.inspectCount = i === count - 1;
          if (window.inspectCount) window.seen = {};
          window.ms += 100;
          await new Promise(requestAnimationFrame);
        }
        window.inspectCount = false;
        return ['io', 'europa', 'ganymede'].map((id) => {
          const row = system.getObjectByName('Orbit count ' + id);
          return row?.visible ? window.seen[id] : -1;
        });
      }, n);
    const marks = () => p.evaluate(() => ['io','europa'].map(id=>{
      const line = system.getObjectByName('Conjunction count ' + id);
      return line?.visible ? window.seen['record-'+id] : 0;
    }));
    const tap = async (name) => {
      const b = p.getByRole('button', { name, exact: true });
      if (touch) await b.tap();
      else await b.click();
    };
    const more = async () => {
      if (touch) await p.touchscreen.tap(viewport.width - 30, viewport.height - 44);
      else await p.mouse.click(viewport.width - 30, viewport.height - 44);
      await tap('More');
    };
    async function checkMarks() {
      // Read the composited frame. A WebGL back buffer may already have
      // been discarded by the time a separate animation callback runs.
      const image = await p.screenshot({scale: 'css'});
      const gold = await p.evaluate(async data => {
        const canvas = document.createElement('canvas');
        canvas.width = innerWidth;
        canvas.height = innerHeight;
        const ctx = canvas.getContext('2d');
        const snapshot = new Image();
        snapshot.src = 'data:image/png;base64,' + data;
        await snapshot.decode();
        ctx.drawImage(snapshot, 0, 0);
        return ['io','europa'].map(id=>{
          const line = system.getObjectByName('Conjunction count ' + id);
          const center = line.getWorldPosition(line.position.clone()).project(countEye);
          const pixels = ctx.getImageData((1+center.x)*innerWidth/2-12, (1-center.y)*innerHeight/2-12,24,24).data;
          let bright=0;
          for(let i=0;i<pixels.length;i+=4)
            if(pixels[i]>195 && pixels[i+1]>145 && pixels[i]-pixels[i+2]>90) bright++;
          return bright;
        });
      }, image.toString('base64'));
      console.log('Projected gold pixels', gold);
      assert.ok(gold.every(n=>n>5));
    }
    if (process.argv.includes('--smoke')) {
      await p.goto('/?scene=resonance&lap=20&viewpoint=1,0,0,1,1,22.8,0,1,0');
      await p.waitForFunction(() => window.system, null, { timeout: 30000 });
      await p.waitForLoadState('networkidle');
      assert.deepEqual(await frames(12), [2,1,0]);
      assert.deepEqual(await p.evaluate(() => ['io','europa','ganymede'].map(id=>seen['arc-'+id])), [.5,.25,.625]);
      assert.deepEqual(await marks(), [1,1]);
      await checkMarks();
      assert.deepEqual(errors, []);
      await p.close();
      continue;
    }
    if (process.env.GUIDED_COUNT) {
      await p.addInitScript(journeyVoice,'local');
      const route=touch?'dance-of-moons':'outer-worlds';
      const notes='About this stop · '+(touch?'Three clocks':'Jupiter’s rhythm');
      await p.goto('/?scene=resonance&journey='+route);
      await p.waitForFunction(()=>window.system);
      await frames(35);
      const wake=async()=>{
        if(touch)await p.touchscreen.tap(12,260);
        else await p.mouse.move(35,35);
      };
      await tap(notes);
      await tap('Narrate journey');
      const spoken=async text=>p.waitForFunction(t=>readings.at(-1)?.text.includes(t),text);
      await spoken('Ganymede');
      await tap('Count one Ganymede orbit');
      await tap(notes);
      const cue=async text=>p.waitForFunction(t=>document.querySelector('.journey__caption')?.textContent.includes(t),text);
      await cue('Each filled dot');
      await spoken('Each filled dot');
      assert.deepEqual(await frames(162),[2,1,0]);
      await cue('at least half');
      await spoken('at least half');
      assert.deepEqual(await frames(162),[4,2,1]);
      assert.deepEqual(await marks(),[2,1]);
      await cue('Four laps for Io');
      await spoken('Four laps for Io');
      await wake();
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/guide-count-'+touch+'.jpg',quality:96});
      await tap('Revisit Io and Europa’s first meeting');
      await frames(25);
      assert.equal((await marks())[0],1);
      await p.waitForFunction(()=>system.getObjectByName('Gravity toward io')?.material.uniforms.force.value>.99);
      await tap(notes);
      await cue('Io and Europa line up');
      await spoken('Io and Europa line up');
      assert.ok(await p.evaluate(()=>readings.length===5 && readings.slice(0,-1).every(r=>r.canceled)));
      assert.ok(await p.evaluate(()=>{
        const notes=document.querySelector('.journey__caption').getBoundingClientRect();
        return ['io','europa'].every(id=>{
          const moon=system.getObjectByName('resonance-plane-'+id).children.find(o=>o.isGroup);
          const point=moon.getWorldPosition(moon.position.clone()).project(countEye);
          const x=(point.x+1)*innerWidth/2,y=(1-point.y)*innerHeight/2;
          return x<notes.left-15 || x>notes.right+15 || y<notes.top-15 || y>notes.bottom+15;
        });
      }),'Notes cover the aligned moons');
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/guide-held-'+touch+'.jpg',quality:96});
      await tap('Replay the counted orbit');
      assert.deepEqual(await frames(5),[0,0,0]);
      await tap('Next stop');
      await tap('Light the stretching tracks');
      await tap('About this stop · '+(touch?'A tide in rock':'A tide in solid rock'));
      await frames(162);
      await cue('one brightening track');
      await frames(162);
      await cue('Four turns for Io');
      assert.deepEqual(errors,[]);
      console.log(route,'count, meeting, pull, replay and stretch matched');
      await p.close();
      continue;
    }
    if (process.env.PAIR_LINK) {
      await p.goto('/?scene=resonance&pull=europa-ganymede&lap=16&viewpoint=1,0,0,1,1,16,0,0,0');
      await p.waitForFunction(() => window.system);
      const positions = () => p.evaluate(() => ['io','europa','ganymede'].map(id =>
        system.getObjectByName('resonance-plane-' + id).children.find(o => o.isGroup).position.toArray()));
      assert.deepEqual(await frames(35), [2, 1, 0]);
      const held = await positions();
      const point = await p.evaluate(() => {
        const body = system.getObjectByName('resonance-plane-europa').children.find(o => o.isGroup);
        const c = body.getWorldPosition(body.position.clone()).project(countEye);
        return [(1+c.x)*innerWidth/2, (1-c.y)*innerHeight/2];
      });
      if (touch) await p.touchscreen.tap(...point);
      else await p.mouse.click(...point);
      assert.deepEqual(await frames(35), [-1, 1, -1]);
      assert.deepEqual(await positions(), held);
      await p.waitForFunction(() => !!system.getObjectByName('Jupiter tidal field'));
      await more();
      await tap('Copy view link');
      const shared = await p.evaluate(() => window.copied);
      console.log('Shared tide', touch, shared);
      await p.goto(shared);
      await p.waitForFunction(() => window.system);
      assert.deepEqual(await frames(35), [-1, 1, -1]);
      assert.deepEqual(await positions(), held);
      await p.waitForFunction(() => !!system.getObjectByName('Jupiter tidal field'));
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/pair-tide-'+touch+'.jpg',quality:96});
      if (touch) await p.locator('[data-follow="europa"]').tap();
      else await p.keyboard.press('Escape');
      assert.deepEqual(await frames(35), [2, 1, 0]);
      const parent = new URL(p.url()).searchParams;
      assert.equal(parent.get('pull'), 'europa-ganymede');
      assert.equal(parent.get('lap'), '16');
      assert.ok(!parent.has('follow') && !parent.has('fromPair'));
      await p.reload();
      await p.waitForFunction(() => window.system);
      assert.deepEqual(await frames(35), [2, 1, 0]);
      assert.deepEqual(await positions(), held);
      assert.deepEqual(await marks(), [1,1]);
      assert.ok(await p.evaluate(() => system.getObjectByName('Gravity toward ganymede')?.material.uniforms.force.value > .9999));
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/pair-orbit-'+touch+'.jpg',quality:96});
      await p.keyboard.press('Space');
      assert.deepEqual(await frames(165), [4, 2, 1]);
      assert.deepEqual(errors, []);
      await p.close();
      continue;
    }
    if (process.env.HANDOFF) {
      await p.goto('/?scene=tide-lineup&viewpoint=1,0,0,1,1,16,0,1,0,16');
      await p.waitForFunction(() => window.system && window.portraits);
      const totals = () =>
        p.evaluate(() =>
          ['io', 'europa', 'ganymede'].map(
            (id) => portraits.getObjectByName('Tide clock ' + id).material.uniforms.completed.value,
          ),
        );
      await frames(20);
      assert.deepEqual(await totals(), [2, 1, 0]);
      assert.deepEqual(await p.evaluate(() => ['io','europa','ganymede'].map(id =>
        portraits.getObjectByName('Tide clock ' + id).material.uniforms.progress.value)), [0,0,.5]);
      await tap('Follow Europa');
      const guide = p.locator('[data-follow="europa"]');
      await guide.waitFor();
      assert.deepEqual(await frames(24), [-1, 1, -1]);
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/ct-follow-' + touch + '.jpg', quality: 97 });
      await guide.press('ArrowLeft');
      assert.deepEqual(await frames(3), [-1, 0, -1]);
      await guide.press('ArrowRight');
      assert.deepEqual(await frames(3), [-1, 1, -1]);
      await p.evaluate(() => (window.portraits = null));
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => window.portraits);
      await frames(20);
      assert.deepEqual(await totals(), [2, 1, 0]);
      await tap('Follow Io');
      await p.locator('[data-follow="io"]').waitFor();
      assert.deepEqual(await frames(22), [2, -1, -1]);
      await more();
      await tap('Copy view link');
      const url = await p.evaluate(() => window.copied);
      console.log(touch ? 'Touch' : 'Mouse', url);
      await p.goto(url);
      await p.waitForFunction(() => window.system);
      assert.deepEqual(await frames(20), [2, -1, -1]);
      await p.locator('[data-follow="io"]').press('Enter');
      assert.deepEqual(await frames(24), [2, 1, 0]);
      // Continue across both transitions while the count is running.
      await more();
      await tap('Replay this lap');
      assert.deepEqual(await frames(86), [1, 0, 0]);
      await p.keyboard.press('v');
      const field = p.getByRole('textbox', { name: 'Command' });
      await field.fill('Compare the moons’ tides');
      await field.press('Enter');
      await p.locator('.tide-gestures').waitFor();
      await frames(24);
      assert.deepEqual(await totals(), [1, 0, 0]);
      await tap('Follow Europa');
      await guide.waitFor();
      assert.deepEqual(await frames(56), [-1, 1, -1]);
      await p.evaluate(() => (window.portraits = null));
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => window.portraits);
      await frames(14);
      assert.deepEqual(await totals(), [2, 1, 0]);
      assert.deepEqual(errors, []);
      await p.close();
      continue;
    }
    await p.goto('/?scene=resonance');
    await p.waitForLoadState('networkidle');
    await p.waitForFunction(() => window.system);
    assert.deepEqual(await frames(28), [-1, -1, -1]);
    await more();
    await tap('Play one Ganymede lap');
    assert.deepEqual(await frames(3), [0, 0, 0]);
    if (!touch && process.env.FRAMES) {
      const dir = process.env.FRAMES;
      await mkdir(dir, { recursive: true });
      for (let second = 0; second < 33; second++) {
        const frames = await p.evaluate(async () => {
          const images = [];
          const source = document.querySelector('[data-solar-canvas] canvas');
          const canvas = document.createElement('canvas');
          canvas.width = source.width;
          canvas.height = source.height;
          const ctx = canvas.getContext('2d');
          window.inspectCount = false;
          for (let i = 0; i < 24; i++) {
            window.ms += 1000 / 24;
            await new Promise(requestAnimationFrame);
            ctx.drawImage(source, 0, 0);
            images.push(canvas.toDataURL('image/jpeg', 0.96).split(',')[1]);
          }
          return images;
        });
        await Promise.all(
          frames.map((image, i) =>
            writeFile(dir + '/' + (24 * second + i) + '.jpg', Buffer.from(image, 'base64')),
          ),
        );
      }
      assert.deepEqual(await frames(3), [4, 2, 1]);
      assert.deepEqual(errors, []);
      break;
    }
    for (let i = 1; i <= 4; i++) {
      await frames(40);
      const turns = await p.evaluate(() => ['io','europa','ganymede'].map(id=>seen[id]+seen['arc-'+id]));
      assert.ok(Math.abs(turns[0]-turns[1]*2)<1e-5 && Math.abs(turns[0]-turns[2]*4)<1e-5);
      assert.ok(Math.abs(turns[0]-(i-.5))<.1);
      const tally = await frames(40);
      const alignments = await marks();
      console.log({ touch, i, tally, alignments });
      assert.deepEqual(alignments, [[1,0],[1,1],[2,1],[2,1]][i-1]);
      assert.deepEqual(tally, [i, Math.floor(i / 2), Math.floor(i / 4)]);
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/count-' + touch + i + '.jpg', quality: 97 });
    }
    assert.deepEqual(await frames(14), [4, 2, 1]);
    await checkMarks();
    await more();
    await tap('Copy view link');
    const link = await p.evaluate(() => window.copied);
    console.log(link);
    await p.goto(link);
    await p.waitForLoadState('networkidle');
    await p.waitForFunction(() => window.system);
    assert.deepEqual(await frames(16), [4, 2, 1]);
    assert.deepEqual(await marks(), [2,1]);
    const start = Number(new URL(p.url()).searchParams.get('viewpoint').split(',')[5]);
    assert.ok(start >= 0 && start < 8);
    for (const [id, phase] of [['io',24], ['europa',16], ['io',8]]) {
      const expected = [8,16,32].map(period => Math.floor((phase-start)/period));
      const [x,y] = await p.evaluate(id => {
        const line = system.getObjectByName('Conjunction count ' + id);
        const c = line.getWorldPosition(line.position.clone()).project(countEye);
        return [(1+c.x)*innerWidth/2, (1-c.y)*innerHeight/2];
      },id);
      if (touch) await p.touchscreen.tap(x,y);
      else await p.mouse.click(x,y);
      const result = await frames(8);
      console.log('Revisit', touch, id, [x,y], result);
      assert.deepEqual(result,expected);
      const angle = await p.evaluate(inner => {
        const direction = id => system.getObjectByName('resonance-plane-' + id)
          .children.find(child => child.isGroup).position;
        return direction(inner).angleTo(direction(inner === 'io' ? 'europa' : 'ganymede'));
      }, id);
      assert.ok(angle < 1e-6, 'drawn pair missed its conjunction by ' + angle + ' radians');
      if (phase === 16) {
        await more();
        await tap('Show gravity arrows');
        assert.deepEqual(await frames(8), expected);
      }
      if (phase <= 16) {
        const forces = await p.evaluate(() => ['io','europa','ganymede'].map(id =>
          system.getObjectByName('Gravity toward ' + id)?.material.uniforms.force.value ?? 0));
        assert.deepEqual(forces.map(f => f > .99999), phase === 16 ? [false,true,true] : [true,true,false]);
      }
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/record-' + touch + phase + '.jpg', quality:97});
    }
    assert.deepEqual(await marks(), [1,0]);
    await p.keyboard.press('Space');
    assert.deepEqual(await frames(330), [4,2,1]);
    await more();
    await tap('Replay this lap');
    assert.deepEqual(await frames(6), [0, 0, 0]);
    assert.deepEqual(await marks(), [0,0]);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}

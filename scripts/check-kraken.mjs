import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const reach = process.env.REACH;
if (reach) assert.ok(['headland', 'basin', 'islands', 'narrows'].includes(reach));
const hz = Number(process.env.FPS || 30);
const folder = process.env.FRAMES;
if (folder) await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /shader|three\.|react error/i.test(m.text()))
      errors.push(m.text().slice(0, 200));
  });
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  if (process.env.RAIN || process.env.DECK || process.env.BANK || process.env.DRIFT || process.env.MIST || process.env.WIND)
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (detail.isScene) (window.renderScenes ??= []).push(detail);
      });
    });
  // Advance the simulation clock by one fixed interval for each actual
  // browser animation frame so GPU readback cost cannot change our route.
  if (hz)
    await p.addInitScript(() => {
      window.simTime = 0;
      performance.now = () => window.simTime;
    });
  await p.goto(
    new URL(
      process.env.RAIN ? '/?scene=kraken&rain=1' : reach ? '/?scene=kraken&reach=' + reach : '/planets/saturn?pilot=1&moon=titan&shot=kraken&fly=1&look=' + (process.env.LOOK || 'photo'),
      base,
    ).href,
  );
  await p.waitForLoadState('networkidle');
  await p.waitForTimeout(600);
  const bank = !!process.env.BANK;
  const pass = !!process.env.PASS;
  if (pass) assert.ok(!bank && hz === 30 && !process.env.START, 'Use the reference passage at 30 fps');
  if (bank) assert.ok(hz && !process.env.START, 'The bank check needs its fixed route and clock');
  await p.evaluate(
    ({ hz, record, bank, pass, reach }) => {
      const source = document.querySelector('[data-solar-canvas] canvas');
      const canvas = document.createElement('canvas');
      const w = (canvas.width = 960),
        h = (canvas.height = 600);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      window.frames = [];
      const next = async () => {
        if (hz) window.simTime += 1000 / hz;
        await new Promise((resolve) => requestAnimationFrame(resolve));
      };
      window.sample = async (count, save = false) => {
        const readings = [];
        const patches = bank
          ? [
              [120, 195, 830, 290],
              [120, 420, 830, 580],
              [80, 40, 880, 132],
              [395, 300, 700, 346],
            ]
          : [
              [85, 316, 850, 402],
              [120, 420, 830, 580],
              [273, 314, 429, 546],
              [80, 40, 880, 132],
            ];
        if (pass) patches.push([350, 140, 610, 220]);
        // The right-hand islet fills both strips only during the first
        // second of the reference flight. Compare its slope to its foot.
        const mist = !reach && !pass && !bank && save && hz === 30;
        if (mist) patches.push([648, 193, 669, 200], [648, 214, 669, 221]);
        let last, prev;
        for (let frame = 0; frame < count; frame++) {
          await next();
          ctx.drawImage(source, 0, 0, w, h);
          if (save && record) window.frames.push(canvas.toDataURL('image/jpeg', 0.93).split(',')[1]);
          const pixels = ctx.getImageData(0, 0, w, h).data;
          const values = [];
          for (const [x0, y0, x1, y1] of patches) {
            let avg = 0,
              drift = 0,
              jump = 0,
              second = 0,
              n = 0,
              texture = 0;
            for (let y = y0; y < y1; y += 2)
              for (let x = x0; x < x1; x += 2) {
                const i = 4 * (x + w * y) + 1,
                  v = pixels[i];
                avg += v;
                texture += Math.abs(v - pixels[i + 16]);
                n++;
                if (!prev) continue;
                const delta = v - last[i];
                drift += Math.abs(delta);
                if (Math.abs(delta) > 28) jump++;
                second += Math.abs(delta - (last[i] - prev[i]));
              }
            values.push([avg / n, drift / n, (100 * jump) / n, second / n, texture / n]);
          }
          if (prev) readings.push(values);
          prev = last;
          last = pixels;
        }
        return patches.map((_, i) => {
          const rows = mist && i >= 4 ? readings.slice(0, 28) : readings;
          return readings[0][i].map(
            (_, j) => +(rows.reduce((total, r) => total + r[i][j], 0) / rows.length).toFixed(3),
          );
        });
      };
      window.warm = async (n) => {
        for (let i = 0; i < n; i++) await next();
      };
    },
    { hz, record: !!folder, bank, pass, reach },
  );
  await p.evaluate(
    (n) => window.warm(n),
    Math.round((hz || 30) * Number(process.env.START || (bank ? 55.25 : pass ? 53.75 : 1.65))),
  );
  console.log(
    bank
      ? 'rows: wet margin, sea, dry rock, cliff reflection.'
      : 'rows: middle, foreground, glint, sky.' + (pass ? ' Last row: horizon.' : hz === 30 && !reach ? ' Flight also samples islet slope and foot.' : ''),
    'columns: mean, mean delta, % jumps >28, second difference, texture',
  );
  const run = async (label, count, save = false) => {
    const started = performance.now();
    const metrics = await p.evaluate(([n, s]) => window.sample(n, s), [count, save]);
    console.log(
      label,
      JSON.stringify(metrics),
      'sampled fps',
      Math.round((1000 * count) / (performance.now() - started)),
    );
    return metrics;
  };
  // Optional close-up of the right bank. Hold the eye still to separate
  // moving water and the wet margin from flight-induced changes.
  if (bank) {
    await p.keyboard.press('f');
    await p.mouse.move(270, 290);
    await p.mouse.down();
    await p.mouse.move(493, 233, { steps: 12 });
    await p.mouse.up();
    await p.evaluate(() => window.warm(30));
  }
  const moving = await run(bank ? 'waterline' : 'flight', (hz || 30) * 4, true);
  if (!bank) await p.keyboard.press('f');
  await p.evaluate(() => window.warm(5));
  const hover = await run('hover', hz || 30);
  await p.keyboard.press('Space');
  await p.evaluate(() => window.warm(5));
  const paused = await run('paused', 10);
  if (process.env.RAIN) {
    const changes = await p.evaluate(async () => {
      const drops = window.renderScenes.map(s=>s.getObjectByName('Methane shower')).find(Boolean);
      if(!drops?.visible || drops.material.uniforms.rain.value!==1) throw Error('Rain link opened in dry weather');
      const sea=drops.parent.children.find(m=>m.material?.fragmentShader.includes('float footprintRain')).material;
      const source=document.querySelector('[data-solar-canvas] canvas');
      const canvas=document.createElement('canvas');
      canvas.width=960; canvas.height=600;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const read=async()=>{
        await window.warm(4);
        ctx.drawImage(source,0,0,960,600);
        return ctx.getImageData(0,0,960,600).data;
      };
      const held=await read();
      const changed=async()=>{
        const frame=await read();
        let sky=0,water=0;
        for(let i=1;i<frame.length;i+=4){
          if(Math.abs(frame[i]-held[i])<4)continue;
          if(i<960*120*4)sky++;
          if(i>960*350*4)water++;
        }
        return {sky,water};
      };
      // Remove only the projected drops, then only the contact ripples.
      drops.material.colorWrite=false;
      const streaks=await changed();
      drops.material.colorWrite=true;
      const shader=sea.fragmentShader;
      sea.fragmentShader=shader.replace('rain>0. && d<18.', 'false && d<18.');
      sea.needsUpdate=true;
      const ripples=await changed();
      sea.fragmentShader=shader;
      sea.needsUpdate=true;
      // Hold the waves, foreground drops and sun fixed. Isolate the
      // reflected bands first, then move just the distant shower.
      const sky=drops.parent.parent.children.find(m=>m.material?.fragmentShader?.includes('film=rainBands(film,cameraPosition,v,500.')).material;
      const skyCode=sky.fragmentShader;
      sea.fragmentShader=shader.replace('cloudRay,500.,.72+', 'cloudRay,0.,.72+');
      sea.needsUpdate=true;
      const reflected=await changed();
      sea.fragmentShader=shader;
      sea.needsUpdate=true;
      sky.fragmentShader=skyCode.replace('origin.y+seconds*vec2(.38', 'origin.y+(seconds+8.)*vec2(.38');
      sky.needsUpdate=true;
      const drifting=await changed();
      sky.fragmentShader=skyCode;
      sky.needsUpdate=true;
      return {streaks,ripples,reflected,drifting,restored:await changed()};
    });
    console.log('Rain pixels on held sea', changes);
    assert.ok(changes.streaks.sky>10 && changes.streaks.water>10);
    assert.ok(changes.ripples.water>100 && !changes.ripples.sky);
    assert.ok(changes.reflected.water>100 && !changes.reflected.sky);
    assert.ok(changes.drifting.sky>1000 && !changes.drifting.water);
    assert.deepEqual(changes.restored,{sky:0,water:0});
  }
  if (process.env.LIFT) {
    assert.ok(hz, 'Use the controlled clock for mist comparison');
    await p.evaluate(async () => {
      const source=document.querySelector('[data-solar-canvas] canvas');
      const canvas=document.createElement('canvas');
      canvas.width=960;
      canvas.height=600;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const read=async () => {
        await window.warm(2);
        ctx.drawImage(source,0,0,960,600);
        return ctx.getImageData(0,0,960,600).data;
      };
      const before=await read();
      window.difference=async ms=>{
        window.simTime+=ms;
        const next=await read();
        let delta=0, changed=0;
        for(let i=1;i<before.length;i+=4){
          const v=Math.abs(next[i]-before[i]);
          if(v>3)changed++;
          delta+=v;
        }
        return {changed,delta};
      };
    });
    await p.keyboard.press('v');
    const field=p.getByRole('textbox',{name:'Command'});
    await field.fill('Lift the mist');
    await field.press('Enter');
    await field.waitFor({state:'hidden',timeout:3000});
    const lifted=await p.evaluate(()=>window.difference(1100));
    const restored=await p.evaluate(()=>window.difference(7000));
    console.log('Low mist lifted, restored',lifted,restored);
    assert.ok(lifted.changed>10000 && restored.delta===0);
  }
  if (process.env.WIND) {
    // Hold the camera and every wave phase fixed. Change the wind alone,
    // then remove only the shelter from the upwind coast.
    const result = await p.evaluate(async () => {
      let sea;
      for (const scene of window.renderScenes) scene.traverse(({ material }) => {
        if (material?.vertexShader?.includes('float windField(')) sea = material;
      });
      const original = sea.vertexShader;
      const source = document.querySelector('[data-solar-canvas] canvas');
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 600;
      const ctx = canvas.getContext('2d', {willReadFrequently:true});
      const read = async code => {
        sea.vertexShader = code;
        sea.needsUpdate = true;
        await window.warm(3);
        ctx.drawImage(source, 0, 0, 960, 600);
        return ctx.getImageData(0, 0, 960, 600).data;
      };
      const base = await read(original);
      const count = async code => {
        const frame = await read(code);
        let changed = 0;
        for (let i=1; i<frame.length; i+=4) {
          if (Math.abs(frame[i]-base[i]) <= 3) continue;
          if (i < 120*960*4) throw Error('Wind changed the sky');
          changed++;
        }
        return changed;
      };
      return {
        gusts: await count(original.replace('windField(p,seconds)', 'windField(p,seconds+8.)')),
        shelter: await count(original.replace('.66*shelter', '0.*shelter')),
        restored: await count(original),
      };
    });
    console.log('Wind only, changed pixels', result);
    assert.equal(result.restored, 0);
    // The bank should be dominated by shelter, open water by gusts.
    const dominant = bank ? result.shelter : result.gusts;
    const minor = bank ? result.gusts : result.shelter;
    assert.ok(dominant > 1000 && dominant > 2 * minor);
  }
  for (const check of ['MIST','DRIFT','DECK']) {
    if (!process.env[check]) continue;
    // Isolate light blocked by terrain inside the haze. Disable just that
    // term on the paused GPU scene and check the restored frame as well.
    const effect = await p.evaluate(async (mode) => {
      const materials = new Map();
      for (const scene of window.renderScenes) scene.traverse(({ material }) => {
        if (material?.fragmentShader?.includes('float mistShadow('))
          materials.set(material, material.fragmentShader);
      });
      const source = document.querySelector('[data-solar-canvas] canvas');
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 600;
      const ctx = canvas.getContext('2d', {willReadFrequently:true});
      const read = async () => {
        await window.warm(3);
        ctx.drawImage(source,0,0,960,600);
        return ctx.getImageData(0,0,960,600).data;
      };
      const base = await read();
      if (mode === 'DECK') {
        // Hold the geometry and waves fixed. Moving the cloud layer alone
        // should change both the sky and the light below the horizon.
        const shift = async (enabled) => {
          for (const [material, code] of materials) {
            material.fragmentShader = enabled ? code.replace('seconds*2.4', '(seconds+240.)*2.4') : code;
            material.needsUpdate = true;
          }
          const frame = await read();
          let sky = 0, water = 0, changed = 0;
          for (let i = 1; i < base.length; i += 4) {
            const diff = Math.abs(base[i] - frame[i]);
            if (diff) changed++;
            if (diff <= 3) continue;
            if (i < 960*120*4) sky++;
            if (i > 960*360*4) water++;
          }
          return { sky, water, changed };
        };
        return { shifted: await shift(true), restored: await shift(false) };
      }
      if (mode === 'DRIFT') {
        // Freeze the camera, wave phases and terrain. Advance only the
        // drifting layer, remove it, then restore the original GPU frame.
        const compare = async edit => {
          for (const [material, code] of materials) {
            material.fragmentShader = edit(code);
            material.needsUpdate = true;
          }
          const frame = await read();
          let changed = 0, max = 0;
          for (let i = 1; i < base.length; i += 4) {
            const delta = Math.abs(base[i] - frame[i]);
            if (delta > 3) changed++;
            max = Math.max(delta, max);
          }
          return { changed, max };
        };
        const layer = /float driftingDepth[\s\S]*?\n}/;
        const after = await compare(code => code.replace(layer, body =>
          body.replaceAll('seconds','(seconds+12.)')));
        const clear = await compare(code => code.replace(layer, body =>
          body.slice(0,body.indexOf('{'))+'{return 0.;}'));
        const restored = await compare(code => code);
        return { after, clear, restored };
      }
      const shade = async enabled => {
        for (const [material, code] of materials) {
          material.fragmentShader = enabled ? code : code.replace('return vec2(exp(-depth),shade);','return vec2(exp(-depth),0.);');
          material.needsUpdate = true;
        }
        return read();
      };
      const clear = await shade(false);
      const restored = await shade(true);
      let lit = 0, dark = 0, drift = 0;
      for(let i=1;i<base.length;i+=4) {
        if(clear[i] > base[i]+3) lit++;
        if(clear[i] < base[i]-3) dark++;
        if(restored[i] !== base[i]) drift++;
      }
      return {lit,dark,drift};
    }, check);
    if (check === 'DECK') {
      console.log('Cloud deck shifted and restored', effect);
      assert.ok(effect.shifted.sky > 1000 && effect.shifted.water > 1000 && effect.restored.changed === 0);
      continue;
    }
    if (check === 'DRIFT') {
      console.log('Only the drifting layer advanced, disabled, restored', effect);
      assert.ok(effect.after.changed > 1000 && effect.clear.changed > 1000 && effect.restored.max === 0);
    } else {
      console.log('Mist shadow disabled, then restored',effect);
      assert.ok(effect.lit > 100 && effect.dark === 0 && effect.drift === 0);
    }
  }
  if (folder) {
    const n = await p.evaluate(() => window.frames.length);
    for (let i = 0; i < n; i += 10) {
      const photos = await p.evaluate((i) => window.frames.slice(i, i + 10), i);
      await Promise.all(
        photos.map((photo, j) => writeFile(folder + '/' + (i + j) + '.jpg', Buffer.from(photo, 'base64'))),
      );
    }
  }
  assert.deepEqual(errors, []);
  if (bank) {
    // Verify actual coverage from both shells. Compare at exactly the
    // same paused instant so wave highlights cannot substitute for stones.
    const coverage = await p.evaluate(async () => {
      const chips = window.renderScenes.flatMap(scene =>
        scene.children.flatMap(child => child.children)
      ).find(mesh => mesh.material?.defines?.TALUS);
      if (!chips) throw Error('missing waterline fragment mesh');
      const slabs = chips.parent.children.find(mesh => mesh !== chips && mesh.geometry?.isInstancedBufferGeometry);
      const source = document.querySelector('[data-solar-canvas] canvas');
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 600;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const read = async () => {
        await window.warm(2);
        ctx.drawImage(source, 0, 0, 960, 600);
        return ctx.getImageData(0, 150, 960, 210).data;
      };
      const original = await read();
      const differences = frame => {
        let count = 0;
        for (let i = 1; i < frame.length; i += 4)
          if (Math.abs(frame[i] - original[i]) > 4) count++;
        return count;
      };
      const changes = [];
      for (const mesh of [chips, slabs]) {
        mesh.visible = false;
        changes.push(differences(await read()));
        mesh.visible = true;
      }
      const ready = chips.material.uniforms.rockReady;
      if (!ready?.value) throw Error('missing cliff material');
      ready.value = false;
      changes.push(differences(await read()));
      ready.value = true;
      changes.push(differences(await read()));
      // Isolate the reflected stones and cliff lighting independently of
      // their visible geometry. Neither should affect the dry wall above.
      let sea;
      for (const scene of window.renderScenes) scene.traverse(({ material }) => {
        if (material?.vertexShader?.includes('float windField(')) sea = material;
      });
      const code = sea.fragmentShader;
      const compare = async shader => {
        sea.fragmentShader = shader;
        sea.needsUpdate = true;
        await window.warm(3);
        ctx.drawImage(source, 0, 0, 960, 600);
        return ctx.getImageData(0, 0, 960, 600).data;
      };
      const reference = await compare(code);
      for (const variant of [
        code.replace('coverage*influence', '0.'),
        code.replace('(.78+.22*coastalLight(q)),exposure', '(.78+.22*coastalLight(q)),0.'),
        code,
      ]) {
        const pixels = await compare(variant);
        let changed = 0;
        for (let i = 1; i < pixels.length; i += 4) {
          if (Math.abs(pixels[i] - reference[i]) < 2) continue;
          if (i < 135 * 960 * 4) throw Error('Reflection changed the dry wall');
          changed++;
        }
        changes.push(changed);
      }
      return changes;
    });
    console.log('Changed waterline pixels without chips, without slabs, without cliff material, restored', coverage.slice(0,4));
    assert.ok(coverage[0] > 20 && coverage[1] > 500 && coverage[2] > 500 && coverage[3] === 0);
    console.log('Reflected stones, slope lighting and restored',coverage.slice(4));
    assert.ok(coverage[4] > 100 && coverage[5] > 500 && coverage[6] === 0);
    assert.ok(moving[2][1] < 0.01, 'dry cliff moved during hover');
    assert.ok(moving[0][2] < 1, 'waterline is flashing');
    assert.ok(moving[2][4] > 1, 'cliff detail missing');
    assert.ok(moving[3][1] > 0.05 && moving[3][2] < 1, 'cliff reflection frozen or flashing');
    if (hz === 30) assert.ok(moving[3][4] > 0.86, 'lost reflected rock texture');
    assert.ok(moving[1][1] > 0.05, 'liquid is frozen beside the bank');
    assert.ok(
      paused.every((patch) => patch[1] < 0.01),
      'paused coast is still moving',
    );
  }
  if (pass) {
    assert.ok(moving[4][2] < 0.05, 'frequent large brightness jumps on the distant ridge');
    assert.ok(moving[4][4] > 1, 'distant ridge lost its contrast');
  }
  if (!bank && hz === 15 && !process.env.START && process.env.LOOK !== 'classic') {
    // At 15 fps the camera crosses nearly a metre per frame. Catch both
    // flashing highlights and a filter that hides them by flattening the sea.
    assert.ok(moving[2][2] < 8 && moving[2][3] < 12, 'low-rate glint is strobing');
    assert.ok(moving[0][4] > 1.55 && moving[2][4] > 1.8, 'lost wave detail in low-rate flight');
    assert.ok(hover[2][4] > 3, 'glints failed to sharpen in hover');
  }
  if (!bank && hz === 30 && !process.env.START) {
    // Keep rapid glint changes rare while preserving visible surface relief.
    assert.ok(moving[2][2] < 6 && moving[2][3] < 11, 'reflected light is strobing');
    assert.ok(moving[0][4] > 1.2, 'sea detail lost');
    // Reflected clouds can chatter across the mid-distance water even
    // when very few individual pixels cross the large-jump threshold.
    if (!reach && !pass && process.env.LOOK !== 'classic') {
      assert.ok(moving[5][0] - moving[4][0] > 14, 'lost the low mist at the foot of the islet');
      assert.ok(moving[5][2] < 0.5, 'mist flashes against the islet');
    }
    if (process.env.LOOK !== 'classic')
      assert.ok(moving[0][3] < 6.6, 'mid-distance reflections are shimmering');
  }
  assert.ok(moving[0][1] > 0 && hover[0][1] > 0 && paused[0][1] < 0.01);
} finally {
  await browser.close();
}

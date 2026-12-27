import assert from 'node:assert/strict';

// The emulated session exposes the color buffer while Three still owns
// the stereo render target. Synchronous readback is for this test only.
// Run timing separately so the probe itself cannot pollute the figures.
export async function checkKrakenStereo(page, press) {
  await press('Fly over Kraken Mare');
  await page.waitForFunction(() => !!panels().Hover);
  const read = () => page.evaluate(() => {
    const current = localStorage.getItem('ar-launch-log-app')?.split('---')[0] ?? '';
    return current.split('\n').filter(line => line.includes('Kraken Mare') && line.includes(' fps'));
  });
  await page.waitForTimeout(33000);
  const reports = await read();
  console.log('Terrain pacing', reports);
  assert.ok(reports.filter(line=>line.includes('Kraken Mare flight')).length >= 3,
    'missing sustained flight report after the opening ten seconds');
  if (process.env.SHOTS) await page.screenshot({path:'/tmp/kraken-stereo.png'});
  const frames = Number(process.env.STEREO_FRAMES || 360);
  assert.ok(Number.isInteger(frames) && frames >= 360);
  await page.evaluate(limit => {
    const previous = scene.onAfterRender;
    const stats = window.krakenCheck = { frames: 0, minima: [255,255], dark: [], first: null, last: null };
    const pixels = new Uint8Array(512 * 4);
    scene.onAfterRender = function(renderer, s, cam, ...args) {
      previous.call(this, renderer, s, cam, ...args);
      if (cam !== eye || cam.cameras?.length !== 2) return;
      const gl = renderer.getContext();
      const midpoint = cam.cameras.map(c => scene.position.clone().setFromMatrixPosition(c.matrixWorld));
      stats.last = midpoint[0].lerp(midpoint[1],.5).toArray();
      stats.first ??= stats.last;
      cam.cameras.forEach(({viewport}, i) => {
        const { x, y, z:w, w:h } = viewport;
        const width = Math.min(w, 512);
        pixels.fill(0);
        gl.readPixels(x + Math.floor((w-width)/2), y + Math.floor(h*.48), width, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        let red = 0;
        for (let k=0; k<width*4; k+=4) red += pixels[k];
        const mean = red/width;
        stats.minima[i] = Math.min(stats.minima[i], mean);
        if (mean < 10 && stats.dark.length < 10) stats.dark.push([stats.frames,i,mean]);
      });
      if (++stats.frames === limit) scene.onAfterRender = previous;
    };
  }, frames);
  await page.waitForFunction(limit=>krakenCheck.frames >= limit, frames, {timeout:60000 + frames*50});
  const stats = await page.evaluate(()=>krakenCheck);
  console.log('Rendered stereo',stats);
  assert.deepEqual(stats.dark,[]);
  assert.ok(Math.hypot(stats.last[0]-stats.first[0],stats.last[2]-stats.first[2]) > 1);
  await press('Hover');
}

// Prescribe display timestamps independently of the host browser's RAF.
// Observe the rendered stereo midpoint and the shader's actual water clock.
export async function checkFlightClock(page, press) {
  await press('Fly over Kraken Mare');
  await page.waitForFunction(() => !!panels().Hover);
  await page.waitForTimeout(4500);
  const rows = await page.evaluate(() => new Promise(resolve => {
    const previous = scene.onAfterRender;
    const original = Object.getOwnPropertyDescriptor(XRFrame.prototype, 'predictedDisplayTime');
    const water = scene.getObjectByName('Methane shower').material.uniforms.seconds;
    const samples = [];
    let predicted = performance.now();
    Object.defineProperty(XRFrame.prototype, 'predictedDisplayTime', {configurable:true, get:()=>predicted});
    scene.onAfterRender = function(renderer, s, cam, ...args) {
      previous.call(this, renderer, s, cam, ...args);
      if (cam !== eye || cam.cameras?.length !== 2) return;
      const [a,b] = cam.cameras.map(c => scene.position.clone().setFromMatrixPosition(c.matrixWorld));
      const {x,z} = a.lerp(b,.5);
      samples.push({x,z,water:water.value,predicted,now:performance.now()});
      if (samples.length === 150) {
        scene.onAfterRender = previous;
        Object.defineProperty(XRFrame.prototype, 'predictedDisplayTime', original);
        resolve(samples);
      }
      predicted += samples.length === 80 ? 17452 : 1000/72;
    };
  }));
  const steps = rows.map((row,i) => ({
    mm:1000*Math.hypot(row.x-rows[i-1]?.x,row.z-rows[i-1]?.z),
    waveMs:1000*(row.water-rows[i-1]?.water),
  }));
  const steady = steps.slice(5).filter((_,i)=>i+5!==80);
  const range = key => [Math.min(...steady.map(r=>r[key])),Math.max(...steady.map(r=>r[key]))];
  console.log('Display clock', {mm:range('mm'),waveMs:range('waveMs'),resume:steps[80]});
  if (process.env.CLOCK_TRACE) {
    const {writeFile} = await import('node:fs/promises');
    await writeFile(process.env.CLOCK_TRACE,JSON.stringify(rows));
  }
  assert.ok(steady.every(r=>r.mm>40 && r.mm<42 && Math.abs(r.waveMs-1000/72)<.01));
  assert.ok(steps[80].mm<.01 && steps[80].waveMs===0);
  await press('Hover');
}

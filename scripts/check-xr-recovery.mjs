import assert from 'node:assert/strict';

// XR_BOOT=1 XR_RECOVER=1 node scripts/check-headset.mjs http://localhost:4331
export async function checkXRRecovery(page, press) {
  const fly = 'Fly over Kraken Mare';
  const ready = label => page.waitForFunction(key =>
    window.xr?.isPresenting && eye.cameras?.length === 2 && draws > 75 && !!panels()[key], label);
  const sample = () => page.evaluate(() => {
    const u = scene.getObjectByName('Titan surface')?.children[1].material.uniforms;
    return { draws, grid: u?.gridCenter.value.toArray(), seconds: u?.seconds.value };
  });
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/xr-recovery-' + name + '.png' });
  };
  const interrupt = async () => {
    await page.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2');
      const extension = gl.getExtension('WEBGL_lose_context');
      if (!extension) throw Error('Context interruption unavailable');
      window.currentSession = xr.getSession();
      // IWER's pre-frame clear reads COLOR_CLEAR_VALUE even when null.
      // Disable just that emulator pass while the context is unavailable.
      device.frameClearEnabled = false;
      window.restoreTest = () => extension.restoreContext();
      extension.loseContext();
    });
    await page.waitForTimeout(180);
    const held = await sample();
    await page.waitForTimeout(1000);
    assert.deepEqual(await sample(), held);
    await page.evaluate(() => restoreTest());
    await page.waitForFunction(n => draws > n + 12, held.draws);
    assert.ok(await page.evaluate(() => {
      device.frameClearEnabled = true;
      return !window.launchEnded && currentSession === xr.getSession() && eye.cameras?.length === 2;
    }));
    return held;
  };

  await page.goto('/ar?scene=kraken');
  await page.getByRole('button', { name: 'In space · VR' }).click();
  await ready(fly);
  await press('Resume');
  await press(fly);
  await ready('Hover');
  await page.waitForFunction(() =>
    scene.getObjectByName('Titan surface').children[1].material.uniforms.gridCenter.value.y < -1);
  await shot('flying');
  const before = await sample();
  const held = await interrupt();
  await ready(fly);
  assert.ok(Math.abs(before.grid[1] - held.grid[1]) < .4);
  await page.waitForTimeout(700);
  const after = await sample();
  assert.deepEqual(after.grid, held.grid);
  assert.ok(after.seconds > held.seconds, 'Wave clock failed to resume');
  await shot('hover');
  await page.evaluate(() => { device.position.x += .2; });
  await page.waitForTimeout(250);
  assert.deepEqual((await sample()).grid, held.grid);
  await page.evaluate(() => { device.position.x -= .2; });
  await press(fly);
  await ready('Hover');
  await page.waitForFunction(z =>
    scene.getObjectByName('Titan surface').children[1].material.uniforms.gridCenter.value.y < z - 1,
    held.grid[1]);
  console.log('VR flight, interruption, hover, deliberate restart', before, held, after, await sample());
  await shot('resumed');
  await press('Leave');
  await page.waitForFunction(() => !xr.isPresenting);

  await page.goto('/ar?launch=app&link=' + encodeURIComponent('/planets/saturn/moons/titan'));
  await ready('Cassini infrared');
  await page.waitForTimeout(2600);
  await interrupt();
  await ready('Cassini infrared');
  await press('Cassini infrared');
  await page.waitForFunction(() => scene.getObjectByName('Titan haze').material.uniforms.infrared.value === 1);
  await shot('room');
  const log = await page.evaluate(() => localStorage.getItem('ar-launch-log-app').split('---')[0]);
  assert.match(log, /Graphics context lost[\s\S]*Graphics context restored/);
  assert.equal(await page.evaluate(() => starts.length), 1);
  await press('Leave');
  await page.waitForFunction(() => !xr.isPresenting && shellExits === 1);
  console.log('Installed AR resumed in the same session, infrared and Leave passed');
}

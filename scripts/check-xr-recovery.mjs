import assert from 'node:assert/strict';
import { checkTitanFlight } from './check-titan-visibility.mjs';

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
    if (held.grid) await checkTitanFlight(page, { restore: true });
    else await page.evaluate(() => restoreTest());
    await page.waitForFunction(n => draws > n + 12, held.draws);
    assert.ok(await page.evaluate(() => {
      device.frameClearEnabled = true;
      return !window.launchEnded && currentSession === xr.getSession() && eye.cameras?.length === 2;
    }));
    return held;
  };

  const visitMenu = () => page.evaluate(() => {
    const session = xr.getSession();
    Object.defineProperty(session, 'visibilityState', { value: 'visible-blurred', configurable: true });
    session.dispatchEvent(new Event('visibilitychange'));
    delete session.visibilityState;
    session.dispatchEvent(new Event('visibilitychange'));
  });
  await page.goto('/ar?launch=app');
  await page.waitForFunction(() => window.xr?.isPresenting && draws > 120 && scene.getObjectByName('target-saturn'));
  // A menu may return focus before selectend. Only a new gesture may fly.
  const hand = !!process.env.HAND;
  if (hand) {
    await page.evaluate(() => {
      device.primaryInputMode = 'hand';
      device.hands.right.poseId = 'point';
    });
    await page.waitForFunction(() => Array.from(xr.getSession().inputSources).some(s => s.hand));
  }
  const squeeze = async value => {
    const before = await page.evaluate(([hand, v]) => {
      if (hand) device.hands.right.updatePinchValue(v);
      else trigger(v);
      return draws;
    }, [hand, value]);
    await page.waitForFunction(n => !xr.isPresenting || draws >= n + 5, before);
  };
  const point = async () => {
    await page.evaluate(h => aimAt('saturn', 0, h), hand);
    await page.waitForFunction(() => !!panels().Saturn);
    await squeeze(1);
  };
  const scale = () => page.evaluate(() => eye.parent.scale.x);
  const initial = await scale();
  await point();
  await shot('held');
  await visitMenu();
  await page.waitForTimeout(100);
  await squeeze(0);
  await page.waitForTimeout(2800);
  await shot('released');
  console.log('Scale after interrupted selection', hand ? 'hand' : 'controller', initial, await scale());
  assert.equal(await scale(), initial);
  assert.equal(await page.evaluate(() => !!panels()['Fly home']), false);
  await point();
  await squeeze(0);
  await ready('Fly home');
  await page.waitForFunction(() =>
    Math.abs(scene.getObjectByName('target-saturn').scale.x / eye.parent.scale.x - .35) < .004);
  await page.waitForTimeout(300);
  await shot('fresh');
  await page.waitForFunction(hand => {
    aimAt('Leave', 0, hand);
    return panels().Leave.scale.z > 1;
  }, hand);
  await squeeze(1);
  await squeeze(0);
  await page.waitForFunction(() => !xr.isPresenting);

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
  await visitMenu();
  await ready(fly);
  const hover = await sample();
  await page.waitForTimeout(500);
  assert.deepEqual((await sample()).grid, hover.grid);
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

import assert from 'node:assert/strict';

// The XR renderer uses the main scene. Desktop renders into an orthographic portal.
export async function checkPortraitGuide(page, say, wait, platform) {
  const read = () =>
    page.evaluate(() => {
      const stage = window.scenes?.findLast((s) => s.getObjectByName('Tide clock europa')) ?? window.scene;
      return ['io', 'europa', 'ganymede'].map((id) => {
        const { angle, completed, highlight } = stage.getObjectByName('Tide clock ' + id).material.uniforms;
        return [angle.value, completed.value, highlight.value];
      });
    });
  const sizes = () => page.evaluate(() => {
    const stage = window.scenes?.findLast(s => s.getObjectByName('Tide portrait io')) ?? window.scene;
    return ['io','europa','ganymede'].map(id => {
      const mesh = stage.getObjectByName('Tide portrait ' + id);
      return [mesh.parent.scale.x, ...mesh.scale.toArray()];
    });
  });
  const start = await read();
  const original = await sizes();
  await say('Are these moons really the same size?');
  await wait('Ganymede is largest');
  assert.deepEqual(await sizes(), original);
  await say('Show me their real sizes');
  await wait('Showing relative sizes');
  await page.waitForTimeout(950);
  const scaled = await sizes();
  for (const [i, [radius, x, y, z]] of scaled.entries()) {
    assert.ok(Math.abs(radius / scaled[2][0] - [1821.49,1560.80,2631.20][i] / 2631.20) < 1e-6);
    assert.deepEqual([x,y,z], [1,1,1]);
  }
  assert.deepEqual(await read(), start);
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/size-' + platform + '.jpg', quality: 95 });
  await page.waitForTimeout(9400);
  assert.deepEqual(await sizes(), original);
  assert.deepEqual(await read(), start);
  console.log(platform, 'mean radii, paused phase and automatic return passed');
  assert.deepEqual(
    start.map((row) => row[1]),
    [2, 1, 0],
  );
  for (const [phrase, answer, index] of [
    ['Which one is Europa?', 'Europa. The blue track', 1],
    ['Which one has gone around twice?', 'Io. The gold track', 0],
    ['Which moon goes around slowest?', 'Ganymede. The violet track', 2],
  ]) {
    await say(phrase);
    await wait(answer);
    await page.waitForTimeout(420);
    const sample = await read();
    assert.deepEqual(
      sample.map((row) => row[2]),
      [0, 1, 2].map((i) => Number(i === index)),
    );
    assert.deepEqual(
      sample.map((row) => row.slice(0, 2)),
      start.map((row) => row.slice(0, 2)),
    );
    if (index === 1 && process.env.SHOTS)
      await page.screenshot({ path: '/tmp/stella-' + platform + '.jpg', quality: 95 });
  }
  console.log(platform, 'Stella indicated each portrait and preserved the paused lap');
}

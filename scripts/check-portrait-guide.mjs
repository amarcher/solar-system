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
  const start = await read();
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

import assert from 'node:assert/strict';

export async function checkHeadsetChapters(p, pick, room, dance) {
  const gaze = async angle => {
    await p.evaluate(a => device.quaternion.set(-Math.sin(a),0,0,Math.cos(a)),angle);
    await p.waitForTimeout(500);
  };
  const notes = async () => {
    await gaze(.28);
    if (await p.evaluate(() => !panels()['Journey notes'] && !!panels()['More controls']))
      await pick('More controls');
    await pick('Journey notes');
    await gaze(.11);
    const bounds = await p.evaluate(() => {
      const stops = Object.entries(panels()).filter(([name]) => name.startsWith('Stop '));
      return eye.cameras.map(cam => stops.map(([,mesh]) =>
        mesh.getWorldPosition(scene.position.clone()).project(cam).toArray()));
    });
    assert.equal(bounds.length,2);
    for (const positions of bounds) {
      assert.equal(positions.length,dance ? 7 : 5);
      assert.ok(positions.every(([x,y],i) => Math.abs(x)<.85 && Math.abs(y)<.85 &&
        (!i || x>positions[i-1][0])),JSON.stringify(positions));
    }
  };
  const arrived = mesh => p.waitForFunction(name =>
    !!scene.getObjectByName(name) && !!panels()['Journey notes'] && !panels()['Close journey notes'],mesh);
  const first = dance ? 'Stop 1 · Jupiter’s orbital rhythm' : 'Stop 1 · Enceladus’s geysers';
  const start = dance ? 'resonance-plane-io' : 'Enceladus south pole';
  await notes();
  await pick(first);
  await arrived(start);
  await notes();
  if (!dance) {
    await pick('Stop 3 · Kraken Mare on Titan');
    if (room) {
      await p.waitForFunction(() => !!panels()['Enter space · Kraken Mare on Titan']);
      assert.ok(await p.evaluate(() => !scene.getObjectByName('Titan surface') && !panels()['Back to my room']));
      await pick('Back to journey notes');
      await pick('Stop 3 · Kraken Mare on Titan');
      await pick('Enter space · Kraken Mare on Titan');
    }
    await arrived('Titan surface');
    await notes();
  }
  await pick(dance ? 'Stop 7 · Europa’s ocean' : 'Stop 5 · Europa’s ocean');
  await arrived('Beneath the ice of Europa');
  await notes();
  await pick(first);
  await arrived(start);
}

import assert from 'node:assert/strict';

// Start on the external model, held just inside Jupiter's limb.
export async function checkTransitSite(p, { room, say, select, context, at, stopped, alignment }) {
  await say('Watch from Europa');
  if (room) {
    await context('Choose Go to space');
    assert.ok(!(await p.evaluate(() => !!scene.getObjectByName('surface-tiles-europa'))));
    await say('Show controls');
    await p.waitForFunction(() => panels()['Go to space'] || panels()['More controls']);
    if (!(await p.evaluate(() => panels()['Go to space']))) await select('More controls');
    await select('Go to space');
    await context('Go to space active');
    await say('Show controls');
    if (!(await p.evaluate(() => panels()['Watch from Europa']))) await select('More controls');
    await select('Watch from Europa');
  }
  await context('[VR · Io transit]');
  await p.waitForFunction(
    () => scene.getObjectByName('surface-tiles-europa')?.children.length && eye.parent.scale.x < 0.001,
  );
  await p.waitForTimeout(900);
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/io-ice-' + room + '.png' });
  const measure = () =>
    p.evaluate(() => {
      const cone = scene.getObjectByName('Europa sightline');
      const tip = cone.localToWorld(scene.position.clone().set(0, 0.5, 0));
      const eyes = eye.cameras.map((c) => scene.position.clone().setFromMatrixPosition(c.matrixWorld));
      const center = eyes[0].clone().lerp(eyes[1], 0.5);
      const disks = {};
      scene.traverseVisible((m) => {
        const id = m.userData.destination?.id;
        if (m.geometry?.type !== 'SphereGeometry' || !['io', 'jupiter'].includes(id)) return;
        disks[id] = {
          mesh: m,
          pos: m.getWorldPosition(tip.clone()),
          r: m.geometry.parameters.radius * m.getWorldScale(tip.clone()).x,
        };
      });
      const gaps = eyes.map((e) => {
        const a = disks.io.pos.clone().sub(e),
          b = disks.jupiter.pos.clone().sub(e);
        return a.angleTo(b) + Math.asin(disks.io.r / a.length()) - Math.asin(disks.jupiter.r / b.length());
      });
      return {
        offset: center.distanceTo(tip) / eye.parent.scale.x,
        gaps,
        visible: cone.parent.visible,
        io: disks.io.pos.toArray(),
        blocker: ioSource(disks.jupiter.mesh),
      };
    });
  const first = await measure();
  console.log('On ice', first);
  assert.ok(first.gaps.every((n) => Math.abs(n - alignment.gap) < 0.0001));

  assert.ok(first.offset < 0.01 && !first.visible && first.gaps.every((n) => n < 0));
  const ice = await p.evaluate(
    () =>
      new Promise((resolve) => {
        const after = scene.onAfterRender;
        scene.onAfterRender = function (renderer, ...args) {
          scene.onAfterRender = after;
          after.call(this, renderer, ...args);
          const gl = renderer.getContext();
          resolve(
            eye.cameras.map(({ viewport: { x, y, z: w, w: h } }) => {
              // The ice at the foot of the frame must have relief. A
              // mounted tile group can still be culled in the shared frustum.
              const pixels = new Uint8Array(128 * 96 * 4);
              gl.readPixels(
                x + Math.floor(w * 0.16),
                y + Math.floor(h * 0.12),
                128,
                96,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                pixels,
              );
              let contrast = 0;
              for (let i = 1; i < pixels.length - 16; i += 4)
                contrast += Math.abs(pixels[i] - pixels[i + 16]);
              return contrast / (128 * 96);
            }),
          );
        };
      }),
  );
  console.log('Stereo ice contrast', ice);
  assert.ok(ice.every((n) => n > 1));
  await say('Why are there two shadows?');
  await context('A shadow follows the sunlight');
  const reply = await p.evaluate(() => messages.at(-1));
  assert.match(reply, /Io’s shadow falls on Jupiter’s observer-facing hemisphere/);
  assert.match(reply, /Europa’s shadow (?:falls|misses)/);
  await p.evaluate(() => device.quaternion.set(-0.28, 0, 0, Math.sqrt(1 - 0.28 * 0.28)));
  await p.waitForTimeout(700);
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/io-ground-' + room + '.png' });
  await p.evaluate(() => device.quaternion.set(0, 0, 0, 1));
  await say('Back to the model');
  await p.waitForFunction(
    () => !!scene.getObjectByName('target-io') && !scene.getObjectByName('surface-tiles-europa'),
  );
  await p.waitForTimeout(450);
  assert.deepEqual(await at(), stopped);
  await say('Resume');
  await p.waitForTimeout(700);
  assert.notDeepEqual(await at(), stopped);
  await say('Watch the transit from Europa');
  await p.waitForFunction(
    () => scene.getObjectByName('surface-tiles-europa')?.children.length && eye.parent.scale.x < 0.001,
  );
  const a = await measure();
  await p.waitForTimeout(1000);
  const b = await measure();
  console.log('Moving Io', a.io, b.io, b.blocker);
  assert.notDeepEqual(a.io, b.io);
  assert.ok(b.io.every((v, i) => Math.abs(v - b.blocker[i]) < 1e-5));
  await say('Show me both shadows');
  await context('Wait until Io clears Jupiter');
  await p.waitForFunction(()=>messages.some(m=>m.includes('Paused.') && m.includes('Io has cleared Jupiter')));
  const pair = await measure();
  await p.waitForTimeout(600);
  assert.deepEqual((await measure()).io, pair.io);
  assert.notDeepEqual(pair.io, first.io);
  assert.ok(pair.gaps.every((gap) => gap > 0));
  console.log('Held after Io cleared Jupiter', pair.gaps);
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/io-pair-' + room + '.png' });
  if (room) {
    await say('Show controls');
    const exit = 'Back to my room';
    await p.waitForFunction((n) => !!panels()[n] || !!panels()['More controls'], exit);
    if (!(await p.evaluate((n) => !!panels()[n], exit))) await select('More controls');
    await select(exit);
  } else await say('Trace both shadows');
  await p.waitForFunction(
    () => !!scene.getObjectByName('target-io') && !scene.getObjectByName('surface-tiles-europa'),
  );
  assert.notDeepEqual(await at(), stopped);
  await p.waitForTimeout(800);
  const paths = await p.evaluate(() => {
    const sun = scene.getObjectByName('Transit sunlight').position;
    const bodies = {};
    scene.traverseVisible((m) => {
      const id = m.userData.destination?.id;
      if (m.geometry?.type !== 'SphereGeometry' || !['io', 'europa', 'jupiter'].includes(id)) return;
      bodies[id] = { pos: m.getWorldPosition(sun.clone()), radius: m.geometry.parameters.radius * m.getWorldScale(sun.clone()).x };
    });
    return ['Io', 'Europa'].map((name) => {
      const path = scene.getObjectByName(name + ' shadow path');
      const start = path.localToWorld(sun.clone().set(0, .5, 0));
      const end = path.localToWorld(sun.clone().set(0, -.5, 0));
      const moon = bodies[name.toLowerCase()];
      return {
        visible: path.visible && path.parent.visible,
        facing: eye.cameras.map((c) => end.clone().sub(bodies.jupiter.pos).normalize()
          .dot(sun.clone().setFromMatrixPosition(c.matrixWorld).sub(end).normalize())),
        origin: start.distanceTo(moon.pos),
        surface: Math.abs(end.distanceTo(bodies.jupiter.pos) - bodies.jupiter.radius),
        direction: start.sub(end).normalize().distanceTo(sun),
        size: Math.abs(path.scale.x - moon.radius),
      };
    });
  });
  console.log('Two shadow paths', paths);
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/io-trace-' + room + '.png' });
  for (const path of paths)
    assert.ok(path.visible && path.facing.every((v) => v > 0) && Math.max(path.origin, path.surface, path.direction, path.size) < 1e-5);

  if (!room) await pickShadows(p, say, context, at);
}

async function pickShadows(p, say, context, at) {
  const held = await at();
  for (const [name, moving] of [
    ['Io', false],
    ['Europa', false],
    ['Europa', true],
  ]) {
    const hand = name === 'Europa';
    await say('Watch from Europa');
    await p.waitForFunction(
      () => scene.getObjectByName('surface-tiles-europa')?.children.length && eye.parent.scale.x < 0.001,
    );
    if (hand && !moving) {
      await p.evaluate(() => {
        device.primaryInputMode = 'hand';
        device.hands.right.poseId = 'point';
      });
      await p.waitForFunction(() => Array.from(xr.getSession().inputSources).some((s) => s.hand));
    }
    const aim = (y) =>
      p.evaluate(([n, h, y]) => aimAt(n + ' shadow path', 0, h, 0.22, [0, y, 0]), [name, hand, y]);
    const press = (v) =>
      p.evaluate(([h, v]) => (h ? device.hands.right.updatePinchValue(v) : trigger(v)), [hand, v]);
    await aim(-0.5);
    const marker = name.toLowerCase() + ' shadow aim';
    await p.waitForFunction((n) => scene.getObjectByName(n)?.visible, marker);
    if (!hand) {
      await aim(0.5); // Io itself occludes the cloud deck
      await p.waitForFunction((n) => !scene.getObjectByName(n)?.visible, marker);
      await press(1);
      await p.waitForTimeout(180);
      await press(0);
      await p.waitForTimeout(300);
      assert.ok(await p.evaluate(() => !!scene.getObjectByName('surface-tiles-europa')));
      await aim(-0.5);
      await p.waitForFunction((n) => scene.getObjectByName(n)?.visible, marker);
    }
    if (moving) {
      await say('Resume');
      await context('Playing.');
      await aim(-0.5);
      await p.waitForFunction((n) => scene.getObjectByName(n)?.visible, marker);
    }
    await press(1);
    await p.waitForTimeout(180);
    await press(0);
    await p.waitForFunction(
      () => !!scene.getObjectByName('target-io') && !scene.getObjectByName('surface-tiles-europa'),
    );
    await context('Selected shadow: ' + name);
    await p.waitForTimeout(450);
    if (moving) {
      const position = await at();
      assert.notDeepEqual(position, held);
      await p.waitForTimeout(300);
      assert.notDeepEqual(await at(), position);
    } else assert.deepEqual(await at(), held);
    const fades = await p.evaluate(() =>
      ['Io', 'Europa'].map((n) => scene.getObjectByName(n + ' shadow path').material.uniforms.fade.value),
    );
    console.log(name, moving, hand ? 'pinch' : 'trigger', fades);
    assert.ok(fades[+hand] > fades[+!hand]);
  }
}

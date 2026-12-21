import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const origin = new URL(process.env.BASE_URL || 'http://localhost:4318').origin;
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1100, height: 670 },
      hasTouch: touch,
      isMobile: touch,
    });
    const errors = [];
    p.on('pageerror', (error) => errors.push(error.message));
    p.setDefaultTimeout(8000);
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
    );
    await p.addInitScript(() => {
      window.clock = 0;
      performance.now = () => clock;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          if (!eye.isPerspectiveCamera) return;
          const positions = {};
          const arcs = {};
          window.split = false;
          scene.traverseVisible((m) => {
            if (m.name === 'Split alignment' && m.material.uniforms.strength.value > .99)
              window.split = m.material.uniforms.repeats.value;
            if (m.name.endsWith(' equal-time arc')) {
              const path = m.geometry.attributes.position;
              const start = m.position.clone().fromBufferAttribute(path, 0);
              const end = m.position.clone().fromBufferAttribute(path, path.count / 2 - 1);
              arcs[m.parent.userData.satelliteId] = {start, end};
            }
            const id = m.userData.destination?.id;
            if (!m.isMesh || !['io', 'europa', 'ganymede'].includes(id)) return;
            positions[id] = m.parent.position.clone();
            if (id === 'ganymede') {
              const up = positions[id].clone().set(0,1,0);
              window.dragPath = Array.from({length: 13}, (_,i) => {
                const local = positions[id].clone().applyAxisAngle(up, i * Math.PI / 48);
                const v = m.parent.parent.localToWorld(local).project(eye);
                return { x: (1 + v.x) * innerWidth / 2, y: (1 - v.y) * innerHeight / 2 };
              });
            }
          });
          if (positions.io && positions.europa && positions.ganymede) {
            window.arcs = Object.fromEntries(Object.entries(arcs).map(([id, {start,end}]) => [id, {
              error: end.distanceTo(positions[id]),
              angle: start.angleTo(end),
              start: start.toArray(),
              moon: positions[id].toArray(),
            }]));
            window.angles = [
              positions.io.angleTo(positions.europa),
              positions.europa.angleTo(positions.ganymede),
              positions.io.clone().normalize().x,
            ];
          }
        };
      });
    });
    await p.goto(origin + '/?scene=resonance');
    await p.waitForFunction(() => window.angles);
    const step = (seconds) =>
      p.evaluate(async (seconds) => {
        for (let i = 0; i < seconds * 20; i++) {
          window.clock += 50;
          await new Promise((r) => requestAnimationFrame(r));
        }
        return window.angles;
      }, seconds);
    await step(2);
    const read = () => p.evaluate(() => window.arcs);
    const press = async (name) => {
      if (touch) {
        await p.touchscreen.tap(34, 230);
        const button = p.getByRole('button', { name, exact: true });
        await button.tap();
      } else
        await p.keyboard.press(
          name === 'Next alignment' ? 'n' : name === 'Replay alignment' ? 'Shift+n' : 'Space',
        );
    };
    if (touch) await p.touchscreen.tap(34,230);
    else await p.mouse.click(34,230);
    for (const name of ['More','Io and Europa on opposite sides']) {
      const control = p.getByRole('button',{name,exact:true});
      if (touch) await control.tap();
      else await control.click();
    }
    const opposite=await step(7);
    assert.ok(opposite.slice(0,2).every(angle=>Math.abs(angle-Math.PI)<1e-6));
    assert.deepEqual(await step(.5),opposite);
    assert.equal(await p.evaluate(() => window.split), 27);
    for (const [action, index] of [
      ['Next alignment', 0],
      ['Replay alignment', 0],
      ['Next alignment', 1],
    ]) {
      await press(action);
      const halfway = await step(2);
      const end = await step(5);
      console.log(touch, action, halfway, end);
      assert.ok(halfway[index] > 0.01 && end[index] < 1e-6 && end[1 - index] > 1);
      assert.deepEqual(await step(0.5), end);
      assert.equal(await p.evaluate(() => window.split), index === 1 ? 8 : false);
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/aligned-' + touch + '-' + index + '.jpg', quality: 95 });
    }
    await p.keyboard.press('o');
    const circular = await step(0.3);
    assert.ok(circular[1] < 1e-6, 'circular comparison shifted the held alignment');
    const arcs = await read();
    for (const [id, fraction] of Object.entries({io: .5, europa: .25, ganymede: .125})) {
      assert.ok(Math.abs(arcs[id].angle / (2 * Math.PI) - fraction) < 1e-6);
      assert.ok(arcs[id].error < 1e-6);
    }
    assert.deepEqual(await step(.4).then(read), arcs, 'arcs moved during hold');
    // Pull Ganymede an eighth of a circle across the angle seam. The
    // held alignment should become a pause with all three moons displaced.
    const path = await p.evaluate(() => window.dragPath);
    const session = await p.context().newCDPSession(p);
    async function drag(points, check) {
      const finger = (type, point) => session.send('Input.dispatchTouchEvent', {
        type, touchPoints: point ? [{...point, id: 1}] : [],
      });
      if (touch) await finger('touchStart', points[0]);
      else {
        await p.mouse.move(points[0].x, points[0].y);
        await p.mouse.down();
      }
      for (const point of points.slice(1)) {
        if (touch) await finger('touchMove', point);
        else await p.mouse.move(point.x, point.y);
        await step(.05);
      }
      if (check) await check(await read());
      if (touch) await finger('touchEnd');
      else await p.mouse.up();
      return step(.25).then(read);
    }
    const moved = await drag(path);
    for (const [id, turns] of Object.entries({io:4, europa:2, ganymede:1})) {
      const bearing = ([x,,z]) => Math.atan2(-z,x);
      const diff = bearing(moved[id].moon) - bearing(arcs[id].moon) - turns * Math.PI / 4;
      console.log(touch, id, 'drag error (rad)', Math.atan2(Math.sin(diff), Math.cos(diff)));
      assert.ok(Math.cos(diff) > .998);
      assert.ok(moved[id].error < 1e-6);
    }
    assert.deepEqual(await step(.4).then(read), moved, 'drag released a held clock');
    const back = await drag(path.reverse());
    assert.ok(Math.hypot(...back.io.moon.map((v,i) => v - arcs.io.moon[i])) < .06);
    await p.keyboard.press('o');
    await press('Resume');
    assert.ok((await step(1))[1] > 0.05);
    const initial = await read();
    await step(4);
    const later = await read();
    for (const id of ['io', 'europa', 'ganymede']) {
      assert.ok(later[id].error < 1e-6, id + ' arc missed the moon');
      assert.ok(Math.hypot(...later[id].start.map((x,i) => x - initial[id].moon[i])) < 1e-5,
        id + ' arc missed its earlier position');
    }
    const live = await drag(await p.evaluate(() => window.dragPath), async (held) => {
      const bearing = ([x,,z]) => Math.atan2(-z,x);
      const angle = bearing(held.ganymede.moon) - bearing(later.ganymede.moon);
      console.log(touch, 'oval movement in degrees', angle * 180 / Math.PI);
      assert.ok(Math.cos(angle - Math.PI/4) > .999999);
      assert.deepEqual(await step(.3).then(read), held, 'clock ran under the pointer');
    });
    const resumed = await step(.4).then(read);
    assert.notDeepEqual(resumed.io.moon, live.io.moon, 'live orbit stayed frozen after release');
    await p.keyboard.press('c');
    await step(.25);
    assert.deepEqual(await read(), {}, 'cinema retained the teaching arcs');
    // A shared, counted conjunction must survive a trip to opposition.
    await p.goto(origin + '/?scene=resonance&pull=io-europa&lap=8&viewpoint=1,0,0,1,1,8,0,1,0');
    await p.waitForFunction(() => window.angles && arcs.ganymede);
    await step(2);
    const original = await read();
    const choose = async name => {
      if (touch) await p.touchscreen.tap(34,230);
      else await p.mouse.click(34,230);
      const button = p.getByRole('button', { name, exact: true });
      if (touch) await button.tap();
      else await button.click();
    };
    await choose('Show weakest pull');
    const across = await step(6);
    assert.ok(Math.abs(across[0] - Math.PI) < 1e-6);
    await choose('Return to this alignment');
    await step(6);
    assert.deepEqual(await read(), original);
    console.log(touch, 'Returned all three moons to the shared conjunction');
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}

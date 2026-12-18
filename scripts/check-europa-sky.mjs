import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = new URL(process.argv[2] ?? 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  for (const [site, touch] of [
    ['io', false],
    ['ganymede', true],
    ['callisto', false],
    ['europa', false],
    ['europa', true],
  ]) {
    const p = await browser.newPage({
      baseURL: base.href,
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      hasTouch: touch,
      isMobile: touch,
    });
    const errors = [];
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|three\./i.test(m.text())) errors.push(m.text().slice(0, 450));
    });
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(7000);
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
    );
    await p.addInitScript((site) => {
      window.ms = 0;
      performance.now = () => ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (!s.isScene) return;
        s.onBeforeRender = (_, scene, eye) => {
          if (!eye.isPerspectiveCamera) return;
          const disks = {};
          scene.traverseVisible((m) => {
            const id = m.userData.destination?.id;
            if (
              !['europa', 'io', 'callisto', 'ganymede', 'jupiter'].includes(id) ||
              m.geometry?.type !== 'SphereGeometry'
            )
              return;
            const ray = m.getWorldPosition(eye.position.clone()).sub(eye.position);
            disks[id] = {
              ray,
              size: Math.asin((m.geometry.parameters.radius * m.getWorldScale(ray.clone()).x) / ray.length()),
              angle: ray.angleTo(eye.getWorldDirection(ray.clone())),
            };
          });
          if (!disks[site] || !disks.jupiter) return;
          const up = disks[site].ray.clone().negate();
          const j = disks.jupiter;
          window.sky = {};
          for (const [id, d] of Object.entries(disks)) {
            const elevation = Math.PI / 2 - up.angleTo(d.ray);
            const hidden = d.ray.length() > j.ray.length() && d.ray.angleTo(j.ray) + d.size <= j.size;
            sky[id] = { size: d.size, angle: d.angle, elevation, hidden, below: elevation < -d.size };
          }
        };
      });
    }, site);
    await p.goto(
      site !== 'europa'
        ? '/planets/jupiter?pilot=1&moon=' + site + '&land=1'
        : touch
          ? '/?scene=io-transit'
          : '/?scene=europa',
    );
    await p.waitForLoadState('networkidle');
    const step = (n) =>
      p.evaluate(async (n) => {
        for (let i = 0; i < n; i++) {
          window.ms += 40;
          await new Promise(requestAnimationFrame);
        }
        return window.sky;
      }, n);
    const field = p.getByRole('textbox', { name: 'Command' });
    const ask = async (text) => {
      if (!(await field.isVisible())) await p.keyboard.press('v');
      await field.fill(text);
      if (touch) await p.getByRole('button', { name: 'Run command' }).tap();
      else await field.press('Enter');
      return (await field.isVisible()) ? p.locator('.pilot-panel [role=status]').innerText() : '';
    };
    const start = await step(125);
    const overview = await ask('Which moons are above the horizon?');
    console.log(touch, overview);
    if (site !== 'europa') {
      const names = { io: 'Io', ganymede: 'Ganymede', callisto: 'Callisto', europa: 'Europa' };
      assert.ok(overview.includes(names[site]));
      assert.equal(await ask('Where is ' + names[site] + '?'), 'You are on ' + names[site] + '.');
      for (const id of Object.keys(names)) {
        if (id === site) continue;
        const msg = await ask('Where is ' + names[id] + '?');
        console.log(msg);
        if (!msg.includes('crossing'))
          assert.ok(msg.includes(Math.round((Math.abs(start[id].elevation) * 180) / Math.PI) + '° '));
      }
      await p.keyboard.press('Escape');
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/newsky' + site + '.jpg', quality: 95 });
      assert.equal(await ask('Look back at Jupiter'), '');
      assert.ok((await step(30)).jupiter.angle < 0.01);
      assert.equal(await ask('Start flying'), '');
      await step(86);
      if (process.env.SHOTS) await p.screenshot({ path: '/tmp/newfly' + site + '.jpg', quality: 95 });
      assert.equal(await ask('Hover'), '');
      assert.deepEqual(errors, []);
      await p.close();
      continue;
    }
    assert.ok(overview.includes('Ganymede'));
    for (const id of ['Io', 'Callisto', 'Ganymede']) {
      const d = start[id.toLowerCase()];
      const answer = await ask('Where is ' + id + '?');
      console.log(answer);
      if (!d) throw Error(id + ' missing');
      if (!answer.includes('crossing'))
        assert.ok(answer.includes(Math.round((Math.abs(d.elevation) * 180) / Math.PI) + '° '), answer);
      if (d.hidden) assert.match(answer, /hidden behind Jupiter/);
      if (d.below) assert.match(answer, /below/);
    }
    assert.match(await ask('Look at Callisto'), /below/);
    if (!touch) assert.match(await ask('Look at Io'), /hidden behind Jupiter/);
    const name = touch ? 'Io' : 'Ganymede';
    const id = name.toLowerCase();
    assert.ok(start[id].angle > 0.2);
    assert.equal(await ask('Look at ' + name), '');
    const after = await step(27);
    console.log(name, 'camera angle', start[id].angle, after[id].angle);
    assert.ok(after[id].angle < 0.01);
    assert.equal(new URL(p.url()).searchParams.get('scene'), touch ? 'io-transit' : 'europa');
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/europaturn' + touch + '.jpg', quality: 96 });
    assert.ok(after[id].angle < after[id].size);
    const identification = await ask('What am I looking at?');
    console.log(identification);
    assert.ok(identification.includes(name + ' was in your line of sight'));
    await p.keyboard.press('Escape');
    const later = await step(35);
    console.log('Released angle', later[id].angle);
    assert.ok(later[id].angle > 0.015, 'tracking lock or stopped clock');
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}

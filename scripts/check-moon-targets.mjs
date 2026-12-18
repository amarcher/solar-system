import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.argv[2] ?? 'http://localhost:4318/';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [true, false]) {
    const page = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1100, height: 720 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: 'reduce',
    });
    // Reproduce the same conjunctions across runs.
    await page.clock.setFixedTime(new Date('2026-12-17T02:28:00Z'));
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
        if (!scene.isScene) return;
        scene.onBeforeRender = (_gl, root, eye) => {
          if (!root.getObjectByName('planet-axis-saturn')) return;
          window.trace = (id) => {
            const stroke = root.getObjectByName('moon-track-' + id);
            if (!stroke?.visible) return [];
            const line = stroke.parent.children.find(c => c.isLineLoop);
            const attr = line.geometry.attributes.position;
            const paired = stroke.geometry.attributes.position;
            const points = [];
            for (let i = 0; i < attr.count; i++) {
              const v = eye.position.clone().fromBufferAttribute(attr, i);
              for (const j of [2*i, 2*i+1])
                if (!v.equals(eye.position.clone().fromBufferAttribute(paired, j)))
                  throw Error('Highlight diverged from ' + id);
              v.applyMatrix4(line.matrixWorld).project(eye);
              points.push([Math.floor((v.x+1)*innerWidth/2),Math.floor((1-v.y)*innerHeight/2)]);
            }
            return points;
          };
          window.chart = (id) => {
            const axis = root.getObjectByName('planet-axis-' + id);
            const center = axis.getWorldPosition(eye.position.clone());
            const pole = center.clone().set(0, 1, 0).transformDirection(axis.matrixWorld);
            const angle =
              (Math.asin(Math.abs(pole.dot(eye.position.clone().sub(center).normalize()))) * 180) / Math.PI;
            const bodies = {};
            const tracks = [];
            root.traverseVisible((o) => {
              if (!o.userData.satelliteId || o.getWorldPosition(center.clone()).distanceTo(center) > 0.01)
                return;
              const path = o.children.find((c) => c.isLineLoop && c.visible);
              if (path) {
                const vertices = path.geometry.attributes.position;
                for (let i = 0; i < vertices.count; i++) {
                  const v = center
                    .clone()
                    .fromBufferAttribute(vertices, i)
                    .applyMatrix4(path.matrixWorld)
                    .project(eye);
                  tracks.push(((v.x + 1) * innerWidth) / 2);
                }
              }
              const moon = o.children.find((c) => c.isGroup);
              const pad = moon.children.find((c) => c.userData.planetHitArea);
              if (!pad) return;
              const p = moon.getWorldPosition(center.clone()).project(eye);
              bodies[o.userData.satelliteId] = {
                x: ((p.x + 1) * innerWidth) / 2,
                y: ((1 - p.y) * innerHeight) / 2,
              };
            });
            const labels = Array.from(document.querySelectorAll('.scene-label--moon'), (el) =>
              el.getBoundingClientRect(),
            )
              .filter((r) => r.width > 0)
              .map((r) => r.toJSON());
            return { angle, bodies, labels, span: Math.max(...tracks) - Math.min(...tracks) };
          };
        };
      });
    });
    for (const mode of ['Orrery', 'Explore']) {
      for (const [planet, target] of [
        ['saturn', 'titan'],
        ['jupiter', 'io'],
        ['uranus', 'oberon'],
      ]) {
        await page.goto('/planets/' + planet);
        await page.getByRole('button', { name: 'Change view' }).click();
        await page.getByRole('radio', { name: mode, exact: true }).click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(700);
        const { angle, bodies, labels, span } = await page.evaluate((id) => window.chart(id), planet);
        console.log(
          mode,
          planet,
          touch ? 'touch' : 'mouse',
          angle.toFixed(2),
          Object.keys(bodies).length,
          labels.length,
        );
        assert.ok(Math.abs(angle - (touch ? 46 : 32)) < 1);
        if (!touch && planet === 'saturn') {
          // Track width is independent of where the moons are in their orbits.
          assert.ok(span > 460 && span < 700, 'Saturn orbit width ' + span);
        }
        const ids = planet === 'jupiter' ? ['io', 'europa', 'ganymede', 'callisto'] : Object.keys(bodies);
        assert.equal(ids.length, planet === 'saturn' ? 8 : planet === 'uranus' ? 5 : 4);
        for (const id of ids) {
          const { x, y } = bodies[id];
          assert.ok(x > 12 && x < (touch ? 378 : 1088) && y > 68 && y < (touch ? 764 : 640), id);
        }
        assert.ok(labels.length >= 2);
        for (const [i, a] of labels.entries())
          for (const b of labels.slice(i + 1))
            assert.ok(
              a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top,
              'label overlap',
            );
        const { x, y } = bodies[target];
        const point = await page.evaluate(
          ({ x, y }) =>
            [13, -13, 0]
              .map((dx) => [x + dx, y])
              .find(([a, b]) => document.elementFromPoint(a, b)?.tagName === 'CANVAS'),
          { x, y },
        );
        assert.ok(point);
        if (!touch && planet === 'saturn') {
          const label = page.locator('.scene-label--moon', {hasText:'Titan'});
          await label.focus();
          await page.waitForFunction(id => window.trace(id).length, target, {timeout:2000});
          await label.blur();
          await page.waitForFunction(id => !window.trace(id).length, target, {timeout:500});
        }
        const input = await page.context().newCDPSession(page);
        if (touch) await input.send('Input.dispatchTouchEvent', {
          type:'touchStart', touchPoints:[{x:point[0],y:point[1],id:1}],
        });
        else await page.mouse.move(...point);
        await page.waitForFunction(id => window.trace(id).length, target, {timeout:2000});
        const fraction = await page.evaluate(async id => {
          await new Promise(requestAnimationFrame);
          const canvas = document.createElement('canvas');
          canvas.width = innerWidth;
          canvas.height = innerHeight;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'),0,0);
          const pixels = ctx.getImageData(0,0,innerWidth,innerHeight).data;
          const points = window.trace(id);
          return points.filter(([x,y]) => {
            const k = 4*(x + y*innerWidth);
            return pixels[k] > 110 && pixels[k]-pixels[k+2] > 35;
          }).length / points.length;
        },target);
        console.log(target, 'gold fraction', fraction);
        if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+mode+target+touch+'.jpg',quality:96});
        assert.ok(fraction > .55);
        if (touch) await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        else {
          await page.waitForFunction(id => !window.trace(id).length, target, {timeout:2000});
          await page.mouse.click(...point);
        }
        await page.waitForURL('**/planets/' + planet + '/moons/' + target, { timeout: 3000 });
        assert.equal(await page.locator('.world-scenes[open],.pilot').count(), 0, 'first tap should only focus');
      }
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}

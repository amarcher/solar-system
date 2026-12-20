// Choose an off-centre spot on a tilted, textured Earth. Compare the mark
// projected from its stored coordinates against the original screen tap.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.env.SOFTWARE_RENDERING
    ? ['--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--disable-gpu-compositing']
    : process.platform === 'darwin'
      ? ['--use-angle=metal']
      : ['--enable-unsafe-swiftshader'],
});
try {
  for (const [width, height] of [
    [1080, 720],
    [390, 844],
    [844, 390],
  ]) {
    const locate = !!process.env.LOCATE;
    const touch = width < 900;
    const page = await browser.newPage({
      baseURL,
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(process.env.SOFTWARE_RENDERING ? 60000 : 6500);
    if (process.env.SOFTWARE_RENDERING)
      await page.addInitScript(() => localStorage.setItem('graphics-quality', 'smooth'));
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /THREE|shader|React/i.test(m.text())) errors.push(m.text().slice(0, 260));
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      // Freeze the original *matrices* for comparison, not the clock.
      window.addEventListener(
        'pointerdown',
        () => {
          if (window.globe) window.atPress = { body: globe.matrixWorld.clone(), camera: eye.clone() };
        },
        true,
      );
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (!detail.isScene) return;
        detail.onBeforeRender = (_, scene, camera) => {
          const axis = scene.getObjectByName('planet-axis-earth');
          if (!axis) return;
          window.globe = axis.children.find((o) => o.userData.destination?.id === 'earth');
          window.eye = camera;
          window.framesSeen = (window.framesSeen || 0) + 1;
          const pin = scene.getObjectByName('earth-site-pin');
          if (pin && window.atPress) {
            const p = pin.position.clone().applyMatrix4(atPress.body).project(atPress.camera);
            const distance = pin.getWorldPosition(camera.position.clone()).project(camera).distanceTo(p);
            window.shift = Math.max(window.shift || 0, distance);
            window.pin = { x: ((1 + p.x) * innerWidth) / 2, y: ((1 - p.y) * innerHeight) / 2 };
          } else window.pin = null;
        };
      });
    });
    await page.clock.setFixedTime(new Date('2026-12-17T05:30:00Z'));
    const button = (name) => page.getByRole('button', { name });
    const point = async (b) => {
      // Software WebGL can miss the entire idle window while Playwright
      // waits for consecutive animation frames. Poll the DOM in wall time
      // and hit-test the center before issuing one real mouse or touch event.
      const until = Date.now() + 45000;
      let lastHit;
      while (Date.now() < until) {
        if (await page.locator('.overview[data-idle]').count()) {
          if (touch) await page.touchscreen.tap(30, height / 2);
          else await page.mouse.move(30, height / 2);
        }
        const target = await b.evaluateAll((nodes) => {
          if (nodes.length !== 1) return;
          const el = nodes[0];
          if (el.disabled) return;
          el.scrollIntoView({ block: 'nearest' });
          const box = el.getBoundingClientRect();
          const x = box.left + box.width / 2,
            y = box.top + box.height / 2;
          const hit = document.elementFromPoint(x, y);
          return { x, y, ready: !!box.width && !!box.height && el.contains(hit), hit: hit?.tagName };
        });
        if (target?.ready) return target;
        lastHit = target?.hit;
        await page.waitForTimeout(100);
      }
      throw Error('Could not reach ' + b + ' at center. Last hit ' + lastHit);
    };
    const press = async (b) => {
      if (!process.env.SOFTWARE_RENDERING) return touch ? b.tap() : b.click();
      const { x, y } = await point(b);
      if (touch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
    };
    const ready = (b) => (process.env.SOFTWARE_RENDERING ? point(b) : b.waitFor());
    const shot = async (tag) => {
      if (process.env.SHOTS)
        await page.screenshot({ path: '/tmp/site-' + width + tag + '.jpg', quality: 95 });
    };
    try {
      if (process.env.TONIGHT) await page.clock.setFixedTime(new Date('2026-12-17T13:00Z'));
      await page.goto('/planets/earth?shot=day', { waitUntil: 'networkidle' });
      const scene = button('Explore scenes at Earth');
      await ready(scene);
      await page.waitForFunction(() => !!window.globe);
      await page.waitForTimeout(touch ? 400 : 2900);
      const x = Math.round(width * 0.55),
        y = Math.round(height * 0.43);
      if (locate) {
        if (touch) await page.touchscreen.tap(30, height / 2);
        else await page.mouse.move(30, height / 2);
        await press(scene);
        const find = button('Find my location on Earth');
        await ready(find);
        await page.waitForTimeout(280);
        await shot('locate');
        assert.equal(await page.locator('.world-scenes__coords').innerText(), 'Greenwich');
        // Simulate both a failed permission and a callback arriving after
        // dismissal, then let Chromium handle the real Geolocation API.
        await page.evaluate(() => {
          navigator.geolocation.getCurrentPosition = (_, fail) => fail({code:1});
        });
        await press(find);
        await page.getByText(/Location unavailable/).waitFor();
        await page.evaluate(() => {
          navigator.geolocation.getCurrentPosition = ok => {window.late = ok;};
        });
        await press(find);
        await press(button('Close scenes'));
        await press(scene);
        await page.evaluate(() => {
          late({coords:{latitude:0,longitude:0}});
          delete navigator.geolocation.getCurrentPosition;
        });
        await ready(find);
        await page.context().setGeolocation({latitude:41.8781,longitude:-87.6298});
        await page.context().grantPermissions(['geolocation'],{origin:baseURL});
        await press(find);
      } else if (touch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y, { delay: 130 });
      const sky = button(/^Sky here/);
      await ready(sky);
      // The panel slides up 8px. Its scroll bounds only describe the
      // settled layout after that transition. The globe keeps rotating.
      await page
        .locator('.world-scenes[open] > div')
        .evaluate((panel) => Promise.all(panel.getAnimations().map((animation) => animation.finished)));
      const snapshot = await page.waitForFunction((touch) => {
        if (window.pin && (touch || window.shift > 0.04)) return { pin: window.pin, shift: window.shift };
      }, touch);
      const { pin, shift } = await snapshot.jsonValue();
      await shot('pin');
      if (locate) {
        await page.waitForTimeout(touch ? 450 : 1900);
        await shot('located');
      } else if (!touch) assert.ok(shift > 0.04, 'expected a rotating globe');
      const coordinates = await page.locator('.world-scenes__coords').innerText();
      console.log({ width, x, y, pin, coordinates });
      if (locate) {
        assert.equal(coordinates,'41.9N, 87.6W');
        const aim = await page.evaluate(()=>{
          const mark = globe.getObjectByName('earth-site-pin');
          const center = globe.getWorldPosition(eye.position.clone());
          const normal = mark.getWorldPosition(center.clone()).sub(center).normalize();
          return normal.dot(eye.position.clone().sub(center).normalize());
        });
        console.log('Observer normal alignment',aim);
        assert.ok(aim > .98);
        if (!touch) {
          const angle = await page.evaluate(()=>globe.rotation.y);
          await page.waitForTimeout(250);
          assert.equal(await page.evaluate(()=>globe.rotation.y),angle,'accelerated globe moved');
          await press(button('Close scenes'));
          await page.waitForFunction(angle=>Math.abs(globe.rotation.y-angle)>.15,angle);
          await press(scene);
          await press(button('Find my location on Earth'));
          await ready(sky);
        }
      } else assert.ok(pin && Math.hypot(pin.x - x, pin.y - y) < 2, 'wrong spot');
      assert.ok(
        await page
          .locator('.world-scenes')
          .evaluate((d) => d.scrollWidth <= d.clientWidth && d.scrollHeight <= d.clientHeight),
      );
      if(process.env.SITE_SUNSETS){
        await press(button('A year of sunsets here'));
        const dialog=page.locator('dialog.sunset[open]');
        await dialog.getByText(coordinates,{exact:true}).waitFor();
        await dialog.locator('footer span').filter({hasText:/Dec |west|No sunset/}).waitFor();
        await page.keyboard.press('ArrowRight');
        await dialog.locator('footer span').filter({hasText:/west|No sunset/}).waitFor();
        await page.waitForTimeout(300);
        console.log(await dialog.locator('footer span').innerText());
        await shot('sunsets');
        assert.equal(new URL(page.url()).search, "?shot=day");
        await press(button('Back to Earth'));
        await dialog.waitFor({state:'hidden'});
        assert.equal(await page.locator('dialog[open]').count(),0);
        assert.deepEqual(errors,[]);
        continue;
      }
      await press(process.env.TONIGHT ? button('Show tonight’s sky') : sky);
      const site = button(coordinates);
      const verifySite = async () => {
        const pin = page.locator('.overview[data-sky] .observer-picker__toggle');
        await pin.waitFor({ state: 'attached' });
        const label = await pin.getAttribute('aria-label');
        assert.ok(label.includes(coordinates), 'Site changed to ' + label);
        await ready(site);
      };
      await verifySite();
      if (locate) assert.equal(await page.evaluate(()=>localStorage.getItem('solar-observer-location')),null);
      assert.equal(new URL(page.url()).search, '');
      const entry = await page.evaluate(() => history.state);
      assert.ok(entry.skySite && !('latitude' in entry) && !('longitude' in entry));
      await page.waitForTimeout(500);
      await shot('sky');
      if (process.env.TONIGHT) {
        assert.ok(entry.tonight !== undefined);
        const rocket = page.locator('.sky-finder__launch');
        await ready(rocket);
        console.log(width, await rocket.getAttribute('aria-label'));
      }
      const finder = button('Find in sky');
      // Reawaken the dock after a slow Sky render. Mouse hover keeps it
      // open while the site chip and the action row finish laying out.
      if (process.env.SOFTWARE_RENDERING && !touch) {
        await finder.focus();
        const {x, y} = await point(finder);
        await page.mouse.move(x, y);
      }
      await press(finder);
      assert.equal(await finder.getAttribute('aria-expanded'), 'true', 'Sky finder did not open');
      const candidate = button(/^Find (Jupiter|Venus|Mars|Mercury|Uranus|Neptune|Saturn),/).first();
      const name = (await candidate.getAttribute('aria-label')).split(',')[0].slice(5);
      await press(candidate);
      const fly = button('Fly to ' + name + ' in the Orrery');
      await press(fly);
      await page.waitForURL('**/planets/' + name.toLowerCase());
      await page.waitForTimeout(touch ? 150 : 2150);
      if (touch) {
        await press(button('Explore scenes at ' + name));
        const menu = page.locator('.world-scenes[open]');
        assert.ok(await menu.evaluate((d) => d.scrollWidth <= d.clientWidth), 'return icon overflow');
        await press(button('Return to my sky'));
      } else await press(button('Go back'));
      await verifySite();
      await press(site);
      await press(button('Back to globe'));
      await ready(scene);
      await page.goForward();
      await verifySite();
      const editSite = width !== 844;
      const edited = button(/Observer location · 12\.3N/);
      if (editSite) {
        // Changing observer cancels the temporary pin. Revisiting this
        // entry should open Sky with the chosen observer.
        await press(site);
        await page.getByLabel('Lat', { exact: true }).fill('12.3');
        await ready(edited);
        await page.goBack();
        await ready(scene);
        await page.goForward();
        await ready(edited);
      }
      await page.goBack();
      await ready(scene);
      await press(scene);
      await press(button('Local sky'));
      await ready(editSite ? edited : button(/Greenwich/));
      assert.deepEqual(errors, []);
    } catch (e) {
      console.log(
        await page.evaluate(() => ({
          observer: document.querySelector('.observer-picker__toggle')?.getAttribute('aria-label'),
          marker: history.state?.skySite,
          frames: window.framesSeen,
          globe: !!window.globe,
          press: !!window.atPress,
          shift: window.shift,
          pin: window.pin,
          idle: !!document.querySelector('.overview[data-idle]'),
        })),
      );
      await shot('error');
      console.log(page.url(), await page.locator('body').innerText(), errors);
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}

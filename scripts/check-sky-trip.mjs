import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

// DAY=1 launches toward Venus above New York in daylight. Default is Jupiter at night.
const daytime = !!process.env.DAY;
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 720 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
      permissions: ['geolocation'],
      geolocation: { latitude: 40.73, longitude: -73.95 },
    });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (e.type() === 'error' && /shader|three\.|react/i.test(e.text())) errors.push(e.text());
    });
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    // Observe the camera and world matrices used for each rendered frame.
    await page.addInitScript(() => {
      window.tripFrames = [];
      const readback = document.createElement('canvas');
      readback.width = 32;
      readback.height = 24;
      const ctx = readback.getContext('2d', { willReadFrequently: true });
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return getContext.call(
          this,
          type,
          type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options,
        );
      };
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (!detail.isScene) return;
        detail.onBeforeRender = (renderer, scene, camera) => {
          const globe = scene.getObjectByName('Earth below');
          if(globe || scene.getObjectByName('Sky Moon')){
            const u=globe?.material.uniforms;
            const shower=scene.getObjectByName('Meteor shower')?.material.uniforms;
            if (shower && window.outgoingMoon) {
              window.outgoingMoon.push(scene.getObjectByName('Sky Moon').userData.altitude);
            }
            if(window.pairName && !globe){
              const point=name=>scene.getObjectByName('Sky '+name).position.clone().project(camera).toArray().slice(0,2);
              window.pairs.push({moon:point('Moon'),planet:point(window.pairName)});
            }
            window.earthView={angles:camera.quaternion.toArray(),zoom:camera.zoom,
              meteor:shower?.seconds.value, radiant:shower?.origin.value.clone().multiplyScalar(130).project(camera).toArray(),
              height:u?.progress.value, radius:u?.radius.value, marker:u?.marker.value,
              sun:u?.up.value.dot(u.light.value),ready:u?.ready.value.toArray()};
          }
          if (!window.tracking) return;
          const axis = scene.getObjectByName('planet-axis-' + window.tracking);
          if (!axis) return;
          const p = axis.getWorldPosition(camera.position.clone());
          const range = p.distanceTo(camera.position);
          p.project(camera);
          const frame = { error: Math.hypot(p.x, p.y), range, guides: camera.userData.skyGuides };
          tripFrames.push(frame);
          const earth = scene.getObjectByName('earth-departure');
          if (!earth?.visible) return;
          const u = earth.material.uniforms;
          frame.phase = u.progress.value;
          frame.radius = u.radius.value;
          frame.solar = u.up.value.dot(u.light.value);
          // Read the composited frame, including the atmospheric shader.
          queueMicrotask(() => {
            ctx.drawImage(renderer.domElement, 0, 0, 32, 24);
            const blue = (x, y) => {
              const pixels = ctx.getImageData(x, y, 8, 4).data;
              let sum = 0;
              for (let i = 2; i < pixels.length; i += 4) sum += pixels[i];
              return sum / 32;
            };
            frame.sky = blue(12, 3);
            frame.ground = blue(12, 18);
          });
        };
      });
    });
    await page.clock.setFixedTime(new Date(daytime ? '2026-12-17T16:10:00Z' : '2026-12-17T05:30:00Z'));
    const press = (target) => (touch ? target.tap() : target.click());
    const button = (name) => page.getByRole('button', { name });
    const shot = async (name) => {
      if (process.env.SHOTS)
        await page.screenshot({ path: '/tmp/sky-trip-' + name + touch + '.jpg', quality: 94 });
    };
    try {
      await page.goto('/planets/earth', { waitUntil: 'networkidle' });
      await press(button('Explore scenes at Earth'));
      await press(button('Local sky'));
      const finderButton=button('Find in sky');
      const time=button('Time controls');
      await finderButton.waitFor();
      await page.waitForTimeout(450);
      assert.equal(await page.locator('.time-controls,.mode-toggle,.sky-finder,.observer-picker').count(),0);
      await shot('entry');
      await press(button(/Greenwich/));
      await shot('site');
      await press(button('Use my location'));
      await press(button(/40.7N/));
      await press(finderButton);
      await shot('finder');
      const finder = page.getByRole('navigation', { name: 'In the sky now' });
      const find = finder
        .getByRole('button', { name: /^Find (Jupiter|Saturn|Venus|Mars|Mercury|Neptune|Uranus),/ })
        .first();
      const name = (await find.getAttribute('aria-label')).split(',')[0].slice(5);
      await press(find);
      const launch = button('Fly to ' + name + ' in the Orrery');
      await launch.waitFor();
      await page.waitForTimeout(1300);
      await shot('up');
      const zoomIn = async (client) => {
        if (touch) {
          const pinch = (type, r) =>
            client.send('Input.dispatchTouchEvent', {
              type,
              touchPoints: r
                ? [
                    { x: 190 - r, y: 400, id: 1 },
                    { x: 190 + r, y: 400, id: 2 },
                  ]
                : [],
            });
          await pinch('touchStart', 36);
          for (let r = 52; r <= 148; r += 16) {
            await pinch('touchMove', r);
            await page.waitForTimeout(80);
          }
          await pinch('touchEnd');
        } else await page.mouse.wheel(0, -120);
        await page.waitForFunction(() => earthView.zoom > 1.05);
      };
      if (process.env.MOON_PAIR) {
        const original=await page.evaluate(()=>earthView);
        await press(finderButton);
        await shot('pairMenu');
        await press(button('Show the Moon near a planet'));
        await page.waitForFunction(()=>earthView.zoom>2);
        const planet=(await page.locator('.sky-finder__replay').textContent()).split('·')[1].trim();
        await page.evaluate(name=>{window.pairName=name;window.pairs=[]},planet);
        await page.waitForTimeout(1100);
        await shot('pair');
        await page.waitForTimeout(touch ? 600 : 5400);
        const frames=await page.evaluate(()=>{window.pairName=null;return window.pairs});
        const first=frames[0],last=frames.at(-1);
        console.log({touch,planet,count:frames.length,first,last});
        assert.ok(frames.length>8);
        assert.ok(frames.every(({moon,planet})=>[...moon,...planet].every(v=>Math.abs(v)<.88)));
        const motion=Math.hypot(first.moon[0]-last.moon[0],first.moon[1]-last.moon[1]);
        assert.ok(touch ? motion<.001 : motion>.01);
        if(!touch)await page.mouse.move(147,195);
        await press(finderButton);
        await press(button('Restore time'));
        await launch.waitFor();
        await page.waitForTimeout(500);
        const restored=await page.evaluate(()=>earthView);
        assert.ok(Math.abs(restored.zoom-original.zoom)<.01);
        assert.ok(Math.abs(restored.angles.reduce((n,a,i)=>n+a*original.angles[i],0))>.9999);
        assert.deepEqual(errors,[]);
        continue;
      }
      if (process.env.METEORS) {
        await page.mouse.move(250, 305);
        await zoomIn(await page.context().newCDPSession(page));
        await page.waitForTimeout(850);
        const read = () => page.evaluate(() => earthView);
        const before = await read();
        await press(finderButton);
        await press(button('Preview a meteor shower'));
        await page.waitForFunction(() => earthView.radiant && Math.hypot(...earthView.radiant.slice(0, 2)) < 0.02);
        await page.getByText(/Quadrantids · 2027-01-04 .* UTC · Simulated streaks/).waitFor();
        await shot('meteor');
        const from = await read();
        await page.waitForTimeout(650);
        const to = await read();
        assert.ok(Math.abs(to.zoom - 1) < 0.01);
        if (touch) assert.equal(to.meteor, 0);
        else assert.ok(to.meteor > from.meteor + 0.25);
        await press(finderButton);
        await page.getByRole('link',{name:'IMO calendar'}).waitFor();
        await shot('meteor-info');
        await page.evaluate(()=>{ window.outgoingMoon=[]; });
        await page.waitForFunction(()=>window.outgoingMoon.length>=2);
        await press(button('Stop meteors and restore sky'));
        await launch.waitFor();
        await page.waitForTimeout(1400);
        const after = await read();
        assert.equal(after.meteor, undefined);
        const outgoing = await page.evaluate(()=>window.outgoingMoon);
        assert.ok(Math.max(...outgoing)-Math.min(...outgoing)<.05, 'replay drew the restored Moon before the camera returned');
        assert.ok(Math.abs(after.angles.reduce((n, a, i) => n + a * before.angles[i], 0)) > 0.9999);
        assert.ok(Math.abs(after.zoom - before.zoom) < 0.01);
        console.log({ touch, name, from: from.meteor, to: to.meteor, zoom: after.zoom, restored: true });
        assert.deepEqual(errors, []);
        continue;
      }
      if(process.env.SKY_LIFT){
        const read=()=>page.evaluate(()=>earthView);
        const start=await read();
        const wake=async()=>touch?page.touchscreen.tap(35,180):page.mouse.move(91,205);
        const rise=async()=>{
          await press(button('Rise above Earth'));
          await page.waitForFunction(()=>earthView.height===.7);
          await page.waitForTimeout(330);
        };
        await rise();
        const high=await read();
        assert.ok(high.radius>1.5 && high.ready[0] && high.ready[1]);
        assert.equal(high.sun>0,daytime);
        assert.ok(!/40\.73|73\.95/.test(await page.evaluate(()=>location.href+JSON.stringify(history.state))));
        await shot('high');
        const client=await page.context().newCDPSession(page);
        const finger=(type,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:161,y}]:[]});
        if(touch){
          await finger('touchStart',320);await finger('touchMove',445);await finger('touchEnd');
        }else{
          await page.mouse.move(530,320);await page.mouse.down();
          await page.mouse.move(545,465,{steps:8});await page.mouse.up();
        }
        await page.waitForTimeout(500);
        const panned=await read();
        assert.ok(panned.angles.some((v,i)=>Math.abs(v-high.angles[i])>.01),'drag did not pan');
        await zoomIn(client);
        await shot('pan');
        await press(button('Mark launch site'));
        await page.waitForFunction(()=>earthView.marker && earthView.zoom===1);
        await page.waitForTimeout(1400);
        await shot('mark');
        if(touch)await press(button('Return to my sky'));else await page.keyboard.press('Escape');
        await launch.waitFor();
        await page.waitForTimeout(400);
        const returned=await read();
        assert.ok(returned.angles.every((v,i)=>Math.abs(v-start.angles[i])<.002),JSON.stringify({start,returned}));
        assert.equal(returned.zoom,start.zoom);
        await wake();
        await rise();
        await page.evaluate(id=>window.tracking=id,name.toLowerCase());
        await press(button('Continue to '+name));
        await page.waitForURL('**/planets/'+name.toLowerCase());
        await page.waitForFunction(()=>tripFrames.length>3&&tripFrames.at(-1).guides===1);
        assert.ok(await page.evaluate(()=>tripFrames.every(f=>f.radius===undefined)),'second takeoff');
        await shot('arrival');
        await page.mouse.move(75,90);
        await press(button('Go back'));
        if (!touch) {
          await page.waitForFunction(()=>tripFrames.at(-1)?.phase<.79);
          await press(button('Go back'));
        }
        await launch.waitFor();
        await button(/40.7N/).waitFor();
        assert.deepEqual(errors,[]);
        console.log({name,touch,daytime,high});
        continue;
      }
      const clock = page.locator('.time-controls__display');
      assert.equal(await finder.count(),0);
      await press(time);
      await shot('time');
      const before = await clock.innerText();
      await press(time);
      await page.evaluate((id) => (window.tracking = id), name.toLowerCase());
      await press(launch);
      await page.waitForURL('**/planets/' + name.toLowerCase());
      await page.locator('[data-world="' + name.toLowerCase() + '"]').waitFor();
      // The approach caps simulation delta. Under load a wall-clock delay
      // can put the last outward frames in the return measurements.
      await page.waitForFunction(() =>
        tripFrames.length > 5 && tripFrames.at(-1).guides === 1 &&
        Math.abs(tripFrames.at(-1).range - tripFrames.at(-2).range) < 1e-5,
      );
      if (!touch) await page.mouse.move(147, 195);
      await shot('space');
      const samples = () => page.evaluate(() => tripFrames.splice(0));
      const checkTrack = (frames, back = false) => {
        const worst = Math.max(...frames.map((f) => f.error));
        const ratio = frames[0].range / frames.at(-1).range;
        console.log({ touch, back, frames: frames.length, worst, ratio });
        assert.ok(frames.length > 4 && worst < 0.005, 'target left centre');
        const air = frames.filter((f) => f.phase !== undefined);
        if (touch) {
          assert.ok(Math.abs(ratio - 1) < 0.01, 'reduced motion launched a flight');
          assert.equal(air.length, 0);
        } else {
          if (back) assert.ok(air.length >= 24, 'return skipped atmospheric approach');
          const mid = air.filter((f) => f.phase > 0.38 && f.phase < 0.62);
          const peak = Math.max(...air.map((f) => f.sky));
          console.log({ daytime, peak, mid: mid.length, ground: mid[0]?.ground });
          assert.ok(
            mid.length > 1 && mid.every((f) => (daytime ? f.solar > 0 : f.solar < 0)),
            'wrong local lighting',
          );
          assert.ok(
            air.every(
              (f, i) => i === 0 || (back ? f.radius <= air[i - 1].radius : f.radius >= air[i - 1].radius),
            ),
            'altitude reversed',
          );
          assert.ok(daytime ? peak > 100 && peak < 246 : peak < 48, 'unexpected sky exposure');
          assert.ok(
            mid.some((f) => f.ground > f.sky + (daytime ? 60 : 8)),
            'no visible Earth under the target',
          );
          assert.ok(back ? ratio < 0.4 : ratio > 2.5, 'expected substantial change of scale');
          assert.ok(
            frames.some((f) => f.guides > 0.05 && f.guides < 0.95),
            'missing orbit fade',
          );
        }
      };
      checkTrack(await samples());
      if (touch) await page.goBack();
      else {
        await press(button('Go back'));
        if (process.env.SHOTS) {
          await page.waitForFunction(()=>tripFrames.at(-1)?.phase < .62);
          await shot('descending');
        }
      }
      await launch.waitFor();
      if (!touch) checkTrack(await samples(), true);
      await button(/40.7N/).waitFor();
      await press(time);
      assert.equal(await clock.innerText(), before);
      await press(time);
      await page.waitForTimeout(1300);
      await shot('return');
      const marker = await button('Explore ' + name).boundingBox();
      const { width, height } = page.viewportSize();
      assert.ok(
        marker &&
          Math.abs(marker.x + marker.width / 2 - width / 2) < 10 &&
          Math.abs(marker.y + marker.height / 2 - height / 2) < 10,
        'Lost target after return',
      );
      await page.goForward();
      await page.locator('[data-world="' + name.toLowerCase() + '"]').waitFor();
      await page.goBack();
      await launch.waitFor();
      await page.goBack();
      await page.locator('[data-world="earth"]').waitFor();
      await page.clock.setFixedTime(new Date('2026-12-17T13:00:00Z'));
      await page.reload({ waitUntil: 'networkidle' });
      await press(button('Explore scenes at Earth'));
      await press(button('Local sky'));
      await press(finderButton);
      const dusk = button('Jump to the next dark sky');
      await press(dusk);
      await dusk.waitFor({ state: 'hidden' });
      await page.waitForTimeout(1200);
      await shot('dusk');
      await press(time);
      assert.match(await clock.innerText(), /17:18 UTC/);
      await press(time);
      if (!touch) await page.mouse.move(180, 350);
      await page.locator('.app[data-sky-idle]').waitFor();
      await finderButton.waitFor({state:'hidden'});
      await shot('idle');
      assert.equal(await page.locator('.observer-picker').isVisible(), false);
      assert.equal(await page.locator('.sky-marker').count(), 0);
      if (touch) await page.touchscreen.tap(40, 440);
      else await page.mouse.move(220, 350);
      await finderButton.waitFor();
      await time.focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Tab');
      await page.waitForTimeout(4200);
      assert.ok(await clock.isVisible(), 'lost controls with keyboard focus');
      await page.keyboard.press('Escape');
      assert.equal(await clock.isVisible(),false);
      assert.ok(await time.evaluate(el=>el===document.activeElement));
      assert.deepEqual(errors, []);
      console.log({ touch, name, before });
    } catch (e) {
      console.error(errors, page.url(), await page.locator('body').innerText());
      await shot('failure');
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}

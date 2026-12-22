import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const layouts=process.env.LAYOUT
    ? [[375,667],[844,390],[768,1024],[430,932]]
    : [[1120,720],[390,844]];
  for (const [width,height] of layouts) {
    const phone=width!==1120;
    const options = {
      baseURL,
      viewport: {width,height},
      reducedMotion: phone ? 'reduce' : 'no-preference',
      isMobile: phone,
      hasTouch: phone,
    };
    const page = await browser.newPage(options);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(8000);
    await page.route('**/*', (r) =>
      new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort(),
    );
    await page.addInitScript(() => {
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async url=>{window.copied=url}}});
      window.trace = [];
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene)
          s.onBeforeRender = (_, scene, camera) => {
            if (!camera.isPerspectiveCamera) return;
            const center = scene.getObjectByName('planet-axis-jupiter');
            const a = scene.getObjectByName('alignment-io') ?? scene.getObjectByName('alignment-ganymede');
            const b = scene.getObjectByName('alignment-europa');
            const c = scene.getObjectByName('third-io') ?? scene.getObjectByName('third-ganymede');
            if (!a || !b || !c || !center) return;
            const j = center.getWorldPosition(camera.position.clone());
            const pos = (g) => g.children[1].getWorldPosition(j.clone());
            const bodies = {};
            scene.traverse((o) => {
              if (o.userData.satelliteId) {
                const group = o.children.find((c) => c.isGroup);
                if (group) bodies['alignment-' + o.userData.satelliteId] = group.getWorldPosition(j.clone());
              }
            });
            const first = pos(a),
              second = pos(b), third = pos(c);
            const u = first.clone().sub(j),
              v = second.clone().sub(j);
            trace.push({
              error: Math.max(first.distanceTo(bodies[a.name]), second.distanceTo(bodies[b.name]),
                third.distanceTo(bodies[c.name.replace('third-', 'alignment-')])),
              thirdAngle: third.clone().sub(j).angleTo(v) * 180 / Math.PI,
              offset: !!camera.view?.enabled,
              pixels: [first,second,third].map(p=>{
                const v=p.clone().project(camera);
                return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2];
              }),
              extent: Math.max(...[first, second, third].flatMap(p => {
                const { x, y } = p.clone().project(camera);
                return [Math.abs(x), Math.abs(y)];
              })),
              angle: (u.angleTo(v) * 180) / Math.PI,
              x: first.project(camera).x,
              y: first.y,
              other: second.project(camera).x,
            });
          };
      });
    });
    await page.goto('/planets/jupiter', { waitUntil: 'networkidle' });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = (el) => (phone ? el.tap() : el.click());
    const clock = async () => {
      await page.mouse.move(90, 240);
      if (phone) await page.touchscreen.tap(18, 241);
      await press(button('Time controls'));
    };
    await page.waitForTimeout(1100);
    await clock();
    await press(page.getByRole('radio', { name: 'Paused' }));
    await page.getByLabel('Jump to date').fill('2026-12-17');
    await page.getByLabel('UTC time').fill('05:30');
    await page.screenshot({ path: '/tmp/jmenu' + phone + '.png' });
    await press(button('Next alignment of ' + (phone ? 'Europa and Ganymede' : 'Io and Europa')));
    await page.waitForFunction(() => trace.length > 5);
    await page.waitForTimeout(phone ? 800 : 8500);
    await page.screenshot({ path: '/tmp/jmeet' + phone + '.png' });
    const samples = await page.evaluate(() => trace);
    console.log({ phone, count: samples.length, first: samples[0], last: samples.at(-1) }, errors);
    await clock();
    const time = await page.locator('.time-controls__display').innerText();
    assert.match(time, phone ? /Dec 20, 2026\s+18:53 UTC/ : /Dec 19, 2026\s+00:34 UTC/);
    assert.ok(await button('Replay full approach').isVisible());
    assert.ok(samples.every((s) => s.error < 0.00001));
    const opposite = button('Show on opposite sides of Jupiter');
    const aligned = button('Return to this alignment');
    assert.equal(await aligned.getAttribute('aria-pressed'), 'true');
    const values = page.locator('.meeting-panel__values b');
    const [force,tide] = await values.allTextContents();
    console.log({force,tide});
    assert.equal(force, phone ? '18.0×' : '17.8×');
    assert.equal(tide, phone?'76.5×':'75.0×');
    const panel=await page.locator('.meeting-panel').boundingBox();
    const clear=({pixels})=>pixels.every(([x,y])=>x<panel.x-7||x>panel.x+panel.width+7||y<panel.y-7||y>panel.y+panel.height+7);
    await page.waitForTimeout(phone ? 150 : 620);
    assert.ok(clear(await page.evaluate(()=>trace.at(-1))), 'Clock covers a selected moon');
    if(process.env.LAYOUT){
      const view=await page.evaluate(()=>trace.at(-1));
      assert.ok(view.extent<.98);
      await page.screenshot({path:'/tmp/jplot'+width+'.png'});
      await press(button('Time controls'));
      await page.waitForFunction(()=>!trace.at(-1).offset);
      const restored=await page.evaluate(()=>trace.at(-1).pixels);
      for(const [i,[x,y]] of restored.entries()){
        const [px,py]=samples.at(-1).pixels[i];
        assert.ok(Math.hypot(x-px,y-py)<1,'Projection was not restored');
      }
      console.log(width,height,'visible and restored');
      await page.close();
      continue;
    }
    await page.screenshot({path:'/tmp/jpull' + phone + '.png'});
    const eclipse=button('Next eclipse in this approach');
    await press(eclipse);
    await button('Play approach').waitFor();
    assert.match(await page.locator('.time-controls__display').innerText(),/02:31 UTC/);
    assert.match(await eclipse.getAttribute('title'),/Io in Jupiter’s shadow/);
    if(phone){
      await press(eclipse);
      await press(eclipse);
      await press(eclipse);
      assert.match(await eclipse.getAttribute('title'),/Ganymede and Europa in Jupiter’s shadow/);
    }
    const plot=page.getByRole('slider',{name:/Approach of/});
    const box=await plot.boundingBox();
    const seekHalf=()=>phone?page.touchscreen.tap(box.x+box.width/2,box.y+22):page.mouse.click(box.x+box.width/2,box.y+22);
    await seekHalf();
    await page.waitForFunction(()=>Math.abs(trace.at(-1).angle-90)<6);
    assert.ok(Math.abs(Number(await plot.inputValue())-500)<=4);
    await page.waitForTimeout(300);
    console.log('half',await values.allTextContents());
    await page.screenshot({path:'/tmp/jhalf'+phone+'.png'});
    await press(button('Copy moon approach'));
    const url=new URL(await page.evaluate(()=>window.copied));
    console.log('Shared',url.pathname+url.search);
    assert.equal(url.searchParams.get('meeting'),phone?'outer':'inner');
    const reopened=await browser.newPage(options);
    await reopened.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort());
    await reopened.goto(url.href);
    await reopened.getByRole('button',{name:'Play approach'}).waitFor({timeout:12000});
    const cursor=reopened.getByRole('slider',{name:/Approach of/});
    assert.equal(await cursor.inputValue(),await plot.inputValue());
    assert.equal(await cursor.getAttribute('aria-valuetext'),await plot.getAttribute('aria-valuetext'));
    await reopened.close();
    await press(button('Play approach'));
    await page.waitForFunction(()=>trace.at(-1).angle<72);
    await press(button('Pause approach'));
    const held=await plot.inputValue();
    await page.waitForTimeout(320);
    assert.equal(await plot.inputValue(),held);
    await press(button('Play approach'));
    await button('Replay full approach').waitFor();
    assert.deepEqual(await values.allTextContents(),[force,tide]);
    await press(opposite);
    await page.waitForFunction(() => trace.at(-1).angle > 179);
    const far = await page.evaluate(() => trace.at(-1));
    console.log({ opposite: far });
    assert.ok(far.error < .00001 && far.extent < .98);
    await page.waitForTimeout(400);
    await page.screenshot({path:'/tmp/jopposite' + phone + '.png'});
    await clock();
    assert.deepEqual(await values.allTextContents(),['1.0×','1.0×']);
    assert.equal(await opposite.getAttribute('aria-pressed'), 'true');
    assert.match(await page.locator('.time-controls__display').innerText(),
      phone ? /Dec 17, 2026\s+06:14 UTC/ : /Dec 17, 2026\s+06:16 UTC/);
    await press(aligned);
    await page.waitForFunction(() => trace.at(-1).angle < 1);
    const returned = await page.evaluate(() => trace.at(-1));
    assert.equal(returned.angle, samples.at(-1).angle);
    assert.equal(returned.thirdAngle, samples.at(-1).thirdAngle);
    await clock();
    assert.equal(await page.locator('.time-controls__display').innerText(), time);
    await press(button('Edit date or choose another pair'));
    assert.equal(await page.getByRole('radio', { name: 'Paused' }).getAttribute('aria-checked'), 'true');
    await press(button('Restore time'));
    await clock();
    assert.match(await page.locator('.time-controls__display').innerText(), /Dec 17, 2026\s+05:30 UTC/);
    assert.deepEqual(errors, []);
    assert.ok(samples.at(-1).angle < 1);
    assert.ok(Math.abs(samples.at(-1).thirdAngle - (phone ? 180 : 90)) < 5);
    assert.ok(samples.at(-1).extent < .98);
    if (phone) assert.equal(samples[0].angle, samples.at(-1).angle);
    else assert.ok(samples[0].angle > 10);
    await page.close();
  }
} finally {
  await browser.close();
}

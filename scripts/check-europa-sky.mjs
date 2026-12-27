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
        s.onBeforeRender = (renderer, scene, eye) => {
          if (!eye.isPerspectiveCamera) return;
          const disks = {};
          scene.traverseVisible((m) => {
            const id = m.userData.destination?.id;
            if (
              !['europa', 'io', 'callisto', 'ganymede', 'jupiter'].includes(id) ||
              m.geometry?.type !== 'SphereGeometry'
            )
              return;
            if (id === 'jupiter') {
              const uniforms = renderer.properties.get(m.material).uniforms;
              if (uniforms?.localMoons)
                window.shadowRatios = uniforms.localMoons.value
                  .map(moon => moon.w / uniforms.localParent.value.w)
                  .sort((a, b) => a - b);
            }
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
        : touch && !process.env.JUPITER_SIZE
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
    if(process.env.JUPITER_SIZE){
      const shot = async label=>p.screenshot({path:'/tmp/sizes-'+site+'-'+touch+'-'+label+'.jpg',quality:96});
      const press = async name=>{
        const button = p.getByRole('button',{name,exact:true});
        return touch ? button.tap() : button.click();
      };
      await shot('before');
      if(touch){
        await p.touchscreen.tap(10,105);
        await press('More');
        await p.getByRole('button',{name:'Compare Jupiter’s apparent size'}).waitFor();
        await p.waitForTimeout(320);
        await shot('menu');
        await press('Compare Jupiter’s apparent size');
      }else{
        assert.match(await ask('Show Jupiter at actual size'),/mean apparent size/);
        await p.keyboard.press('Escape');
      }
      const end = await step(78);
      await shot('natural');
      const axis = {io:421800,europa:671100,ganymede:1070400,callisto:1882700}[site];
      const width = 2*end.jupiter.size*180/Math.PI;
      console.log(site,touch,2*start.jupiter.size*180/Math.PI,width);
      assert.ok(Math.abs(width-2*Math.asin(71492/axis)*180/Math.PI)<.01);
      assert.ok(start.jupiter.size > end.jupiter.size);
      // Include the observer's moon, whose terrain stays at the original scale.
      const ratios = await p.evaluate(() => window.shadowRatios);
      assert.equal(ratios.length, 4);
      for (const [i, km] of [1561, 1821.5, 2410.5, 2634].entries())
        assert.ok(Math.abs(ratios[i] - km / 71492) < 1e-7, site + ' shadow scale');
      for (const [id,body] of Object.entries(end)) {
        if(id!=='jupiter' && id!==site)assert.ok(360*body.size/Math.PI < 1.3,id+' remains oversized');
      }
      if (touch) {
        await p.touchscreen.tap(10,105);
        await press('More');
        await p.waitForTimeout(320);
        await press('Show our shadow on Jupiter');
      } else await ask('Show our shadow on Jupiter');
      const shadow = await step(60);
      assert.ok(shadow.jupiter.angle < .003, 'Jupiter should be centered');
      assert.match(await ask('What is that dark spot on Jupiter?'),
        new RegExp(site + ' was casting a shadow near the center', 'i'));
      await p.keyboard.press('Escape');
      await ask('Restore the previous sky');
      const prior = await step(70);
      assert.ok(Math.abs(prior.jupiter.size - end.jupiter.size) < .0001);
      if(site==='europa' && !touch){
        await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.link=text;}}}));
        await p.evaluate(()=>document.activeElement?.blur());
        if(!await p.getByRole('button',{name:'More',exact:true}).isVisible())await p.keyboard.press('m');
        await press('More');
        await press('Copy view link');
        await p.waitForFunction(()=>!!window.link);
        const url=await p.evaluate(()=>window.link);
        console.log('Europa snapshot',url);
        assert.equal(new URL(url).searchParams.get('skySize'),'mean');
        await p.goto(url,{waitUntil:'networkidle'});
        const shared=await step(120);
        assert.ok(Math.abs(shared.jupiter.size-end.jupiter.size)<.0001);
      }
      assert.match(await ask('Enlarge Jupiter'), /is enlarged/);
      const restored = await step(78);
      assert.ok(Math.abs(restored.jupiter.size-start.jupiter.size)<.003);
      assert.deepEqual(errors,[]);
      await p.close();
      continue;
    }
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
    // The touch visit opens Io's transit. Jupiter hides Ganymede there,
    // while the standard landing places Callisto below the horizon.
    const hidden = touch ? 'Ganymede' : 'Io';
    assert.ok(start[hidden.toLowerCase()].hidden);
    assert.equal(start.callisto.below, !touch);
    for (const id of ['Io', 'Callisto', 'Ganymede']) {
      const d = start[id.toLowerCase()];
      const answer = await ask('Where is ' + id + '?');
      console.log(answer);
      if (!d) throw Error(id + ' missing');
      assert.equal(overview.includes(id), !d.below && !d.hidden, id + ' visibility');
      if (!answer.includes('crossing'))
        assert.ok(answer.includes(Math.round((Math.abs(d.elevation) * 180) / Math.PI) + '° '), answer);
      if (d.hidden) assert.match(answer, /hidden behind Jupiter/);
      if (d.below) assert.match(answer, /below/);
    }
    if (!touch) assert.match(await ask('Look at Callisto'), /below/);
    assert.match(await ask('Look at ' + hidden), /hidden behind Jupiter/);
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
    assert.equal(await ask('Take me there'), '');
    await p.locator('.pilot-panel').getByText(name, { exact: true }).waitFor({ timeout: 3000 });
    const orbit = await step(80);
    console.log('Orbital focus', name, orbit[id]);
    assert.ok(orbit[id].angle < .01 && orbit[id].angle < orbit[id].size);
    await p.keyboard.press('Escape');
    await step(80);
    assert.match(await ask('What am I looking at?'), /^From Europa when you asked/);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}

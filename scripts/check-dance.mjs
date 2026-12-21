import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.argv[2] ?? 'http://localhost:4324';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1150, height: 720 },
    });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (/Shader Error|Maximum update depth|React has detected/.test(m.text())) errors.push(m.text());
    });
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.scenes = [];
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
        if (s.isScene) scenes.push(s);
      });
      window.find = (name) => scenes.map((s) => s.getObjectByName(name)).find(Boolean);
    });
    const press = async (name, role = 'button') => {
      if (await p.locator('.journey[data-idle]').count()) {
        if (touch) await p.touchscreen.tap(15, 118);
        else await p.mouse.move(52, 57);
      }
      await p.getByRole(role, { name, exact: true })[touch ? 'tap' : 'click']();
    };
    const shot = async (name) => {
      await p.waitForTimeout(1300);
      if (process.env.SHOTS)
        await p.screenshot({ path: '/tmp/dance-' + touch + '-' + name + '.jpg', quality: 94 });
    };
    try {
      await p.goto(touch ? '/?scene=resonance&journey=dance-of-moons' : '/');
      if (!touch) {
        await press('Explore scenes');
        await shot('menu');
        await press('The Dance of the Moons journey', 'link');
      }
      const steps = [
        ['Three clocks', 'Count one Ganymede orbit', 'resonance-plane-io'],
        ['A tide in rock', 'Light the stretching tracks', 'Tide clock io'],
        ['Pulling on Io', 'Show Europa’s tide on Io', 'europa tidal field'],
        ['A lake of lava', 'Find Loki Patera', 'JIRAM 4.8 μm'],
        ['The return tug', 'Show Io’s tide on Europa', 'io tidal field'],
        ['Across the ice', null, 'surface-tiles-europa'],
        ['Where water meets rock', null, 'Beneath the ice of Europa'],
      ];
      for (const [i, [title, demo, mesh]] of steps.entries()) {
        if (i) await press('Next stop');
        await p.getByRole('button', { name: 'About this stop · ' + title }).waitFor();
        if (i === 0) {
          await press('About this stop · ' + title);
          await shot('notes');
          await press('Pause journey');
          await press('Resume journey');
        }
        if (demo) await press(demo);
        await p.waitForFunction((name) => !!window.find?.(name), mesh);
        if (i === 1)
          await p.waitForFunction(() => find('Tide clock io').material.uniforms.highlight.value > 0.01);
        if (i === 3) await p.waitForFunction(() => find('JIRAM 4.8 μm').material.uniforms.chosen.value >= 0);
        if (i === 3) {
          await press('Compare Voyager and Juno at Loki');
          await p.waitForFunction(() => document.querySelector('img[src$="PIA26525.jpg"]')?.naturalWidth === 651);
          await press('Zoom in');
          await shot('juno');
          await press('Show Voyager 1');
          await shot('voyager');
          await press('Show Juno');
          await press('Full image');
          await press('Return to scene');
          await p.getByRole('button', {name:'Compare Voyager and Juno at Loki'}).waitFor();
        }
        if(i===2 || i===4){
          const strength=()=>p.evaluate(name=>find(name).material.uniforms.strength.value,mesh);
          await press('Compare the moons at their closest');
          await p.getByRole('button',{name:'Compare the moons on opposite sides'}).waitFor({timeout:14000});
          await shot(i+'-close');
          assert.equal(await p.locator('.journey[data-idle]').count(),0);
          assert.ok(await strength()>.999);
          await press('Compare the moons on opposite sides');
          if (touch && i === 4) await press('Finish the alignment now');
          await p.getByRole('button',{name:i===2?'Look inside Io at peak flex':'Compare the moons at their closest'}).waitFor({timeout:14000});
          await shot(i+'-far');
          assert.equal(await p.locator('.journey[data-idle]').count(),0);
          assert.ok(Math.abs(await strength()-(249300/1092900)**3)<.0001);
        }
        if (i === 2) {
          await press('Look inside Io at peak flex');
          const slice = expected => p.waitForFunction(value => {
            const u = find('Io mantle')?.children[0].children[0].material.uniforms;
            return u && u.oval.value === value && u.activity.value === value;
          }, expected);
          await slice(1);
          await shot('peak');
          await press('Compare Io without resonant tugs');
          await slice(0);
          await shot('round');
          await press('Restore Io’s oval orbit');
          await slice(1);
          await shot('restored');
          await press('Return to Europa’s tide arrows');
          await p.waitForFunction(() => !find('Io mantle') && !!find('europa tidal field'));
        }
        if (i === 6) {
          await press('Descend to the seafloor');
          await p.waitForFunction(() => find('Beneath the ice of Europa').position.y === 31);
          await shot('floor');
          await press('Ascend to the ice');
          await p.waitForFunction(() => find('Beneath the ice of Europa').position.y === 0);
          await p.reload();
          await p.getByRole('button',{name:'About this stop · Where water meets rock'}).waitFor();
          await press('Previous stop');
          await p.getByTitle('Across the ice').waitFor();
          await press('Next stop');
          await p.getByTitle('Where water meets rock').waitFor();
        }
        await shot(i);
        console.log(touch, title, p.url());
        assert.equal(new URL(p.url()).searchParams.get('journey'), 'dance-of-moons');
        if (i === 2 && touch) {
          await p.reload();
          await p.getByRole('button', { name: 'About this stop · ' + title }).waitFor();
        }
      }
      await press('End journey');
      await p.waitForFunction(() => !location.search.includes('journey='));
      assert.deepEqual(errors, []);
    } catch (e) {
      console.log(
        errors,
        p.url(),
        await p.locator('.journey button').evaluateAll((bs) => bs.map((b) => b.ariaLabel)),
      );
      throw e;
    }
    await p.close();
  }
} finally {
  await browser.close();
}

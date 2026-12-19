// Run the real transcript handler in the same JS task as the independent
// scene measurement. No fabricated positions or answers from the voice mock.
import assert from 'node:assert/strict';

export async function checkMoonReading(page, xr = false) {
  const results = await page.evaluate(async (xr) => {
    const scene = xr ? window.scene : window.scenes.findLast((s) => s.getObjectByName('resonance-plane-io'));
    const messages = xr ? window.messages : window.updates;
    const session = xr ? window.guide : window.session;
    const ask = (message) => {
      const before = messages.length;
      session.onMessage({ source: 'user', message });
      return messages.length > before ? messages.at(-1) : '';
    };
    const body = (id) => scene.getObjectByName('resonance-plane-' + id).children.find((o) => o.isGroup);
    const rows = [];
    if (!ask('How much does Jupiter’s tide really change on Io?').includes('2.4%')) throw Error('No mean tide comparison');
    for (let i = 0; i < 5; i++) {
      await new Promise(requestAnimationFrame);
      const io = body('io').position;
      const degrees = (io.angleTo(body('europa').position) * 180) / Math.PI;
      const response = ask('How far apart are Io and Europa right now?');
      const flex = ask('Is Io stretching right now?');
      const pull = ask('How hard are Io and Europa pulling on each other right now?');
      const tide = ask('How strong is Europa’s tide on Io right now?');
      rows.push({ degrees, response, flex, pull, tide, inward: io.z > 0 });
      await new Promise((r) => setTimeout(r, 240));
    }
    const guarded = await session.clientTools.navigate_to_moon({ name: 'Europa' });
    return { rows, guarded };
  }, xr);
  for (const { degrees, response, flex, pull, tide, inward } of results.rows) {
    assert.ok(
      response.includes(
        degrees < 1e-5
          ? 'aligned'
          : degrees < 1
            ? 'less than 1°'
            : 'about ' + Math.round(degrees) + '° apart',
      ),
      response,
    );
    const theta = (degrees * Math.PI) / 180;
    const km = Math.hypot(421800 - 671100 * Math.cos(theta), 671100 * Math.sin(theta));
    assert.ok(pull.includes((Math.round(km / 1000) * 1000).toLocaleString('en-US') + ' km'), pull);
    const ratio = (126686531.9003704 / 3202.7121) * (km / 421800) ** 3;
    assert.ok(tide.includes(Number(ratio.toPrecision(2)).toLocaleString('en-US') + ' times'), tide);
    assert.ok(flex.includes(inward ? 'stretching more' : 'relaxing'), flex);
  }
  assert.ok(Math.abs(results.rows[0].degrees - results.rows.at(-1).degrees) > 1);
  assert.match(results.guarded, /no change|stay|answer/i);
  for (const [command, held, expected, angle] of [
    [
      'Show me Io and Europa on opposite sides of Jupiter',
      'Held at Europa opposite',
      'about the same as',
      Math.PI,
    ],
    ['Align Io and Europa', 'Held at Io and Europa conjunction', '19.2 times', 0],
  ]) {
    const say = (message) =>
      page.evaluate(
        ({ xr, message }) => (xr ? window.guide : window.session).onMessage({ source: 'user', message }),
        { xr, message },
      );
    if (angle) await say('Show me the gravity between Europa and Io');
    await page.waitForFunction((xr) => {
      const s = xr ? scene : scenes.findLast((s) => s.getObjectByName('resonance-plane-io'));
      return !!s?.getObjectByName('Gravity toward io');
    }, xr);
    await say(command);
    await page.waitForFunction(
      ({ xr, held }) => (xr ? window.messages : window.updates).at(-1).includes(held),
      { xr, held },
      { timeout: 16000 },
    );
    await page.waitForTimeout(400);
    const measured = await page.evaluate((xr) => {
      const scene = xr
        ? window.scene
        : window.scenes.findLast((s) => s.getObjectByName('resonance-plane-io'));
      const pos = (id) =>
        scene.getObjectByName('resonance-plane-' + id).children.find((o) => o.isGroup).position;
      const force = (id) => scene.getObjectByName('Gravity toward ' + id).material.uniforms.force.value;
      return { angle: pos('io').angleTo(pos('europa')), io: force('io'), europa: force('europa') };
    }, xr);
    assert.ok(Math.abs(measured.angle - angle) < 0.0001, JSON.stringify(measured));
    assert.equal(measured.io, measured.europa);
    assert.ok(Math.abs(measured.io - (angle ? (249300 / 1092900) ** 2 : 1)) < 1e-6);
    await say('How hard does Europa pull on Io?');
    const result = await page.evaluate((xr) => (xr ? window.messages : window.updates).at(-1), xr);
    assert.ok(result.includes(expected), result);
    await say('How hard are they pulling on each other?');
    const followUp = await page.evaluate((xr) => (xr ? window.messages : window.updates).at(-1), xr);
    assert.ok(followUp.includes('Io and Europa') && followUp.includes(expected), followUp);
    await say('Which moon raises the strongest tide on Io?');
    const ranking = await page.evaluate((xr) => (xr ? window.messages : window.updates).at(-1), xr);
    assert.ok(ranking.includes((angle ? 'Ganymede' : 'Europa') + ' raised a stronger direct tide'), ranking);
    if (process.env.SHOTS)
      await page.screenshot({
        path:
          '/tmp/pull-' +
          (xr ? (process.env.ROOM_GUIDE ? 'ar' : 'vr') : 'browser') +
          '-' +
          Math.round(angle) +
          '.jpg',
        quality: 96,
      });
  }
  const request = (message) =>
    page.evaluate(
      ({ xr, message }) => {
        const session = xr ? window.guide : window.session;
        const replies = xr ? window.messages : window.updates;
        const before = replies.length;
        session.onMessage({ source: 'user', message });
        return replies.length > before ? replies.at(-1) : '';
      },
      { xr, message },
    );
  assert.match(await request('Show me the pull between Europa and Ganymede'), /Europa and Ganymede/);
  await page.waitForFunction((xr) => {
    const s = xr ? scene : scenes.findLast((s) => s.getObjectByName('resonance-plane-io'));
    return s.getObjectByName('Gravity toward ganymede') && !s.getObjectByName('Gravity toward io');
  }, xr);
  const response = async (active) => page.waitForFunction(({xr,active}) => {
    const s = xr ? scene : scenes.findLast(s => s.getObjectByName('resonance-plane-io'));
    const arc = id => s.getObjectByName('Gravity toward ' + id)?.material.uniforms.response.value;
    return active ? arc('ganymede') === 1 && Math.abs(arc('europa') - 3202.7121/9887.83275) < 1e-6
      : arc('ganymede') === 0 && arc('europa') === 0;
  }, {xr,active});
  assert.match(await request('Compare their accelerations'), /3.09 times/);
  await response(true);
  assert.match(await request('Which moon accelerates more?'), /Europa is lighter/);
  assert.match(await request('Show equal forces'), /Equal and opposite/);
  await response(false);
  for (const [stop, answer] of [
    ['strongest', '19 times'],
    ['weakest', 'about the same'],
  ]) {
    await request('Show me the ' + stop + ' pull');
    await page.waitForFunction(
      ({ xr, stop }) =>
        (xr ? messages : updates).some((m) =>
          m.includes('Held at ' + stop + ' modeled pull between Europa and Ganymede'),
        ),
      { xr, stop },
      { timeout: 18000 },
    );
    await page.waitForTimeout(250);
    const reading = await request('How hard are they pulling on each other?');
    assert.ok(reading.includes('Europa and Ganymede') && reading.includes(answer), reading);
    const gap = await request('How far apart are they?');
    assert.ok(gap.includes(stop === 'strongest' ? 'were aligned' : '180°'), gap);
    const acceleration = await request('How much are they accelerating right now?');
    const distance = stop === 'strongest' ? 399300 : 1741500;
    for (const gm of [3202.7121,9887.83275])
      assert.ok(acceleration.includes(Number((gm*1e6/distance**2).toPrecision(2)) + ' millimeters'), acceleration);
    console.log(stop, reading);
  }
  await request('Hide gravity arrows');
  await page.waitForTimeout(250);
  assert.equal(await request('How hard are they pulling on each other?'), '');
  await page.evaluate(
    (xr) => (xr ? window.guide : window.session).onMessage({ source: 'user', message: 'Resume the moons' }),
    xr,
  );
  await page.waitForFunction((xr) => {
    const scene = xr ? window.scene : window.scenes.findLast((s) => s.getObjectByName('resonance-plane-io'));
    const pos = (id) =>
      scene.getObjectByName('resonance-plane-' + id).children.find((o) => o.isGroup).position;
    return pos('io').angleTo(pos('europa')) > 0.12;
  }, xr);
  console.log(
    'Five live gap, gravity and tide readings and two commanded stops matched the moving scene',
    results.rows.map((r) => Math.round(r.degrees)),
  );
}

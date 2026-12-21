import assert from 'node:assert/strict';

// Read the actual orbit transforms. A close-up and its return should
// change the viewer's pose without restarting the clock or changing e.
export async function checkPullTransition(page, xr) {
  const say = (message) =>
    page.evaluate(
      ({ xr, message }) => {
        (xr ? window.guide : window.session).onMessage({ source: 'user', message });
      },
      { xr, message },
    );
  const wait = (fragment) =>
    page.waitForFunction(
      ({ xr, fragment }) => (xr ? window.messages : window.updates)?.some((m) => m.includes(fragment)),
      { xr, fragment },
    );
  await page.evaluate((xr) => {
    window.orbitScene = () =>
      xr ? window.scene : window.scenes.findLast((s) => s.getObjectByName('resonance-plane-io'));
    window.positions = () =>
      ['io', 'europa', 'ganymede'].map((id) =>
        orbitScene()
          .getObjectByName('resonance-plane-' + id)
          .children.find((o) => o.isGroup)
          .position.toArray(),
      );
  }, xr);
  const positions = () => page.evaluate(() => positions());
  await say('Show me how Jupiter’s moons influence one another');
  await page.waitForFunction(() => orbitScene()?.getObjectByName('resonance-plane-io') != null);
  await page.waitForFunction(() => !!orbitScene().getObjectByName('Gravity toward io'));
  // Change both the highlighted pair and orbital phase in one request.
  for (const [text, stop, pair, other, direction] of [
    ['Show me when Europa and Ganymede are farthest apart', 'weakest', 'Europa and Ganymede', 'europa', -1],
    ['Show me the strongest pull between Ganymede and Io', 'strongest', 'Io and Ganymede', 'io', 1],
  ]) {
    await say(text);
    await wait('Held at ' + stop + ' modeled pull between ' + pair);
    await page.waitForFunction(({ other, direction }) => {
      const marker = id => orbitScene().getObjectByName('Gravity toward ' + id);
      const a = marker(other), b = marker('ganymede');
      return a?.visible && b?.visible && !marker(other === 'io' ? 'europa' : 'io')
        && Math.abs(Math.cos(a.position.angleTo(b.position)) - direction) < 1e-6;
    }, { other, direction });
    const snapshot = await positions();
    await page.waitForTimeout(300);
    assert.deepEqual(await positions(), snapshot, 'pair did not hold');
  }
  await say('Show me the pull between Io and Europa');
  await page.waitForFunction(() => !orbitScene().getObjectByName('Gravity toward ganymede'));
  await say('Show me the strongest pull');
  await wait('Held at strongest modeled pull between Io and Europa');
  await page.waitForTimeout(500);
  const held = await positions();
  await say('Show me Io’s tides');
  await page.waitForTimeout(3200);
  assert.deepEqual(await positions(), held, 'lost the held orbital phase entering Io');
  await page.waitForFunction(() => !!orbitScene().getObjectByName('Jupiter tidal field'));
  await page.screenshot({ path: '/tmp/io-transition-' + (xr ? 'xr' : 'screen') + '.jpg' });
  await say('Show me Europa’s tide on Io');
  await page.waitForFunction(()=>orbitScene().getObjectByName('europa tidal field')?.material.uniforms.companion.value);
  await page.waitForTimeout(350);
  const field = () => page.evaluate(() => {
    const scene=orbitScene();
    const u=scene.getObjectByName('europa tidal field').material.uniforms;
    const position=id=>scene.getObjectByName('resonance-plane-'+id).children.find(o=>o.isGroup)
      .getWorldPosition(scene.position.clone());
    const a=position('io'), b=position('europa');
    const center=scene.getObjectByName('resonance-plane-io').getWorldPosition(a.clone());
    const angle=a.clone().sub(center).angleTo(b.clone().sub(center));
    const separation=Math.sqrt(421800**2+671100**2-2*421800*671100*Math.cos(angle));
    return {value:u.strength.value, expected:(249300/separation)**3, error:u.direction.value.angleTo(b.sub(a))};
  });
  const closest=await field();
  console.log('Europa tide at closest approach',closest);
  assert.ok(closest.error<1e-6 && Math.abs(closest.value-1)<1e-6);
  assert.deepEqual(await positions(), held);
  await page.screenshot({path:'/tmp/neighbour-'+(xr ? 'xr' : 'screen')+'.jpg',quality:96});
  await say('How strong is Europa’s tide on Io?');
  await wait('8,200 times');
  await say('Show Jupiter’s tide on Io');
  await page.waitForFunction(()=>!!orbitScene().getObjectByName('Jupiter tidal field'));
  assert.deepEqual(await positions(),held);
  await say('How strong is Jupiter’s tide on Io right now?');
  await wait('100% of its maximum');
  await say('How strong is Jupiter’s tide on Europa right now?');
  await wait('60% of its maximum');
  await say('Go back');
  await page.evaluate((xr) => (xr ? window.guide : window.session).clientTools.go_back({}), xr);
  await page.waitForFunction(() => !!orbitScene().getObjectByName('Gravity toward io'));
  await page.waitForTimeout(550);
  assert.deepEqual(await positions(), held, 'lost the held orbital phase returning to Jupiter');
  await say('Compare circular orbits');
  await page.waitForTimeout(900);
  const circular = await positions();
  await say('Show me Io’s tides');
  await page.waitForTimeout(750);
  assert.deepEqual(await positions(), circular, 'entering Io restarted the circular comparison');
  await say('How strong is Jupiter’s tide on this moon?');
  await wait('77% of its maximum');
  await say('Show me Europa’s tide on Io');
  await page.waitForFunction(()=>!!orbitScene().getObjectByName('europa tidal field'));
  await say('Resume');
  await page.waitForTimeout(500);
  const samples=[];
  for(let i=0;i<9;i++){
    samples.push(await field());
    await page.waitForTimeout(90);
  }
  console.log('Moving field',samples[0],samples.at(-1));
  assert.ok(samples.every(v=>v.error<1e-6 && Math.abs(v.expected-v.value)<1e-6));
  assert.ok(Math.abs(samples[0].value-samples.at(-1).value)>.001);
  await page.screenshot({path:'/tmp/neighbour-moving-'+(xr?'xr':'screen')+'.jpg',quality:96});
  const moving = await positions();
  assert.notDeepEqual(moving, circular);
  await say('Show me the weakest tide');
  await wait('Held at weakest modeled tide between Io and Europa');
  const weak = await field();
  assert.ok(Math.abs(weak.value - (249300/1092900)**3)<1e-6);
  const atOpposition = await positions();
  await say('How much does it change?');
  await wait('84 times as strong');
  assert.deepEqual(await positions(),atOpposition);
  await say('Show the strongest tide');
  await wait('Held at strongest modeled tide between Io and Europa');
  const strong = await field();
  assert.ok(Math.abs(strong.value-1)<1e-6);
  console.log('Direct tide range',weak, strong);
  await say('Resume');
  await page.waitForTimeout(500);
  await say('Show me Europa’s tides');
  await page.waitForTimeout(800);
  const after = await positions();
  for (const [i, xyz] of after.entries()) {
    assert.ok(Math.abs(Math.hypot(...xyz) - Math.hypot(...circular[i])) < 1e-6);
    assert.notDeepEqual(xyz, moving[i]);
  }
  console.log('Moving circular handoff kept all radii and continued playback');
  console.log('Held geometry survived the trip to Io and back', held);
}

export async function checkPullReturn(page, say, select) {
  const xr = !!select;
  await page.evaluate(xr => {
    window.readPass = () => {
      const s = xr ? window.scene : window.scenes.findLast(s => s.getObjectByName('resonance-plane-io'));
      const point = id => s.getObjectByName('resonance-plane-'+id).children.find(o=>o.isGroup).position.toArray();
      return {
        positions: ['io','europa','ganymede'].map(point),
        count: s.getObjectByName('Orbit count io')?.material.uniforms.completed.value,
        force: s.getObjectByName('Gravity toward io')?.material.uniforms.force.value,
      };
    };
  }, xr);
  await page.waitForFunction(()=>readPass().count !== undefined && readPass().force > .99999);
  const held = await page.evaluate(()=>readPass());
  const capture = async stop => {
    if(process.env.SHOTS) await page.screenshot({path:'/tmp/pull-return-'+(xr ? process.env.ROOM_GUIDE?'room':'vr':'screen')+'-'+stop+'.png'});
  };
  await capture('held');
  await say('Show them on opposite sides');
  await page.waitForFunction(xr => (xr ? window.messages : window.updates).some(m=>m.includes('Held at weakest modeled pull between Io and Europa')),xr);
  await page.waitForFunction(()=>readPass().force < .053);
  await capture('far');
  if (select) {
    await say('Show controls');
    await page.waitForTimeout(400);
    await select('Return to this alignment');
  } else await say('Go back to that alignment');
  await page.waitForFunction(n=>readPass().count === n && readPass().force > .99999,held.count);
  await page.waitForTimeout(320);
  const back = await page.evaluate(()=>readPass());
  assert.deepEqual(back.positions, held.positions);
  assert.equal(back.count, held.count);
  assert.ok(Math.abs(back.force - held.force) < 1e-9);
  await capture('back');
  console.log('Restored counted alignment', held);
}

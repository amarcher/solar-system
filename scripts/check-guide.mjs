import { checkSpokenStops } from './check-spoken-stops.mjs';
import { checkNamedHeadlines } from './check-named-headlines.mjs';
import { journeyVoice } from './journey-voice.mjs';
import { checkNewsTool } from './check-news-tool.mjs';
import { checkPortraitGuide } from './check-portrait-guide.mjs';
import {ringPoint} from './ring-point.mjs';
import {checkPullTransition, checkPullReturn} from './check-pull-transition.mjs';
import { checkMoonReading } from './check-moon-reading.mjs';
// Run with a Vite dev server and VITE_ELEVENLABS_AGENT_ID=local-scripted-session.
// Only the microphone and conversation transport are stand-ins. All scene
// transitions, commands, callbacks and rendering go through the application.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const base = new URL(process.argv[2] ?? 'http://localhost:4324');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ baseURL: base.href, viewport: { width: 1060, height: 702 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /THREE|update depth|React has detected/i.test(m.text()))
      errors.push(m.text().slice(0, 150));
  });
  await p.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.origin !== base.origin) return route.abort();
    if (u.pathname === '/api/stella-status') return route.fulfill({ json: { available: true } });
    if (u.pathname.endsWith('/@elevenlabs/client/dist/platform/web/index.js'))
      return route.fulfill({
        contentType: 'application/javascript',
        body: `
   export const Conversation={async startSession(opts){
     if(opts.agentId!=='local-scripted-session')throw Error('Use the scripted agent ID');
     window.updates=[];window.session=opts;opts.onConnect();
     return {sendContextualUpdate(message){window.updates.push(message)},async endSession(){opts.onDisconnect({reason:'user'});window.ended=true}}
   }}`,
      });
    return route.continue();
  });
  await p.addInitScript(() =>
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: async () => ({ getTracks: () => [] }) },
    }),
  );
  p.setDefaultTimeout(14000);
  await p.addInitScript(() => {
    window.scenes = [];
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({detail}) => {
      if (detail.isScene) window.scenes.push(detail);
    });
  });
  if (process.env.ICE_MEASURE) {
    await p.goto('/planets/saturn?breakup=both', {waitUntil:'networkidle'});
    const button = name => p.getByRole('button',{name,exact:true});
    await button('Follow two pieces').waitFor();
    await button('Talk to Stella').click();
    await p.waitForFunction(()=>window.session);
    const ask = async (message, answer) => {
      await p.evaluate(message => {
        updates.length=0;
        session.onMessage({source:'user',message});
      },message);
      await p.waitForFunction(s=>updates.some(text=>text.includes(s)),answer);
    };
    const distance = (name,m) => p.waitForFunction(
      ([name,m])=>scenes.some(scene=>scene.getObjectByName(name+' fragment distance')?.userData.metres===m),[name,m]);
    await ask('Show me when they’re a kilometer apart.', 'close orbit 1000 m');
    await distance('Close',1000);
    const time=()=>p.getByRole('slider').inputValue();
    const held=await time();
    assert(Number(held)>52 && Number(held)<53);
    await ask('How far apart are they now?', 'wide orbit');
    assert.equal(await time(),held);
    await ask('Resume','Three simulated hours');
    await ask('Pause when they are two kilometers apart','Playback will pause at 2000 m');
    await distance('Close',2000);
    await button('Resume breakup').waitFor();
    await ask('Show me the end','close orbit 7281 m');
    await distance('Close',7281);
    await distance('Wide',624);
    await ask('Move farther from Saturn','Wide orbit, 215,000');
    await ask('Show me when they are 1 km apart','do not reach');
    assert.equal(await time(),'180');
    await ask('Hide the trails','follow two pieces');
    await button('Follow two pieces').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Web distance readout, seek, automatic stop and unreachable target passed');
    await browser.close();
    process.exit(0);
  }
  if(process.env.JOURNEY_VOICE){
    await p.addInitScript(journeyVoice,'local');
    await p.goto('/?scene=kraken&journey=outer-worlds',{waitUntil:'networkidle'});
    const press=name=>p.getByRole('button',{name,exact:true}).first().click();
    await press('About this stop · Kraken Mare');
    await press('Narrate journey');
    await p.waitForFunction(()=>readings[0]?.starts);
    await p.keyboard.press('v');
    await press('Talk to Stella');
    await p.waitForFunction(()=>window.session && readings[0].canceled);
    await p.evaluate(()=>session.onMessage({source:'user',message:'Next stop'}));
    await p.getByRole('button',{name:'About this stop · Saturn’s rings'}).waitFor();
    await p.waitForTimeout(700);
    assert.equal(await p.evaluate(()=>readings.length),1);
    await press('About this stop · Saturn’s rings');
    assert.equal(await p.getByRole('button',{name:'Narrate journey'}).count(),0);
    assert.deepEqual(errors,[]);
    console.log('Local speech yielded to Stella, who moved the visitor to Saturn without competing narration');
    await browser.close();
    process.exit(0);
  }
  if(process.env.WELCOME){
    for(const [request,cue] of [['Familiar','Turning toward Earth’s night side'],['The second one','Kraken Mare, Titan'],['Somewhere a little terrifying','Flying over Io']]){
      await p.goto('/',{waitUntil:'networkidle'});
      await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
      await p.waitForFunction(()=>window.session);
      assert.match(await p.evaluate(()=>session.overrides.agent.firstMessage),/familiar.*beautiful.*terrifying/);
      const ask=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
      if(request==='The second one'){
        await ask('What are my options?');
        await p.waitForFunction(()=>updates.some(t=>t.includes('Ask which one')));
        assert.equal(new URL(p.url()).pathname,'/');
      }
      await ask(request);
      await p.waitForFunction(cue=>updates.some(t=>t.includes(cue)),cue);
      assert.match(await p.evaluate(()=>session.clientTools.navigate_to_planet({name:'Mars'})),/already handled/);
      await p.waitForTimeout(2700);
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/arrival-'+request.split(' ')[0]+'.jpg',quality:95});
      const expected=request==='Familiar'?'/planets/earth?shot=night':request==='The second one'?'/?scene=kraken':'/?scene=io-plains';
      assert.equal(new URL(p.url()).pathname + new URL(p.url()).search, expected);
      console.log(request,p.url());
      assert.deepEqual(errors,[]);
    }
    await browser.close();
    process.exit(0);
  }
  if (process.env.APOLLO) {
    await p.goto('/',{waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    await say('Show me the Apollo 11 photo');
    await p.getByRole('button',{name:'Find Neil Armstrong'}).waitFor();
    await say('Where is Neil Armstrong?');
    await p.getByRole('button',{name:'Full image'}).waitFor();
    await p.waitForFunction(()=>updates.some(t=>t.includes('Centered on the visor')));
    await say('Back to the Moon');
    await p.locator('.jupiter-photo').waitFor({state:'detached'});
    assert.equal(new URL(p.url()).pathname,'/planets/earth/moons/moon');
    assert.deepEqual(errors,[]);
    await say('Show me the scenes');
    await p.locator('[data-scene-id="orion-flyby"]').waitFor();
    await say('Preview Earthset');
    await p.waitForFunction(()=>document.querySelector('[data-scene-id="orion-flyby"] video')?.currentTime>.15);
    await say('Open Earthset');
    await p.locator('.flyby input').waitFor();
    await say('Back to the Moon');
    await p.locator('.flyby input').waitFor({state:'detached'});
    await p.getByRole('button',{name:'Explore scenes at The Moon'}).waitFor();
    assert.equal(new URL(p.url()).pathname,'/planets/earth/moons/moon');
    assert.deepEqual(errors,[]);
    console.log('Apollo 11 reflection, Earthset preview, flight and voice return to Moon passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.SELFIE || process.env.ODYSSEY || process.env.EARTHSET || process.env.HAUMEA) {
    const checkPlate = process.env.SELFIE ? (await import('./check-selfie.mjs')).checkSelfie : process.env.EARTHSET ? (await import('./check-earthset.mjs')).checkEarthset : process.env.HAUMEA ? (await import('./check-haumea.mjs')).checkHaumea : (await import('./check-odyssey.mjs')).checkOdyssey;
    await p.goto('/',{waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    await checkPlate(p, message=>p.evaluate(message=>session.onMessage({source:'user',message}),message), false);
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if(process.env.JUNO_STORY){
    await p.route('**/api/astronomy-news',r=>r.fulfill({status:503,json:[]}));
    await p.goto('/',{waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=text=>p.waitForFunction(text=>updates.some(t=>t.includes(text)),text);
    try{
      await say('Any news about Juno?');
      await wait('December 12, 2024');
      await p.getByText('NASA archive · Juno (2024)',{exact:false}).waitFor();
      await say('Open the Juno story');
      const title=p.getByText('How Juno looked inside Io without landing');
      await title.waitFor();
      const card=p.getByRole('button',{name:'Look inside Io'});
      await card.hover();
      await card.locator('video[data-ready=true]').waitFor();
      await p.waitForFunction(()=>document.querySelector('.news-reader__model video')?.currentTime>.25);
      await say('How did Juno measure that?');
      await wait('radio signals from Juno and Galileo');
      await title.waitFor();
      await say('Show me inside Io');
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Io mantle')));
      await say('Turn off resonant tugs');
      await wait('Resonant tugs off');
      await say('Back to the story');
      await title.waitFor();
      await p.waitForURL('**/*story=juno-io');
      assert.deepEqual(errors,[]);
      console.log('Juno feed outage, archived report, evidence, Io experiment and return passed');
    }catch(e){console.log(p.url(),await p.evaluate(()=>updates.slice(-4).map(s=>s.slice(0,180))),errors);throw e}
    await browser.close();
    process.exit(0);
  }
  if (process.env.AURORA) {
    await p.goto('/',{waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const ribbons=count=>p.waitForFunction(count=>scenes.some(s=>s.getObjectByName('ganymede-aurora')?.count===count),count);
    try {
      await say('Open the Ganymede story');
      await p.waitForURL('**/*story=ganymede-aurora');
      await say('Show me the aurora model');
      await ribbons(4);
      await say('What if there were no ocean?');
      await ribbons(6);
      await p.waitForFunction(()=>updates.some(m=>m.includes('gold trace follows')));
      const previous = await p.evaluate(()=>updates.length);
      await say('Why do they sway?');
      await p.waitForFunction(n=>updates.slice(n).some(m=>m.includes('2 degrees') && m.includes('6 degrees')), previous);
      await say('Show me what Hubble saw');
      await p.waitForFunction(()=>updates.some(m=>m.includes('Ganymede composite released')));
      await say('Zoom in');
      await p.waitForFunction(()=>updates.some(m=>m.includes('A detail is enlarged')));
      await say('Back to Ganymede');
      await p.waitForFunction(()=>!document.querySelector('img[src$="ganymede-stis.jpg"]'));
      await ribbons(6);
      await say('Hide the gold trace');
      await ribbons(4);
      await say('Back to the story');
      await p.waitForURL('**/*story=ganymede-aurora');
      await p.getByRole('button',{name:'Open Ganymede’s aurora model'}).waitFor();
      await p.keyboard.press('Escape');
      await say('Show me Ganymede’s auroras');
      await ribbons(4);
      await p.goBack();
      await p.waitForFunction(()=>!location.search && location.pathname==='/');
      assert.deepEqual(errors,[]);
      console.log('Ganymede voice arrival, ocean comparison and restore passed');
    } finally { console.log(await p.evaluate(()=>updates.slice(-4).map(m=>m.slice(0,130)))) }
    await browser.close();process.exit(0);
  }
  if(process.env.IO_SECTION){
    await p.goto('/',{waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    try{
      await say('Show me inside Io');
      await wait('[Inside Io]');
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Io mantle')));
      await say('Why does Io heat up?');
      await wait('Internal friction');
      await say('Show me the outbound flex peak');
      await p.waitForFunction(()=>updates.some(s=>s.includes('Paused on the outbound flex peak')));
      await say('Show me the next flex peak');
      await p.waitForFunction(()=>updates.some(s=>s.includes('Paused on the inbound flex peak')));
      await say('What if we halve Io’s eccentricity?');
      await wait('one quarter');
      assert.equal(await p.evaluate(()=>scenes.some(s=>s.getObjectByName('Io tidal power')?.visible)),false);
      await say('Halve Io’s eccentricity');
      await wait('Holding Io at half');
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Io tidal power')?.material.uniforms.power.value===.25));
      await say('How much tidal heating is left?');
      await wait('about 25%');
      await say('Restore the original orbit');
      await p.waitForFunction(()=>updates.some(s=>s.includes('Restored Io’s original illustrated orbit')));
      await p.waitForFunction(()=>!scenes.some(s=>s.getObjectByName('Io tidal power')?.visible));
      await say('Resume');
      await say('Turn off resonant tugs');
      await wait('Resonant tugs off');
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Io mantle')?.children[0].children[0].material.uniforms.oval.value<.75));
      await say('How oval is the orbit now?');
      await wait('original eccentricity');
      await say('Restore resonant tugs');
      await wait('Resonant tugs on');
      await say('Compare circular orbits');
      await wait('Circular comparison');
      await say('Close the cutaway');
      await p.waitForFunction(()=>!scenes.some(s=>s.getObjectByName('Io mantle')));
      await say('Restore eccentric orbits');
      await wait('Repeated moon-to-moon tugs');
      await say('What if Europa and Ganymede stopped tugging on Io?');
      await wait('Without the repeated tugs');
      assert.ok(!await p.evaluate(()=>scenes.some(s=>s.getObjectByName('Io mantle'))));
      await say('Show me what happens if Europa and Ganymede stop tugging on Io');
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Io original orbit')?.visible));
      await say('Restore the tugs');
      await wait('Resonant tugs on');
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Io original orbit')?.visible===false));
      await say('Close the cutaway');
      await p.waitForFunction(()=>!scenes.some(s=>s.getObjectByName('Io mantle')));
      await say('Open Io’s interior');
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Io mantle')));
      assert.deepEqual(errors,[]);
      console.log('Inside Io, cause, comparison and return passed');
    } finally {console.log(await p.evaluate(()=>updates.slice(-3).map(u=>u.slice(0,150))))}
    await browser.close();process.exit(0);
  }
  if (process.env.HOME_JOURNEY || process.env.FOOTPRINT_JOURNEY || process.env.IMPOSSIBLE_JOURNEY) {
    const robots=!!process.env.FOOTPRINT_JOURNEY;
    const title=process.env.IMPOSSIBLE_JOURNEY?'The Impossible Worlds':robots?'The Human Footprint':'The Long Way Home';
    const count=process.env.IMPOSSIBLE_JOURNEY||robots?5:6;
    await p.goto('/',{waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    try{
      await say('Stella, start '+title);
      for(let n=1;n<=count;n++){
        await wait(title+' '+n+' of '+count);
        if(count===6 && n===1){
          await say('Send a flash from the Sun');
          await wait('One flash spreads');
          await p.waitForSelector('.journey-light');
          await p.waitForTimeout(1500);
          await say('Where is the flash?');
          await wait('Jupiter is next');
          await say('Hide the flash');
          await p.waitForSelector('.journey-light',{state:'detached'});
        }
        if(count===5 && n===1){
          await say('Show me this step');
          await wait(robots?'Perseverance left those paired tracks':'Follow the Sun from its first peek');
        }
        if(n===3){
          await say('Pause journey');
          await wait('Journey paused');
          await say('Resume journey');
          await wait(title+' 3 of '+count);
        }
        if(n<count)await say('Next stop');
      }
      await say('End journey');
      await p.locator('.journey').waitFor({state:'detached'});
      if(count===6)await p.getByRole('button',{name:'Find in sky'}).waitFor();
      assert.deepEqual(errors,[]);
    }finally{console.log(await p.evaluate(()=>updates.slice(-3).map(u=>u.slice(-230))))}
    await browser.close();process.exit(0);
  }
  if (process.env.SHADOW_JOURNEY) {
    await p.goto('/',{waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    try{
      await say('Start Standing in the Shadow');
      await wait('Standing in the Shadow 1 of 3');
      await say('Next stop');
      await wait('Standing in the Shadow 2 of 3');
      await say('Show me this step');
      await wait('Only then is the whole Moon');
      await say('Pause journey');
      await wait('Journey paused');
      await say('Resume journey');
      await wait('Standing in the Shadow 2 of 3');
      await say('Next stop');
      await wait('Standing in the Shadow 3 of 3');
      await say('End journey');
      await p.locator('.journey').waitFor({state:'detached'});
      console.log('Stella guided all three eclipse perspectives');
    } finally {console.log(await p.evaluate(()=>updates.slice(-2).map(s=>s.slice(-310))))}
    await browser.close();
    process.exit(0);
  }
  if (process.env.RING_SHADOW) {
    await p.goto('/planets/saturn?rings=1', {waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Skip approach'}).click();
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    try{
      await say('Enter Saturn’s shadow');
      await wait('Saturn is blocking the Sun');
      await say('Why did the ice go dark?');
      await wait('cuts off direct sunlight');
      await say('Restore sunlight');
      await wait('The nearby ice is in sunlight');
      await say('Pause at contact');
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('A ring ice')?.parent.position.y===0));
      await say('Are those cracks real?');
      await wait('imagined these chips');
      await say('Zoom in on the ice');
      await wait('Magnifying the ice');
      await say('Zoom out');
      await wait('Restoring the wide view');
      await say('Two seconds before impact');
      await wait('Gold measures the gap');
      await say('Pause at contact');
      await wait('Paused at contact');
      await say('Two seconds after impact');
      await wait('perfectly elastic gap');
      await say('Back to Saturn');
      await p.locator('.ice-view').waitFor({state:'detached'});
      assert.deepEqual(errors,[]);
      console.log('Saturn shadow, explanation, sunlight and return passed');
    }finally{ console.log(await p.evaluate(()=>updates.slice(-3).map(t=>t.slice(0,170)))) }
    await browser.close();process.exit(0);
  }
  if (process.env.PALE_DOT) {
    await p.goto('/', {waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=async message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=async text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    try{
      await say('Show me A Pale Blue Dot');
      await wait('[A Pale Blue Dot] A photograph');
      await say('Find Earth');
      await wait('The speck. Paused.');
      await say('Show the flight path');
      await wait('Looking back. Paused.');
      await say('Next stop');
      await wait('Following the light. Paused.');
      await say('Show the Earth and Moon');
      await wait('Two worlds. Paused.');
      await say('Show true scale');
      await wait('Earth to Moon at true scale. Paused.');
      await say('Resume');
      await wait('Two worlds. Playing.');
      await say('Back to the photo');
      await wait('A photograph from space. Paused.');
      await say('Go back');
      await p.waitForFunction(()=>!document.querySelector('dialog.ice-view[open]'));
      assert.equal(new URL(p.url()).pathname,'/planets/earth');
      assert.deepEqual(errors,[]);
      console.log('Stella Pale Blue Dot and back');
    }catch(e){console.log(p.url(),await p.evaluate(()=>updates.slice(-3).map(x=>x.slice(0,180))));throw e}
    await browser.close();
    process.exit(0);
  }
  if (process.env.NEPTUNE_PASS) {
    await p.goto('/', {waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=async message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=async text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    try{
      await say('Show me Voyager two at Neptune');
      await wait('[Voyager 2 ·');
      await say('Closest to Neptune');
      await wait('03:55:40 UTC · Neptune · 29,236');
      await say('Whole path');
      await wait('Whole path.');
      await say('Closest to Triton');
      await wait('09:10:07 UTC · Triton · 39,734');
      await say('Look at Triton');
      await wait('Looking at triton from the probe.');
      await say('Resume');
      await wait('Playing a 12-hour pass');
      await say('Go back');
      await p.waitForFunction(()=>!document.querySelector('dialog.ice-view[open]'));
      assert.equal(new URL(p.url()).pathname,'/planets/neptune');
      assert.deepEqual(errors,[]);
      console.log('Stella Voyager 2 and back');
    }catch(e){console.log(p.url(),await p.evaluate(()=>updates.slice(-3).map(x=>x.slice(0,180))));throw e}
    await browser.close();
    process.exit(0);
  }
  if (process.env.SEASONS || process.env.LUNAR_TIDE) {
    await p.goto('/', {waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=async message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=async text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    try{
      if(process.env.LUNAR_TIDE){
        await say('Move the Moon closer to Earth');
        await wait('192,200 km · 8×');
        await say('Move it farther away');
        await wait('576,600 km · 0.296×');
        await say('Restore the Moon');
        await wait('384,400 km · 1×');
        await say('Go back');
        await wait('[Planetary seasons]');
        await say('Show me lunar tides');
        await wait('[Earth and Moon tides]');
        assert.deepEqual(errors,[]);
        console.log('Lunar tide guide passed');
        await browser.close();process.exit(0);
      }
      await say('Show me a year on Uranus');
      await wait('[Planetary seasons]');
      await say('Northern summer');
      await wait('82.2° N');
      await say('Compare Saturn');
      await wait('26.7° N');
      await say('Compare Earth');
      await wait('23.4° N');
      await say('Remove Earth’s tilt');
      await wait('Hypothetical upright axis');
      await say('Where is the Sun?');
      await wait('Sun over equator');
      await say('Restore natural tilt');
      await wait('23.4° N');
      await say('Equinox');
      await wait('Sun over equator');
      await say('Go back');
      await p.waitForFunction(()=>!document.querySelector('dialog.ice-view[open]'));
      assert.equal(new URL(p.url()).pathname,'/planets/uranus');
      assert.deepEqual(errors,[]);
      await say('Show me Earth without its tilt');
      await wait('Hypothetical upright axis');
      await say('Restore the tilt');
      await wait('Earth comparison follows');
      await say('Go back');
      await p.waitForFunction(()=>!document.querySelector('dialog.ice-view[open]'));
      assert.equal(new URL(p.url()).pathname,'/planets/earth');
      await say('Show me Earth with rings');
      await wait('Imaginary Earth');
      await say('Northern summer');
      await wait('23.4° N');
      await say('Where is the ring shadow?');
      await wait('south at local noon');
      await say('Are those rings real?');
      await wait('Earth has no rings');
      await say('Stand beneath the rings');
      await wait('[Ringed Earth sunset]');
      await say('Go to the equator');
      await wait('overhead as a narrow line');
      await say('Show me 45 degrees north');
      await wait('45° N');
      await say('Back to orbit');
      await p.getByRole('button',{name:'Stand beneath the rings'}).waitFor();
      await say('Remove the rings');
      await p.getByRole('button',{name:'Give Earth rings'}).waitFor();
      await say('Go back');
      await p.waitForFunction(()=>!document.querySelector('dialog.ice-view[open]'));
      assert.deepEqual(errors,[]);
      console.log('Stella planetary seasons, imaginary rings and back');
    }catch(e){console.log(p.url(),await p.evaluate(()=>updates.slice(-3).map(x=>x.slice(0,180))));throw e}
    await browser.close();
    process.exit(0);
  }
  if (process.env.VENUS_DROP) {
    await p.goto('/', {waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=async message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=async text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    try{
      await say('Take me down through the clouds of Venus');
      await wait('Above the clouds descending');
      await say('Stop at Earth pressure');
      await wait('Near Earth pressure paused');
      await say('Show the instruments');
      await p.getByText(/1.01 bar/).waitFor();
      await say('Show me the pressure balloon');
      await wait('100% of initial volume');
      await say('Go to 10 kilometers');
      await wait('47.4 bar');
      await say('Show me the surface');
      await wait('On the surface paused');
      await wait('1.09% of initial volume');
      await say('Match air temperature');
      await wait('2.32% of initial volume');
      await say('Hide balloon');
      await p.waitForURL(u=>!u.searchParams.has('balloon'));
      await say('Go back');
      await p.waitForFunction(()=>!document.querySelector('dialog.ice-view[open]'));
      assert.equal(new URL(p.url()).pathname,'/planets/venus');
      assert.deepEqual(errors,[]);
      console.log('Stella Venus descent and back');
    }catch(e){console.log(p.url(),await p.evaluate(()=>updates.slice(-3).map(x=>x.slice(0,180))));throw e}
    await browser.close();
    process.exit(0);
  }
  if(process.env.MOONFALL){
    await p.clock.setFixedTime(new Date('2026-12-26T12:00Z'));
    await p.route('**/api/astronomy-news',r=>r.fulfill({json:[{
      title:'MoonFall lunar drones',published:'2026-12-23',
      link:'https://www.nasa.gov/missions/moonfall/nasas-moonfall-lunar-drones-taking-shape-at-jpl/',
      excerpt:'Three drones would explore the lunar south pole.',
    }]}));
    await p.goto('/');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text,{timeout:12000});
    try {
      await say('Any news about MoonFall?');
      await wait('72 hours');
      await say('How can they fly without air?');
      await wait('six small rocket engines');
      await say('Show me Shackleton crater');
      await wait('Playing. Overlay off');
      await say('Show three days of sunlight');
      await wait('Three Earth days later');
      if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/comparison.png'});
      await p.mouse.move(510,350);
      await p.getByRole('button',{name:'Restore starting light'}).click();
      await p.getByRole('button',{name:'Show three days of sunlight'}).waitFor();
      await say('Go back');
      await p.waitForURL(url=>url.pathname.endsWith('/moons/moon')&&!url.searchParams.has('site'));
      await p.getByRole('button',{name:'Go back',exact:true}).first().click();
      await wait('72 hours');
      assert.deepEqual(errors,[]);
      console.log('MoonFall report, flight, three days, restore, report return');
    }catch(e){console.log(await p.evaluate(()=>updates.slice(-3)),errors);throw e}
    await browser.close();process.exit(0);
  }
  if(process.env.SHACKLETON){
    await p.clock.setFixedTime(new Date('2026-12-22T12:00Z'));
    await p.route('**/api/astronomy-news',r=>r.fulfill({json:[{
      title:'NASA Awards Contracts to Expand Moon Base Development',published:'2026-12-21',
      link:'https://www.nasa.gov/news-release/nasa-awards-contracts-to-expand-moon-base-development/',
      excerpt:'Voyager Technologies will deliver a payload to the lunar South Pole region.',
    }]}));
    await p.goto('/');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text,{timeout:10000});
    try{
      await say('Any news about the Moon?');
      const model=p.getByRole('button',{name:'Explore Shackleton crater'});
      await model.waitFor({timeout:8000});
      await say('Show me Shackleton crater');
      await wait('Playing. Overlay off');
      await say('Show persistent shadows');
      await wait('Shadow overlay on');
      await say('Pause');
      await wait('Paused. Shadow overlay on');
      await say('Go back');
      await p.waitForURL(url=>url.pathname.endsWith('/moons/moon')&&!url.searchParams.has('site'));
      await p.getByRole('button',{name:'Go back',exact:true}).first().click();
      await model.waitFor({timeout:8000});
      await model.click();
      await wait('Playing. Overlay off');
      assert.deepEqual(errors,[]);
      console.log('Lunar report, Shackleton, shadows, Moon and report return');
    }catch(e){console.log(p.url(),await p.evaluate(()=>updates.slice(-3).map(x=>x.slice(0,210))));throw e}
    await browser.close();process.exit(0);
  }
  if (process.env.MERCURY_DAWN) {
    await p.goto('/', {waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=async message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=async text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    try{
      await say('Show me the double sunrise on Mercury');
      await wait('First sunrise playing');
      await say('Show me the reversal');
      await wait('Sun moving back paused');
      await say('Make the orbit circular');
      await wait('Circular orbit paused');
      await say('Restore the real orbit');
      await wait('Sun moving back paused');
      await say('Show me the second sunrise');
      await wait('Second sunrise paused');
      await say('Show me ice on Mercury');
      await wait('Cold traps highlighted');
      await say('Show me noon');
      await wait('Local noon paused');
      await say('Hide the cold traps');
      await wait('Overlay hidden');
      await say('How can water ice survive?');
      await wait('permanent shadow');
      await say('Show me the double sunrise');
      await wait('Second sunrise paused');
      await say('Go back');
      await p.waitForFunction(()=>!document.querySelector('dialog.ice-view[open]'));
      assert.equal(new URL(p.url()).pathname,'/planets/mercury');
      assert.deepEqual(errors,[]);
      console.log('Stella Mercury, compare and back');
    }catch(e){console.log(p.url(),await p.evaluate(()=>updates.slice(-3).map(x=>x.slice(0,180))));throw e}
    await browser.close();
    process.exit(0);
  }
  if (process.env.OCEANS) {
    await p.goto('/', {waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=async message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=async text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    try{
      await say('Start the Ocean Worlds');
      if (process.env.CHAPTERS) await checkSpokenStops(p, say, wait);
      for(let i=1;i<=5;i++){
        await wait('[The Ocean Worlds '+i+' of 5]');
        console.log('Stella Ocean Worlds',i);
        if(i!==4)await say('Show me this step');
        if(i===2)await wait('Seafloor');
        if(i===5)await wait('Probe lamp off');
        if(i<5)await say('Next stop');
      }
      await say('End journey');
      await p.waitForFunction(()=>!location.search.includes('journey='));
      await say('Show me the cryobot');
      await wait('A cryobot would use heat');
      await p.waitForFunction(()=>location.search.includes('cryobot=1'));
      const dive=p.url();
      await say('Why does Europa have an ocean?');
      await wait('repeating rhythm');
      await say('Is this ocean real?');
      await wait('indirect evidence');
      assert.equal(p.url(),dive);
      await say('Show me why Europa has an ocean');
      for(let i=5;i<=7;i++){
        await wait('[The Dance of the Moons '+i+' of 7]');
        console.log('Europa from tides to water',i);
        if(i<7)await say('Next stop');
      }
      await say('End journey');
      await say('Go back');
      await p.waitForFunction(()=>!document.querySelector('dialog.ice-view[open]'));
      await say('Dive into the ocean of Enceladus');
      await wait('[Beneath the ice of Enceladus]');
      await p.waitForFunction(()=>document.querySelector('dialog.ice-view[open][data-idle]'));
      await p.mouse.move(78,240);
      await p.getByRole('button',{name:'Enable illustrated ocean sounds'}).click();
      await say('What am I hearing?');
      await wait('These sounds are imagined');
      await say('Mute ocean sounds');
      await p.getByRole('button',{name:'Enable illustrated ocean sounds'}).waitFor();
      assert.deepEqual(errors,[]);
    }catch(e){console.log(p.url(),await p.evaluate(()=>updates.slice(-3).map(x=>x.slice(0,180))));throw e}
    await browser.close();
    process.exit(0);
  }
  if (process.env.PLUMES) {
    await p.goto('/', {waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=async message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=async text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    try{
      for(const mode of ['artistic','orrery']){
        if(mode==='orrery'){
          await say('Switch to Orrery');
          await p.evaluate(()=>session.clientTools.switch_view_mode({mode:'orrery'}));
          await p.waitForTimeout(1200);
        }
        await say('Show me the plumes of Enceladus');
        await wait('[Enceladus plumes]');
        await say('Show me the tiger stripes');
        await wait('Looking down on four tiger stripes');
        await say('Compare the grains');
        await wait('145 m/s');
        await say('Show me what Cassini saw');
        await wait('Cassini PIA14599');
        await say('Next photo');
        await wait('Cassini PIA11688');
        await say('Zoom in');
        await wait('Cropped detail');
        await say('Back to the model');
        await wait('145 m/s');
        await say('Fly through the plumes');
        await wait('South polar flyover');
        await say('Why are the rings so thin?');
        await wait('rings line up almost edge-on');
        await say('Show me the ring shadows');
        await wait('Ring shadow detail selected');
        await say('Back to the wide view');
        await p.waitForFunction(()=>updates.slice(-4).some(x=>x.includes('Previous flyover framing restored')));
        await say('Back to Enceladus');
        await p.waitForFunction(()=>!document.querySelector('dialog.ice-view[open]'));
        assert.equal(new URL(p.url()).pathname,'/planets/saturn/moons/enceladus');
        console.log(mode,'Enceladus and back via Stella');
      }
      assert.deepEqual(errors,[]);
    } catch(e){console.log(p.url(),await p.evaluate(()=>updates.slice(-3).map(x=>x.slice(0,120))));throw e}
    await browser.close();
    process.exit(0);
  }
  if (process.env.INTERIOR) {
    await p.goto('/', {waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=async message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=async text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    try{
      for(const mode of ['artistic','orrery']){
        if(mode==='orrery'){
          await say('Switch to Orrery');
          await p.evaluate(()=>session.clientTools.switch_view_mode({mode:'orrery'}));
          await p.waitForTimeout(1200);
        }
        await say('Show me inside Jupiter');
        await wait('[Inside Jupiter]');
        await say('Show me the magnetic field');
        await wait('Metallic hydrogen highlighted');
        await say('Show me Io’s footprint');
        await wait('Io auroral footprint');
        await say('Compare all three footprints');
        await wait('Three auroral footprints');
        await say('Next moon');
        await wait('Europa auroral footprint');
        await say('Show the magnetic field');
        await wait('Metallic hydrogen highlighted');
        await say('What is Jupiter’s core made of?');
        await wait('Answer in place');
        await say('Show me the core');
        await wait('Diffuse core highlighted');
        await say('Back to Jupiter');
        await p.waitForFunction(()=>!document.querySelector('dialog.ice-view[open]'));
        assert.equal(new URL(p.url()).pathname,'/planets/jupiter');
        console.log(mode,'Jupiter and back via Stella');
      }
      assert.deepEqual(errors,[]);
    } catch(e){console.log(p.url(),await p.evaluate(()=>updates.slice(-3).map(x=>x.slice(0,120))));throw e}
    await browser.close();
    process.exit(0);
  }
  if (process.env.NEWS_TOOL) {
    await p.goto('/', {waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    await checkNewsTool(p, false);
    assert.deepEqual(errors, []);
    await browser.close();
    process.exit(0);
  }
  if (process.env.STELLA_TOOLS) {
    // Deliberately skip transcripts. Exercise exactly what a hosted tool
    // invocation would see in a connected browser session.
    const contract=JSON.parse(readFileSync(new URL('../tool_configs/explore_scene.json',import.meta.url),'utf8'));
    const button=name=>p.getByRole('button',{name,exact:true}).first();
    const connect=async path=>{
      await p.goto(path,{waitUntil:'networkidle'});
      if (path.includes('scene=')) {
        await p.locator('.pilot').waitFor({state:'attached'});
        await p.keyboard.press('v');
      }
      await button('Talk to Stella').click();
      await p.waitForFunction(()=>window.session);
    };
    const call=async scene=>{
      assert.ok(contract.parameters.properties.scene.enum.includes(scene),scene+' missing in the tool definition');
      const reply=await p.evaluate(scene=>session.clientTools.explore_scene({scene}),scene);
      console.log(scene,reply.slice(0,95));
      return reply;
    };
    await connect('/');
    assert.match(await call('earth-site'),/tap a place/);
    for (const side of ['night','day']) {
      assert.match(await call('earth-'+side),/Turning toward Earth/);
      await p.waitForURL('**/planets/earth?shot='+side);
    }
    await p.waitForTimeout(2400);
    await p.mouse.click(565,317);
    await button('Sky here').waitFor();
    const site=await p.locator('.world-scenes__coords').innerText();
    assert.match(await call('earth-site'),/Opening Sky/);
    await button('Find in sky').waitFor();
    assert.ok((await p.locator('.observer-picker__toggle').getAttribute('aria-label')).includes(site));
    await connect('/?scene=kraken');
    await p.waitForFunction(()=>updates.some(m=>m.includes('Kraken Mare')));
    assert.match(await call('return-dragonfly'),/illustrated landing/);
    await p.waitForFunction(()=>updates.some(m=>m.includes('When near the parked model')));
    await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Dragonfly LV')?.material.uniforms.parked.value===1));
    assert.match(await call('inspect-dragonfly'),/Inspecting Dragonfly/);
    await p.waitForFunction(()=>updates.some(m=>m.includes('[Inspecting Dragonfly]')));
    const report=await p.evaluate(()=>session.clientTools.get_astronomy_news({}));
    assert.match(report,/NASA Science feed|feed is unavailable/);
    await p.getByRole('dialog',{name:'NASA news'}).waitFor();
    assert.deepEqual(errors,[]);
    console.log('Staged scene and news tools passed without transcript fallback');
    await browser.close();
    process.exit(0);
  }
  if (process.env.CLOUD_MOONS) {
    await p.goto('/planets/jupiter?scene=orbit&clouds=1',{waitUntil:'networkidle'});
    await p.keyboard.press('v');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session && updates.some(m=>m.includes('Staged moonrise')));
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=text=>p.waitForFunction(text=>updates.at(-1)?.includes(text),text);
    const eye=()=>p.evaluate(()=>scenes.map(s=>s.getObjectByName('weather-jupiter')).find(Boolean).material.uniforms.eye.value.toArray());
    const settled=()=>p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('weather-jupiter')?.material.uniforms.opacity.value>.99));
    await settled();
    await say('Hover');
    await wait('Hovering in an illustrated atmosphere');
    await p.waitForTimeout(400);
    const spot=await eye();
    await say('Which moons are up?');
    await wait('At Jupiter’s cloud tops when you asked');
    const report=await p.evaluate(()=>updates.at(-1));
    console.log(report);
    assert.match(report,/Io .*Europa .*Callisto/);
    await say('Where is Ganymede?');
    await wait('Ganymede is below the horizon');
    await say('Focus on Europa');
    await wait('orbital detour');
    await p.waitForTimeout(2200);
    await say('Back to the clouds');
    await wait('Hovering in an illustrated atmosphere');
    await settled();
    await p.waitForTimeout(2400);
    const returned=await eye();
    const drift=Math.hypot(...returned.map((v,i)=>v-spot[i]));
    console.log('Cloud hover drift',drift);
    assert.ok(drift<.0001);
    await say('How hard are Io and Europa pulling on each other?');
    await wait('two forces are equal');
    console.log(await p.evaluate(()=>updates.at(-1)));
    await say('Which moon raises the strongest tide on Io?');
    await wait('Jupiter’s tide was about');
    await say('Show the pull between Io and Europa');
    await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Gravity toward io') && s.getObjectByName('Gravity toward europa')));
    await p.waitForTimeout(2600);
    const strength=()=>p.evaluate(()=>scenes.map(s=>s.getObjectByName('Gravity toward io')).find(Boolean).material.uniforms.force.value);
    const force=await strength();
    assert.ok(force>.5 && force<1);
    if (process.env.SHOTS) await p.screenshot({path:'/tmp/sky-pull.png'});
    await p.waitForTimeout(400);
    assert.ok(Math.abs(force-await strength())<.0001);
    await say('Back to the clouds');
    await settled();
    await p.waitForTimeout(1900);
    assert.ok(Math.hypot(...(await eye()).map((v,i)=>v-spot[i]))<.0001);
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.COAST_CRAFT) {
    await p.goto('/?scene=kraken&rain=1',{waitUntil:'networkidle'});
    await p.keyboard.press('v');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session && updates.some(m=>m.includes('Kraken Mare')));
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const shot=async label=>{
      await p.waitForTimeout(750);
      if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'-'+label+'.png'});
    };
    const coastPosition=async()=>{
      await p.waitForFunction(()=>scenes.some(s=>{
        const u=s.getObjectByName('Dragonfly LV')?.material.uniforms;
        return u?.mare.value && u.rain.value>0;
      }));
      return p.evaluate(()=>scenes.map(s=>s.getObjectByName('Dragonfly LV')).find(Boolean).material.uniforms.gridCenter.value.toArray());
    };
    await say('Show me the narrows');
    await shot('coast');
    await say('Inspect Dragonfly');
    await shot('inspect');
    const reply=await p.evaluate(()=>updates.at(-1));
    console.log(reply.slice(0,150));
    assert.ok(reply.includes('Inspecting Dragonfly'));
    await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Dragonfly LV')?.material.uniforms.parked.value===1));
    await say('Back to my spot');
    await p.waitForFunction(()=>updates.at(-1)?.includes('Kraken Mare'));
    await shot('back');
    const spot=await coastPosition();
    await say("Show me Dragonfly’s drill");
    await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Dragonfly LV')?.material.uniforms.craftFocus.value===3));
    await shot('drill');
    await say('Back to my spot');
    await p.waitForFunction(()=>updates.at(-1)?.includes('Kraken Mare'));
    assert.deepEqual(await coastPosition(),spot);
    assert.deepEqual(errors,[]);
    console.log('Coast inspection, drill and return passed',spot);
    await browser.close();
    process.exit(0);
  }
  if (process.env.DRAGNS) {
    const link = 'https://science.nasa.gov/directorates/smd/nasas-dragonfly-gears-up-to-probe-titan-element-by-element/';
    await p.clock.setFixedTime(new Date('2026-12-21T12:00Z'));
    await p.route('**/api/astronomy-news', r=>r.fulfill({json:[{
      title:'NASA’s Dragonfly Gears Up to Probe Titan, Element by Element', published:'2026-12-18', link,
      excerpt:'Engineers on Earth installed DraGNS on Dragonfly.',
    }]}));
    await p.goto('/');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const story=p.getByRole('button',{name:'See how DraGNS works'});
    await say('Any Dragonfly news?');
    await story.waitFor();
    await story.click();
    const signals=()=>p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('DraGNS signals')?.instanceColor));
    await signals();
    await say('Show me the drill');
    await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Titan grains')?.instanceColor));
    await say('Show me the detectors');
    await signals();
    await say('Back to the story');
    await story.waitFor();
    await say('Show me that instrument');
    await signals();
    await p.goBack();
    await story.waitFor();
    assert.deepEqual(errors,[]);
    console.log('Dragonfly news, detectors, drill and story return passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.NEWS_WORLDS) {
    const link='https://science.nasa.gov/earth/earth-observatory/a-gold-view-of-the-blue-planet/';
    const date='2026-12-18';
    if (process.env.NEWS_WORLDS !== 'live') {
      await p.clock.setFixedTime(new Date(date+'T15:00Z'));
      await p.route('**/api/astronomy-news',r=>r.fulfill({json:[{
        title:'A Gold View of the Blue Planet', published: date, link,
        excerpt:'ESCAPADE flew past Earth en route to the Red Planet.',
      }, ...['The moon Titan', 'Lunar terrain', 'Martian dunes'].map((title,i) => ({
        title, published: date, excerpt:'Test fixture.', link:'https://science.nasa.gov/missions/test-'+i+'/',
      }))]}));
    }
    await p.goto('/');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const tool=(name,params)=>p.evaluate(([name,params])=>session.clientTools[name](params),[name,params]);
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait=s=>p.waitForFunction(s=>updates.some(text=>text.includes(s)),s);
    // Use the current hosted tool set. Neither new client tool needs to be called.
    await tool('set_time_speed',{speed:'paused'});
    await tool('set_time',{date:'2040-01-02T03:04:00Z'});
    await wait('2040-01-02');
    await say('Any ESCAPADE news?');
    const reader=p.getByRole('dialog',{name:'NASA news'});
    const article=reader.locator('a[href="'+link+'"]');
    await article.waitFor();
    await wait('Related models available on request: Earth, Mars');
    await say('Compare both images');
    const slider = reader.getByRole('slider', { name:'Compare visible and infrared views of Earth' });
    await slider.waitFor();
    await say('Show me infrared');
    await p.waitForFunction(input => input.value === '100', await slider.elementHandle());
    await say('Show me visible light');
    await p.waitForFunction(input => input.value === '0', await slider.elementHandle());
    await say('When were these pictures taken?');
    await wait('November 9, 2026');
    await say('Back to the report');
    await slider.waitFor({state:'detached'});
    await say('When was this published?');
    await wait('NASA published this report on '+date);
    assert.match(await tool('set_time',{date:date+'T00:00:00Z'}),/already handled/);
    assert.match(await tool('navigate_to_planet',{name:'Mars'}),/already handled/);
    await article.waitFor();
    await say('Take me there');
    await wait('Which world');
    await article.waitFor();
    if (process.env.SHOTS) await p.screenshot({path:'/tmp/news-choice32.jpg'});
    await say('The second one');
    await p.waitForURL('**/planets/mars');
    await say('Back to the story');
    await article.waitFor();
    await reader.getByRole('button',{name:'Explore Earth'}).click();
    await p.waitForURL('**/planets/earth');
    await p.goBack();
    await article.waitFor();
    await p.keyboard.press('Escape');
    if (process.env.NEWS_WORLDS !== 'live') {
      for (const [topic, title, request, path] of [
        ['lunar', 'Lunar terrain', 'Fly me to the Moon', '/planets/earth/moons/moon'],
        ['Titan', 'The moon Titan', 'Take me to that moon', '/planets/saturn/moons/titan'],
        ['Martian', 'Martian dunes', 'Fly me to Mars', '/planets/mars'],
      ]) {
        await say('Any ' + topic + ' news?');
        if (topic === 'Martian') {
          await article.waitFor();
          await say('Next story');
        }
        const headline = reader.getByRole('link', {name:title, exact:true});
        await headline.waitFor({timeout:5000});
        await say(request);
        await p.waitForURL('**' + path, {timeout:5000});
        await say('Back to the story');
        await headline.waitFor({timeout:5000});
        await p.keyboard.press('Escape');
        console.log(topic, 'report round trip passed');
      }
    }
    await p.getByRole('button',{name:'Time controls',exact:true}).click();
    assert.match(await p.locator('.time-controls__display').innerText(),/2040.*03:04 UTC/s);
    assert.deepEqual(errors,[]);
    console.log('ESCAPADE → publication date → choice → Mars → report → Earth → report, 2040 clock unchanged');
    await browser.close();
    process.exit(0);
  }
  if (process.env.DRAFT) {
    for (const path of ['/', '/?scene=europa']) {
      await p.goto(path,{waitUntil:'networkidle'});
      if(path!=='/') {
        await p.keyboard.press('m');
        await p.getByRole('button',{name:'More',exact:true}).click();
      }
      const button = name=>p.getByRole('button',{name,exact:true}).first();
      await button('Talk to Stella').click();
      await p.waitForFunction(()=>window.session);
      const say = message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
      await say('Create a 30-second journey from Europa’s surface to a view of Jupiter’s three resonant moons. Keep Jupiter in frame as we rise.');
      const ready = p.locator('button[aria-label="Render MP4"]:enabled');
      await ready.waitFor();
      assert.equal(await button('30s').getAttribute('aria-pressed'),'true');
      await say('Make it vertical with music');
      await p.locator('button[aria-label="Include tidal music"][aria-pressed=true]').waitFor();
      await ready.waitFor();
      assert.equal(await button('Change framing').textContent(),'9:16');
      await say('Make it 15 seconds without music');
      await p.locator('button[aria-label="Include tidal music"][aria-pressed=false]').waitFor();
      assert.equal(await button('15s').getAttribute('aria-pressed'),'true');
      await button('Change framing').click();
      await ready.waitFor();
      assert.equal(await button('Change framing').textContent(),'16:9');
      await say('Back');
      await p.locator('dialog.scene-photo').waitFor({state:'detached'});
      assert.deepEqual(errors,[]);
      console.log('Draft, revisions and close without render',path);
    }
    await browser.close();process.exit(0);
  }
  if (process.env.EUROPA_RISE) {
    await p.goto('/?scene=europa',{waitUntil:'networkidle'});
    await p.keyboard.press('m');
    await p.getByRole('button',{name:'More',exact:true}).click();
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say = message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    await say('Rise from Europa');
    await p.waitForFunction(()=>updates.some(s=>s.includes('Started the illustrated ascent')));
    await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('europa guide path')));
    await p.waitForURL(url=>url.searchParams.get('scene')==='resonance');
    await say('Pause');
    await p.waitForFunction(()=>updates.some(s=>s.includes('Illustrated ascent from Europa') && s.includes('Paused.')));
    assert.deepEqual(errors,[]);
    console.log('Stella launched the illustrated ascent from Europa and paused it');
    await browser.close();process.exit(0);
  }
  if (process.env.JOURNAL) {
    await p.goto('/?scene=kraken',{waitUntil:'networkidle'});
    await p.waitForTimeout(2300);
    await p.keyboard.press('m');
    await p.getByRole('button',{name:'More',exact:true}).click();
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say = message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const book=p.getByRole('dialog',{name:'Expedition journal'});
    await say('Save this view');
    await book.getByRole('button',{name:'Save on this device'}).click();
    await book.getByRole('link',{name:/Revisit Kraken Mare/}).waitFor();
    await say('Close the journal');
    await book.waitFor({state:'hidden'});
    await say('Open my journal');
    await book.getByRole('link',{name:/Revisit Kraken Mare/}).waitFor();
    await say('Go back');
    await book.waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('Stella offered local save, reopened and dismissed the journal');
    await browser.close();process.exit(0);
  }
  if (process.env.GLINT_STORY) {
    await p.route('**/api/astronomy-news',r=>r.fulfill({status:503,json:[]}));
    await p.goto('/');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say = message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const title=p.getByText('Cassini caught sunlight bouncing off a sea on Titan');
    const fly=p.getByRole('button',{name:'Fly over Kraken Mare'});
    try {
      await say('Any news about Kraken Mare?');
      await p.waitForFunction(()=>updates.some(t=>t.includes('October 30, 2014')));
      await say('Open the Cassini story');
      await title.waitFor();
      await say('When was the image taken?');
      await p.waitForFunction(()=>updates.some(t=>t.includes('Cassini made the observation')));
      await say('Show me the reflection');
      await p.getByRole('button',{name:'Zoom to the sunglint'}).waitFor();
      await say('Zoom in');
      await fly.waitFor();
      await say('Can we see the waves?');
      await p.waitForFunction(()=>updates.some(t=>t.includes('individual waves')));
      await say('Fly over Kraken Mare');
      await p.waitForURL('**/*scene=kraken*');
      await p.waitForFunction(()=>window.scenes.some(s=>{
        let sea=false;
        s.traverseVisible(o=>{if(o.material?.uniforms?.mare?.value && o.material.uniforms.seconds?.value>0)sea=true});
        return sea;
      }));
      await say('Back to the image');
      await fly.waitFor();
      await say('Back to the story');
      await title.waitFor();
      assert.equal(new URL(p.url()).searchParams.get('story'),'cassini-glint');
      assert.deepEqual(errors,[]);
      console.log('Cassini archive → glint → flight → glint → story passed');
    } catch(e) {
      console.log(p.url(),await p.evaluate(()=>updates.slice(-2).map(s=>s.slice(0,260))));
      throw e;
    }
    await browser.close(); process.exit(0);
  }
  if (process.env.DRAGON_STORY) {
    await p.route('**/api/astronomy-news',r=>r.fulfill({status:503,json:[]}));
    await p.goto('/');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say = message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    const wait = s=>p.waitForFunction(s=>updates.some(t=>t.includes(s)),s);
    try {
      await say('Any news about Titan?');
      await wait('September 2, 2026');
      await say('Open the Dragonfly story');
      const title=p.getByText('Dragonfly’s landing region on Titan gets a name');
      await title.waitFor();
      await say('Show me the landing map');
      await wait('The yellow box locates');
      await say('Zoom in');
      await wait('The purple area shows');
      await say('Land there');
      await wait('A parked model of Dragonfly');
      await p.waitForFunction(()=>window.scenes.some(s=>s.getObjectByName('Dragonfly LV')?.visible));
      await say('Take me back to the map');
      await p.getByRole('button',{name:'Land in the illustrated dunes'}).waitFor();
      await say('Back to the story');
      await title.waitFor();
      assert.deepEqual(errors,[]);
      console.log('Titan news outage → archive → map → dunes → map → story');
    } catch(e) {
      console.log(p.url(),await p.evaluate(()=>updates.slice(-2)));
      throw e;
    }
    await browser.close(); process.exit(0);
  }
  if (process.env.TONIGHT) {
    await p.clock.setFixedTime(new Date('2026-12-17T13:00Z'));
    const button = name => p.getByRole('button',{name,exact:true});
    const tool = (name,args) => p.evaluate(([n,args])=>session.clientTools[n](args),[name,args]);
    const say = message => p.evaluate(message => {
      session.onMessage({source:'user',message});
      return updates.at(-1);
    },message);
    for (const pinned of [false,true]) {
      const origin = pinned ? '/planets/earth?shot=day' : '/';
      await p.goto(origin,{waitUntil:'networkidle'});
      await button('Talk to Stella').first().click();
      await p.waitForFunction(()=>window.session);
      let site = 'Greenwich';
      if (pinned) {
        await p.waitForTimeout(2200);
        if (process.env.LOCATE) {
          await p.context().setGeolocation({latitude:41.8781,longitude:-87.6298});
          await p.context().grantPermissions(['geolocation'],{origin:base.origin});
          assert.match(await say('Find me on Earth'),/tap the crosshair/);
          assert.equal(await button('Sky here').count(),0);
          await button('Find my location on Earth').click();
          await button('Sky here').waitFor();
          assert.match(await say('Find me on Earth'),/approximate location is marked/);
        } else await p.mouse.click(565,317);
        site=await p.locator('.world-scenes__coords').innerText();
      } else {
        await tool('set_time_speed',{speed:'paused'});
        await tool('set_time',{date:'2040-01-02T03:04:00Z'});
        await p.waitForFunction(()=>updates.some(text=>text.includes('2040-01-02')));
      }
      const preview = await say(pinned ? 'What can we see tonight from there?' : 'What’s up tonight?');
      console.log(preview);
      assert.match(preview,pinned ? /marked spot/ : /Greenwich/);
      assert.match(preview,/No view or time change/);
      assert.match(preview,/2026-12-1[78]/);
      assert.match(await tool('switch_view_mode',{mode:'sky'}),/already handled/);
      assert.equal(await button('Find in sky').count(),0);
      assert.equal(p.url(),new URL(origin,base).href);
      const answer=await say(pinned ? 'Show me the sky tonight from there' : 'Show me tonight’s sky');
      console.log(answer);
      await button('Find in sky').waitFor();
      await p.getByRole('button',{name:site}).waitFor();
      assert.match(await tool('navigate_to_planet',{name:'Saturn'}),/already handled/);
      const target = answer.match(/Aiming at (\w+)/)?.[1];
      assert.ok(target);
      await button('Fly to '+target+' in the Orrery').waitFor();
      await p.waitForTimeout(450);
      await p.screenshot({path:'/tmp/sky-tonight-'+pinned+'.jpg',quality:94});
      assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(history.state)),/latitude|longitude/);
      await say('Go back');
      await tool('go_back',{});
      await p.waitForFunction(()=>!document.querySelector('.overview[data-sky]'));
      assert.equal(p.url(),new URL(origin,base).href);
      if(!pinned) {
        await button('Time controls').click();
        assert.match(await p.locator('.time-controls__display').innerText(),/2040.*03:04 UTC/s);
        assert.equal(await p.getByRole('radio',{name:'Paused'}).getAttribute('aria-checked'),'true');
        await button('Time controls').click();
        await p.goForward();
        await button('Fly to '+target+' in the Orrery').waitFor();
        await button('Time controls').click();
        assert.match(await p.locator('.time-controls__display').innerText(),/2026.*17:18 UTC/s);
      }
    }
    await p.goto('/',{waitUntil:'networkidle'});
    await button('Talk to Stella').first().click();
    await p.waitForFunction(()=>window.session);
    await tool('switch_view_mode',{mode:'explore'});
    await p.waitForFunction(()=>updates.some(text=>text.includes('View: Explore')));
    assert.match(await say('Show me tonight’s sky'),/Aiming at Saturn/);
    await button('Fly to Saturn in the Orrery').waitFor();
    await p.goBack();
    await p.waitForFunction(()=>!document.querySelector('.overview[data-sky]'));
    assert.equal(await button('Time controls').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Forecast in place, tonight, marked site, duplicate commands and return passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.NAMED_FLIGHT) {
    const say = message => p.evaluate(message => session.onMessage({source:'user', message}), message);
    const wait = phrase => p.waitForFunction(phrase => updates.at(-1)?.includes(phrase), phrase);
    const visible = name => p.waitForFunction(name => window.scenes.some(scene => {
      const layer = scene.getObjectByName(name);
      return layer?.visible && (layer.children.length || layer.material?.uniforms?.opacity?.value > .9);
    }), name);
    for (const [origin, ask, id, mode] of [
      ['/planets/mars', 'Fly over Olympus Mons', 'mars', 'terrain'],
      ['/', 'Fly through Valles Marineris', 'mars', 'terrain'],
      ['/planets/venus', 'Please take me through Neptune’s clouds', 'neptune', 'clouds'],
    ]) {
      await p.goto(origin);
      await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
      await p.waitForFunction(()=>window.session);
      if (id==='neptune') {
        await say('Switch to Orrery');
        await p.evaluate(()=>session.clientTools.switch_view_mode({mode:'orrery'}));
        await p.waitForTimeout(1500);
        await p.getByRole('button',{name:'Time controls',exact:true}).waitFor();
      }
      const start = p.url();
      const depth = await p.evaluate(()=>history.length);
      await say('What would it be like to fly over Mars?');
      const held = await p.evaluate(()=>session.clientTools.navigate_to_planet({name:'Mars'}));
      assert.match(held,/No change/);
      assert.equal(p.url(),start);
      await say(ask);
      const duplicate = await p.evaluate(()=>session.clientTools.navigate_to_planet({name:'Mars'}));
      assert.match(duplicate,/already handled/);
      await p.waitForURL(url=>url.pathname==='/planets/'+id && url.searchParams.get(mode)==='1');
      if (ask.includes('Olympus')) assert.equal(new URL(p.url()).searchParams.get('olympus'),'34904-30768');
      await wait(ask.includes('Olympus')?'Olympus Mons':id==='mars'?'Melas Chasma':'Flying in an illustrated atmosphere');
      await visible((id==='mars'?'surface-tiles-':'weather-')+id);
      await p.waitForTimeout(1500);
      assert.equal(await p.evaluate(()=>history.length), depth+1);
      await p.screenshot({path:'/tmp/named-'+id+'.jpg'});
      console.log('Opened',ask,p.url());
      if (id==='mars') {
        await say('Look at the Sun');
        await wait('Turning toward the Sun over Mars');
        await p.evaluate(()=>{
          const sky=window.scenes.map(scene=>scene.getObjectByName('Martian sky')).find(s=>s?.visible);
          const previous=sky.onAfterRender;
          sky.onAfterRender=function(...args){
            previous.apply(this,args);
            const camera=args[2];
            const point=camera.position.clone().add(sky.material.uniforms.sun.value).project(camera);
            if(point.z<1 && Math.abs(point.x)<.01 && Math.abs(point.y-.54)<.02){
              window.projectedSun=[point.x,point.y];
              sky.onAfterRender=previous;
            }
          };
        });
        await p.waitForFunction(()=>window.projectedSun);
        await p.waitForTimeout(350);
        const alignment=await p.evaluate(()=>window.projectedSun);
        console.log('Mars solar alignment',alignment);
        assert.ok(Math.abs(alignment[0])<.04 && alignment[1]>.1 && alignment[1]<.65);
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/mars-sun-'+(ask.includes('Olympus')?'summit':'melas')+'.png'});
      }
      if (id==='neptune') {
        const normal = () => p.evaluate(() => {
          for (const scene of window.scenes) {
            const deck = scene.getObjectByName('weather-neptune');
            if (deck?.visible) return deck.material.uniforms.eye.value.clone().normalize().toArray();
          }
        });
        await say('Hover');
        await wait('Hovering in an illustrated atmosphere');
        await p.waitForTimeout(500);
        const before = await normal();
        await say('Take me to Melas Chasma');
        await wait('Melas Chasma');
        await visible('surface-tiles-mars');
        await p.waitForTimeout(1800);
        await say('Go back');
        await p.evaluate(()=>session.clientTools.go_back({}));
        await wait('Hovering in an illustrated atmosphere');
        await visible('weather-neptune');
        await p.waitForTimeout(2100);
        const after = await normal();
        const drift = Math.hypot(...after.map((x,i)=>x-before[i]));
        console.log('Neptune hover drift',drift);
        assert.ok(drift < 1e-5);
      }
      if (id==='mars') {
        await say('Hover');
        await wait('Hovering above Mars');
        await say('Fly into the clouds of Jupiter');
        await wait('sky at jupiter');
        await visible('weather-jupiter');
        await p.waitForTimeout(2000);
        await p.screenshot({path:'/tmp/named-jupiter.jpg'});
        if (process.env.LIGHTNING) {
          await say('Show me lightning');
          await p.waitForFunction(()=>updates.some(v=>v.includes('Slow lightning glow enabled')));
          await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('weather-jupiter')?.material.uniforms.storm.value.w>.7));
          await say('Hide lightning');
          await p.waitForFunction(()=>updates.some(v=>v.includes('Lightning off.')));
          await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('weather-jupiter')?.material.uniforms.storm.value.w===0));
        }
        await say('Go back');
        await p.evaluate(()=>session.clientTools.go_back({}));
        await wait('Hovering above Mars');
        await visible('surface-tiles-mars');
        console.log('Restored hover on Mars');
      }
      await say('Go back');
      await p.evaluate(()=>session.clientTools.go_back({}));
      await p.waitForURL(start);
      await p.locator('.pilot').waitFor({state:'detached'});
      if (id==='neptune') await p.getByRole('button',{name:'Time controls',exact:true}).waitFor();
      console.log('Back to',start);
    }
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.URANUS_SKY) {
    await p.goto('/planets/uranus');
    await p.getByRole('button', { name: 'Talk to Stella', exact: true }).first().click();
    await p.waitForFunction(() => window.session);
    const say = message => p.evaluate(message => session.onMessage({source:'user',message}), message);
    const context = phrase => p.waitForFunction(phrase => updates.at(-1)?.includes(phrase), phrase);
    await say('Fly through the clouds of Uranus');
    await context('Flying in an illustrated atmosphere');
    await p.waitForTimeout(3000);
    await say('What are those arcs?');
    await context('51,149 km');
    await say('Where are the rings?');
    await context('Epsilon arches highest straight ahead');
    await say('Look right');
    await p.waitForTimeout(1350);
    await say('Where are the rings?');
    await context('to your left');
    await say('Look at the rings');
    await p.waitForTimeout(1450);
    await say('Where are the rings?');
    await context('Epsilon arches highest straight ahead');
    assert.deepEqual(errors,[]);
    console.log('Stella located Epsilon before and after turning.');
    await browser.close();
    process.exit(0);
  }
  if (process.env.RING_SHADOW_FLIGHT) {
    await p.goto('/planets/saturn');
    await p.getByRole('button', { name: 'Talk to Stella', exact: true }).first().click();
    await p.waitForFunction(() => window.session);
    const say = message => p.evaluate(message => session.onMessage({source:'user',message}), message);
    const context = phrase => p.waitForFunction(phrase => updates.at(-1)?.includes(phrase), phrase);
    await say('Fly through Saturn’s clouds');
    await context('Flying in an illustrated atmosphere');
    await say('Show me the ring shadows');
    await context('Staged northern winter');
    await say('What is that bright stripe?');
    await context('Cassini photographed');
    await say('How do we know?');
    await context('Cassini’s RGB composite');
    await say('Find Mimas');
    await context('Close-up of Mimas');
    await say('Back to flight');
    await p.locator('.jupiter-photo').waitFor({state:'detached'});
    await say('Start flying');
    await context('Flying in an illustrated atmosphere');
    await say('Go back');
    await p.evaluate(() => session.clientTools.go_back({}));
    await context('Offer “show me the ring shadows”');
    assert.deepEqual(errors, []);
    console.log('Stella visited ring shadows, explained the stripe, started flight and returned.');
    await browser.close();
    process.exit(0);
  }
  if (process.env.CLOUD_FLIGHT || process.env.ROCK_FLIGHT) {
    const rocky=!!process.env.ROCK_FLIGHT;
    await p.goto(rocky?'/planets/mars':'/planets/neptune');
    await p.getByRole('button', { name: 'Talk to Stella', exact: true }).first().click();
    await p.waitForFunction(() => window.session);
    const say = message => p.evaluate(message => session.onMessage({source:'user',message}), message);
    const context = phrase => p.waitForFunction(phrase => updates.at(-1)?.includes(phrase), phrase);
    await say(rocky?'What would it be like to fly over Mars?':'What makes the clouds on Neptune so bright?');
    await p.waitForTimeout(300);
    assert.equal(new URL(p.url()).search, '');
    await say(rocky?'Fly through Valles Marineris':'Fly through the clouds');
    if(rocky) await context('Melas Chasma');
    await context(rocky?'Flying over Mars':'Flying in an illustrated atmosphere');
    await say('Hover');
    await context(rocky?'Hovering above Mars':'Hovering in an illustrated atmosphere');
    await say('Start flying');
    await context(rocky?'Flying over Mars':'Flying in an illustrated atmosphere');
    if (rocky) {
      await say('Open the canyon map');
      const map = p.locator('.melas-map canvas');
      await map.waitFor();
      for (const x of [120, 300]) await map.click({position: {x, y: 200}});
      await p.getByRole('button', {name:'Copy view link'}).waitFor();
      await say('Fly this route');
      await map.waitFor({state:'detached'});
      await context('Route between two selected MOLA samples');
      console.log('Stella opened and launched the selected canyon route');
    }
    assert.deepEqual(errors, []);
    console.log('Stella held for a question and flew, hovered and resumed on',rocky?'Mars':'Neptune');
    await browser.close();
    process.exit(0);
  }
  if (process.env.EARTH_SITE) {
    await p.goto('/planets/earth?shot=day');
    await p.getByRole('button', {name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    await p.waitForTimeout(2200);
    await p.mouse.click(565,317);
    const coords=await p.locator('.world-scenes__coords').innerText();
    const say=message=>p.evaluate(message=>session.onMessage({source:'user',message}),message);
    if(process.env.SITE_SUNSETS){
      await say('Show me a year of sunsets from here');
      const dialog=p.locator('dialog.sunset[open]');
      await dialog.getByText(coords,{exact:true}).waitFor();
      await say('Show me June');
      await dialog.locator('footer span').filter({hasText:/June 21/}).waitFor();
      await say('Go back');
      await dialog.waitFor({state:'hidden'});
      assert.equal(await p.locator('dialog[open]').count(),0);
      assert.deepEqual(errors,[]);
      console.log('Stella opened the marked sunset panorama, selected June and returned.');
      await browser.close();
      process.exit(0);
    }
    await say('Would the sky look different from there?');
    await p.waitForTimeout(250);
    assert.ok(await p.locator('dialog.world-scenes').isVisible());
    await say('Show me the sky from there');
    const originalSite = p.getByRole('button',{name:coords});
    await originalSite.waitFor();
    await say('Fly to Jupiter');
    await p.evaluate(()=>session.clientTools.navigate_to_planet({name:'Jupiter'}));
    await p.waitForFunction(()=>history.state?.skyRoute?.steps === 1);
    await say('Fly to Europa');
    await p.evaluate(()=>session.clientTools.navigate_to_moon({name:'Europa'}));
    await p.waitForFunction(()=>history.state?.skyRoute?.steps === 2);
    assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(history.state)), /latitude|longitude/);
    await say('Return to my sky');
    await originalSite.waitFor();
    await say('Go back');
    await p.evaluate(()=>session.clientTools.go_back({}));
    await p.waitForURL('**/planets/earth?shot=day');
    assert.deepEqual(errors,[]);
    console.log('Scripted Stella visited the marked site and returned to Earth.');
    await browser.close();
    process.exit(0);
  }
  if (process.env.MOON_PAIR || process.env.METEORS || process.env.TWILIGHT || process.env.SKY_LIFT || process.env.SKY_MOMENTS || process.env.SKY_RISE || process.env.SKY_PLANETS || process.env.SKY_ECLIPSE || process.env.SKY_LUNA || process.env.SKY_FIND || process.env.SKY_MOONS || process.env.SKY_SHADOW) {
    await p.clock.setFixedTime(new Date(process.env.SKY_PLANETS ? '2025-03-05T18:00:00Z' : process.env.SKY_LUNA ? '2026-01-01T21:00:00Z' : process.env.SKY_MOONS ? '2020-12-21T17:20:00Z' : '2026-12-17T13:00:00Z'));
    await p.goto('/planets/earth');
    const button = name => p.getByRole('button', {name, exact:true});
    await button('Talk to Stella').first().click();
    await p.waitForFunction(() => window.session);
    const say = message => p.evaluate(message => {
      session.onMessage({source:'user', message});
      return updates.at(-1);
    }, message);
    await say('Show me the sky');
    await p.evaluate(() => session.clientTools.switch_view_mode({ mode:'sky' }));
    const sky = button('Find in sky');
    await sky.waitFor();
    await p.waitForSelector('.sky-marker', { state: 'attached' });
    const check = async (message, expected) => {
      const answer = await say(message);
      console.log(message, answer?.slice(0,260));
      assert.match(answer,expected);
    };
    if (process.env.MOON_PAIR) {
      await check('Show the Moon near a planet',/Moon and .* apart at the midpoint/);
      await check('How far apart are they?',/Moon widths.*times as far/);
      await check('Restore my sky',/Restored the previous Sky time/);
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.METEORS) {
      await check('When is the next meteor shower?', /Quadrantids .*2027-01-04.*Moon.*sky is unchanged/);
      assert.ok(await p.evaluate(()=>!scenes.some(s=>s.getObjectByName('Meteor shower'))));
      await check('Show me the next meteor shower', /Quadrantids preview at 2027-01-04/);
      await check('Stop the meteors', /original sky/);
      await check('Replay the 2026 Perseids', /Perseids replay/);
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Meteor shower')?.material.uniforms.seconds.value>.25));
      await check('Are these real?', /illustrative/);
      await check('Save this sky', /Saving the current sky/);
      await sky.click();
      await p.getByRole('button',{name:/Restore sky 1 · Perseids/}).waitFor();
      await sky.click();
      await check('Show me the Geminids', /Geminids replay/);
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Meteor shower')?.visible));
      await check('Stop the meteors', /original sky/);
      await p.waitForFunction(()=>!scenes.some(s=>s.getObjectByName('Meteor shower')));
      await check('Show my last saved sky', /Restoring the last saved sky/);
      const streakTime=()=>p.evaluate(()=>scenes.map(s=>s.getObjectByName('Meteor shower')).find(Boolean)?.material.uniforms.seconds.value);
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Meteor shower')?.material.uniforms.seconds.value>.25));
      const saved=await streakTime();
      await p.waitForTimeout(500);
      assert.equal(await streakTime(),saved);
      await check('Are these real?', /Perseids replay/);
      await check('Stop the meteors', /original sky/);
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.TWILIGHT) {
      await check('Show me the Belt of Venus', /opposite the Sun at dusk/);
      await check('What is that pink band?', /scattered back/);
      await check('Show me the Belt of Venus at dawn', /opposite the Sun at dawn/);
      await browser.close();
      process.exit(0);
    }
    if(process.env.SKY_LIFT){
      await check("Show me tonight's sky",/Aiming at/);
      await p.locator('.sky-finder__launch').waitFor();
      const destination=await p.locator('.sky-finder__launch').innerText();
      await p.waitForTimeout(700);
      await check('Rise above Earth',/Above Earth/);
      await p.waitForFunction(()=>window.scenes.some(s=>s.getObjectByName('Earth below')?.material.uniforms.progress.value===.7));
      await check('Mark my launch site',/gold circle/);
      await check('Are these lights live?',/2016 Black Marble/);
      await check('What is that reflection on the water?',/sunglint/);
      await check('Hide the marker',/Above Earth/);
      await check('Continue',/departing/);
      await p.waitForFunction(()=>history.state?.skyRoute?.steps===1);
      assert.ok(locationMatches(await p.url(),destination));
      function locationMatches(href,name){return new URL(href).pathname.endsWith('/'+name.trim().toLowerCase())}
      await check('Restore my launch moment',/Restoring the original sky/);
      await button('Find in sky').waitFor();
      assert.deepEqual(errors,[]);
      console.log('Stella lift passed');
      await browser.close();process.exit(0);
    }
    if(process.env.SKY_MOMENTS){
      await check('Show my last saved sky', /No saved skies/)
      await check('Stella, save this sky', /Saving the current sky/)
      await button('Find in sky').click()
      await p.getByRole('button',{name:/Restore sky 1/}).waitFor()
      await button('Find in sky').click()
      await check('Show my last saved sky', /Restoring the last saved sky/)
      await say('Fly to Jupiter')
      await p.evaluate(()=>session.clientTools.navigate_to_planet({name:'Jupiter'}))
      await p.waitForFunction(()=>history.state?.skyRoute?.steps===1)
      await check('Restore my launch moment', /Restoring the original sky/)
      await button('Find in sky').waitFor()
      assert.deepEqual(errors,[])
      console.log('Stella sky moments passed')
      process.exit(0)
    }
    if(process.env.SKY_PLANETS){
      await p.evaluate(()=>{
        for(const scene of window.scenes)scene.onBeforeRender=(_r,s,camera)=>{
          if(!camera.isPerspectiveCamera)return;
          window.eye=camera;
          window.world=s;
        };
      });
      for(const name of ['Venus','Mercury','Mars','Uranus','Neptune']){
        if(name==='Mercury')await p.setViewportSize({width:390,height:844});
        if(name==='Mars')await p.setViewportSize({width:1060,height:702});
        await check('Find '+name,/Aiming the simulated sky/);
        await p.waitForTimeout(900);
        await check('Telescope',name==='Venus'?/52\.2 arcseconds and 10\.3%/:name==='Mercury'?/6\.8 arcseconds and 57\.2%/:new RegExp(name+' spans about'));
        await p.waitForFunction(id=>{
          const m=window.world?.getObjectByName('Telescope '+id);
          if(!m || m.material.uniforms.resolved.value!==1)return false;
          const fraction=m.scale.x*eye.projectionMatrix.elements[5]/(eye.zoom*m.parent.position.length()*Math.min(1,eye.aspect));
          return Math.abs(fraction-.78)<.01 && (id==='venus'||m.material.uniforms.mapped.value);
        },name.toLowerCase());
        await p.waitForTimeout(400);
        await p.screenshot({path:'/tmp/phase-'+name+'.png'});
        const center=await p.evaluate(id=>world.getObjectByName('Telescope '+id).parent.position.clone().project(eye).toArray(),name.toLowerCase());
        assert.ok(Math.hypot(center[0],center[1])<.03,JSON.stringify(center));
        await check('Panoramic',/Sky lens/);
        await p.waitForFunction(()=>eye.zoom<1.1);
      }
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    if(process.env.SKY_RISE){
      await check('When does Jupiter rise?', /Jupiter should rise.*UTC.*azimuth/);
      await check('Watch Jupiter rise', /Playing Jupiter rising/);
      await button('Find in sky').click();
      await button('Restore time').waitFor();
      await button('Find in sky').click();
      await check('Restore my sky', /Restored the previous Sky time/);
      await check('When does the Moon rise?',/upper edge should rise.*UTC.*azimuth/);
      await button('Time controls').click();
      assert.match(await p.locator('.time-controls__display').innerText(),/13:00 UTC/);
      await button('Time controls').click();
      await check('Watch the Moon rise',/Playing moonrise/);
      await p.waitForTimeout(750);
      await check('Restore my sky',/Restored the previous Sky time/);
      await button('Time controls').click();
      assert.match(await p.locator('.time-controls__display').innerText(),/13:00 UTC/);
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    if(process.env.SKY_ECLIPSE){
      await check('Show me a lunar eclipse',/total lunar eclipse.*2029-12-20/);
      await button('Fly to Moon in the Orrery').waitFor();
      const duplicate=await p.evaluate(()=>session.clientTools.explore_scene({scene:'eclipse'}));
      assert.match(duplicate,/already handled/);
      await check('Show me this eclipse from Tycho', /same eclipse on the crater floor/);
      const range=p.getByRole('slider',{name:'Eclipse time'});
      await range.waitFor({timeout:20000});
      assert.match(await range.getAttribute('aria-valuetext'),/2029-12-20/);
      await p.waitForFunction(()=>updates.some(u=>u.includes('2029-12-20 lunar eclipse replay')));
      await check('Show me this eclipse from space', /amber rim/);
      await p.locator('[data-perspective="space"]').waitFor();
      await check('Show me the Moon from Earth', /Earth’s center/);
      await p.locator('[data-perspective="earth"]').waitFor();
      await check('Back to Tycho', /Back at Tycho/);
      await p.locator('.shadow-gestures').waitFor({state:'detached'});
      await check('Back to Earth', /original Earth site/);
      await sky.waitFor();
      await button('Fly to Moon in the Orrery').waitFor();
      await check('Restore my sky',/Restored the previous Sky time/);
      await button('Time controls').click();
      assert.match(await p.locator('.time-controls__display').innerText(),/13:00 UTC/);
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    if(process.env.SKY_LUNA){
      await check('Find the Moon',/Aiming the simulated sky/);
      await button('Fly to Moon in the Orrery').waitFor();
      await p.waitForTimeout(1100);
      await p.evaluate(()=>{
        for(const scene of window.scenes) scene.onBeforeRender=(_r,_s,camera)=>{
          const moon=scene.getObjectByName('Sky Moon');
          if(!moon || !camera.isPerspectiveCamera)return;
          const size=moon.scale.x*2.5*camera.projectionMatrix.elements[5]/moon.position.length();
          window.disc=size/Math.min(1,camera.aspect);
        };
      });
      for(const [width,height] of [[1060,702],[390,844]]){
        await p.setViewportSize({width,height});
        await p.waitForTimeout(350);
        await check('Telescope', /0.56 degrees/);
        await p.waitForTimeout(1700);
        const fraction=await p.evaluate(()=>window.disc);
        console.log({width,height,fraction});
        assert.ok(Math.abs(fraction-.78)<.015);
        await check('Closer', /Sky lens/);
        await p.waitForFunction(()=>window.disc>1);
        await check('Panoramic', /Sky lens/);
        await p.waitForFunction(()=>window.disc<.1);
      }
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    if(process.env.SKY_SHADOW){
      await check('Show me two shadows on Jupiter', /two shadows on Jupiter near 2026-12-19T00:19/);
      await button('Fly to Jupiter in the Orrery').waitFor();
      await check('Pause on both shadows', /Io’s shadow is below Europa’s shadow/);
      await button('Play shadow crossing').waitFor();
      await check('Which shadow is which?', /paused Earth telescope view, Io’s shadow is below Europa’s shadow/);
      await check('How do I share this?', /chain link.*without location coordinates/);
      await check('Restore my sky', /Restored the previous Sky time/);
      await button('Play shadow crossing').waitFor({state:'detached'});
      await check("Show me Io's shadow on Jupiter", /100 simulated minutes/);
      await button('Fly to Jupiter in the Orrery').waitFor();
      const duplicate=await p.evaluate(()=>session.clientTools.explore_scene({scene:'io-transit'}));
      assert.match(duplicate,/already handled/);
      await p.waitForFunction(()=>window.scenes.some(scene=>scene.getObjectByName('Telescope jupiter')?.scale.x>10));
      await check('Restore my sky', /Restored the previous Sky time/);
      await button('Time controls').click();
      assert.match(await p.locator('.time-controls__display').innerText(),/13:00 UTC/);
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    if(process.env.SKY_MOONS){
      await check('Find Europa in the sky', /Aiming the telescope at Europa/);
      const rocket=button('Fly to Europa in the Orrery');
      await rocket.waitFor();
      const duplicate=await p.evaluate(()=>session.clientTools.navigate_to_moon({name:'Europa'}));
      assert.match(duplicate,/already handled/);
      await p.waitForFunction(()=>window.scenes.some(scene=>scene.getObjectByName('Sky moon focus')?.visible));
      await check('How old is this light?', /49 minutes.*Europa moves about 3\.5 degrees/);
      await check('Fly there', /Leaving Sky for Europa/);
      await p.waitForURL('**/planets/jupiter/moons/europa');
      await p.waitForFunction(()=>window.scenes.some(scene=>scene.getObjectByProperty('name','planet-axis-jupiter')));
      await check('Why did Europa move?', /49 minutes.*Europa moves about 3\.5 degrees/);
      await say('Go back');
      await p.evaluate(()=>session.clientTools.go_back({}));
      await rocket.waitFor();
      await p.waitForFunction(()=>window.scenes.some(scene=>scene.getObjectByName('Sky moon focus')?.visible));
      assert.deepEqual(errors,[]);
      console.log('Scripted Stella aimed, launched and returned to Europa.');
      await browser.close();
      process.exit(0);
    }
    await check('Find the sun', /Aiming.*Sun/);
    await check("What's up tonight?", /next simulated dusk/);
    await button('Fly to Sun in the Orrery').waitFor();
    await check('Jump to dusk', /Paused at dusk/);
    await check('Point to the Sun', /below the horizon/);
    await check('Fly there', /No marker selected/);
    await check("Show me tonight's sky", /Aiming at/);
    const rocket = p.locator('.sky-finder__launch');
    const name = await rocket.innerText();
    await p.mouse.move(60, 80);
    await p.locator('.app[data-sky-idle]').waitFor();
    await check('Find '+ name + ' in the sky', /Aiming the simulated sky/);
    const duplicate = await p.evaluate(name=>session.clientTools.navigate_to_planet({name}), name);
    assert.match(duplicate,/already handled/);
    await p.waitForTimeout(1400);
    await p.mouse.move(80, 100);
    const marker = await button('Explore ' + name).boundingBox();
    assert.ok(marker && Math.abs(marker.x + marker.width/2 - 530)<35, JSON.stringify(marker));
    await p.evaluate(() => {
      for(const scene of window.scenes) scene.onBeforeRender=(_r,_s,camera)=>{
        if(camera.isPerspectiveCamera) window.skyLens=camera.zoom;
      };
    });
    await check('Telescope', /Sky lens/);
    await p.waitForFunction(()=>window.skyLens>90);
    await check('Panoramic', /Sky lens/);
    await p.waitForFunction(()=>window.skyLens<1.1);
    await check('Fly there', /Leaving Sky/);
    await p.waitForURL('**/planets/'+name.toLowerCase());
    await say('Go back');
    await p.evaluate(()=>session.clientTools.go_back({}));
    await sky.waitFor();
    await rocket.waitFor();
    assert.equal(await rocket.innerText(),name);
    assert.deepEqual(errors,[]);
    console.log('Scripted Stella aimed, launched and returned to',name);
    await browser.close();
    process.exit(0);
  }
  if (process.env.LOCAL_SKY) {
    await p.goto('/planets/earth');
    await p.getByRole('button', { name: 'Talk to Stella', exact: true }).first().click();
    await p.waitForFunction(() => window.session);
    const ask = (message, name, args = {}) =>
      p.evaluate(([message, name, args]) => {
        session.onMessage({ source: 'user', message });
        return session.clientTools[name](args);
      }, [message, name, args]);
    await ask('Show me the sky', 'switch_view_mode', { mode: 'sky' });
    const sky = p.getByRole('button', { name: 'Find in sky' });
    await sky.waitFor();
    for (const [name, tool, path] of [
      ['Jupiter', 'navigate_to_planet', '/planets/jupiter'],
      ['Moon', 'navigate_to_moon', '/planets/earth/moons/moon'],
      ['Sun', 'navigate_to_sun', '/sun'],
    ]) {
      await ask('Fly to the ' + name, tool, { name });
      await p.waitForURL('**' + path);
      await sky.waitFor({ state: 'hidden' });
      await p.waitForFunction(() => history.state?.fromLocalSky === location.pathname);
      await ask('Go back', 'go_back');
      await sky.waitFor();
      assert.equal(new URL(p.url()).pathname, '/');
    }
    assert.deepEqual(errors, []);
    await ask('Fly to Jupiter', 'navigate_to_planet', {name:'Jupiter'});
    await p.waitForFunction(() => history.state?.skyRoute?.steps === 1);
    await ask('Fly to Europa', 'navigate_to_moon', {name:'Europa'});
    await p.waitForURL('**/planets/jupiter/moons/europa');
    await p.waitForFunction(() => history.state?.skyRoute?.steps === 2);
    const scenes = p.getByRole('button', {name:'Explore scenes at Europa'});
    await scenes.click();
    const home = p.getByRole('button', {name:'Return to my sky'});
    await home.click();
    await sky.waitFor();
    await p.goForward();
    await p.goForward();
    await scenes.waitFor();
    await ask('Stella, take me home', 'navigate_to_planet', {name:'Earth'});
    await sky.waitFor();
    assert.equal(new URL(p.url()).pathname, '/');
    await p.goForward();
    await p.goForward();
    await p.reload();
    await scenes.click();
    assert.equal(await home.count(), 0);
    assert.deepEqual(errors, []);
    console.log('Returned from Europa via picker and voice. Reload cleared the shortcut.');
    console.log('Scripted Stella returned to local sky from Jupiter, Moon and Sun.');
    await browser.close();
    process.exit(0);
  }
  if (process.env.RING_LIGHT) {
    await p.goto('/planets/saturn');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    await p.waitForTimeout(2400);
    const say = message => p.evaluate(message=>{
      session.onMessage({source:'user',message});
      return updates.at(-1);
    },message);
    const tool = (name,params)=>p.evaluate(([name,params])=>session.clientTools[name](params),[name,params]);
    await say('Switch to Orrery');
    await tool('switch_view_mode',{mode:'orrery'});
    await p.waitForTimeout(1600);
    await say('Pause time');
    await tool('set_time_speed',{speed:'paused'});
    for (const [date,answer] of [['2017-05-24','southern'],['2025-05-06','very thin'],['2029-11-01','northern']]) {
      await say('Set the date');
      await tool('set_time',{date:date+'T12:00:00Z'});
      await p.waitForTimeout(450);
      const text=await say('Where is the ring shadow?');
      console.log(date,text);
      assert.ok(text.includes(answer));
    }
    await p.mouse.move(450,310);
    await p.mouse.wheel(0,-220);
    await p.waitForTimeout(1200);
    const sample=()=>p.evaluate(async()=>{
      const source=document.querySelector('[data-solar-canvas] canvas');
      const canvas=document.createElement('canvas');
      canvas.width=source.width; canvas.height=source.height;
      const ctx=canvas.getContext('2d');
      await new Promise(requestAnimationFrame);
      ctx.drawImage(source,0,0);
      const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let gold=0;
      for(let i=0;i<data.length;i+=4)if(data[i]>170 && data[i]-data[i+2]>75)gold++;
      return gold;
    });
    const base=await sample();
    assert.match(await say('Point out the Cassini Division'),/117,500 to 122,050/);
    await p.waitForTimeout(450);
    const ink=await sample();
    if(process.env.SHOTS) await p.screenshot({path:'/tmp/cassini-guide.jpg',quality:96});
    await p.waitForTimeout(6500);
    const clear=await sample();
    console.log('Gold pixels before, during and after',base,ink,clear);
    assert.ok(ink>base+100 && Math.abs(clear-base)<10);
    await p.evaluate(()=>new Promise(resolve=>{
      const scene=scenes.findLast(s=>s.getObjectByName('planet-axis-saturn'));
      const ring=scene.getObjectByName('planet-axis-saturn').getObjectByName('rings');
      const previous=scene.onBeforeRender;
      scene.onBeforeRender=(_,__,eye)=>{
        scene.onBeforeRender=previous;
        window.ringView={ring,eye};
        resolve();
      };
    }));
    const {x,y}=await p.evaluate(ringPoint,104000);
    await p.mouse.click(x,y);
    await p.waitForFunction(()=>document.querySelector('.ring-caption')?.textContent==='B ring');
    const reading=await say('How wide is that ring?');
    console.log(reading);
    assert.match(reading,/B ring.*25,525 km/);
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.JUPITER_CHART || process.env.JUPITER_MEET || process.env.DOUBLE_ECLIPSE) {
    await p.addInitScript(()=>localStorage.setItem('graphics-quality','detailed'));
    await p.goto(process.env.DOUBLE_ECLIPSE?'/':'/planets/jupiter');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    const say = message => p.evaluate(message=>{
      session.onMessage({source:'user',message});
      return updates.at(-1);
    },message);
    const tool = (name,params)=>p.evaluate(([name,params])=>session.clientTools[name](params),[name,params]);
    if(process.env.DOUBLE_ECLIPSE){
      const open=await say('Show me a double eclipse');
      console.log(open);
      assert.match(open,/Opening the July 14/);
      const slider=p.getByRole('slider',{name:'Double eclipse time'});
      await slider.waitFor({timeout:12000});
      await p.waitForTimeout(700);
      assert.ok(Number(await slider.inputValue())>0);
      assert.match(await say('Pause when both are in shadow'),/Io and Europa in Jupiter/);
      await p.waitForTimeout(300);
      const hold=await slider.inputValue();
      assert.match(await say('Which moons are in shadow?'),/Io and Europa in Jupiter/);
      assert.equal(await slider.inputValue(),hold);
      assert.match(await say('Replay the double eclipse'),/playing at 15/);
      await p.waitForTimeout(700);
      assert.ok(Number(await slider.inputValue())<Number(hold));
      await p.getByRole('button',{name:'Restore time',exact:true}).click();
      await slider.waitFor({state:'detached'});
      console.log('Double eclipse from home passed');
      await browser.close();process.exit(0);
    }
    if (process.env.JUPITER_MEET) {
      await tool('set_time_speed',{speed:'paused'});
      await tool('set_time',{date:'2026-12-17T05:30:00Z'});
      await p.waitForTimeout(500);
      const forecast=await say('When will Io and Europa line up?');
      console.log(forecast);
      assert.match(forecast,/2026-12-19 00:34 UTC.*km apart/);
      const active=()=>p.evaluate(()=>scenes.some(s=>s.getObjectByName('alignment-io')));
      assert.equal(await active(),false);
      const launch=await say('Show me the next Io and Europa alignment');
      console.log(launch);
      assert.match(launch,/Playing the approach/);
      await p.waitForTimeout(750);
      assert.ok(await active());
      assert.match(await say('How far apart are they?'),/Io and Europa.*center to center/);
      assert.ok(await active());
      assert.match(await say('Where is the third moon?'),/current Orrery time.*Ganymede.*°/);
      assert.match(await say('Why does this alignment matter?'),/selected alignment.*17\.8/);
      assert.match(await say('Show me Io in Jupiter’s shadow'),/Paused on Io.*02:31 UTC/);
      assert.match(await say('Which moon is in shadow?'),/Io in Jupiter’s shadow/);
      assert.match(await say('Show me a double eclipse'),/No overlapping eclipses/);
      assert.match(await say('Show them on opposite sides'),/Paused.*Io and Europa.*opposite sides.*17\.8/);
      await p.waitForTimeout(350);
      assert.match(await say('How far apart are they?'),/1,08\d,000 km/);
      assert.match(await say('Go back to that alignment'),/Paused.*same alignment.*17\.8 times/);
      await p.waitForTimeout(350);
      assert.match(await say('How far apart are they?'),/257,000 km/);
      assert.match(await say('Compare their pull and tides'),/17\.8 times.*75\.0 times/);
      assert.match(await say('Show me the tide graph'),/Dashed gold/);
      const slider=p.getByRole('slider',{name:'Approach of Io and Europa'});
      await slider.waitFor({timeout:4000});
      assert.match(await say('Play the full approach'),/from opposition/);
      await p.waitForTimeout(500);
      assert.match(await say('Pause the approach'),/Approach paused/);
      await p.waitForTimeout(200);
      const held=Number(await slider.inputValue());
      assert.ok(held>0 && held<300);
      assert.match(await say('Resume the approach'),/from here/);
      await p.waitForTimeout(450);
      assert.ok(Number(await slider.inputValue())>held);
      assert.match(await say('Hide the graph'),/Graph closed/);
      await slider.waitFor({state:'hidden'});
      const next=await say('Show me the next one');
      console.log(next);
      assert.match(next,/Playing the approach.*Io and Europa.*Ganymede/);
      assert.notEqual(next.match(/Ganymede is (ahead|behind)/)?.[1],launch.match(/Ganymede is (ahead|behind)/)?.[1]);
      await p.waitForTimeout(350);
      assert.match(await say('Show me the other pair'),/Europa and Ganymede.*Io is nearly opposite/);
      await p.waitForTimeout(350);
      assert.match(await say('Where is Io?'),/current Orrery time.*Io is/);
      assert.match(await say('Restore my time'),/Restored the previous Orrery/);
      await p.waitForTimeout(450);
      assert.equal(await active(),false);
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    const photo = p.locator('.jupiter-photo img');
    for (const mode of ['explore','orrery']) {
      if (mode==='orrery') {
        await say('Switch to Orrery');
        await tool('switch_view_mode',{mode:'orrery'});
      }
      await p.waitForTimeout(4000);
      const spin = () => p.evaluate(()=>scenes.findLast(s=>s.getObjectByName('planet-axis-jupiter'))
          .getObjectByName('planet-axis-jupiter').children.find(o=>o.userData.destination?.id==='jupiter').rotation.y);
      if (mode==='orrery') {
        await say('Pause time');
        await tool('set_time_speed',{speed:'paused'});
        await say('Set the date');
        await tool('set_time',{date:'2026-12-17T00:00:00Z'});
        await p.waitForTimeout(250);
        const first=await spin();
        await tool('set_time',{date:'2026-12-17T04:57:54Z'});
        await p.waitForTimeout(250);
        const second=await spin();
        console.log('Paused half-turn',first,second);
        assert.ok(Math.abs(Math.abs(second-first)-Math.PI)<.00001);
        await p.waitForTimeout(350);
        assert.equal(await spin(),second);
      }
      const angle = await spin();
      const before=p.url();
      const response=await say('Where is the Great Red Spot?');
      console.log(mode,before,response);
      assert.match(response,/side facing you|far side in this model/);
      assert.match(await tool('navigate_to_planet',{name:'Jupiter'}),/No change made/);
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/j84'+mode+'.jpg',quality:96});
      await say('Show me the original Hubble map');
      await photo.waitFor();
      await photo.evaluate(img=>img.decode());
      await say('Where is the Great Red Spot?');
      await p.waitForFunction(()=>document.querySelector('.jupiter-photo img')?.width>3000);
      await say('Return to Jupiter');
      await photo.waitFor({state:'detached'});
      assert.match(await tool('go_back',{}),/No change made/);
      assert.equal(p.url(),before);
      if (mode==='orrery') assert.equal(await spin(),angle);
      assert.equal(await p.locator('.pilot').count(),0);
      await p.mouse.move(125,110);
      await p.getByRole('button',{name:'Explore scenes at Jupiter'}).click();
      await p.getByRole('button',{name:'Hubble map of Jupiter'}).click();
      await photo.waitFor();
      await p.keyboard.press('Escape');
      await photo.waitFor({state:'detached'});
      assert.equal(p.url(),before);
    }
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.EUROPA_ENTRY) {
    for (const path of ['/', '/planets/jupiter','/planets/jupiter/moons/europa']) {
      await p.goto(path);
      await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
      await p.waitForFunction(()=>window.session);
      const ask = text => p.evaluate(message=>session.onMessage({source:'user',message}), text);
      if (path !== '/') {
        await p.getByRole('button',{name:/Explore scenes at/}).first().click();
        await ask('Preview Rise from Europa');
        await p.waitForFunction(()=>document.querySelector('dialog[open] video')?.currentTime>.25);
        await p.keyboard.press('Escape');
      }
      await ask('Do not rise from Europa');
      assert.ok(!new URL(p.url()).searchParams.has('rise'));
      await ask('Stella, can we rise from Europa?');
      await p.waitForURL(url=>url.searchParams.get('rise')==='europa');
      await p.waitForFunction(()=>updates.some(m=>m.includes('Illustrated ascent from Europa')));
      assert.deepEqual(errors, []);
      console.log('Spoken ascent from',path);
    }
    await browser.close();
    process.exit(0);
  }
  if (process.env.GALLERY) {
    for (const [path, title, clip, scene] of [
      ['/', 'Explore scenes', 'kraken', 'kraken'],
      ['/planets/jupiter', 'Jupiter scenes', 'tide-lineup', 'tide-lineup'],
    ]) {
      if (process.env.PHONE) await p.setViewportSize({width:390,height:844});
      await p.goto(path);
      await p.getByRole('button', {name:'Talk to Stella', exact:true}).first().click();
      await p.waitForFunction(() => window.session);
      await p.waitForTimeout(3800);
      const ask = message => p.evaluate(message => {
        session.onMessage({source:'user',message});
        return updates.at(-1);
      },message);
      const gallery = p.getByRole('dialog',{name:title,exact:true});
      assert.match(await ask('Show me the scenes'), new RegExp('Opened ' + title));
      await gallery.waitFor();
      if(path==='/'){
        assert.match(await ask('Preview the familiar one'),/silent preview of City lights/);
        await p.waitForFunction(()=>document.querySelector('dialog[open] video')?.currentTime>.35);
        assert.match(await ask('Preview Saturn’s rings'),/silent preview/);
        await p.waitForFunction(()=>document.querySelector('dialog[open] video')?.currentTime>.35);
        assert.ok(await gallery.isVisible());
        assert.equal(await p.locator('dialog.ice-view').count(),0);
      }
      assert.match(await ask('What is the second one?'), /Scene 2 is (Fly over Kraken Mare|Compare tides)/);
      await p.emulateMedia({reducedMotion:'reduce'});
      assert.match(await ask('Preview scene two'),/still image/);
      await p.waitForTimeout(400);
      assert.equal(await gallery.locator('video').count(),0);
      await p.emulateMedia({reducedMotion:'no-preference'});
      assert.match(await ask('Preview the second one'),/silent preview/);
      await p.waitForFunction(id => {
        const video = document.querySelector('dialog[open] video');
        return video?.src.endsWith('/' + id + '.mp4') && !video.paused && video.currentTime > .4;
      },clip);
      assert.ok(await gallery.isVisible());
      assert.match(await ask('What’s this one?'), scene==='kraken' ? /methane and ethane/ : /violet dot/);
      assert.equal(new URL(p.url()).pathname,path);
      assert.match(await p.evaluate(() => session.clientTools.explore_scene({scene:'kraken'})),/already handled/);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/gallery77-' + scene + '.jpg',quality:95});
      assert.match(await ask('Open that one'), /Opening/);
      await gallery.waitFor({state:'hidden'});
      await p.waitForFunction(id => new URL(location.href).searchParams.get('scene') === id, scene);
      await p.locator('.pilot').waitFor({state:'attached'});
      assert.equal(await p.locator('video.scene-preview').count(),0);
      console.log(title, scene, 'played and selected');
    }
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  const wait = (msg) => p.waitForFunction((s) => window.updates?.some((v) => v.includes(s)), msg);
  const say = (msg) => p.evaluate((message) => window.session.onMessage({ source: 'user', message }), msg);
  if (process.env.DAPHNIS) {
    await p.goto('/planets/saturn?pan=1');
    await p.locator('.ice-view').getByRole('button', {name:'Talk to Stella'}).click();
    await p.waitForFunction(() => window.session);
    await say('Show me Daphnis');
    await wait('Daphnis is about 8 km');
    await say('Show me the wave shadows');
    await wait('long thin shadow');
    await say('Zoom in');
    await p.getByRole('button',{name:'Show the full shadow photograph'}).waitFor();
    await say('Show me Daphnis’s waves in 3D');
    await wait('Sun 1.5°');
    await say('Raise the Sun');
    await wait('Sun 18°');
    await say('Back to the photograph');
    await p.getByRole('button',{name:'Show the full shadow photograph'}).waitFor();
    await say('Back to the model');
    await p.getByRole('button',{name:'Back to ring ice'}).waitFor();
    assert.deepEqual(errors,[]);
    console.log('Daphnis, wave shadows and return passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.DISR) {
    await p.goto('/?scene=titan');
    await p.locator('.pilot').waitFor({state:'attached'});
    await p.keyboard.press('v');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    try {
      await say('Show me the Huygens descent');
      await wait('from 17 to 8 km');
      await say('Go lower');
      await wait('from 7 km down to 500 m');
      await say('Show me the touchdown photo');
      await wait('Huygens photographed Titan');
      await say('Compare the pebbles');
      await p.locator('[data-view="sizes"]').waitFor();
      await say('Back to the photo');
      await say('Close the photo');
      await p.locator('dialog.dragonfly-map').waitFor({state:'detached'});
      assert.deepEqual(errors,[]);
      console.log('Stella followed Huygens from Titan and returned');
    } catch(error) {
      console.log(await p.evaluate(()=>updates.slice(-4).map(m=>m.slice(0,260))));
      throw error;
    }
    await browser.close();process.exit(0);
  }
  if (process.env.IO_CONTACT) {
    await p.goto('/');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    try {
      await say('Show me Io crossing Jupiter from Europa');
      await wait('Staged Io transit');
      await say('Pause at full transit');
      await wait('Replaying from the start');
      await p.waitForFunction(()=>updates.some(m=>m.includes('Paused.')&&m.includes('Io is fully projected')));
      await say('Show me this from orbit');
      await wait('The gold cone spans');
      await say('Back to the ice');
      await p.waitForFunction(()=>updates.at(-1).includes('Staged Io transit')&&updates.at(-1).includes('Paused.'));
      assert.deepEqual(errors,[]);
      await say('Show me both shadows');
      await wait('Wait until Io clears Jupiter');
      await p.waitForFunction(()=>updates.some(m=>m.includes('Paused.') && m.includes('Io has cleared Jupiter')));
      await say('Why are there two shadows?');
      await wait('A shadow follows the sunlight');
      const reply = await p.evaluate(()=>updates.find(m=>m.includes('A shadow follows the sunlight')));
      for (const moon of ['Io','Europa']) assert.ok(reply.includes(moon+'’s shadow falls on Jupiter’s observer-facing hemisphere'));
      await say('Back to the model');
      await p.waitForFunction(()=>updates.at(-1).includes('The gold cone spans') && updates.at(-1).includes('Io has cleared Jupiter'));
      await say('Watch from Europa');
      await p.waitForFunction(()=>updates.at(-1).includes('Staged Io transit')&&updates.at(-1).includes('Io has cleared Jupiter'));
      console.log('Stella held full contact, then both shadows through orbit and back.');
    } catch(error) {
      console.log(await p.evaluate(()=>updates.slice(-3).map(m=>m.slice(-540))));
      throw error;
    }
    await browser.close();process.exit(0);
  }
  if (process.env.PLUME_STORY) {
    await p.route('**/api/astronomy-news', r=>r.fulfill({status:503,json:[]}));
    await p.goto('/');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    try {
      await say('Any news about Enceladus?');
      await wait('open the Enceladus story');
      await p.getByText('NASA archive · Cassini (2012)',{exact:false}).waitFor();
      await say('Open the Enceladus story');
      const story = p.locator('.news-reader h2 a[href*="dark-moon-dramatic-plume"]');
      await story.waitFor();
      await say('When was this taken?');
      await wait('NASA released it on March 12, 2012');
      await say('Show me the photo');
      await wait('Cassini PIA14599');
      await say('Next photo');
      await wait('Cassini PIA11688');
      await say('Back to the model');
      await wait('Across the limb.');
      await say('Compare the grains');
      await wait('145 m/s');
      await say('Back to the story');
      await story.waitFor();
      assert.deepEqual(errors,[]);
      console.log('Cassini plume story, observations, comparison and return passed');
    } catch(e) {console.log(await p.evaluate(()=>updates.slice(-4).map(s=>s.slice(0,290))),errors);throw e}
    await browser.close();
    process.exit(0);
  }
  if (process.env.GAIA) {
    await p.goto('/');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    try {
      if (process.env.GAIA==='live') {
        await say('Any news about Gaia?');
        await wait('show me the star dance');
      }
      await say('Show me the star dance');
      await wait('[Gaia star dance]');
      await say('Go to 2016');
      await wait('Paused at model year 2016');
      await say('Follow one star');
      await wait('4758877919212831104');
      await say('Show just parallax');
      await wait('Parallax only');
      await say('Why the loops?');
      await wait('our viewpoint changes');
      await say('Show proper motion');
      await wait('Proper motion only');
      await say('Back to the story');
      await p.locator('.news-reader h2 a[href*="stars-dance-and-sing"]').waitFor();
      assert.deepEqual(errors,[]);
      console.log('Gaia, epoch, parallax, drift and return passed');
    } catch(e) {console.log(await p.evaluate(()=>updates.slice(-3).map(s=>s.slice(0,260))),errors);throw e}
    await browser.close();
    process.exit(0);
  }
  if (process.env.SUNSETS) {
    await p.goto('/');
    await p.getByRole('button', {name:'Talk to Stella', exact:true}).first().click();
    await p.waitForFunction(() => window.session);
    await say('Show me a year of sunsets');
    await p.locator('.sunset').waitFor();
    await say('Show me June');
    await wait('29.3° north');
    await say('Why does it move?');
    await wait('57 degrees apart');
    await say('Compare June and December');
    await wait('57.3 degrees');
    await p.locator('.sunset').getByRole('button', {name:'Show one sunset'}).waitFor();
    await say('Show me December');
    await wait('28.0° south');
    await say('Back to the story');
    await p.locator('.news-reader h2 a').waitFor();
    assert.deepEqual(errors,[]);
    await say('Show me the northern sunsets');
    await p.locator('dialog.sunset[open]').waitFor();
    await say('Compare June and December');
    await wait('105.5 degrees');
    await say('Back to the story');
    await p.locator('.news-reader h2 a[href*="pinhole-panorama"]').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Sunset comparisons and story return passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.CLIPPER_FLYBY) {
    await p.goto('/');
    await p.getByRole('button', {name:'Talk to Stella', exact:true}).first().click();
    await p.waitForFunction(() => window.session);
    await say('Show me Europa Clipper’s Earth flyby');
    await p.locator('.flyby').waitFor();
    await say('closest approach');
    await wait('20:14:12 UTC');
    await say('ride with Clipper');
    await p.getByRole('button', { name:'Show whole path' }).waitFor();
    await say('How did it speed up?');
    await wait('Earth is moving around the Sun');
    await say('Back to the story');
    await p.locator('.news-reader h2 a').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Clipper flyby, closest approach, spacecraft view, speed explanation and return passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.PAN_PATHS) {
    await p.goto('/planets/saturn');
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    await say('Trace ice near Pan');
    await wait('horseshoe turn');
    await p.waitForURL(url=>url.searchParams.has('icePaths'));
    await say('Pause');
    await wait('Ice paused');
    await say('Turn off Pan’s gravity');
    await wait('Pan’s gravity off');
    await say('Replay the ice paths');
    await wait('Ice moving');
    await say('Back to the wakes');
    await p.waitForURL(url=>!url.searchParams.has('icePaths') && url.searchParams.has('pan'));
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.LOCAL_OFFER) {
    for(const [planet,idea,id,param] of [
      ['mercury','Sun rise twice','prokofiev','site=prokofiev'],
      ['venus','clouds of Venus','venus-descent','descent=1'],
      ['earth','lights of cities','earth-night','shot=night'],
      ['mars','photographs from Curiosity','gale-sunset',null],
      ['saturn','beside Dragonfly','titan','scene=titan'],
      ['uranus','year on Uranus','uranus-year','seasons=1'],
      ['neptune','flyby of Neptune','neptune-pass','encounter=1'],
      ['jupiter','from Io to a glowing spot','io-footprint','footprint=io'],
    ]) {
      await p.goto('/planets/'+planet);
      await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
      await p.waitForFunction(()=>window.session);
      const start=p.url();
      await say("What's interesting here?");
      await wait(idea);
      if(planet==='mercury'){
        await say('Preview it');
        await p.locator('dialog[open] [data-scene-id="mercury-dawn"] video[data-ready]').waitFor();
        await p.locator('dialog[open] [data-scene-id="mercury-flight"]').hover();
        await say('Yes');
        await wait('That suggestion has expired');
        assert.equal(p.url(),start);
        await p.keyboard.press('Escape');
        await p.mouse.move(5,5);
        await say('Any suggestions?');
        await say('What else?');
        await wait('ice can hide');
      }
      assert.equal(p.url(),start);
      assert.equal(await p.locator('dialog[open]').count(),0);
      if(planet==='venus'){
        await say('Yes, please');
      }else{
        await say('Can I see a preview?');
        const tile=p.locator('dialog[open] [data-scene-id="'+id+'"]');
        if (planet==='mars') {
          await tile.waitFor();
          assert.equal(await tile.locator('video').count(),0);
        } else await tile.locator('video[data-ready]').waitFor();
        assert.equal(p.url(),start);
        assert.equal(await tile.evaluate(el=>el===document.activeElement),true);
        if (process.env.SHOTS) await p.screenshot({path:'/tmp/offered-'+planet+'.png'});
        await say(planet==='mercury'?'Open that one':'Yes');
      }
      if (planet==='mars') await p.locator('[data-gale] .polar-frames video').waitFor();
      else await p.waitForURL(url=>url.search.includes(param));
      console.log(planet,idea,p.url());
    }
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.STUDY_PEEK) {
    for (const [planet,title,param] of [
      ['Mercury','Ice on Mercury','site=prokofiev'],
      ['Venus','Descent to Venus','descent=1'],
      ['Uranus','A year on Uranus','seasons=1'],
      ['Neptune','Voyager 2 at Neptune','encounter=1'],
      ['Jupiter','Io’s auroral footprint','footprint=io'],
    ]) {
      await p.goto('/');
      await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
      await p.waitForFunction(()=>window.session);
      await say('Which one is '+planet+'?');
      await wait('Tracing its orbit in gold');
      await say('What can I see there?');
      await wait(title);
      await say('Show me the scenes there');
      const dialog=p.getByRole('dialog',{name:planet+' scenes'});
      await dialog.waitFor();
      const labels=await dialog.locator('[data-scene-title]').evaluateAll(ns=>ns.map(n=>n.dataset.sceneTitle));
      console.log(planet,labels);
      await wait(labels.join(', '));
      await say('Preview '+title);
      await dialog.locator('video[data-ready]').waitFor();
      await say('What is that one?');
      await wait('is '+title);
      await say('Open that one');
      await p.waitForURL(url=>url.search.includes(param));
    }
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.WORLD_PEEK) {
    await p.goto('/');
    await p.getByRole('button', {name:'Talk to Stella', exact:true}).first().click();
    await p.waitForFunction(() => window.session);
    await say('Which one is Saturn?');
    await wait('Tracing its orbit in gold');
    await say('What can I see there?');
    await wait('Kraken Mare, Titan’s dunes, Coastal flight');
    assert.equal(new URL(p.url()).pathname,'/');
    assert.equal(await p.locator('dialog[open]').count(),0);
    await say('Show me the scenes there');
    const dialog=p.getByRole('dialog',{name:'Saturn scenes'});
    await dialog.waitFor();
    const labels=await dialog.locator('[data-scene-title]').evaluateAll(ns=>ns.map(n=>n.dataset.sceneTitle));
    assert.equal(labels[1],'Titan’s dunes');
    await wait(labels.join(', '));
    await say('Open the second one');
    await p.waitForURL(url=>url.searchParams.get('scene')==='titan');
    await p.locator('.pilot').waitFor({state:'attached'});
    assert.deepEqual(errors,[]);
    console.log('Spoken identification, scene inquiry, choices and Titan visit passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.ORBIT_GUIDE) {
    await p.clock.setFixedTime(new Date("2026-12-17T07:19:00Z"));
    await p.goto('/');
    await p.getByRole('button', {name:'Talk to Stella', exact:true}).first().click();
    await p.waitForFunction(() => window.session);
    const aimPlanet = async name => {
      // Aim at the rendered globe after the labels have faded.
      const [x,y] = await p.evaluate(name=>{
        const scene = scenes.find(s=>s.getObjectByName('planet-axis-'+name));
        const globe = scene.getObjectByName('planet-axis-'+name);
        const {camera,gl} = scene.__r3f.root.getState();
        const v = globe.getWorldPosition(globe.position.clone()).project(camera);
        const box = gl.domElement.getBoundingClientRect();
        return [box.left+(1+v.x)*box.width/2,box.top+(1-v.y)*box.height/2];
      },name);
      await p.mouse.move(x,y);
    };
    for (const [path, question, name, track] of [
      ['/', 'Trace the orbit of Jupiter', 'Jupiter', 'orbit-jupiter'],
      ['/planets/jupiter', 'Which one is Europa?', 'Europa', 'moon-track-europa'],
    ]) {
      assert.equal(new URL(p.url()).pathname, path);
      await p.waitForTimeout(3900);
      const before = p.url();
      if (name==='Jupiter') await aimPlanet('jupiter');
      else await p.getByRole('button',{name:'Explore '+name,exact:true}).hover({force:true});
      if(name==='Jupiter'){
        await p.waitForTimeout(420);
        await p.mouse.move(5,5);
        await p.waitForTimeout(750);
      }
      const identification = await p.evaluate(()=>{
        session.onMessage({source:'user',message:'What’s that?'});
        return updates.at(-1);
      });
      assert.ok(identification.includes('They pointed to '+name+'.'), identification);
      await p.mouse.move(5,5);
      await p.waitForFunction(id=>scenes.some(s=>s.getObjectByName(id)?.material.uniforms.emphasis.value>.9),track);
      if(name==='Jupiter'){
        await aimPlanet('saturn');
        const size = await p.evaluate(()=>{
          session.onMessage({source:'user',message:'Which one is bigger?'});
          return updates.at(-1);
        });
        assert.match(size,/Jupiter is about 1.19 times as wide as Saturn/);
        await p.mouse.move(5,5);
        await p.waitForFunction(()=>['orbit-jupiter','orbit-saturn'].every(id=>
          scenes.some(s=>s.getObjectByName(id)?.material.uniforms.emphasis.value>.9)));
        if(process.env.SHOTS) await p.screenshot({path:'/tmp/stella-pair.png'});
        const compare = async (message,shot) => {
          const answer=await p.evaluate(message=>{
            session.onMessage({source:'user', message});
            return updates.at(-1);
          },message);
          assert.match(answer,/spheres with proportional diameters/);
          await p.getByRole('button',{name:'Return to orbits'}).waitFor();
          await p.waitForFunction(()=>scenes.some(s=>{
            const pair=s.getObjectByName('Relative diameters');
            return pair?.children.filter(m=>m.material.uniforms.mapped?.value).length===2;
          }));
          await p.waitForTimeout(400);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/diameter-'+shot+'.png'});
        };
        await compare('Show them to scale','giants');
        await p.keyboard.press('Escape');
        await p.locator('.diameter-return').waitFor({state:'detached'});
        await compare('Show Earth and Jupiter side by side','earth');
        await p.getByRole('button',{name:'Focus Earth in orbit'}).hover();
        const pointed=await p.evaluate(()=>{
          session.onMessage({source:'user',message:'What am I pointing at?'});
          return updates.at(-1);
        });
        assert.match(pointed,/pointed to Earth in the comparison/);
        await p.getByRole('button',{name:'Return to orbits'}).click({position:{x:32,y:40}});
        await p.locator('.diameter-return').waitFor({state:'detached'});
        assert.equal(p.url(),before);
      }
      const reply = await p.evaluate(async ([message,name])=>{
        session.onMessage({source:'user',message});
        const tool = name==='Europa' ? 'navigate_to_moon' : 'navigate_to_planet';
        return [updates.at(-1), await session.clientTools[tool]({name})];
      },[question,name]);
      console.log(reply[0]);
      assert.match(reply[0], /Tracing its orbit in gold/);
      assert.match(reply[1], /Answer the question in place/);
      const lit = (id) => scenes.some(s=>{
        const o=s.getObjectByName(id);
        return o?.visible && o.material.uniforms.emphasis.value>.9;
      });
      await p.waitForFunction(lit,track);
      await p.waitForTimeout(1500);
      assert.ok(await p.evaluate(lit,track));
      if (name==='Europa') assert.ok(await p.evaluate(()=>scenes.some(s=>s.getObjectByName('aim-europa')?.visible)));
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/stella-'+name+'.jpg',quality:95});
      await p.waitForFunction(id=>scenes.every(s=>{
        const o=s.getObjectByName(id);
        return !o?.visible || o.material.uniforms.emphasis.value===0;
      }),track);
      assert.equal(p.url(),before);
      const follow = message => p.evaluate(message=>{
        session.onMessage({source:'user',message});
        return updates.at(-1);
      }, message);
      if (name==='Jupiter') {
        assert.match(await follow('Tell me about it'), /11.9 Earth years/);
        await aimPlanet('saturn');
        assert.match(await follow('Which is smaller?'), /Saturn is about 120536/);
        assert.match(await follow('Take me there'), /Ask which world/);
        assert.equal(p.url(),before);
        await follow('Take me to the larger one');
        await p.waitForURL('**/planets/jupiter');
      } else {
        assert.match(await follow('How long does it take to go around?'), /3.55 Earth days/);
        assert.equal(p.url(),before);
        if (process.env.RHYTHM) {
          await follow('Show me that rhythm');
          await p.locator('.pilot').waitFor({state:'attached'});
          await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('resonance-plane-io')));
          if (process.env.SHOTS) {
            await p.waitForTimeout(2500);
            await p.screenshot({path:'/tmp/stella-rhythm.jpg',quality:95});
          }
        } else {
          assert.match(await follow('Which one is Titan?'),/open Saturn/);
          await follow('Point out Europa');
          await follow('Take me there');
          await p.waitForURL('**/planets/jupiter/moons/europa');
          const duplicate = await p.evaluate(()=>session.clientTools.navigate_to_planet({name:'Jupiter'}));
          assert.match(duplicate,/Answer the question in place/);
          assert.ok(p.url().endsWith('/moons/europa'));
        }
      }
    }
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.MOON_TIDE) {
    await p.goto('/planets/jupiter/moons/europa');
    await p.getByRole('button', { name: 'Talk to Stella', exact: true }).first().click();
    await p.waitForFunction(() => window.session);
    await say('Show me Io’s tide on this moon');
    await wait('Io’s direct tide on Europa');
    await p.waitForFunction(() => scenes.some(s =>
      s.getObjectByName('io tidal field')?.material.uniforms.companion.value));
    assert.deepEqual(errors, []);
    console.log('Stella used the current Europa focus for Io’s tide');
    await browser.close();
    process.exit(0);
  }
  if (process.env.UNSEEN) {
    // Enter the dunes without Stella, then ask for a new place from the sea.
    await p.goto('/?scene=titan');
    await p.locator('.pilot').waitFor({state:'attached'});
    await p.keyboard.press('v');
    await p.getByRole('button', {name:'Talk to Stella'}).click();
    await wait('organic dunes');
    await say('Show me Kraken Mare');
    await wait('Kraken Mare, Titan');
    await p.waitForURL(url => url.searchParams.get('scene') === 'kraken');
    await p.waitForTimeout(1500);
    await say('Show me something I haven’t seen before');
    await wait('Preparing europa.');
    assert.match(await p.evaluate(() => session.clientTools.explore_scene({scene:'discover'})), /already handled/);
    await wait('Europa’s ice.');
    await p.waitForURL(url => url.searchParams.get('scene') === 'europa');
    assert.deepEqual(errors, []);
    console.log('Initial Titan visit skipped from Kraken Mare, confirmed Europa');
    await browser.close();
    process.exit(0);
  }
  if (process.env.DIRECT_TIDE) {
    await p.goto('/');
    await p.getByRole('button', { name: 'Talk to Stella', exact: true }).first().click();
    await p.waitForFunction(() => window.session);
    await say('Show me the tidal influence of Jupiter’s moons on one another');
    await p.waitForFunction(() => scenes.some(scene =>
      scene.getObjectByName('europa tidal field')?.material.uniforms.companion.value));
    await wait('Europa’s direct tide on Io');
    await say('Show me the weakest tide');
    await wait('Held at weakest modeled tide between Io and Europa');
    await say('How much does it change?');
    await wait('84 times as strong');
    const held = source => p.waitForFunction(source => scenes.some(s =>
      s.getObjectByName(source + ' tidal field')?.material.uniforms.strength.value < .012), source);
    await held('europa');
    await say('Why is one longer than the other?');
    await wait('The ratio stays fixed');
    await held('europa');
    await say('Which way is stronger?');
    await wait('1.86 times as strong');
    await held('europa');
    await say('Show me the reverse');
    await held('io');
    await say('Swap the moons');
    await held('europa');
    await say('Land on Titan');
    await wait('organic dunes');
    await say('Show me Io’s tide on Europa');
    await wait('Io’s direct tide on Europa');
    await p.waitForFunction(() => scenes.some(scene =>
      scene.getObjectByName('io tidal field')?.material.uniforms.companion.value));
    assert.deepEqual(errors, []);
    console.log('Direct tides from the overview, weak tide, range and reverse tide from Titan passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.FEATURED_VOICE) {
    await p.goto('/');
    await p.getByRole('button', { name: 'Explore scenes', exact: true }).click();
    const titles = await p.locator('.scene-picker__shot').evaluateAll(links =>
      Object.fromEntries(links.map(link => [link.dataset.sceneId, link.dataset.sceneTitle])));
    await p.keyboard.press('Escape');
    await p.getByRole('button', { name: 'Talk to Stella', exact: true }).click();
    await p.waitForFunction(() => window.session);
    for (const [id, context] of [
      ['titan', 'organic dunes'],
      ['kraken', 'Kraken Mare, Titan'],
      ['tide-lineup', '[Tidal comparison]'],
      ['resonance', 'Ganymede (violet)'],
    ]) {
      await say(titles[id]);
      await wait(context);
      await p.waitForURL(url => url.searchParams.get('scene') === id);
      const duplicate = await p.evaluate(() => session.clientTools.navigate_to_planet({ name: 'Mars' }));
      assert.match(duplicate, /already handled/);
      console.log(titles[id], 'opened', id);
    }
    await p.waitForFunction(() => scenes.some(scene => scene.getObjectByName('resonance-plane-io')));
    const orbit = p.url();
    for (const phrase of ['Are the moons in resonance?', 'Don’t fly over Kraken Mare']) {
      await say(phrase);
      const late = await p.evaluate(() => session.clientTools.navigate_to_moon({ name: 'Titan' }));
      assert.match(late, /No change made/);
      assert.equal(p.url(), orbit);
    }
    assert.deepEqual(errors, []);
    await browser.close();
    process.exit(0);
  }
  if (process.env.JUPITER_SHADOW) {
    // The same frozen Explore orbits, changing just Jupiter’s position
    // around the Sun. Europa's shadow crosses the disk in the first view.
    for (const [jupiter, expected] of [
      ['tom2y', 'Europa was casting a shadow at 6 o’clock about 40%'],
      ['i0000', 'no Galilean moon’s shadow was centered'],
    ]) {
      const phases = '1' + '00000'.repeat(4) + jupiter + '00000'.repeat(5) +
        '90000' + '00000' + '90000' + 'r0000' + '00000'.repeat(6);
      await p.goto('/planets/jupiter/moons/europa?scene=orbit&viewpoint=1,0,0,0.21,0,1&skySize=mean&phases=' + phases,
        { waitUntil: 'networkidle' });
      await p.keyboard.press('v');
      await p.getByRole('button', { name: 'Talk to Stella' }).click();
      await wait('mean apparent size');
      const initial = p.url();
      await say('What’s that dark spot on Jupiter?');
      await wait('Answer in place. When you asked, ' + expected);
      console.log(await p.evaluate(() => updates.findLast(m => m.startsWith('Answer in place.'))));
      const reply = await p.evaluate(() => session.clientTools.navigate_to_planet({ name: 'Jupiter' }));
      assert.match(reply, /^No change made/);
      await say('Show me the local tide');
      await p.locator('.local-tide').waitFor();
      await say('Which way is Jupiter pulling here?');
      await wait('Answer in place. On Europa you’re');
      await say('Hide the local tide');
      await p.locator('.local-tide').waitFor({state:'detached'});
      await say('Where does the tide pull sideways?');
      await wait('about 55 degrees');
      assert.equal(await p.locator('.local-tide').count(),0);
      await say('Take me where the tide pulls sideways');
      await p.locator('.local-tide').waitFor();
      await wait('At the near diamond.');
      await p.waitForTimeout(750);
      await say('Which way is Jupiter pulling here?');
      await wait('almost entirely sideways');
      await say('Back to my spot');
      await p.waitForTimeout(800);
      await say('Take me to the far side');
      await wait('On the far side. Jupiter is beneath us');
      await p.waitForTimeout(700);
      await say('Which way is Jupiter pulling here?');
      await wait('Jupiter pulls the center more strongly than this far side');
      await say('Back to my spot');
      await p.waitForTimeout(800);
      await say('Hide the local tide');
      await p.locator('.local-tide').waitFor({state:'detached'});
      assert.equal(p.url(), initial);
      await say('Show our shadow on Jupiter');
      await wait('Paused at an illustrated alignment');
      await p.waitForTimeout(1400);
      await say('What is casting the shadow on Jupiter?');
      await wait('Europa was casting a shadow near the center');
      await say('Restore the previous sky');
      await wait('Restored the earlier sky');
      await p.waitForTimeout(700);
      await p.evaluate(() => { updates.length = 0; });
      await say('What’s that dark spot on Jupiter?');
      await wait('Answer in place. When you asked, ' + expected);
      assert.equal(p.url(), initial);
    }
    assert.deepEqual(errors, []);
    await browser.close();
    process.exit(0);
  }
  await p.goto(process.env.SURFACE_MAP ? '/?scene=resonance&follow=europa&pace=0.5&viewpoint=1,0,0,1,1,8,0,0,0' : process.env.FREEZE_ANGLES ? '/?scene=resonance' : process.env.TIDAL_SUGGEST ? '/?scene=europa-flex' : process.env.PLUME_TRIP ? '/?scene=io-heat&journey=dance-of-moons' : process.env.SUGGEST ? '/?scene=kraken' : process.env.ORBIT_COUNT ? '/?scene=resonance&lap=16&viewpoint=1,0,0,1,1,16,0,1,0' : process.env.SHARED_LAP ? '/?scene=tide-lineup&viewpoint=1,0,0,1,1,16,0,1,0,16' : (process.env.OPAL || process.env.MARKED_SKY || process.env.IO_ECLIPSE) ? '/?scene=europa' : process.env.IO_CAUSE ? '/?scene=io-plains' : process.env.HORIZON ? '/planets/jupiter/moons/europa?scene=orbit' : process.env.GALILEAN ? '/planets/jupiter?pilot=1&moon=callisto&land=1' : (process.env.DISCOVER || process.env.STRANGE || process.env.MOON_FLIGHTS) ? '/?scene=titan' : '/planets/saturn?pilot=1&moon=titan&land=1');
  await p.locator('.pilot').waitFor({ state: 'attached' });
  await p.keyboard.press('v');
  await p.getByRole('button', { name: 'Talk to Stella' }).click();
  const tool = (name, args) => p.evaluate(([n, a]) => window.session.clientTools[n](a), [name, args]);
  async function checkPausedAngles() {
    await p.evaluate(() => window.updates.length = 0);
    await say('Freeze there');
    await wait('Paused model, angles seen from Jupiter');
    const measured = await p.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      const scene = scenes.findLast(s => s.getObjectByName('resonance-plane-io'));
      const directions = ['io','europa','ganymede'].map(id =>
        scene.getObjectByName('resonance-plane-' + id).children.find(m => m.isGroup).position);
      return [directions[0].angleTo(directions[1]), directions[1].angleTo(directions[2])]
        .map(a => a * 180 / Math.PI);
    });
    const report = await p.evaluate(() => updates.findLast(u => u.includes('Paused model')));
    console.log('Measured from the three rendered moons', measured, report.match(/Paused model.*?forward playback: [^.]+/)[0]);
    for (const [index, pair] of ['Io and Europa', 'Europa and Ganymede'].entries()) {
      const angle = measured[index];
      const gap = angle < 1e-5 ? 'aligned' : angle < 1 ? 'less than 1° apart' : 'about ' + Math.round(angle) + '° apart';
      assert.ok(report.includes(pair + ' are ' + gap), pair + ' should be ' + gap);
    }
    return measured;
  }
  if (process.env.SURFACE_MAP) {
    await say('Land on Europa');
    await wait('The 4:2:1 resonance model continues overhead');
    await p.waitForTimeout(1800);
    await say('Show the orbit map');
    await p.locator('.io-orbit-guide[data-follow=europa]').waitFor();
    await wait('The spoke marks your moon, Europa');
    await say('Compare tides with Io');
    const chart = p.locator('.io-orbit-guide[data-follow=europa][data-tide-source=io]');
    await chart.waitFor();
    const weight = () => chart.locator('[data-gradient=europa] path').last().getAttribute('stroke-width');
    await p.waitForTimeout(300);
    assert.ok(Number(await weight()) > 3.35);
    await say('Which way is stronger?');
    await wait('1.86 times');
    await say('How much does it change?');
    await wait('84 times');
    for (const stop of ['weakest', 'strongest']) {
      await say('Show the ' + stop + ' tide');
      await wait('Held at ' + stop + ' modeled tide between Io and Europa');
      await p.waitForTimeout(400);
      console.log(stop, await weight());
      assert.ok(stop === 'weakest' ? Number(await weight()) < 1.27 : Number(await weight()) > 3.39);
    }
    await say('Show the local tide');
    await p.locator('.local-tide').waitFor();
    assert.equal(await p.locator('.io-orbit-guide').count(),0);
    await say('Bring back the orbit map');
    await p.locator('.io-orbit-guide').waitFor();
    assert.equal(await p.locator('.local-tide').count(),0);
    await say('Hide the orbit map');
    await p.locator('.io-orbit-guide').waitFor({state:'detached'});
    await say('Where is Io?');
    await wait('In this Europa view');
    assert.deepEqual(errors,[]);
    console.log('Surface map, local tide and sky readings passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.FREEZE_ANGLES) {
    await wait('Ganymede (violet)');
    await p.waitForTimeout(1600);
    let previous;
    for (let i = 0; i < 45; i++) {
      await p.waitForTimeout(103 + 19 * (i % 5));
      const angles = await checkPausedAngles();
      assert.notDeepEqual(angles, previous, 'Resume should advance the moons');
      previous = angles;
      await say('Resume');
    }
    assert.deepEqual(errors, []);
    await browser.close();
    process.exit(0);
  }
  if (process.env.TIDAL_SUGGEST) {
    await wait('equal-volume sphere for Europa');
    for (const [cue, scene, arrival] of [
      ['Ganymede flex once', 'ganymede-flex', 'equal-volume sphere for Ganymede'],
      ['compare all three moons', 'tide-lineup', '[Tidal comparison]'],
    ]) {
      const here = p.url();
      await say('What should I see next?');
      await wait(cue);
      assert.equal(p.url(), here);
      await say('Yes');
      await wait(arrival);
      await p.waitForURL(url=>url.searchParams.get('scene')===scene);
      if(process.env.SHOTS){
        await p.waitForTimeout(2400);
        await p.screenshot({path:'/tmp/suggestion-'+scene+'.png'});
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Stella offered Ganymede and the comparison, waiting for yes each time');
    await browser.close();
    process.exit(0);
  }
  if (process.env.STRANGE) {
    await wait('organic dunes');
    const start = p.url();
    await say('Stella, what’s the strangest place in the solar system?');
    await wait('My pick is Titan');
    assert.match(await tool('explore_scene',{scene:'discover'}),/already handled/);
    await say('How do we know?');
    await wait('Cassini sent radar');
    assert.equal(start,p.url());
    await say('Yes, please');
    await p.locator('.dragonfly-map[data-view=polar]').waitFor();
    await wait('North pole at center');
    await p.waitForTimeout(900);
    if(process.env.SHOTS) await p.screenshot({path:'/tmp/strange-radar.png'});
    await say('Close the map');
    await p.locator('dialog.dragonfly-map').waitFor({state:'detached'});
    await say('Show me somewhere weird');
    await wait('Kraken Mare, Titan');
    await say('What is the weirdest moon?');
    await wait('I’d pick Io');
    await say('Why is Io so hot?');
    await wait('changing tides bend');
    assert.equal(new URL(p.url()).searchParams.get('scene'), 'kraken');
    await say('How do scientists know that?');
    await wait('Juno’s radio signal');
    assert.equal(new URL(p.url()).searchParams.get('scene'), 'kraken');
    await say('Take me there');
    await wait('Flying over Io');
    await p.waitForURL(url=>url.searchParams.get('scene')==='io-plains');
    await p.waitForTimeout(2300);
    if(process.env.SHOTS) await p.screenshot({path:'/tmp/strange-plains.png'});
    assert.deepEqual(errors,[]);
    await say('Why is Io so hot?');
    await p.waitForFunction(()=>updates.at(-1)?.includes('changing tides bend'));
    await say('Can you show me how?');
    await wait('The dashed outline');
    await p.waitForURL(url=>url.searchParams.get('scene')==='io-flex');
    await p.waitForTimeout(1800);
    if(process.env.SHOTS) await p.screenshot({path:'/tmp/strange-flex.png'});
    await say('How did Juno measure that?');
    await p.waitForFunction(()=>updates.at(-1)?.includes('measure how much Io flexes'));
    assert.equal(new URL(p.url()).searchParams.get('scene'), 'io-flex');
    await say('Show me where');
    await wait('266 hot spots mapped');
    await p.waitForURL(url=>url.searchParams.get('scene')==='io-heat');
    await p.waitForTimeout(1900);
    if(process.env.SHOTS) await p.screenshot({path:'/tmp/strange-heat.png'});
    await p.goto('/',{waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    await say('What’s the strangest place in the solar system?');
    await wait('My pick is Titan');
    assert.equal(new URL(p.url()).pathname,'/');
    await say('Take me there');
    await wait('Kraken Mare, Titan');
    await p.waitForURL(url=>url.searchParams.get('scene')==='kraken');
    await p.waitForTimeout(2200);
    if(process.env.SHOTS) await p.screenshot({path:'/tmp/strange-sea.png'});
    await say('Show me the evidence');
    await p.locator('.dragonfly-map[data-view=polar]').waitFor();
    assert.deepEqual(errors,[]);
    await wait('North pole at center');
    await say('Take me there');
    await p.locator('dialog.dragonfly-map').waitFor({state:'detached',timeout:4000});
    await p.evaluate(()=>{window.updates.length=0});
    await say('Another one?');
    await wait('I’d pick Io');
    assert.equal(new URL(p.url()).searchParams.get('scene'),'kraken');
    await say('Take me there');
    await p.waitForURL(url=>url.searchParams.get('scene')==='io-plains');
    await say('Another one?');
    await wait('My pick is Titan');
    assert.deepEqual(errors,[]);
    await p.goto('/',{waitUntil:'networkidle'});
    await p.getByRole('button',{name:'Talk to Stella',exact:true}).first().click();
    await p.waitForFunction(()=>window.session);
    await say('What’s the strangest place in the solar system?');
    await wait('My pick is Titan');
    await say('How do we know?');
    await wait('Cassini sent radar');
    await say('Yes');
    await wait('North pole at center');
    await say('Find Kraken Mare');
    await wait('Centered on Kraken Mare');
    await say('Take me there');
    await wait('Kraken Mare, Titan');
    await p.waitForURL(url=>url.searchParams.get('scene')==='kraken' && !url.searchParams.has('observation'));
    await p.waitForTimeout(1200);
    await say('Back to the map');
    await p.locator('.dragonfly-map[data-view=kraken]').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Questions held the view, radar visits restored the crop and both landscapes supported another pick');
    await browser.close();
    process.exit(0);
  }
  if (process.env.SUGGEST) {
    await wait('Kraken Mare, Titan');
    const initial=p.url();
    await say('What should I see next?');
    await wait('real Cassini radar image');
    assert.match(await tool('navigate_to_planet',{name:'Jupiter'}),/already handled/);
    await say('No, thanks.');
    await wait('We can stay here');
    assert.match(await tool('go_back',{}),/already handled/);
    assert.equal(p.url(), initial);
    await say('What do you recommend?');
    await say('Something else?');
    await wait('Want to land beside Dragonfly');
    assert.equal(p.url(), initial);
    await say('Yes, please!');
    await wait('organic dunes');
    assert.match(await tool('explore_scene',{scene:'discover'}),/already handled/);
    await p.waitForURL(url=>url.searchParams.get('scene')==='titan');
    await say('Where should we go next?');
    await wait('skim the imagined methane waves');
    await say('Another idea?');
    await say('Show me that');
    await wait('North pole at center');
    await p.locator('.dragonfly-map[data-view=polar]').waitFor();
    await say('Close the map');
    await p.locator('dialog.dragonfly-map').waitFor({state:'detached'});
    assert.equal(new URL(p.url()).searchParams.get('scene'), 'titan');
    assert.deepEqual(errors,[]);
    console.log('Stella waited, declined, changed suggestion, landed and opened radar');
    await browser.close();
    process.exit(0);
  }
  if (process.env.ORBIT_COUNT) {
    await wait('Ganymede (violet)');
    if (process.env.CALLISTO_LAP) {
      await say('Compare Callisto');
      await wait('mint arc');
      await say('How far has Callisto gone?');
      await wait('outside the inner three');
      await wait('about 21% of an orbit');
      await say('Pause after three Io orbits');
      await wait('Paused after 3 Io orbits');
      await wait('about 32% of an orbit');
      await say('Hide Callisto');
      await wait('count is unchanged');
      assert.deepEqual(errors, []);
      console.log('Callisto comparison passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.SPLIT_LINE) {
      await say('Show me all three moons in a line');
      await wait('Held at Europa opposite Io and Ganymede.');
      await say('Can all three line up on the same side?');
      await wait('timing of their orbits');
      await say('Show me Io on the other side');
      await wait('Held at Europa and Ganymede conjunction.');
      assert.deepEqual(errors, []);
      console.log('Split alignment passed');
      await browser.close();
      process.exit(0);
    }
    if(process.env.SWEEP){
      await say('What are those bright trails?');
      await wait('Each bright trail spans the same time');
      await say('Go back half a trail');
      await wait('Moved all three moons back by one sixteenth');
      await say('How many alignments so far?');
      await wait('Io and Europa 1, Europa and Ganymede 0.');
      assert.deepEqual(errors,[]);
      console.log('Stella rewound the three trails and updated the conjunction count.');
      await browser.close();
      process.exit(0);
    }
    await say('How far has Ganymede gone?');
    await wait('about 50% of the next orbital period');
    await say('How many laps so far?');
    await wait('Io 2, Europa 1, Ganymede 0.');
    await say('How many alignments so far?');
    await wait('Io and Europa 1, Europa and Ganymede 1.');
    await say('Why does this alignment matter?');
    await wait('2,700 times as strong as Ganymede');
    await say('How far apart are they?');
    await wait('399,000 km');
    await say('Show me their pull');
    await p.waitForFunction(()=>scenes.some(scene=>scene.getObjectByName('Gravity toward ganymede')?.material.uniforms.force.value > .99999));
    await say('How hard are they pulling on each other?');
    await wait('19 times as strongly');
    if (process.env.SHOTS) await p.screenshot({path:'/tmp/held-gravity.jpg',quality:97});
    await say('Show me the first Io and Europa alignment');
    await wait('Held at the recorded Io and Europa conjunction');
    await p.waitForFunction(()=>scenes.some(scene=>scene.getObjectByName('Gravity toward io')?.material.uniforms.force.value > .99999 && !scene.getObjectByName('Gravity toward ganymede')));
    await wait('Held at the Io and Europa conjunction');
    await say('Why does this alignment matter?');
    await wait('19.2 times as strong');
    await say('How far apart are they?');
    await wait('249,000 km');
    await checkPullReturn(p, say);
    await say('Hide gravity arrows');
    await wait('Gravity guide hidden.');
    await say('Replay this lap');
    await wait('Counting one Ganymede lap');
    await p.waitForTimeout(500);
    await say('How many laps so far?');
    await wait('Io 0, Europa 0, Ganymede 0.');
    console.log('Stella read and replayed the shared orbital count');
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.SHARED_LAP) {
    await wait('[Tidal comparison]');
    const marker = () => p.evaluate(() => {
      const clock = scenes.find(scene=>scene.getObjectByName('Tide clock ganymede')).getObjectByName('Tide clock ganymede');
      return clock.material.uniforms.angle.value;
    });
    await p.waitForFunction(()=>scenes.some(scene=>scene.getObjectByName('Tide clock europa')?.material.uniforms.completed.value===1));
    assert.ok(Math.abs(await marker()) > 3.13);
    await checkPortraitGuide(p, say, wait, 'screen');
    await say('Follow the blue one');
    await p.waitForURL(url=>url.searchParams.get('scene')==='europa-flex');
    await p.keyboard.press('Escape');
    await p.locator('.tide-gestures').waitFor();
    await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Tide clock europa')?.material.uniforms.completed.value===1));
    await say('Show the heat map here');
    await wait('Amber lights on Io');
    await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Tide portrait io')?.getObjectByName('JIRAM 4.8 μm')));
    await say('Why don’t they change?');
    await wait('A stretch does not predict');
    await say('Hide the heat map');
    await wait('Heat map hidden');
    assert.ok(Math.abs(await marker()) > 3.13);
    await say('How many laps so far?');
    await wait('Io 2, Europa 1, Ganymede 0.');
    await say('Replay this lap');
    await wait('Counting one Ganymede lap');
    await p.waitForTimeout(350);
    const angle = await marker();
    assert.ok(angle>0 && angle<.4);
    await say('How many laps so far?');
    await wait('Io 0, Europa 0, Ganymede 0.');
    console.log('Stella read the shared count and replayed from the original phase',angle);
    await say('Which moon goes around fastest?');
    await wait('Io. The gold track');
    await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Tide clock io')?.material.uniforms.highlight.value===1));
    const moving = await marker();
    await p.waitForTimeout(430);
    assert.ok((await marker()) > moving+.04, 'identification interrupted playback');
    await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Tide clock io')?.material.uniforms.highlight.value===0));
    await say('Follow that one');
    await wait('Which moon? Say');
    assert.ok((await marker()) > moving+.7);
    console.log('Count kept moving through identification and expired follow-up');
    if (process.env.LIGHT_LAP) {
      await say('Replay one lap of stretching');
      await wait('Each track brightens');
      const lightLap = await p.evaluate(async () => {
        const stage = scenes.findLast(s=>s.getObjectByName('Tide clock europa'));
        const tracks = ['io','europa','ganymede'].map(id=>({
          mesh:stage.getObjectByName('Tide portrait '+id),
          uniforms:stage.getObjectByName('Tide clock '+id).material.uniforms,
          low:false, peaks:0, max:0, min:1,
        }));
        let frames=0;
        const start=performance.now();
        while(performance.now()-start<50000){
          await new Promise(requestAnimationFrame);
          frames++;
          for (const t of tracks) {
            const level=t.uniforms.highlight.value;
            t.min=Math.min(t.min,level);
            t.max=Math.max(t.max,level);
            if (level<.1) t.low=true;
            if (level>.65 && t.low) { t.peaks++; t.low=false; }
            if (level>.65 && t.mesh.scale.x<=1.02) throw Error('Bright track on a relaxed moon');
          }
          if(tracks[2].uniforms.completed.value===1) break;
        }
        return {frames,peaks:tracks.map(t=>t.peaks),counts:tracks.map(t=>t.uniforms.completed.value),
          levels:tracks.map(t=>[t.min,t.max])};
      });
      console.log('Stretching guide', lightLap);
      assert.deepEqual(lightLap.peaks,[4,2,1]);
      assert.deepEqual(lightLap.counts,[4,2,1]);
      const end=await marker();
      await p.waitForTimeout(500);
      assert.equal(await marker(),end);
    }
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.LAP) {
    await p.waitForFunction(()=>window.session);
    await say('Compare the moons’ tides');
    await wait('[Tidal comparison]');
    await say('Play one lap');
    await wait('Counting one Ganymede lap');
    await p.waitForFunction(()=>scenes.some(scene=>scene.getObjectByName('Tide clock io')?.material.uniforms.completed.value===1));
    await say('How many laps so far?');
    await wait('Io 1, Europa 0, Ganymede 0.');
    await say('Pause');
    await p.waitForTimeout(300);
    await say('How many laps so far?');
    assert.match(await p.evaluate(()=>updates.at(-1)), /Io 1, Europa 0, Ganymede 0/);
    console.log('Stella counted the first orbit in motion and at rest');
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.CORONAGRAPH) {
    await p.waitForFunction(()=>window.session);
    await say('Show me a sunset on Mars');
    await wait('Four Curiosity photographs');
    await say('Why is the sky blue?');
    await wait('The Sun itself has not turned blue');
    await say('Is this real time?');
    await wait('playback lasts eight seconds');
    await say('Show me the blue glow');
    await wait('Magnified view of the ridge');
    await say('Show me the last frame');
    await wait('Holding the last frame');
    await say('Back');
    await p.locator('[data-gale]').waitFor({state:'detached'});
    await say('Show me Saturn’s hexagon');
    await p.locator('.polar-frames video').waitFor();
    await wait('Eight false-color mosaics');
    await say('Show me the pale storm');
    await wait('Fixed 3× crop');
    await say('Show me the last frame');
    await wait('Holding the last frame');
    await say('Back');
    await p.locator('.polar-frames video').waitFor({state:'detached'});
    await say('Any news about Beta Carinae?');
    const headline=p.locator('.news-reader h2 a');
    await headline.waitFor();
    const source=await headline.getAttribute('href');
    assert.match(source,/beta-carinae/);
    await say('Play the video');
    const video=p.locator('.roman-clip video');
    await video.waitFor();
    await p.waitForFunction(()=>document.querySelector('.roman-clip video').currentTime>.3);
    await say('Show me the last frame');
    await wait('Holding the last frame');
    assert.ok(await video.evaluate(v=>v.currentTime>7.95 && v.paused));
    await say('Show me the first frame');
    await wait('Holding the first frame');
    await p.waitForFunction(()=>document.querySelector('.roman-clip video').currentTime<.04);
    await say('Replay');
    await p.waitForFunction(()=>document.querySelector('.roman-clip video').currentTime>.2);
    await say('Back to the story');
    await headline.waitFor();
    assert.equal(await headline.getAttribute('href'),source);
    assert.deepEqual(errors,[]);
    console.log('Beta Carinae live news, last frame, first frame, replay and return passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.OPAL) {
    await p.waitForFunction(()=>window.session);
    const photo = p.locator('.jupiter-photo img');
    await p.waitForTimeout(1250);
    await say('Where is the Great Red Spot?');
    await p.waitForFunction(()=>updates.some(s=>s.includes('side facing you')||s.includes('far side in this model')));
    assert.match(await tool('navigate_to_planet',{name:'Jupiter'}), /No change made/);
    await say('Is this a Hubble map?');
    assert.equal(await photo.count(),0);
    await say('Show me the original Hubble map');
    await photo.waitFor();
    await wait('Original June 2019 global mosaic');
    const full = await photo.boundingBox();
    await say('Find the Great Red Spot');
    await wait('Centered on the Great Red Spot');
    await p.waitForFunction(w=>document.querySelector('.jupiter-photo img').width>3*w,full.width);
    await say('Compare the Great Red Spot with Earth');
    await wait('Earth for scale');
    const slider = p.getByRole('slider', {name:/Slide Earth/});
    await slider.waitFor();
    await say('Show the winds');
    await wait('Wind trails moving');
    await p.locator('.jupiter-photo__comparison canvas').waitFor();
    await say('Pause winds');
    await wait('Wind trails held');
    await say('Hide winds');
    await p.locator('.jupiter-photo__comparison canvas').waitFor({state:'detached'});
    await say('Slide Earth over the storm');
    await p.waitForFunction(()=>document.querySelector('.jupiter-photo [role=slider]')?.ariaValueNow==='0');
    await say('Move Earth back');
    await p.waitForFunction(()=>document.querySelector('.jupiter-photo [role=slider]')?.ariaValueNow==='100');
    await say('Show the whole map');
    await p.waitForFunction(w=>document.querySelector('.jupiter-photo img').width===w,full.width);
    await say('Back to my spot');
    await photo.waitFor({state:'detached'});
    assert.match(await tool('go_back', {}),/No change made/);
    assert.equal(new URL(p.url()).searchParams.get('scene'),'europa');
    assert.deepEqual(errors,[]);
    console.log('Europa to Hubble, Great Red Spot, full map and back passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.ORION) {
    await p.waitForFunction(()=>window.session);
    await say('News about the Orion Nebula');
    const photo = p.getByRole('button',{name:'Open Orion · Roman'});
    await photo.waitFor();
    const original = await p.locator('.news-reader h2 a').getAttribute('href');
    assert.match(original,/roman-image-of-orion-nebula/);
    await say('Show me the image');
    await wait('Roman’s infrared view of the Orion Nebula');
    const heading = p.locator('.atlas header span');
    assert.match(await heading.innerText(),/Orion · Roman/);
    await say('Compare Hubble and Roman');
    await wait('Roman infrared on the right');
    await say('Roman only');
    await wait('Roman infrared only');
    assert.equal(await p.getByRole('slider').getAttribute('aria-valuenow'),'0');
    await say('Center the divider');
    await wait('Divider centered');
    await say('Show me the Hubble image');
    await wait('archival Hubble mosaic');
    assert.match(await heading.innerText(),/Orion · Hubble/);
    await say('Show me the Roman image');
    await p.waitForFunction(()=>document.querySelector('.atlas header span')?.textContent.includes('Orion · Roman'));
    await say('Back to the story');
    await photo.waitFor();
    assert.equal(await p.locator('.news-reader h2 a').getAttribute('href'),original);
    assert.deepEqual(errors,[]);
    console.log('Live Orion story to Roman, Hubble and back passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.PLUME_TRIP) {
    await wait('A lake of lava');
    await say('Show me the plume on Io');
    await wait('4 of 7] Above the volcanic plains');
    await say('Show me this step');
    await wait('Watch gold fall first');
    await say('Pause journey');
    await wait('Journey paused');
    await say('Resume journey');
    await p.getByRole('button',{name:'Hide plume paths',exact:true}).first().waitFor({state:'attached'});
    await say('Next stop');
    await wait('5 of 7]');
    assert.deepEqual(errors, []);
    console.log('Io plains side trip and return to the Dance passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.IO_CAUSE) {
    await wait('Flying over Io');
    await say('How high is that plume?');
    await wait('Answer in place. Galileo saw a plume');
    await say('Why does it look like a fountain?');
    await wait('a different volcano, Tvashtar');
    await say('How long does a grain stay up?');
    await wait('seconds to watch');
    await say('Compare the two plumes');
    await wait('Two simulated grains');
    await wait('The gold Prometheus and blue Pillan paths');
    await say('Why does the blue grain go farther?');
    await wait('The assumed sideways speed');
    await say('Hide plume paths');
    await wait('Plume comparison hidden');
    await say('Start flying');
    await wait('Flying over Io');
    await say('Show me Galileo’s photo of the plume');
    const plate = p.getByRole('dialog',{name:'Io’s plumes · Galileo'});
    await plate.waitFor();
    await wait('Galileo imaged Io');
    assert.equal(await plate.locator('img').evaluate(img=>img.naturalWidth),1000);
    await say('Show me the shadow');
    await wait('Prometheus and its shadow are enlarged');
    const y = () => plate.locator('img').evaluate(img=>img.getBoundingClientRect().y);
    const lower = await y();
    await say('Show me Pillan');
    await wait('Pillan is enlarged');
    assert.ok(await y() > lower + 100);
    await say('Back to Io');
    await plate.waitFor({state:'detached'});
    await say('Why is Io volcanic?');
    await wait('Answer in place. Europa and Ganymede');
    await tool('explore_scene', { scene: 'io-flex' });
    assert.equal(await p.locator('.io-orbit-guide').count(), 0);
    // Read the same world coordinates used for camera targets in the running scene.
    await p.evaluate(async () => {
      const { getMoonPosition, getPlanetPosition } = await import('/src/utils/planetPositions.ts');
      window.ioTrack = [];
      requestAnimationFrame(function sample(time) {
        const io = getMoonPosition('io'), j = getPlanetPosition('jupiter');
        if (io && j) ioTrack.push({ time, angle: Math.atan2(j.z - io.z, io.x - j.x) });
        requestAnimationFrame(sample);
      });
    });
    await p.waitForFunction(() => ioTrack.length >= 3);
    await say('Show me Io flex');
    await p.locator('.io-orbit-guide').waitFor();
    await wait('The previous viewpoint is saved');
    await p.waitForTimeout(1800);
    await p.evaluate(() => { window.updates.length = 0; });
    await say('Take me back to my spot');
    await wait('Flying over Io');
    await p.locator('.io-orbit-guide').waitFor({state:'detached'});
    await p.waitForTimeout(400);
    const track = await p.evaluate(() => ioTrack);
    const steps = track.slice(1).map(({angle, time}, i) => {
      const delta = angle - track[i].angle;
      const degrees = Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) * 180 / Math.PI;
      // Allow for slow rendering and a one-frame delay in publishing the new visit.
      assert.ok(degrees < 5 + .08 * (time - track[i].time), 'Io jumped ' + degrees + ' degrees');
      return degrees;
    });
    assert.ok(steps.reduce((a,b) => a+b, 0) > 10, 'Io should keep moving during the trip');
    console.log('Io round trip', steps.length, 'steps, largest change in degrees', Math.max(...steps));
    await say('Pause');
    await p.waitForTimeout(500);
    const longitude = () => p.evaluate(() => ioTrack.at(-1).angle);
    const held = await longitude();
    await say('Show me Io flex');
    await p.locator('.io-orbit-guide').waitFor();
    await p.waitForTimeout(700);
    const shift = (await longitude()) - held;
    assert.ok(Math.abs(Math.atan2(Math.sin(shift), Math.cos(shift))) < .002, 'paused Io moved on ascent');
    await say('Take me back to my spot');
    await p.locator('.io-orbit-guide').waitFor({state:'detached'});
    await p.waitForTimeout(700);
    const drift = (await longitude()) - held;
    assert.ok(Math.abs(Math.atan2(Math.sin(drift), Math.cos(drift))) < .002, 'paused Io moved on return');
    assert.deepEqual(errors, []);
    await browser.close();
    process.exit(0);
  }
  if (process.env.PULL_TRANSITION) {
    await checkPullTransition(p, false);
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.NEARBY) {
    await wait('When near the parked model');
    const choices = p.getByRole('group',{name:'Nearby scenes'});
    const ask = async () => {
      await say('Show me nearby scenes');
      await choices.waitFor();
      assert.equal(await p.locator('.pilot-panel > button').count(), 1);
      assert.equal(await p.locator('.pilot-panel .pilot-tools').count(), 0);
      await choices.locator('img').evaluateAll(els=>Promise.all(els.map(el=>el.decode())));
      assert.match(await tool('explore_scene',{scene:'io-heat'}),/already handled/);
    };
    await ask();
    await wait('Kraken Mare, Cassini radar, Dragonfly landing map');
    if(process.env.SHOTS) await p.screenshot({path:'/tmp/titan-choices38.jpg'});
    await say('Go back');
    await tool('go_back',{});
    await choices.waitFor({state:'hidden'});
    await p.locator('.pilot').waitFor({state:'attached'});
    await ask();
    await say('What is the second one?');
    assert.ok(await choices.isVisible());
    await say('Open the second one');
    await p.locator('.dragonfly-map[data-view=polar]').waitFor();
    await say('Close the map');
    await p.locator('.dragonfly-map').waitFor({state:'detached'});
    await say('Compare the moons’ tides');
    await wait('[Tidal comparison]');
    await ask();
    await wait('Watch Io flex, Watch Europa flex, Watch Ganymede flex, Orbital resonance');
    await say('The second one');
    await wait('equal-volume sphere for Europa');
    assert.match(await tool('explore_scene',{scene:'io-heat'}),/already handled/);
    await say('Go back');
    await tool('go_back',{});
    await p.locator('.tide-gestures').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Stella opened local choices, dismissed without moving, selected radar and Europa by position and returned.');
    await browser.close();
    process.exit(0);
  }
  if (process.env.PARTS) {
    await wait('Immersive Explore');
    const highlight = id=>p.waitForFunction(id=>window.scenes.some(s=>s.getObjectByName('Dragonfly LV')?.material.uniforms.craftFocus.value===id),id);
    await p.waitForFunction(()=>window.scenes.some(s=>s.getObjectByName('Dragonfly LV')?.material.uniforms.parked.value===1));
    await wait('When near the parked model');
    await say('Inspect Dragonfly');
    await wait('[Inspecting Dragonfly]');
    await say('Where is Dragonfly headed?');
    await wait('Answer in place. NASA plans to land');
    await say('How does Dragonfly talk to Earth?');
    await wait('Answer in place. The round antenna');
    await highlight(0);
    await say('Show me the antenna');
    await wait('High-gain antenna highlighted');
    await highlight(1);
    await say('What does that do?');
    await wait('Answer in place. High-gain antenna.');
    await say('Highlight the rotors');
    await highlight(2);
    await say('Show the landing gear');
    await highlight(3);
    await say('What are the glowing grains?');
    await wait('DraMS mass spectrometer');
    await say('Hide the sample path');
    await highlight(0);
    await say('Show me how Dragonfly collects samples');
    await highlight(3);
    await p.waitForFunction(()=>window.scenes.some(s=>s.getObjectByName('Titan grains')?.instanceColor));
    await say('Clear highlight');
    await highlight(0);
    assert.deepEqual(errors,[]);
    if(process.env.SCOUT){
      await say('Test the sand');
      await wait('Starting the sand experiment');
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Dragonfly LV')?.material.uniforms.washLevel.value>.3));
      await say('Less rotor wash');
      await wait('Slowing the rotors');
      await say('More rotor wash');
      await wait('Increasing the airflow');
      await say('Is this dust real?');
      await wait('mission concept proposed');
      await say('Stop the rotors');
      await wait('Rotor demonstration off');
      await say('What made those marks in the sand?');
      await wait('Darker patches show');
      await say('Show me the original sand');
      await wait('Showing the original sand');
      await say('Show the sand marks');
      await wait('Showing the sand marks again');
      await say('Fly Dragonfly');
      await wait('Starting the scouting flight');
      await wait('[Dragonfly scouting flight]');
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Rotor exposure')?.visible));
      await say('Show me the rotors');
      await wait('Blue follows one upper blade tip');
      const tracked=()=>p.evaluate(()=>{
        const craft=scenes.map(s=>s.getObjectByName('Dragonfly LV')).find(m=>m?.visible);
        const paths=craft.getObjectByName('Rotor paths');
        const exposure=craft.getObjectByName('Rotor exposure');
        return [paths.visible,paths.material.uniforms.angle.value,exposure.material.uniforms.angle.value,
          craft.material.uniforms.scoutTime.value];
      });
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Rotor paths')?.visible));
      const tracing=await tracked();
      assert.equal(tracing[0],true);
      await p.waitForTimeout(350);
      const moving=await tracked();
      assert.equal(moving[1],moving[2]);
      assert.notEqual(tracing[1],moving[1]);
      assert.ok(moving[3]>tracing[3]);
      await say('Pause flight');
      await wait('Scouting flight paused');
      await say('Show the flight path');
      await wait('The solid line traces');
      await p.waitForFunction(()=>scenes.some(s=>s.getObjectByName('Dragonfly flight path')));
      await say('How high is Dragonfly?');
      await wait('meters above the dunes');
      await say('Show me the highest point');
      await wait('Paused at 14.0 seconds');
      await p.waitForTimeout(200);
      const peak=await tracked();
      assert.equal(peak[0],true);
      assert.equal(peak[1],peak[2]);
      const count=await p.evaluate(()=>updates.length);
      await say('Why do they spin in opposite directions?');
      await p.waitForFunction(i=>updates.slice(i).some(s=>s.includes('balance that twist')),count);
      assert.deepEqual(await tracked(),peak);
      await say('Hide the rotor tracks');
      await wait('Rotor tracks hidden');
      await p.waitForFunction(()=>!scenes.some(s=>s.getObjectByName('Rotor paths')?.visible));
      assert.equal((await tracked())[0],false);
      await say('How far is Dragonfly from takeoff?');
      await wait('18.0 meters horizontally');
      await say('Jump to 10 seconds');
      await wait('Paused at 10.0 seconds');
      await say('Show the landing');
      await wait('Paused at 23.0 seconds');
      await say('How far has it flown?');
      await wait('meters along its curved path');
      await say('Hide the flight path');
      await wait('Flight path hidden');
      await say('Watch from the dunes');
      await wait('Watching from the dunes.');
      await say('Follow Dragonfly');
      await wait('Following Dragonfly over the dunes.');
      await say('Resume flight');
      await wait('Scouting flight resuming');
      await say('Back to my spot');
      await p.waitForFunction(()=>!scenes.some(s=>s.getObjectByName('Rotor exposure')));
      assert.deepEqual(errors,[]);
    }
    console.log('Stella identified the dish, rotors and skids, answered a follow-up and cleared the guide');
    await browser.close();
    process.exit(0);
  }
  if (process.env.ABELL) {
    await wait('Immersive Explore');
    await say('News about Abell 3128');
    const open = p.getByRole('button',{name:'Open Abell 3128 · Roman'});
    await open.waitFor();
    await say('Show me the image');
    await wait('Roman’s infrared view of Abell 3128');
    await p.locator('.atlas footer').waitFor();
    await say('Find the gravitational lens');
    await wait('thin blue arc');
    await p.waitForTimeout(2400);
    await p.screenshot({path:'/tmp/stella-lens.jpg'});
    await say('Show me the jellyfish galaxy');
    await wait('wisps trailing');
    await p.waitForTimeout(2400);
    await p.screenshot({path:'/tmp/stella-jelly.jpg'});
    await say('Show me the whole field');
    await wait('Returning to the wide Abell 3128 field');
    await p.evaluate(()=>{ window.updates.length = 0; });
    await p.getByRole('button',{name:'Explore next galaxy detail'}).click();
    await wait('Selected detail — Gravitational lens');
    await say('Back to the story');
    await p.locator('dialog.atlas').waitFor({state:'detached'});
    await open.waitFor();
    assert.deepEqual(errors,[]);
    console.log('Abell news, release image, lens, jellyfish and return passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.ATLAS_DETAIL) {
    await wait('Immersive Explore');
    await say('Show me the Hubble image of the Orion Nebula');
    const footer = p.locator('.atlas footer');
    await footer.waitFor();
    await p.waitForTimeout(1800);
    await say('Zoom in');
    await p.getByRole('button', {name:'Map sources'}).click();
    const url = () => p.locator('.atlas aside a').last().evaluate(a=>a.href);
    const link = await url();
    assert.equal(Number(new URL(link).searchParams.get('crop').split(',')[2]),1.5);
    await say('Back to the map');
    await footer.waitFor({state:'detached'});
    await say('Back to the image');
    await footer.waitFor();
    await p.waitForTimeout(1800);
    assert.equal(await url(), link);
    assert.deepEqual(errors, []);
    await say('Next photo');
    await wait('Roman infrared mosaic');
    await say('Previous photo');
    await p.waitForFunction(()=>document.querySelector('.atlas header span')?.textContent.includes('Orion'));
    await p.waitForTimeout(300);
    assert.equal(await url(),link);
    assert.deepEqual(errors, []);
    console.log('Stella restored the same crop after sky map and archive paging',link);
    await browser.close();
    process.exit(0);
  }
  if (process.env.HORIZON) {
    const latest=fragment=>p.waitForFunction(s=>window.updates.at(-1)?.includes(s),fragment);
    await wait('orbit at europa');
    await p.waitForTimeout(1500);
    await say('Can I see Jupiter from there?');
    await latest('Tap the moon to mark a spot first');
    await p.mouse.click(600,351);
    await latest('A landing site is selected');
    await say('Can we see Jupiter from there?');
    await latest('From the marked spot in this model');
    const answer=await p.evaluate(()=>window.updates.at(-1));
    assert.match(answer,/below the horizon/);
    assert.match(await tool('navigate_to_planet',{name:'Jupiter'}),/No change made/);
    await say('Stella, please find a spot with Jupiter on the horizon');
    await wait('Marked a spot on Europa');
    assert.match(await tool('explore_scene',{scene:'jupiter-horizon'}),/already handled/);
    await p.waitForTimeout(1300);
    await say('How high is Jupiter from that spot?');
    await latest('Jupiter was crossing the horizon');
    assert.ok(!(await p.evaluate(()=>window.updates.some(s=>s.includes('Descending to the selected site')))));
    await say('Land here');
    await wait('Descending to the selected site on Europa');
    await wait('disk of Jupiter is crossing');
    await say('Where is Jupiter?');
    await latest('In this Europa view when you asked, Jupiter was crossing');
    console.log('Manual marker, sky question, horizon marker and explicit descent passed',answer);
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.GALILEAN) {
    await wait('Looking out from Callisto');
    await wait('the local horizontal plane');
    await say('Where is Europa?');
    await wait('Answer in place. In this Callisto view when you asked, Europa was');
    await say('Look at Europa');
    await wait('Turning toward Europa from here');
    await p.waitForTimeout(1200);
    await say('Look back at Jupiter');
    await wait('Turning toward Jupiter from here');
    await say('Start flying');
    await wait('Flying over Callisto');
    await say('Hover');
    await p.waitForFunction(()=>window.updates.at(-1).includes('Looking out from Callisto'));
    assert.deepEqual(errors, []);
    console.log('Stella looked at Europa from Callisto, returned to Jupiter and flew over the same world');
    await browser.close();
    process.exit(0);
  }
  if (process.env.IO_ECLIPSE) {
    await wait('the local horizontal plane');
    await say('Show me a solar eclipse from Europa');
    await wait('Staged solar eclipse on Europa');
    assert.match(await tool('explore_scene',{scene:'europa-eclipse'}),/already handled/);
    await p.waitForTimeout(2600);
    await say('What is blocking the Sun?');
    await wait('Io blocked the Sun');
    await say('Replay the Europa eclipse');
    await p.waitForTimeout(300);
    await say('What is blocking the Sun?');
    await wait('clear of Jupiter and the other large moons');
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>new URL(location.href).searchParams.get('scene')==='europa');
    assert.deepEqual(errors,[]);
    console.log('Stella started, identified and replayed the solar eclipse on Europa. Back returned to the original view.');
    await browser.close();
    process.exit(0);
  }
  if (process.env.MARKED_SKY) {
    await wait('the local horizontal plane');
    await p.waitForTimeout(1000);
    await p.mouse.click(240,630,{button:'right'});
    await wait('Terrain marked.');
    const button = p.getByRole('button',{name:'Fly to this spot'});
    await button.waitFor();
    await say('Will Jupiter be above the horizon from that spot?');
    await wait('From the marked spot at this moment in the model, Jupiter was');
    console.log(await p.evaluate(()=>window.updates.at(-1)));
    assert.match(await tool('navigate_to_planet',{name:'Jupiter'}),/no change|stay|answer/i);
    await say('Which moons are visible from there?');
    await wait('From the marked spot at this moment in the model, among');
    await button.waitFor();
    await say('Fly there');
    await button.waitFor({state:'hidden'});
    await wait('Flying to the selected site');
    await wait('hovering above Europa’s ice');
    await say('Can I see Jupiter from there?');
    await wait('mark a spot first');
    assert.deepEqual(errors,[]);
    console.log('Stella kept the terrain marker until explicit confirmation');
    await browser.close();
    process.exit(0);
  }
  await wait('organic dunes');
  if (process.env.EUROPA_SKY) {
    await say('Show me Jupiter from Europa.');
    await wait('standing on Europa’s ice');
    await wait('the local horizontal plane');
    await say('Where is Ganymede?');
    await wait('In this Europa view when you asked, Ganymede was');
    assert.match(await tool('navigate_to_moon', {name:'Ganymede'}), /no change|stay|answer/i);
    const answer=await p.evaluate(()=>window.updates.at(-1));
    await say('Look at Ganymede');
    await wait(/below the horizon|hidden behind/.test(answer)?'Staying here.':'Turning toward Ganymede from here');
    await say('Show me Io crossing Jupiter from Europa');
    await wait('Staged Io transit');
    await p.waitForFunction(()=>window.updates.at(-1).includes('Staged Io transit') && window.updates.at(-1).includes('the local horizontal plane'));
    await say('Look at Io');
    await wait('Turning toward Io from here');
    await p.waitForTimeout(1200);
    await say('What am I looking at?');
    await wait('From Europa when you asked, Io was in your line of sight');
    assert.match(await tool('navigate_to_moon', {name:'Io'}), /no change|stay|answer/i);
    if(process.env.SKY_FOLLOW){
      await say('Take me there');
      await wait('Focusing on Io from orbit.');
      await wait('[Immersive Explore] orbit at io');
      assert.match(await tool('navigate_to_moon', {name:'Io'}), /no change|stay|answer/i);
      console.log('Stella left Europa for Io orbit on the follow-up');
      assert.deepEqual(errors, []);
      await browser.close();
      process.exit(0);
    }
    await say('Which moons are above the horizon?');
    await wait('Ridges and camera direction');
    await say('Look at Jupiter');
    await wait('Turning toward Jupiter from here');
    assert.deepEqual(errors, []);
    console.log('Stella answered and looked around without leaving Europa');
    await browser.close();
    process.exit(0);
  }
  if (process.env.MOON_FLIGHTS) {
    for (const [name, id, request] of [
      ['Io','io-plains','Fly over Io'],
      ['Ganymede','ganymede-grooves','Show me the grooves on Ganymede'],
      ['Callisto','callisto-basin','Fly across Callisto'],
    ]) {
      await say(request);
      await wait('Flying over '+name);
      await p.waitForURL(url=>url.searchParams.get('scene')===id);
      assert.match(await tool('navigate_to_moon',{name}), /already handled/);
      await say('Hover');
      await wait('Looking out from '+name);
      await say('Start flying');
      await p.waitForFunction(name=>window.updates.at(-1).includes('Flying over '+name),name);
      if (name === 'Io') {
        await wait('The glowing fissures are imagined');
        await say('Show me Io’s hot spots');
        await wait('266 hot spots mapped');
        await p.waitForURL(url => url.searchParams.get('scene') === 'io-heat');
      }
      console.log('Stella opened, held and resumed', name);
    }
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.TERRA) {
    await say('Show me Terra’s parting shot');
    await wait('Terra MODIS Gulf Coast comparison');
    const slider = p.getByRole('slider', {name: 'Compare Gulf Coast images'});
    await slider.waitFor();
    for (const [request, split] of [['Show me 2000', 100], ['Show me 2026', 0], ['Compare both', 50]]) {
      await say(request);
      await p.waitForFunction(value => document.querySelector('.terra__divider')?.getAttribute('aria-valuenow') === value, String(split));
      if (split !== 50) await wait('Only ' + (split ? '2000' : '2026') + ' is visible.');
    }
    await say('Zoom in');
    await p.waitForFunction(() => Number(document.querySelector('.terra')?.dataset.zoom) > 2);
    await say('Back to the story');
    await p.locator('.news-reader h2').waitFor();
    assert.match(await p.locator('.news-reader h2').innerText(), /Terra/);
    assert.deepEqual(errors, []);
    await say('When were these pictures taken?');
    await wait('Answer in place. NASA published this story on December 17, 2026.');
    await say('Show me the image');
    await slider.waitFor();
    console.log('Stella compared Terra images, dated them and reopened them from the NASA report');
    await browser.close();
    process.exit(0);
  }
  if (process.env.HOMEWARD) {
    await wait('landed over an artist');
    await say('Start flying');
    await wait('Requested fly');
    await p.waitForTimeout(3500);
    await say('Take me back to Dragonfly');
    await wait('returning to Dragonfly for touchdown');
    assert.match(await tool('navigate_to_moon', {name:'Titan'}), /already handled/);
    await p.waitForFunction(()=>updates.at(-1).includes('landed over an artist'));
    await say('Where is Dragonfly?');
    await wait('6.5 m away horizontally, straight ahead');
    await say('Inspect Dragonfly');
    await wait('[Inspecting Dragonfly]');
    assert.deepEqual(errors,[]);
    console.log('Stella flew back, landed facing the model and opened inspection');
    await browser.close();
    process.exit(0);
  }
  if (process.env.TITAN_READINGS) {
    await wait('landed over an artist');
    await say('Show me the Huygens photo');
    await wait('Huygens photographed Titan');
    await say('Compare the pebbles');
    await wait('The two rotatable shapes');
    await p.locator('.dragonfly-map__models canvas').waitFor();
    await say('Back to the photo');
    await p.locator('.dragonfly-map__models').waitFor({state:'detached'});
    await say('Zoom in');
    await wait('Enlarged foreground');
    await say('Close the photo');
    await p.locator('.dragonfly-map').waitFor({state:'detached'});
    await say('Where is Dragonfly?');
    console.log(await p.evaluate(()=>updates.at(-1)));
    await wait('6.5 m away horizontally');
    await say('Show me Kraken Mare');
    await wait('Kraken Mare,');
    await say('Are these cliffs real?');
    await wait('We imagined these cliffs at Kraken Mare');
    assert.equal(await p.locator('.dragonfly-map').count(), 0);
    await say('Show me Vid Flumina');
    await wait('Vid Flumina feeds Ligeia Mare');
    await say('Zoom in');
    await wait('Enlarged channels');
    await say('Close the image');
    await p.locator('.dragonfly-map').waitFor({state:'detached'});
    await say('Why is the sky orange?');
    await wait('break apart methane and nitrogen');
    await say('Is this fog real?');
    await wait('near Titan’s south pole');
    await say('What makes those ripples?');
    await wait('We imagined this wind');
    await say('Start flying');
    await wait('Requested fly');
    await p.waitForTimeout(2400);
    await p.evaluate(()=>{
      const local=scenes.findLast(s=>s.children.some(o=>o.material?.uniforms?.gridCenter));
      const water=local.children.find(o=>o.material?.uniforms?.gridCenter).material.uniforms;
      window.framesAtSea=[];
      local.onBeforeRender=(_,s,eye)=>{
        framesAtSea.push([...eye.position.toArray(),water.seconds.value,water.lowMist.value]);
        if(framesAtSea.length>3)framesAtSea.shift();
      };
    });
    await p.waitForFunction(()=>window.framesAtSea?.length===3);
    const read=()=>p.evaluate(()=>{
      const ask=message=>{
        window.session.onMessage({source:'user',message});
        return window.updates.at(-1);
      };
      const [x,y,z,t]=framesAtSea.at(-1);
      const [u,,v,last]=framesAtSea.at(-2);
      return {speed:Math.hypot(x-u,z-v)/(t-last),y,velocity:ask('How fast are we going?'),altitude:ask('How high are we?'),shore:ask('How far to shore?')};
    });
    const beforeMist=await p.evaluate(()=>framesAtSea.at(-1));
    await say('Lift the mist');
    await wait('Lifting the simulated low mist');
    await p.waitForFunction(()=>framesAtSea.at(-1)[4]===0);
    await p.waitForTimeout(300);
    const afterMist=await p.evaluate(()=>framesAtSea.at(-1));
    assert.ok(afterMist[2]<beforeMist[2] && afterMist[3]>beforeMist[3]);
    for(const command of ['Look behind us','Fly slower','Fly lower']){
      await say(command);
      await p.waitForTimeout(1250);
      const result=await read();
      console.log(result);
      assert.ok(result.velocity.includes(result.speed.toFixed(1)+' m/s'));
      assert.ok(result.altitude.includes(result.y.toFixed(1)+' m above the mean level'));
      assert.match(result.shore,/nearest shore I found/);
    }
    assert.match(await tool('go_back',{}),/No change/);
    await say('Pause');
    await wait('Requested pause');
    await p.waitForTimeout(200);
    await say('How fast are we going?');
    assert.match(await p.evaluate(()=>updates.at(-1)),/ground speed was zero/);
    await say('Resume');
    await wait('Requested play');
    await say('Hover');
    await wait('Requested hover');
    await say('Take me to the shore');
    await wait('Close to the waterline');
    await say('How high are we?');
    await wait('2.1 m above the mean level');
    await say('How fast are we flying?');
    assert.match(await p.evaluate(()=>updates.at(-1)),/ground speed was zero/);
    await say('How far is the shore ahead?');
    console.log(await p.evaluate(()=>window.updates.at(-1)));
    assert.match(await p.evaluate(()=>window.updates.at(-1)),/shore along your line of sight/);
    await say('Show me the narrows');
    await p.waitForFunction(() => framesAtSea.at(-1)[2] === -2810);
    await say('Start flying');
    await p.waitForFunction(() => framesAtSea.at(-1)[2] < -2813);
    await say('Take me to the basin');
    await p.waitForFunction(() => {
      const z = framesAtSea.at(-1)[2];
      return z < -1501 && z > -1520;
    });
    console.log('Stella jumped to the narrows in hover and to the basin in flight');
    await say('Hover');
    await p.waitForTimeout(500);
    for (const [reach, expected] of [['narrows','a ridge blocks direct sunlight'],['basin','leaves the light path open']]) {
      await say('Show me the ' + reach);
      await p.waitForFunction(z=>framesAtSea.at(-1)[2]===z,reach==='narrows'?-2810:-1500);
      await say('Where is the reflection?');
      const first = await p.evaluate(()=>updates.at(-1));
      console.log(reach, first);
      assert.ok(first.includes(expected));
      assert.match(first, /15 degrees to your left/);
      await say('Look at the reflection');
      await wait('Turning toward the modeled reflection. Course unchanged. ' + (reach==='basin' ? 'The terrain' : 'We can see'));
      await p.waitForTimeout(1600);
      await say("Where's the Sun's reflection now?");
      const aligned = await p.evaluate(()=>updates.at(-1));
      console.log(aligned);
      assert.match(aligned, /straight ahead/);
      if (reach === 'basin') assert.match(aligned, /Keep this tilt/);
      if (process.env.GLINT_SHOTS) await p.screenshot({path:process.env.GLINT_SHOTS+'/'+reach+'.png'});
    }
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.PACE) {
    await say('Show me the orbital resonance of Jupiter’s moons');
    await wait('Ganymede (violet)');
    await p.waitForTimeout(1800);
    await checkMoonReading(p, false);
    await say('Slow down');
    await wait('Moon playback speed set to 0.5×');
    await say('Freeze there');
    await wait('Paused model, angles seen from Jupiter');
    await say('Slow the moons down');
    await wait('Moon playback speed set to 0.25×');
    await say('Back to normal speed');
    await p.waitForFunction(() => window.updates.at(-1).includes('speed set to 1×'));
    await say('Resume the moons');
    await say('Play it at double speed');
    await wait('Moon playback speed set to 2×');
    assert.deepEqual(errors, []);
    console.log('Stella adjusted resonance speed through pause and resume');
    await browser.close();
    process.exit(0);
  }
  if (process.env.S106) {
    await p.waitForFunction(() => window.session);
    await say('Any news about the Celestial Snow Angel?');
    const report = await tool('get_astronomy_news', {});
    assert.match(report, /s106-the-celestial-snow-angel/);
    const headline = p.locator('.news-reader h2 a');
    const url = await headline.getAttribute('href');
    assert.match(url, /s106-the-celestial-snow-angel/);
    await say('Show me the image');
    await p.locator('.atlas footer').waitFor();
    await wait('S106 IR');
    await say('Find the young star');
    await wait('dusty region');
    await p.locator('.atlas__ring').waitFor();
    await say('Show me the right wing');
    await wait('blue ripples');
    await say('Back to the story');
    assert.equal(await headline.getAttribute('href'), url);
    assert.deepEqual(errors, []);
    console.log('Stella followed S106 to both Hubble details and back');
    await browser.close();
    process.exit(0);
  }
  if(process.env.LMC){
    await p.waitForFunction(()=>window.session);
    await say('Any news about the Large Magellanic Cloud?');
    const report=await tool('get_astronomy_news',{});
    assert.match(report,/space-out-in-the-large-magellanic-cloud/);
    const headline=p.locator('.news-reader h2 a');
    const url=await headline.getAttribute('href');
    await say('Show me the image');
    await p.locator('.atlas footer').waitFor();
    await wait('163,000 light-years');
    await say('Show me the S-shaped nebula');
    await wait('LHA 120-N 119');
    await p.waitForTimeout(2300);
    await p.locator('.atlas__ring').waitFor();
    await say('Find the star cluster');
    await wait('NGC 1916');
    await say('Back to the story');
    assert.equal(await headline.getAttribute('href'),url);
    assert.deepEqual(errors,[]);
    console.log('Stella followed the live report to both Roman details and back');
    await browser.close();
    process.exit(0);
  }
  if(process.env.FORNAX){
    await p.waitForFunction(()=>window.session);
    await say('Any news about Fornax A?');
    const report=await tool('get_astronomy_news',{});
    assert.match(report,/in-single-new-image-nasas-roman-captures-galaxy-in-flux/);
    const headline=p.locator('.news-reader h2 a');
    const url=await headline.getAttribute('href');
    await say('Show me the image');
    await p.locator('.atlas footer').waitFor();
    await wait('Faint stellar streams');
    await say('Find the spiral');
    await wait('NGC 1317 is the smaller spiral');
    await p.waitForTimeout(2300);
    await p.locator('.atlas__ring').waitFor();
    await say('Find Fornax A');
    await wait('also called NGC 1316');
    await say('Back to the story');
    assert.equal(await headline.getAttribute('href'),url);
    assert.deepEqual(errors,[]);
    console.log('Stella followed the live report to both galaxy centers and back');
    await browser.close();
    process.exit(0);
  }
  if(process.env.SINGING){
    await say('Show me Perseverance’s panorama');
    await wait('Perseverance looking toward Singing Canyon');
    const photo=p.locator('.curiosity');
    await photo.waitFor();
    await say('Can I hear the wind on Mars?');
    await wait('Playing filtered wind.');
    await say('Play the original');
    await wait('Playing original audio with rover noise.');
    await p.evaluate(()=>{updates.length=0});
    await say('Filter out the rover');
    await wait('Playing filtered wind.');
    await say('Play the gust');
    await p.waitForFunction(()=>Number(document.querySelector('.wind-player input')?.value)>260);
    await say('Stop the recording');
    await wait('Audio off. Offer');
    await say('Show me the wheel tracks');
    await wait('curving wheel tracks. Zoomed in.');
    await say('Show me the layers');
    await wait('layered hillside at Singing Canyon. Zoomed in.');
    await say('Back to the story');
    await photo.waitFor({state:'detached'});
    assert.match(await p.locator('.news-reader h2').innerText(),/Perseverance/);
    assert.deepEqual(errors,[]);
    console.log('Stella explored Perseverance tracks and layers and returned to the source');
    await browser.close();
    process.exit(0);
  }
  if(process.env.CURIOSITY){
    await say("Show me Curiosity’s panorama");
    await wait('Curiosity’s Mars panorama');
    const photo=p.locator('.curiosity');
    await photo.waitFor();
    await say('Show me the layers');
    await p.waitForFunction(()=>document.querySelector('.curiosity').dataset.zoom==='3.40');
    await say('Find Cordillera');
    await p.waitForFunction(()=>document.querySelector('.curiosity').dataset.zoom==='1.95');
    await wait('View centered on the right side toward Cordillera. Zoomed in.');
    await say('Back to the story');
    await photo.waitFor({state:'detached'});
    assert.match(await p.locator('.news-reader h2').innerText(),/Curiosity/);
    assert.deepEqual(errors,[]);
    console.log('Stella opened the panorama, framed the layers and Cordillera and returned');
    await browser.close();
    process.exit(0);
  }
  if (process.env.IO_DESCENT) {
    await say('Show me Loki Patera');
    await wait('Selected on Io: Loki Patera');
    await p.waitForTimeout(2300);
    await say('Can I see Jupiter from there?');
    await wait('From the marked spot in this model');
    const predicted=await p.evaluate(()=>updates.find(m=>m.includes('From the marked spot in this model')).split('Jupiter was ')[1]);
    await say('Land here');
    await wait('Started at the coordinates of Loki Patera');
    await p.waitForTimeout(2600);
    await say('Where is Jupiter?');
    await wait('In this Io view when you asked, Jupiter was');
    const actual=await p.evaluate(()=>updates.find(m=>m.includes('In this Io view when you asked')).split('Jupiter was ')[1]);
    console.log('Loki',predicted,actual);
    assert.equal(predicted,actual);
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  if (process.env.JIRAM) {
    await say('Which hot spot is brightest on Io?');
    await wait('Answer in place. Loki Patera ranks 1 of 266');
    assert.match(await tool('navigate_to_moon',{name:'Io'}),/No change made/);
    await say('Show me the brightest hot spot on Io');
    await wait('Selected on Io: Loki Patera');
    const label=p.locator('.pilot-source strong');
    await label.waitFor();
    assert.equal(await label.innerText(),'Loki Patera');
    await say('Show me Io flex');
    await wait('The dashed outline');
    await label.waitFor({state:'hidden'});
    await say('Back to the reading');
    await label.waitFor();
    assert.equal(await label.innerText(),'Loki Patera');
    await say('Show me the spacecraft image');
    const plate = p.getByRole('dialog',{name:'Loki · Voyager 1 & Juno'});
    await plate.waitFor();
    await wait('Compare the islands at Loki Patera');
    await say('Zoom in');
    await wait('Juno infrared detail');
    await say('Show me Voyager’s view');
    await wait('Voyager 1 detail');
    await say('Show me Juno’s view');
    await wait('Juno infrared detail');
    await say('Show the full image');
    await wait('The full image is visible');
    await say('Back to Io');
    await plate.waitFor({state:'detached'});
    await say('Why is that spot so bright?');
    await wait('Answer in place. Loki Patera averaged 46.5 GW/μm');
    assert.match(await tool('explore_scene',{scene:'io-flex'}),/No change made/);
    await say('Is it erupting now?');
    await wait('earlier flybys');
    await say('Tell me about Pele');
    await wait('Pele’s plume');
    assert.equal(await label.innerText(),'Loki Patera');
    await say('Compare this and Pele');
    await wait('4.1 times the reading for Pele');
    assert.match(await tool('go_back',{}),/No change made/);
    assert.equal(await label.innerText(),'Loki Patera');
    await say('Show me the next brightest');
    await wait('Selected on Io: Kurdalagon Patera');
    assert.equal(await label.innerText(),'Kurdalagon Patera');
    assert.deepEqual(errors,[]);
    console.log('Stella JIRAM question, navigation, comparison and follow-up passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.VOYAGER) {
    const scene = p.getByRole('dialog', {name:'Voyager 1 light-day'});
    await say('Send a signal to Voyager');
    await scene.waitFor();
    await scene.locator('time').waitFor();
    await say('Show me the arrival');
    await wait('Held at 24.0 hours');
    assert.match(await scene.locator('time').innerText(), /24:00/);
    await say('Inspect Voyager');
    await wait('Inspecting the NASA spacecraft');
    await scene.getByRole('button',{name:'Back to signal'}).waitFor();
    await say('Send a reply');
    await scene.locator('time[data-reply="true"]').waitFor();
    await say('Back to the story');
    const article = p.getByRole('dialog', {name:'NASA news'});
    await article.waitFor();
    assert.match(await article.innerText(), /24 hours/);
    assert.deepEqual(errors,[]);
    console.log('Voyager voice, arrival, inspection, reply and source passed');
    await browser.close();
    process.exit(0);
  }
  // TOPICS=live replays the December 2026 feed while those reports are
  // current. Otherwise use the same subjects with a test publication date.
  if (process.env.ROMAN_VIEWS) {
    const gallery = p.getByRole('group',{name:'Roman first images'});
    await say('Show me Roman’s first images');
    await gallery.waitFor();
    for (const [request,name] of [['Open the second image','Galactic center'],['Show me Orion','Orion · Roman']]) {
      await say(request);
      await p.locator('dialog.atlas footer').waitFor();
      const text = await p.locator('dialog.atlas').innerText();
      assert.ok(text.includes(name) && /Roman/i.test(text),text);
      await say('Back to the story');
      await gallery.waitFor();
    }
    await say('Play the video');
    await p.waitForFunction(()=>document.querySelector('.roman-clip video')?.currentTime>.25);
    await say('Show me the last frame');
    await wait('Holding the last frame');
    await say('Back to the story');
    await gallery.waitFor();
    assert.deepEqual(errors,[]);
    console.log('Roman spoken gallery, photos, video and return passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.WEBB_SPIRAL) {
    await say('Space news about NGC 1365');
    await wait('separate 2022 infrared observation');
    await say('Show me the Webb image');
    await wait('August 13, 2022');
    await say('Find the galaxy center');
    await wait('bright center lies along the bar');
    await say('Show me the spiral arm');
    await wait('thin shells around darker cavities');
    await say('Back to the story');
    await p.getByRole('button',{name:'Open NGC 1365 · Webb'}).waitFor();
    assert.deepEqual(errors,[]);
    console.log('Webb story, archival photo, both landmarks and return passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.HEADLINES) {
    if (process.env.HEADLINES.endsWith('names')) {
      await checkNamedHeadlines(p,say,false);
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    const feed = p.waitForResponse(r => r.url().endsWith('/api/astronomy-news'));
    await say('Read me the NASA headlines');
    const items = await (await feed).json();
    assert.ok(items.length >= 5);
    const reader = p.getByRole('dialog',{name:'NASA news'});
    const choices = reader.locator('.news-reader__headlines button');
    await choices.first().waitFor();
    assert.equal(await choices.count(),3);
    await p.route('**/api/astronomy-news', r=>r.abort());
    await say('Next headlines');
    await p.waitForFunction(t=>document.querySelector('.news-reader__headlines')?.textContent.includes(t),items[4].title);
    await say('Read the second one');
    const headline = reader.getByRole('link');
    await headline.waitFor();
    assert.equal(await headline.getAttribute('href'),items[4].link);
    await say('Back to the headlines');
    await choices.first().waitFor();
    await reader.getByRole('button',{name:'Previous headlines'}).click();
    await choices.nth(1).click();
    assert.equal(await headline.getAttribute('href'),items[1].link);
    if (await reader.locator('.news-reader__photo').count()) {
      await say('Show me the image');
      await p.locator('dialog.atlas footer').waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log('Headline pages, spoken and tapped choices passed',items.length);
    await browser.close();
    process.exit(0);
  }
  if (process.env.TOPICS) {
    if (process.env.TOPICS !== 'live') {
      const stories = [
        ['Hubble sees a supernova', 'missions/hubble/nasas-hubble-catches-an-exploding-star/'],
        ['Mars Rovers', 'solar-system/planets/mars/mars-rovers/'],
        ['Hubble and the Northern Coalsack', 'missions/hubble/hubble-reveals-the-darker-side-of-star-formation/'],
      ].map(([title,path]) => ({
        title, published: new Date().toISOString().slice(0,10), excerpt: '',
        link: 'https://science.nasa.gov/' + path,
      }));
      await p.route('**/api/astronomy-news', route => route.fulfill({json: stories}));
    }
    const reader=p.getByRole('dialog',{name:'NASA news'});
    const headline=reader.getByRole('link');
    const report=async(message,pattern)=>{
      await say(message);
      const reply=await tool('get_astronomy_news',{});
      assert.match(reply,pattern);
      await reader.waitFor();
      return reply;
    };
    if (process.env.TOPICS === 'live') {
      const snapshot = await p.evaluate(async () => (await fetch('/api/astronomy-news')).json());
      const day = ago => new Date(Date.now()-ago*86400000).toISOString().slice(0,10);
      for (const [ago, question] of [[0, 'What’s new in space today?'], [1, 'What about yesterday?']]) {
        const reply = await report(question,/publication dates in UTC/);
        const matches = snapshot.filter(item => item.published === day(ago));
        assert.ok(reply.includes(day(ago)));
        if (matches.length) {
          await reader.locator('time[datetime="'+day(ago)+'"]').waitFor();
          assert.equal(await headline.getAttribute('href'), matches[0].link);
          assert.ok(reply.includes(matches[0].link));
          if (matches.length === 1) assert.equal(await reader.locator('footer').count(),0);
        } else assert.match(reply,/No match/);
        console.log(question, matches.length, day(ago));
      }
    } else {
      await report('Any Mars news yesterday?',/No match for Mars .*Yesterday UTC/);
      await report('What about today?',/Mars Rovers/);
      await reader.getByRole('link',{name:/Mars Rovers/}).waitFor();
      await report('Yesterday’s space news',/No match for Yesterday UTC/);
    }
    await report('Any news about this moon?', /No match for Titan/);
    const fail = (route) => route.abort();
    await p.route('**/api/astronomy-news', fail);
    await say('Show me all the stories');
    await headline.waitFor();
    assert.ok((await tool('get_astronomy_news', {})).includes(await headline.getAttribute('href')));
    await p.unroute('**/api/astronomy-news', fail);
    // An ESCAPADE story can also match Mars. Ask for the rover explicitly
    // when using the live feed so this single-world test keeps its subject.
    await report(process.env.TOPICS === 'live' ? 'Any news from Perseverance?' : 'What’s new on Mars?', /Mars Rovers/i);
    await wait('Mars Rovers');
    const mars=await headline.getAttribute('href');
    assert.match(mars,/mars-rovers/);
    await say('Show me that planet');
    await reader.waitFor({state:'detached'});
    await wait('Opening the explorer view of Mars');
    await say('Back to the story');
    await reader.waitFor();
    assert.equal(await headline.getAttribute('href'),mars);
    await report('Any news from Hubble?',/Hubble/);
    await reader.locator('footer').waitFor();
    const first=await headline.getAttribute('href');
    await say('Next story');
    await p.waitForFunction(url=>document.querySelector('.news-reader a')?.href!==url,first);
    assert.match(await headline.getAttribute('href'),/hubble/);
    await say('Show me the image');
    await p.locator('dialog.atlas footer').waitFor();
    await say('Back to the story');
    await reader.waitFor();
    await report('News about Mimas',/No match for Mimas/);
    await reader.getByRole('button',{name:'All stories'}).click();
    await headline.waitFor();
    assert.deepEqual(errors,[]);
    await p.route('**/api/astronomy-news', route => route.fulfill({status:503,json:[]}), {times:1});
    await report('News about Mars', /feed is unavailable/);
    await report('Open the NASA archive', /NASA archive.*Valle Grande/);
    await say('Show me the panorama');
    await reader.locator('.curiosity__image img').first().evaluate(img=>img.decode());
    await report('Back to the story', /NASA archive.*Valle Grande/);
    await report('Next story', /NASA archive.*Bennu/);
    const recovered = await report('News about Mars', /NASA Science feed/);
    await headline.waitFor();
    assert.match(recovered,/\b(?:mars|martian|the Red Planet)\b/i);
    assert.ok(recovered.includes(await headline.getAttribute('href')));
    assert.deepEqual(errors,[]);
    console.log('NASA topic, Mars return, Hubble photo, no match and outage recovery passed');
    process.exitCode=0;
    await browser.close();
    process.exit(0);
  }
  if (process.env.DUNE_SITE) {
    await wait('landed over an artist');
    await p.mouse.click(190,375,{button:'right'});
    await p.getByRole('button',{name:'Fly to this spot'}).waitFor();
    await say('Fly there');
    await wait('Flying to the selected spot');
    await wait('flying to a visitor-selected landing spot');
    await p.waitForTimeout(1300);
    await say('Hover');
    await wait('hovering over an artist');
    assert.deepEqual(errors,[]);
    console.log('Stella followed the marked spot and stopped in flight');
    await browser.close();
    process.exit(0);
  }
  if (process.env.INSPECT) {
    await p.waitForFunction(() => window.scenes.some(scene =>
      scene.getObjectByName('Dragonfly LV')?.material.uniforms.parked.value === 1));
    await wait('landed over an artist');
    await say('Show me the skids');
    await wait('Landing skids highlighted');
    await p.waitForFunction(() => window.scenes.some(scene =>
      scene.getObjectByName('Dragonfly LV')?.material.uniforms.craftFocus.value === 3));
    await say('Back to my spot');
    await p.waitForFunction(() => window.scenes.some(scene =>
      scene.getObjectByName('Dragonfly LV')?.material.uniforms.craftFocus.value === 0));
    await say('Inspect Dragonfly');
    await wait('[Inspecting Dragonfly]');
    await say('Back to my spot');
    await p.waitForFunction(() => window.updates.slice().reverse().find(s =>
      s.includes('organic dunes'))?.includes('[Inspecting Dragonfly]') === false);
    assert.deepEqual(errors, []);
    console.log('Stella Dragonfly inspection and return passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.EARTH_VIEW) {
    await p.evaluate(() => {
      for (const scene of window.scenes) {
        scene.onBeforeRender = (renderer, root, eye) => {
          const earth = root.getObjectByName('planet-axis-earth')?.children.find(m => m.userData.destination?.id === 'earth');
          if (!earth) return;
          const u = renderer.properties.get(earth.material).uniforms;
          if (!u?.blackMarble?.value) return;
          const center = earth.getWorldPosition(earth.position.clone());
          window.phase = eye.position.clone().sub(center).normalize().dot(u.earthSun.value);
        };
      }
    });
    await say('Stella, show me Earth at night.');
    await wait('Turning toward Earth’s night side');
    assert.match(await tool('navigate_to_planet', {name:'Earth'}), /already handled/);
    await p.waitForFunction(() => window.phase < -.54);
    await p.waitForTimeout(3200);
    assert.equal(new URL(p.url()).searchParams.get('shot'), 'night');
    assert.ok(await p.evaluate(()=>phase < -.54));
    await p.screenshot({path:'/tmp/earth-guide-night.jpg',quality:95});
    await say('Take me back to the sunlit side.');
    await wait('Turning toward Earth’s day side');
    await p.waitForFunction(() => window.phase > .8);
    assert.equal(new URL(p.url()).searchParams.get('shot'), 'day');
    await say('Why are the lights visible on Earth at night?');
    assert.match(await tool('navigate_to_planet', {name:'Earth'}), /No change made/);
    await say('Show me the city lights.');
    await p.waitForTimeout(2600);
    await p.waitForFunction(() => window.phase < -.54);
    await p.waitForTimeout(1200);
    assert.ok(await p.evaluate(()=>phase < -.54));
    await p.mouse.move(800,350);
    await p.mouse.down();
    await p.mouse.move(500,350,{steps:14});
    await p.mouse.up();
    await p.waitForTimeout(1000);
    assert.ok(Math.abs(await p.evaluate(()=>phase) - Math.cos(2.24)) > .08);
    assert.deepEqual(errors, []);
    console.log('Titan → Earth night → day → question → city lights → free drag passed');
    await browser.close();
    process.exit(0);
  }
  if (process.env.SPECTRUM) {
    await p.evaluate(() => {
      for (const scene of window.scenes) {
        scene.onBeforeRender = (_renderer, root, eye) => {
          if (root.getObjectByName('planet-axis-saturn')) window.chartFov = eye.fov;
        };
      }
    });
    await p.evaluate(() => { window.originalCanvas = document.querySelector('[data-solar-canvas] canvas'); });
    const credit = p.locator('.moon-texture-info__summary');
    const verify = async (cue, label) => {
      await wait('[Titan view] ' + cue);
      assert.equal(await credit.textContent(), label);
      assert.equal(await p.evaluate(() => window.chartFov), 50);
      assert.ok(await p.evaluate(() => window.originalCanvas === document.querySelector('[data-solar-canvas] canvas')));
      await p.evaluate(() => { window.updates.length = 0; });
    };
    await say('Stella, show me Titan in infrared.');
    await verify('Cassini', 'Cassini · infrared');
    assert.match(await tool('navigate_to_moon', {name:'Titan'}), /already handled/);
    await say('How does infrared see through the haze?');
    assert.match(await tool('explore_scene', {scene:'titan-haze'}), /No change made/);
    assert.equal(await credit.textContent(), 'Cassini · infrared');
    await say('Stella, show me nearby scenes.');
    await wait('Opened Titan scenes');
    const options = p.getByRole('dialog', { name: 'Titan scenes' });
    await options.waitFor();
    assert.ok(await p.evaluate(() => window.updates.some(s => s.includes('Kraken Mare') && s.includes('Dragonfly landing map'))));
    assert.match(await tool('explore_scene', {scene:'titan'}), /already handled/);
    await say('Go back');
    await tool('go_back', {});
    await options.waitFor({ state: 'hidden' });
    assert.equal(await credit.textContent(), 'Cassini · infrared');
    await say('Bring the haze back');
    await verify('Illustrated', 'Titan · haze');
    assert.match(await tool('go_back', {}), /already handled/);
    await say('Try another wavelength');
    assert.match(await tool('explore_scene', {scene:'titan-infrared'}), /Moving to Titan/);
    await verify('Cassini', 'Cassini · infrared');
    await p.mouse.move(530,351);
    await p.mouse.wheel(0,await p.evaluate(()=>/Mac/.test(navigator.platform)?130:390));
    await verify('Illustrated', 'Titan · haze');
    await say('Switch to Orrery');
    await tool('switch_view_mode', { mode: 'orrery' });
    await p.getByRole('button', {name:'Time controls'}).waitFor();
    await say('Look beneath the haze');
    await verify('Cassini', 'Cassini · infrared');
    await say('Show me Kraken Mare');
    await wait('Kraken Mare, Titan');
    assert.deepEqual(errors, []);
    console.log('Titan dunes → infrared → haze → infrared → manual zoom → Kraken Mare passed.');
    await browser.close();
    process.exit(0);
  }
  if (!process.env.DISCOVER) {
    if (process.env.LINEUP) {
      await say('Compare the moons’ tides');
      await wait('[Tidal comparison]');
      await say('Which note is Io?');
      await wait('Io is the high note');
      await say('Let me hear the moons');
      await wait('Only the visitor can enable');
      await p.waitForFunction(()=>window.scenes.some(s=>s.getObjectByName('Tide portrait europa')));
      await say('Which moons are stretching right now?');
      const reply=await p.evaluate(()=>updates.at(-1));
      assert.match(reply,/Io .*Europa .*Ganymede/);
      console.log(reply);
      await say('Compare circular orbits');
      await wait('Circular comparison.');
      await p.waitForTimeout(1000);
      await say('Which moons are relaxing?');
      await wait('All three shapes stay steady');
      await say('Show me Europa’s tides');
      await wait('equal-volume sphere for Europa');
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.TIDAL_VIEWS) {
      for (const name of ['Europa','Ganymede','Io']) {
        await p.evaluate(()=>window.updates.length=0);
        await say('Show me '+name+'’s tides');
        await wait('The dashed outline');
        await p.waitForFunction(n=>scenes.some(s=>s.getObjectByName(n+' equal-volume reference')),name);
        await say('Show me tidal arrows');
        await wait('Gold arrows point outward');
        await p.waitForFunction(()=>!!scenes.some(s=>s.getObjectByName('Jupiter tidal field')));
        await p.waitForTimeout(900);
        console.log('Stella focused',name);
        await say('Hide the tidal arrows');
        await p.waitForFunction(()=>!scenes.some(s=>s.getObjectByName('Jupiter tidal field')));
      }
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.RADAR) {
      await say('Is this where Dragonfly will land?');
      await wait('Answer in place. NASA plans to land');
      await say('Show me Dragonfly’s landing map');
      await wait('The yellow box locates');
      await say('Why Selk?');
      await wait('The impact may have melted ice');
      await say('Show me Selk on radar');
      await wait('Cassini radar at Selk');
      await say('Show me the crater');
      await wait('Selk Crater enlarged');
      await say('Show me the dunes');
      await wait('Linear dunes enlarged');
      await say('What are those lines?');
      await wait('The straight square grid');
      await say('Land there');
      await p.locator('dialog.dragonfly-map').waitFor({state:'detached'});
      await p.waitForFunction(()=>window.scenes.some(s=>s.getObjectByName('Dragonfly LV')?.material.uniforms.parked.value===1));
      await say('Back to the map');
      await p.locator('.dragonfly-map[data-view=dunes]').waitFor();
      await say('Back to the landing map');
      await wait('The gold ring marks Selk Crater');
      await say('Close the map');
      await p.locator('dialog.dragonfly-map').waitFor({state:'detached'});
      await say('Show me Cassini radar');
      await wait('North pole at center');
      await say('Show me Ligeia Mare');
      await wait('Centered on Ligeia Mare');
      await say('Zoom out');
      await p.locator('.dragonfly-map[data-view=polar]').waitFor();
      await say('Zoom in');
      await wait('Centered on Kraken Mare');
      await say('Hide the labels');
      await wait('Unlabeled Cassini radar');
      const coast = p.locator('.dragonfly-map__coast img');
      await coast.waitFor();
      await p.waitForTimeout(200);
      const beforeZoom = await coast.boundingBox();
      await say('Zoom in');
      await p.waitForFunction(width=>document.querySelector('.dragonfly-map__coast img').width>width*1.4,beforeZoom.width);
      await say('Tilt the map');
      await wait('Artist’s aerial view');
      await p.locator('.dragonfly-map__coast canvas').waitFor();
      await p.waitForTimeout(1500);
      await say('Follow the coastline');
      await wait('Following an illustrative high-altitude route');
      await p.waitForTimeout(3000);
      await say('Pause here');
      await wait('Artist’s aerial view');
      const heldCrop=await coast.boundingBox();
      await p.waitForTimeout(400);
      assert.deepEqual(await coast.boundingBox(),heldCrop);
      await say('Resume the flight');
      await wait('Following an illustrative high-altitude route');
      await p.waitForTimeout(500);
      assert.notDeepEqual(await coast.boundingBox(),heldCrop);
      await say('Show me the original radar');
      await wait('Unlabeled Cassini radar');
      await p.locator('.dragonfly-map__coast canvas').waitFor({state:'detached'});
      await say('Jump to the middle');
      const routeY = () => p.evaluate(() => document.querySelector('.dragonfly-map__coast svg g')?.transform.baseVal[0].matrix.f);
      await p.waitForFunction(() => Math.abs(document.querySelector('.dragonfly-map__coast svg g')?.transform.baseVal[0].matrix.f - 1765) < .01);
      await p.waitForTimeout(550);
      assert.ok(Math.abs(await routeY()-1765) < .01);
      await say('How do I share this route?');
      await wait('chain icon');
      assert.ok(Math.abs(await routeY()-1765) < .01);
      await say('Show the labels');
      await wait('Centered on Kraken Mare');
      await say('Show me Cassini’s glint');
      await wait('bright patch at eleven');
      await say('Zoom in');
      await wait('Centered on the sunglint');
      await say('Show me Kraken Mare on the map');
      await p.locator('.dragonfly-map[data-view=kraken] img').waitFor();
      await say('Show me the real reflection');
      await p.locator('.dragonfly-map[data-view=vims] img').waitFor();
      await say('Fly over Kraken Mare');
      await wait('Kraken Mare, Titan');
      await p.locator('dialog.dragonfly-map').waitFor({state:'detached'});
      assert.deepEqual(errors,[]);
      await say('Is this water?');
      await wait('Answer in place. Kraken Mare is a real sea');
      await say('Did Cassini see that reflection?');
      await wait('Answer in place. Cassini caught sunlight');
      await say('Look at the reflection');
      await wait('Turning toward the modeled reflection');
      await say('Back to the map');
      await p.locator('.dragonfly-map[data-view=vims]').waitFor();
      await say('Close the image');
      await p.locator('dialog.dragonfly-map').waitFor({state:'detached'});
      console.log('Stella radar, Ligeia, Kraken, Cassini VIMS, reflection and return passed');
      await browser.close();
      process.exit(0);
    }
    await say('Show me where Dragonfly will land');
    await wait('The yellow box locates');
    await say('Zoom in');
    await wait('The purple area shows');
    await say('Show me Selk Crater');
    await wait('The gold ring marks Selk');
    await say('Land there');
    await wait('descending to land');
    await p.locator('dialog.dragonfly-map').waitFor({state:'detached'});
    if (process.env.DRAGONFLY) {
      await wait('A parked model of Dragonfly');
      await p.waitForFunction(()=>window.scenes.some(s=>s.getObjectByName('Dragonfly LV')?.visible));
      assert.deepEqual(errors,[]);
      await say('Take me back to the map');
      await p.locator('.dragonfly-map[data-view=selk]').waitFor();
      console.log('Stella map, region, Selk, illustrated Dragonfly landing and map restoration passed');
      await browser.close();
      process.exit(0);
    }
    await say('Show me Bennu');
    await wait('Bennu 3D view');
    await say('Pause');
    await wait('Spin paused');
    await say('Change the light');
    await wait('Light from the left');
    await say('Zoom in');
    await wait('1.6×');
    await say('Show me where they took the sample');
    await wait('Nightingale centered');
    await say('Back to the story');
    const article = p.getByRole('dialog', { name: 'NASA news' });
    await article.waitFor();
    assert.match(await article.innerText(), /triphosphate/);
    await article.getByRole('button', {name:'Close news'}).click();
  }
  if (process.env.DISCOVER) {
    const seen = new Set();
    await p.evaluate(() => { window.originalCanvas = document.querySelector('[data-solar-canvas] canvas'); });
    for (const [id, cue] of [
      ['europa', 'Europa’s ice.'],
      ['io-transit', 'Staged Io transit'],
      ['europa-eclipse', 'Staged solar eclipse on Europa'],
      ['resonance', 'Drag a moon along its orbit'],
      ['tide-lineup', '[Tidal comparison]'],
      ['io-flex', 'The dashed outline'],
      ['europa-flex', 'equal-volume sphere for Europa'],
      ['ganymede-flex', 'equal-volume sphere for Ganymede'],
      ['io-heat', '266 hot spots mapped'],
      ['io-plains', 'Flying over Io'],
      ['ganymede-grooves', 'Flying over Ganymede'],
      ['callisto-basin', 'Flying over Callisto'],
      ['eclipse', '14 March 2025 lunar eclipse replay'],
      ['kraken', 'Kraken Mare, Titan'],
      ['titan', 'organic dunes'],
    ]) {
      await p.evaluate(() => window.updates.length = 0);
      await say(seen.size ? 'Show me another scene.' : 'Stella, surprise me!');
      await wait('Preparing ' + id + '.');
      assert.match(await tool('explore_scene', { scene: 'discover' }), /already handled/);
      assert.match(await tool('navigate_to_planet', { name: 'Earth' }), /already handled/);
      await wait(cue);
      await p.waitForURL(url => url.searchParams.get('scene') === id);
      await p.waitForTimeout(1400);
      assert.ok(await p.evaluate(() => window.originalCanvas === document.querySelector('[data-solar-canvas] canvas')));
      await p.screenshot({ path: '/tmp/discovery-' + id + '.jpg' });
      console.log('Confirmed discovery', id);
      seen.add(id);
    }
    const last = p.url();
    await say('Take me somewhere new');
    await wait('visited every stop');
    assert.match(await tool('go_back',{}), /already handled/);
    assert.equal(p.url(), last);
    assert.deepEqual(errors, []);
  }
  await say('How far is Saturn from the Sun?');
  assert.match(await tool('navigate_to_sun', {}), /No change made/);
  assert.match(await tool('navigate_to_planet', {name:'Saturn'}), /No change made/);
  await say('Please don’t take me to Europa');
  assert.match(await tool('navigate_to_moon', {name:'Europa'}), /No change made/);
  await say('Start flying');
  await wait('flying over an artist');
  await say('Land here');
  await wait('Setting down at the current position');
  await p.evaluate(() => {
    window.canvas = document.querySelector('canvas');
  });
  await say('Show me the methane seas on Titan');
  await wait('Kraken Mare,');
  assert.match(await tool('navigate_to_moon', { name: 'Titan' }), /already handled/);
  await say('Start flying.');
  await wait('Requested fly');
  await say('Stella, can we look behind us?');
  await wait('Looking behind relative to the flight path.');
  assert.match(await tool('explore_scene', {scene:'look-behind'}), /already handled/);
  assert.match(await tool('go_back', {}), /already handled/);
  await say('Fly a little lower');
  await wait('Requested lower terrain clearance');
  await say('Slow down');
  await wait('Flying slower. The simulation clock is unchanged.');
  assert.match(await tool('set_time_speed',{speed:'paused'}), /already handled/);
  await say('Look ahead');
  await wait('Looking ahead relative to the flight path.');
  await say('Use the natural lens');
  await wait('Selected Natural framing.');
  await say('Hover');
  await wait('Requested hover');
  await say('Fly higher');
  await wait('Start a free flight first.');
  await say('Take me to the shore');
  await wait('Guided shoreline approach');
  assert.match(await tool('explore_scene', { scene: 'shore' }), /already handled/);
  await wait('Close to the waterline');
  if (process.env.SHORE_SHOT) await p.screenshot({ path: process.env.SHORE_SHOT });
  await say('Pause');
  await wait('Requested pause');
  // Compare the actual paused shoreline through the direct-link history path.
  const view = async () => {
    await p.waitForTimeout(1900);
    return p.evaluate(async () => {
      const image = document.createElement('canvas');
      image.width = 160;
      image.height = 100;
      const ctx = image.getContext('2d');
      await new Promise(requestAnimationFrame);
      ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, 160, 100);
      return [...ctx.getImageData(0, 0, 160, 100).data].filter((_, i) => i % 4 === 1);
    });
  };
  const coast = await view();
  await say('Stella, can we see this from orbit?');
  await wait('orbit at titan');
  await wait('previous viewpoint is saved');
  assert.match(await tool('go_back', {}), /already handled/);
  const globe = await view();
  const difference = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
  assert.ok(difference(coast, globe) > 10);
  await say('Take me back to my spot');
  await p.waitForFunction(() => window.updates.at(-1).includes('Close to the waterline'));
  assert.match(await tool('go_back', {}), /already handled/);
  const delta = difference(coast, await view());
  console.log('Kraken shoreline round trip, mean pixel difference:', delta);
  assert.ok(delta < 1);
  await say('Resume');
  await say('Show me Jupiter from Europa.');
  await wait('standing on Europa’s ice');
  assert.match(await tool('navigate_to_planet', { name: 'Jupiter' }), /already handled/);
  await say('Fly over the ice');
  await wait('flying over Europa’s ice');
  await say('Hover');
  await wait('hovering above Europa’s ice');
  await say('Show me Io crossing Jupiter from Europa');
  await wait('Staged Io transit');
  await wait('Io overlaps the limb');
  await wait('Io is fully projected');
  await wait('shadow falls on Jupiter’s observer-facing hemisphere');
  await say('Can we see this from above?');
  await wait('The gold cone spans');
  await wait('blue traces the path');
  await say('Back to the ice');
  await wait('Returning to the same observer on Europa.');
  assert.match(await tool('go_back', {}), /already handled/);
  await say('Replay the Io transit');
  await p.waitForFunction(() => window.updates.at(-1).includes('The disks are separate'));
  console.log('Stella followed Io through first contact, full transit and replay.');
  await say('Show me the orbital resonance of Jupiter’s moons');
  await wait('Ganymede (violet)');
  await p.waitForTimeout(2300);
  if (process.env.GUIDE_SHOT) await p.screenshot({ path: process.env.GUIDE_SHOT });
  await checkPausedAngles();
  await say('Show me Io and Europa lining up');
  await wait('Held at Io and Europa conjunction.');
  await wait('Io and Europa are aligned.');
  await wait('Io is closest to Jupiter.');
  await say('Replay that alignment');
  await p.waitForFunction(() => window.updates.at(-1).includes('Approaching Io and Europa'));
  await p.waitForFunction(() => window.updates.at(-1).includes('Held at Io and Europa'));
  await say('Resume');
  await say('Take me closer to Io');
  await tool('navigate_to_moon', { name: 'Io' });
  await wait('orbit at io');
  await wait('266 hot spots');
  await say('Show me why Io has volcanoes');
  await wait('The dashed outline is an equal-volume sphere');
  await say('Show me Io at its closest');
  await wait('Held at Io’s closest point to Jupiter.');
  await say('Show me Io at its farthest');
  await wait('Held at Io’s farthest point from Jupiter.');
  await wait('Io is farthest from Jupiter.');
  await say('Show me Io’s volcanoes');
  await wait('historical Juno infrared detections');
  await say('Show me Loki Patera');
  await wait('Selected on Io: Loki Patera (JRM207)');
  await wait('46.5 GW/μm');
  await p.locator('.pilot-source').waitFor();
  assert.match(await tool('navigate_to_moon', { name: 'Io' }), /already handled/);
  await say('Go wider');
  await wait('Zoomed out at the current site.');
  await say('Panoramic');
  await wait('Selected Panoramic framing.');
  await say('Make the orbits circular.');
  await wait('Circular comparison. Same rhythm');
  await say('Restore eccentric orbits.');
  await wait('Restoring the exaggerated eccentric orbits');
  await say('Show me the eclipse from the Moon.');
  await wait('Central peak slope, telephoto lens.');
  assert.match(await tool('navigate_to_moon', { name: 'Moon' }), /already handled/);
  await say('Pause');
  await wait('Requested pause');
  await wait('Full sunlight · paused');
  const slider = p.getByRole('slider', { name: 'Eclipse time' });
  if (!(await slider.isVisible())) await p.keyboard.press('z');
  await slider.focus();
  await p.keyboard.press('Home');
  for (let i = 0; i < 5; i++) await p.keyboard.press('PageUp');
  // Halfway through the longer replay is now 07:00. Sample 06:50 as in check-eclipse.
  for (let i = 0; i < 10; i++) await p.keyboard.press('ArrowLeft');
  await wait('Totality · paused at 06:50:00 UTC');
  // Measure the illuminated limb in actual WebGL frames at the same instant.
  const diameter = async (name) => {
    await p.waitForTimeout(500);
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/lens-' + name + '.jpg' });
    return p.evaluate(async () => {
      const canvas = document.createElement('canvas');
      const w = (canvas.width = 1060),
        h = (canvas.height = 702);
      const ctx = canvas.getContext('2d');
      await new Promise((resolve) => requestAnimationFrame(resolve));
      ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'), 0, 0, w, h);
      const pixels = ctx.getImageData(0, 0, w, h).data;
      let left = w,
        right = 0;
      for (let y = 0; y < h * 0.56; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (pixels[i] > 130 && pixels[i] > 1.3 * pixels[i + 1]) {
            left = Math.min(left, x);
            right = Math.max(right, x);
          }
        }
      return right - left;
    });
  };
  const original = await diameter('original');
  await say('Stella, can we get closer on that?');
  await wait('Zoomed in at the current site');
  assert.match(await tool('explore_scene', { scene: 'closer' }), /already handled/);
  const closer = await diameter('closer');
  await say('Zoom out');
  await wait('Zoomed out at the current site');
  const restored = await diameter('restored');
  console.log({ original, closer, restored });
  assert.ok(
    original > 50 && closer > original * 1.35 && closer < original * 1.7 && Math.abs(original - restored) < 3,
  );
  await say('Show me the landscape');
  await wait('Selected Panoramic framing from the crater floor');
  await wait('Crater floor, wide lens.');
  assert.equal(await slider.inputValue(), '180');
  await say('Resume');
  await wait('Totality · playing');
  if (!(await slider.isVisible())) await p.keyboard.press('z');
  await p.waitForFunction(() => Number(document.querySelector('.tycho-eclipse input')?.value) > 181);
  const playingMinute = Number(await slider.inputValue());
  await say('Can we see this telescoped?');
  await wait('Selected Telescope framing from the crater floor');
  await wait('Crater floor, telescope lens.');
  await p.waitForFunction(
    (minute) => Number(document.querySelector('.tycho-eclipse input')?.value) > minute + 4,
    playingMinute,
  );
  assert.ok(Number(await slider.inputValue()) < playingMinute + 35);
  await say('Telephoto please');
  await wait('Selected Telephoto framing from the peak slope');
  await say('Show me Kraken Mare');
  await p.locator('.pilot[data-tycho="false"]').waitFor({ state: 'attached' });
  await say('Can we see the Roman image of the Galactic center?');
  await p.locator('.atlas footer').waitFor();
  assert.match(await p.locator('.atlas footer').innerText(), /Caltech/);
  await say('Back to the map');
  await p.locator('.atlas footer').waitFor({ state: 'detached' });
  await say('Go back');
  await p.locator('dialog.atlas').waitFor({ state: 'detached' });
  await say('Find the Galactic center');
  await p.getByRole('button', { name: 'Open Roman mosaic' }).waitFor();
  await say('Show me the Roman image');
  await p.locator('.atlas footer').waitFor();
  await wait('Roman infrared mosaic');
  await say('Where is Sagittarius A star?');
  await wait('temporary gold ring');
  await p.locator('.atlas__core').waitFor();
  await say('Back to the map');
  await p.locator('.atlas footer').waitFor({ state: 'detached' });
  await say('Find the Orion Nebula');
  await wait('[Sky map] Orion Nebula');
  const atlas = p.getByRole('dialog', { name: 'Orion Nebula sky map' });
  await atlas.waitFor();
  await say('Show me the Hubble image');
  await wait('archival Hubble mosaic');
  await atlas.locator('footer').waitFor();
  await say('Back to the map');
  await atlas.locator('footer').waitFor({ state: 'detached' });
  await say('Zoom in');
  assert.match(await tool('explore_scene', { scene: 'closer' }), /already handled/);
  await say('Go back');
  await atlas.waitFor({ state: 'detached' });
  assert.match(await tool('go_back', {}), /already handled/);
  assert.ok(await p.locator('.pilot').count());
  await say("What's new in space?");
  await p.waitForFunction(() =>
    window.updates.some((v) => v.includes('NASA Science feed') || v.includes('No recent NASA')),
  );
  assert.ok(await p.evaluate(() => window.canvas === document.querySelector('canvas')));
  const reader = p.getByRole('dialog', { name: 'NASA news' });
  const headline = reader.getByRole('link');
  if (await headline.count()) {
    const story = () => headline.evaluate((a) => a.href);
    const first = await story();
    await wait(first);
    if (first.includes('catches-an-exploding-star')) {
      await say('Can we see the image from this story?');
      await wait('SN 2023ono was discovered in 2023');
      await say('Where is the supernova?');
      await wait('The gold ring marks SN 2023ono');
      await p.locator('.atlas__core').waitFor();
      assert.match(await tool('navigate_to_moon', {name:'Io'}), /already handled/);
      await say('Back to the map');
      await p.locator('.atlas footer').waitFor({state:'detached'});
      await say('Back to the story');
      await reader.waitFor();
      assert.equal(await story(),first);
      console.log('Confirmed supernova photo, locator, map and story via Stella');
    }
    if (await reader.getByRole('button', { name: 'Next story' }).count()) {
      await say('Next story');
      await p.waitForFunction((url) => document.querySelector('.news-reader a')?.href !== url, first);
      await wait(await story());
      if ((await story()).includes('darker-side-of-star-formation')) {
        await say('Show me the image');
        await wait('Northern Coalsack in Cygnus');
        await p.locator('.atlas footer').waitFor();
        await say('Show me the first globule');
        await wait('Marking the larger globule');
        await say('Show me the other one');
        await wait('Marking the smaller globule');
        await say('Back to the map');
        await wait('This marks the Hubble field in Cygnus');
        await say('Back to the story');
        await reader.waitFor();
        console.log('Confirmed Northern Coalsack image and both globules via Stella');
      }
      await reader.getByRole('button', { name: 'Previous story' }).click();
      await p.waitForFunction((url) => window.updates.at(-1)?.includes(url), first);
    }
  }
  const worlds = reader.locator('.news-reader__visit');
  const total = Number((await reader.locator('footer span').textContent().catch(() => '1')).split('/').at(-1));
  for (let i = 1; i < total && !(await worlds.count()); i++)
    await reader.getByRole('button', { name: 'Next story' }).click();
  if (await worlds.count()) {
    const link = await headline.getAttribute('href');
    if (link.includes('/europa-clipper/')) {
      const split = reader.getByRole('slider');
      await say('Show me the image');
      await split.waitFor();
      await wait('NASA/JPL-Caltech/ASU PIA26821');
      await say('Show me the atmosphere');
      await p.waitForFunction(() => document.querySelector('.clipper input')?.value === '0');
      await say('Show me South America');
      await p.waitForFunction(() => document.querySelector('.clipper input')?.value === '100');
      await say('Compare both views');
      await p.waitForFunction(() => document.querySelector('.clipper input')?.value === '50');
      await say('Back to the story');
      await headline.waitFor();
      assert.equal(await headline.getAttribute('href'),link);
      console.log('Verified Europa Clipper scan and infrared comparisons via Stella');
    }
    const name = (await worlds.first().innerText()).slice('Explore '.length);
    await say('Show me ' + name);
    await reader.waitFor({ state: 'detached' });
    await say('Back to the story');
    await reader.waitFor();
    assert.equal(await headline.getAttribute('href'), link);
    assert.match(await tool('go_back', {}), /already handled/);
    console.log('Returned to the same NASA report by voice from', name);
  }
  if ((await worlds.count()) === 1) {
    const world = (await worlds.first().innerText()).slice('Explore '.length);
    await say('Show me that.');
    await reader.waitFor({ state: 'detached' });
    await wait('Opening the explorer view of ' + world);
    assert.match(await tool('navigate_to_planet', { name: 'Mars' }), /already handled/);
    await say('Space news');
    await headline.waitFor();
    const count = Number(
      (
        await reader
          .locator('footer span')
          .textContent()
          .catch(() => '1')
      )
        .split('/')
        .at(-1),
    );
    for (let i = 0; i < count; i++) {
      if ((await worlds.count()) > 1) {
        await say('Show me that');
        await wait('Which world');
        await reader.getByText(/Which world/).waitFor();
        const choice = (await worlds.first().innerText()).slice('Explore '.length);
        await say(choice);
        await reader.waitFor({ state: 'detached' });
        await wait('Opening the explorer view of ' + choice);
        console.log('Verified voice handoff to', world, 'and multi-world choice of', choice);
        await say('Space news');
        await headline.waitFor();
        break;
      }
      if (count > 1) await reader.getByRole('button', { name: 'Next story' }).click();
    }
  }
  await reader.getByRole('button', { name: 'End conversation' }).click();
  await p.waitForFunction(() => window.ended);
  await p.goto('/');
  await p.getByRole('button', { name: 'Talk to Stella', exact: true }).first().click();
  await p.waitForFunction(() => window.session);
  await say('Find Pele on Io');
  await wait('Selected on Io: Pele (JRM173)');
  await p.waitForURL(url => url.searchParams.get('jiram') === 'JRM173');
  assert.match(await tool('navigate_to_moon', { name: 'Io' }), /already handled/);
  await p.goBack();
  await p.locator('.pilot').waitFor({state:'detached'});
  assert.equal(new URL(p.url()).searchParams.get('jiram'), null);
  if (process.env.DISCOVER) {
    await say('Show me something amazing!');
    await wait('Preparing kraken.');
    await wait('Kraken Mare, Titan');
    await p.goBack();
    await p.locator('.pilot').waitFor({state:'detached'});
  }
  await say('Show me Ganymede and Europa lining up');
  await p.waitForURL(url => url.searchParams.get('alignment') === 'europa-ganymede');
  await wait('Held at Europa and Ganymede conjunction.');
  assert.match(await tool('navigate_to_moon', { name: 'Europa' }), /already handled/);
  await p.goBack();
  await p.locator('.pilot').waitFor({state:'detached'});
  await say('Visit Europa');
  await tool('navigate_to_moon', { name: 'Europa' });
  await p.getByRole('button', { name: 'Explore scenes at Europa' }).waitFor();
  if (process.env.DISCOVER) {
    await say('Surprise me.');
    await wait('Preparing europa.');
    await p.waitForURL(url => url.searchParams.get('scene') === 'europa');
    await p.goBack();
    await p.locator('.pilot').waitFor({state:'detached'});
    console.log('Discovery from overview and Europa returned to the original pages');
  }
  await say('Explore this orbit');
  await wait('orbit at europa');
  await p.waitForURL(
    (url) => url.pathname === '/planets/jupiter/moons/europa' && url.searchParams.get('scene') === 'orbit',
  );
  await say('Land here');
  await wait('Tap a spot on the globe first');
  await p.waitForTimeout(1300);
  // The right side of the default globe faces away from Jupiter.
  await p.mouse.click(600, 351);
  await wait('A landing site is selected');
  await say('Please land here.');
  await wait('Descending to the selected site on Europa');
  assert.match(await tool('explore_scene', { scene: 'touchdown' }), /already handled/);
  await wait('disk of Jupiter is entirely below');
  await say('Return to orbit');
  await p.waitForFunction(() => window.updates.at(-1).includes('previous viewpoint is saved'));
  await say('Back to where I was standing');
  await p.waitForFunction(() => window.updates.at(-1).includes('disk of Jupiter is entirely below'));
  await say('Look at Jupiter');
  await wait('Jupiter is below the local horizon');
  assert.match(await tool('navigate_to_planet', {name:'Jupiter'}), /already handled/);
  await say('Go back');
  await tool('go_back', {});
  await p.waitForFunction(() => window.updates.at(-1).includes('orbit at europa'));
  await p.waitForTimeout(1700);
  await p.mouse.click(460, 351);
  await p.waitForFunction(() => window.updates.at(-1).includes('A landing site is selected'));
  await say('Touch down.');
  await wait('disk of Jupiter is crossing');
  await say('Turn toward Jupiter');
  await wait('Turning toward Jupiter from here');
  await say('Go back');
  await tool('go_back', {});
  await p.waitForFunction(() => window.updates.at(-1).includes('orbit at europa'));
  console.log('Stella descended to both picked sites and distinguished a hidden Jupiter from a horizon crossing.');
  await say('Go back');
  await tool('go_back', {});
  await p.getByRole('button', { name: 'Explore scenes at Europa' }).waitFor();
  console.log('Stella opened Europa orbit from the world page and returned.');
  await p.goto('/planets/earth/moons/moon?scene=orbit');
  await p.locator('.pilot').waitFor({ state: 'attached' });
  await p.keyboard.press('v');
  await p.getByRole('button', { name: 'Talk to Stella' }).click();
  await wait('orbit at moon');
  await p.waitForTimeout(1500);
  await p.mouse.click(579, 351);
  await wait('A landing site is selected');
  await say('Land here');
  await wait('disk of Earth is entirely above');
  await say('Show me Earth from here');
  await wait('Turning toward Earth from here');
  await say('Start flying');
  await wait('flying over illustrative lunar terrain');
  await say('Hold position');
  await wait('Requested hover');
  console.log('Stella landed on the Moon, received the Earth horizon reading, flew and hovered.');
  assert.deepEqual(errors, []);
  console.log(
    'One canvas, simulated session: Titan, Kraken Mare, flight, hover, resonance, Io, Tycho totality, news and hangup passed.',
  );
} finally {
  await browser.close();
}

import { delayPlanet } from './hold-planet-map.mjs';
import { checkTransitSite } from './check-transit-site.mjs';
import { checkSpokenStops } from './check-spoken-stops.mjs';
import { checkEclipseMaps } from './check-eclipse-maps.mjs';
import { checkTitanFlight, checkTitanVisibility, checkKrakenTurn } from './check-titan-visibility.mjs';
import { holdCoast } from './hold-coast.mjs';
import { checkNamedHeadlines } from './check-named-headlines.mjs';
import { journeyVoice } from './journey-voice.mjs';
import { checkFlightMaps } from './check-flight-maps.mjs';
import { checkIcePlayback } from './check-ice-playback.mjs';
import { prepareAudioTest } from './check-stella-audio.mjs';
import { checkNewsTool } from './check-news-tool.mjs';
import { checkPortraitGuide } from './check-portrait-guide.mjs';
import {checkPullTransition, checkPullReturn} from './check-pull-transition.mjs';
import { checkMoonReading } from './check-moon-reading.mjs';
// Against a built Vite preview. IWER supplies only the headset and input
// poses. Observe rendered targets and point a controller through the normal
// WebXR select path. Never dispatch application actions directly.
import assert from 'node:assert/strict';
import { mkdir,readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const base = new URL(process.argv[2] ?? 'http://localhost:4318');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname));
const ioCatalog = JSON.parse(await readFile(new URL('../src/data/ioHeat.json', import.meta.url),'utf8'));
const runtime = await readFile(new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url), 'utf8');
function install(vrOnly) {
  const config = { ...IWER.metaQuest3 };
  if (vrOnly) config.supportedSessionModes = ['inline', 'immersive-vr'];
  const device = (window.device = new IWER.XRDevice(config, { stereoEnabled: true }));
  device.installRuntime({ forceInstall: true, polyfillLayers: false });
  window.__THREE_DEVTOOLS__ = new EventTarget();
  window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
    if (!s.isScene) return;
    if (window.keepHeadsetScene) return; // A telescope has its own offscreen scene.
    window.scene = s;
    window.draws = 0;
    s.onBeforeRender = (gl, s, cam) => {
      if (cam.layers.mask===1024 && s.getObjectByName('surface-tiles-europa')) {
        window.iceScene = s;
        window.iceCamera = cam;
      }
      if (cam.layers.mask === 1024 && location.pathname.startsWith('/planets/jupiter/moons/')) {
        const id = location.pathname.split('/')[4];
        if (s.getObjectByName('surface-tiles-'+id)) {
          window.webMoon = {scene:s, camera:cam};
        }
      }
      if (location.pathname === '/' && cam.isPerspectiveCamera) {
        const u = s.getObjectByName('Dragonfly LV')?.material.uniforms;
        if (u?.alpha.value === 1) window.titanWeb = {
          position: cam.position.toArray(), yaw: cam.rotation.y,
          seconds: u.seconds.value, part: u.craftFocus.value, mare: !!u.mare.value,
        };
      }
      if (location.pathname==='/planets/mars') {
        const ground=s.getObjectByName('surface-tiles-mars');
        if (ground?.visible && cam.isPerspectiveCamera) {
          const point=ground.worldToLocal(cam.getWorldPosition(cam.position.clone())).normalize();
          window.marsView=[360+Math.atan2(-point.z,point.x)*180/Math.PI,-Math.asin(point.y)*180/Math.PI];
        }
      }
      if (window.entrySky && gl.xr.isPresenting && cam.isArrayCamera && window.entrySky.length < 10) {
        let stars = false;
        s.traverseVisible(o => {
          if (o.isPoints && o.material.isPointsMaterial && o.material.opacity > 0) stars = true;
        });
        window.entrySky.push(stars);
      }
      window.eye = cam;
      window.ioSource ??= m => gl.properties.get(m.material).uniforms?.localMoons?.value?.find(v=>v.w>0&&v.w<.06)?.toArray();
      window.xr = gl.xr;
      window.jupiterClouds = () => {
        const globe = s.getObjectByName('planet-axis-jupiter')?.children.find(
          m => m.userData.destination?.id === 'jupiter',
        );
        if (!globe) return false;
        const uniforms = gl.properties.get(globe.material).uniforms;
        return uniforms?.opalMix?.value === 1 && uniforms.opalClouds.value.image.width === 3600;
      };
      if (window.omitIo) s.traverseVisible(m => {
        if(m.userData.destination?.id !== 'jupiter') return;
        const blockers = gl.properties.get(m.material).uniforms.localMoons.value;
        const io = blockers.find(v => v.w > 0 && v.w < .06);
        if(io) io.w = 0;
      });
      draws++;
    };
  });
  // Read button labels from their actual WebGL canvas textures.
  const text = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (label, ...args) {
    this.canvas._label = label;
    return text.call(this, label, ...args);
  };
  window.panels = () => {
    const result = {};
    scene.traverseVisible((m) => {
      const map = m.material?.map;
      if (m.name === 'Control hint') return;
      const label = m.name === 'Control icon' ? map.name : map?.image?._label;
      if (label) result[label] = m;
    });
    return result;
  };
  window.aimAt = (id, lift = 0, hand = false, handX = 0.22, local) => {
    const target = scene.getObjectByName('target-' + id) ?? scene.getObjectByName(id) ?? panels()[id];
    if (!target) throw Error('No target ' + id + ' among ' + Object.keys(panels()));
    const v = scene.position.clone();
    const point = eye.parent.worldToLocal(local ? target.localToWorld(v.fromArray(local)) : target.getWorldPosition(v));
    point.y += lift;
    const c = hand ? device.hands.right : device.controllers.right;
    c.position.set(handX, local?.[3] ?? 1.35, -0.23);
    const dir = point.sub(c.position).normalize();
    // Rotate the target ray's local -Z onto the measured direction.
    c.quaternion.set(dir.y, -dir.x, 0, 1 - dir.z).normalize();
  };
  window.trigger = (value) => device.controllers.right.updateButtonValue('trigger', value);
}
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.env.SOFTWARE_RENDERING ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    : process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  // Optional separate dev-server test. Only conversation transport and the
  // physical headset are emulated. Observe actual Stella updates and XR meshes.
  if (process.env.XR_GUIDE) {
    const guide = new URL(process.env.XR_GUIDE);
    assert.ok(['localhost', '127.0.0.1'].includes(guide.hostname));
    const p = await browser.newPage({ baseURL: guide.href, viewport: process.env.ARCHIVE ? { width: 4000, height: 2000 } : { width: 1400, height: 700 } });
    p.setDefaultTimeout(process.env.SOFTWARE_RENDERING ? 45000 : 12000);
    const guideErrors = [];
    p.on('pageerror', (e) => guideErrors.push(e.message));
    if(process.env.XR_LUNAR || process.env.OUTER_LINK || process.env.OBSERVATORY || process.env.IO_SECTION || process.env.RAIN_LINK || process.env.XR_RAIN || process.env.XR_PAN || process.env.XR_WINDOW || process.env.XR_CLOUD || process.env.OPAL) p.on('console',m=>{
      if(/Shader Error|GL_INVALID/.test(m.text()))guideErrors.push(m.text().slice(-450));
    });
    const room=!!process.env.ROOM_GUIDE;
    await p.addInitScript({ content: runtime + '\n;(' + install.toString() + ')('+ !room +')' });
    if (process.env.JOURNEY_VOICE) await p.addInitScript(journeyVoice,'local');
    const audio = process.env.XR_AUDIO ? await prepareAudioTest(p) : null;
    if (!audio) await p.addInitScript(() =>
      Object.defineProperty(navigator, 'mediaDevices', {
        value: {
          getUserMedia: async () => ({ getTracks: () => [] }),
        },
      }),
    );
    const delayedMoon = Promise.withResolvers();
    await p.route('**/*', async (route) => {
      if (process.env.XR_LUNAR && /\/(earth_diffuse|earth_clouds|lro_moon_diffuse|BlackMarble_[^/]+)\.jpg$/.test(route.request().url())) {
        await delayedMoon.promise;
      }
      const url = new URL(route.request().url());
      if (url.origin !== guide.origin) {
        audio?.external.push(url.hostname);
        return route.abort();
      }
      if (audio) return route.continue();
      if (url.pathname.endsWith('/@elevenlabs/client/dist/platform/web/index.js'))
        return route.fulfill({
          contentType: 'application/javascript',
          body: `export const Conversation={async startSession(opts){
          if(opts.agentId!=='local-scripted-session')throw Error('Use a local scripted session');
          window.messages=[]; window.guide=opts;
          return {sendContextualUpdate(text){messages.push(text)},async endSession(){window.finished=true}};
        }}`,
        });
      return route.continue();
    });
    if (!audio) await p.routeWebSocket(/^wss:/, (ws) => ws.close());
    // Exercise the XR library's generic-trigger fallback on the dev
    // server, in addition to the matched Quest profiles in the build.
    const fallback = [];
    p.on('request', (r) => {
      const path = new URL(r.url()).pathname;
      if (path.startsWith('/xr-input/')) fallback.push(path);
    });
    if (process.env.XR_EARLY_COAST) await p.addInitScript(holdCoast);
    if (process.env.XR_COLD_COAST) await p.addInitScript(mode => {
      const Original = Worker;
      window.Worker = class extends Original {
        constructor(url, options) {
          if (options?.name === 'kraken-coast') {
            if (mode === 'blocked') throw Error('No coastline worker');
            if (mode === 'stalled') url = URL.createObjectURL(new Blob([''], {type:'text/javascript'}));
          }
          super(url, options);
        }
      };
    },process.env.XR_COLD_COAST);
    if(process.env.XR_COLD_ICE) await p.addInitScript(() => {
      const Original = Worker;
      window.Worker = class extends Original {
        constructor(url, options) {
          if (options?.name === 'europa-ice') throw Error('Terrain worker unavailable');
          super(url, options);
        }
      };
    });
    let releaseSky;
    if(process.env.XR_MAPS) {
      const ready = new Promise(resolve => { releaseSky = resolve; });
      await p.route('**/skybox/galaxy_milky_way_4k.jpg', async route => {
        await ready;
        await route.continue();
      });
    }
    const lesson = process.env.XR_LESSON;
    await p.goto(process.env.OCEAN_BROWSER ? process.env.OCEAN_BROWSER : process.env.OUTER_LINK ? '/ar?launch=app&link='+encodeURIComponent(process.env.OUTER_LINK)
      : process.env.DISR ? (room ? '/ar?observation=huygens-descent' : '/ar?launch=app&link='+encodeURIComponent('/?observation=huygens-descent'))
      : process.env.IO_CONTACT ? (room ? '/ar?scene=io-transit' : '/ar?launch=app&link='+encodeURIComponent('/?scene=io-transit'))
      : process.env.IO_SECTION ? '/ar?launch=app&link='+encodeURIComponent('/?scene=io-flex&section=io')
      : process.env.RAIN_LINK ? '/ar?launch=app&link='+encodeURIComponent('/?scene=kraken&rain=1&coast=2&viewpoint=1,-0.32,-0.14,1,2,-1105,3.8,3.8,73.45,1,0')
      : process.env.RINGS_LINK ? '/ar?launch=app&link='+encodeURIComponent('/planets/saturn?rings=1')
      : process.env.XR_CHAPTERS==='dance' ? '/ar?launch=app&link='+encodeURIComponent('/?scene=resonance&journey=dance-of-moons')
      : process.env.OCEAN_LINK || process.env.XR_CHAPTERS ? '/ar?launch=app&link='+encodeURIComponent('/planets/saturn/moons/enceladus?plumes=1&journey=ocean-worlds')
      : process.env.PLUME_LINK ? '/ar?launch=app&link=%2Fplanets%2Fsaturn%2Fmoons%2Fenceladus%3Fplumes%3D1'+(process.env.PLUME_PHOTO?'%26cassini%3DPIA11688':'') : process.env.XR_SPACE ? '/ar?launch=app' : process.env.HOLD_SOURCE ? '/ar?scene=io-flex&viewpoint=1,0,0,1,1,8,0,0,0' : process.env.MOON_ECLIPSE ? '/ar?scene=europa-eclipse' : lesson === 'craft' ? '/ar?scene=titan&part=rotors&viewpoint=1,0.28,0,1,3,6,12,9,18,0,0,0.62,0.34,1'
      : lesson === 'titan' ? '/ar?scene=kraken&coast=2&viewpoint=1,-0.32,-0.14,1,2,-1105,3.8,3.8,73.45,1,0'
      : lesson === 'site' ? '/ar?scene=io-heat&jiram=JRM207&lap=16&viewpoint=1,0,0,1,1,16,0,1,0'
      : lesson === 'lineup' ? '/ar?scene=tide-lineup&viewpoint=1,0,0,1,1,16,1,0,0,16'
      : lesson ? '/ar?scene=resonance&pull=europa-ganymede&pace=0.5&lap=16&viewpoint=1,0,0,1,1,16,0,0,0'
      : '/ar');
    const enter = p.getByRole('button', { name: room ? 'In my room' : 'In space · VR' });
    if (!process.env.XR_SPACE) await enter.waitFor();
    await p.evaluate(() => {
      for (const controller of Object.values(device.controllers))
        Object.defineProperty(controller.inputSource, 'profiles', { value: ['unrecognized-controller'] });
    });
    if (!process.env.XR_SPACE) await enter.click();
    const select = async (label, local) => {
      if (local) await p.evaluate(([name,point]) => aimAt(name,0,false,.22,point),[label,local]);
      else {
        await p.waitForFunction((label) => panels()[label]?.visible, label);
        await p.evaluate((label) => aimAt(label), label);
      }
      if (!local && (audio || process.env.XR_CLOUD || process.env.XR_SPACE || process.env.XR_RING_ICE || process.env.XR_JOURNEY)) {
        // The dock can still be following the head after the glance.
        // Track the icon until the renderer shows its hover enlargement.
        await p.waitForFunction(name => {
          if (!panels()[name]) return false;
          aimAt(name,0,false,device.position.x+.22);
          return panels()[name].scale.z > 1;
        }, label);
        if (audio && label === 'Talk to Stella') {
          // Look back up at the planets while keeping the controller on the mic.
          await p.evaluate(() => device.quaternion.set(0,0,0,1));
          await p.waitForTimeout(3000);
          assert.ok(await p.evaluate(() => panels()['Talk to Stella']?.scale.z > 1),
            'The microphone disappeared under the controller');
        }
        for (const value of [1, 0]) {
          const start = await p.evaluate(v => { trigger(v); return draws; }, value);
          await p.waitForFunction(n => draws >= n + 3, start);
        }
        return;
      }
      await p.waitForTimeout(160);
      await p.evaluate(() => trigger(1));
      await p.waitForTimeout(130);
      await p.evaluate(() => trigger(0));
    };
    await p.waitForFunction(() => window.xr?.isPresenting && eye.cameras?.length === 2 && draws > 65);
    if (!process.env.XR_EARLY_COAST) await p.waitForTimeout(1250);
    if (process.env.RAIN_LINK || lesson === 'titan') {
      const mark = process.env.XR_COLD_COAST ? 'kraken-coast-fallback' : 'kraken-coast-ready';
      await p.waitForFunction(name => performance.getEntriesByName(name).length > 0, mark);
      assert.equal(await p.evaluate(name=>performance.getEntriesByName(name).length,mark),1);
    }
    if (audio) {
      await p.evaluate(() => device.quaternion.set(-Math.sin(.25),0,0,Math.cos(.25)));
    } else if (process.env.MOONFALL || process.env.SHADOW_JOURNEY || process.env.XR_EARLY_COAST || process.env.XR_LUNAR || process.env.LUNAR_TIDE || process.env.DISR || process.env.IO_CONTACT || process.env.PLUME_STORY || process.env.GAIA || process.env.SUNSETS || process.env.XR_CLOUD || process.env.XR_JOURNEY || process.env.XR_RING_ICE || process.env.XR_SPACE || process.env.DRAGNS || process.env.NEWS_TOOL || process.env.RADAR_VISIT || process.env.STRANGE || process.env.UNSEEN || process.env.DIRECT_TIDE || process.env.GLINT_STORY || process.env.JUNO_STORY || process.env.DRAGON_STORY || process.env.MELAS || lesson === 'craft' || process.env.HOLD_SOURCE || process.env.APOLLO || process.env.LUNAR_GALLERY || process.env.SELFIE || process.env.ODYSSEY || process.env.EARTHSET || process.env.HAUMEA || process.env.ROVER || process.env.BENNU || process.env.CLIPPER || process.env.ESCAPADE || process.env.TERRA || process.env.EARTH_VIEW || process.env.RING_LIGHT || process.env.CORONAGRAPH || process.env.OPAL || process.env.IO_DESCENT || process.env.PULL_TRANSITION || process.env.XR_START || process.env.XR_NEARBY || process.env.WORLD_PEEK || process.env.ROMAN_VIEWS || process.env.HEADLINES || process.env.NEWS_DATES || process.env.LINEUP || process.env.TIDAL_VIEWS || process.env.CASSINI || process.env.ARCHIVE || process.env.S106 || process.env.PHOTOS || process.env.CYCLE_SITE || process.env.MOON_ECLIPSE || process.env.MOON_STEP || process.env.MOON_SITE || process.env.TITAN_READINGS || process.env.PACE || process.env.VOYAGER || process.env.DUNE_SITE || process.env.DRAGONFLY || process.env.JIRAM || process.env.MINIATURE) {
      await p.evaluate(()=>device.quaternion.set(-Math.sin(.25),0,0,Math.cos(.25)));
      await p.waitForTimeout(500);
      await p.evaluate(()=>device.quaternion.set(0,0,0,1));
      await p.waitForTimeout(200);
    }
    if(process.env.ARRIVAL_TARGET){
      const id=process.env.ARRIVAL_TARGET
      const hand=!!process.env.HAND
      if(hand){
        await p.evaluate(()=>{device.primaryInputMode='hand';device.hands.right.poseId='point'})
        await p.waitForFunction(()=>Array.from(xr.getSession().inputSources).some(s=>s.hand))
      }
      await p.waitForFunction(()=>panels().Leave && scene.getObjectByName('target-saturn'))
      await p.waitForTimeout(450)
      const pos=await p.evaluate(()=>{
        const coords=id=>eye.parent.worldToLocal(scene.getObjectByName('target-'+id).getWorldPosition(scene.position.clone()))
        const head=eye.cameras[0].position.clone().lerp(eye.cameras[1].position,.5)
        window.originalTurn=eye.parent.quaternion.clone()
        return {distance:coords('saturn').distanceTo(head),center:coords('sun').toArray(),target:coords('saturn').toArray()}
      })
      assert.ok(pos.distance<1.04&&pos.distance>.74,JSON.stringify(pos))
      const selectTarget=async name=>{
        for(const v of [-1,1,0]){
          const before=await p.evaluate(([id,v,h])=>{
            if(v===-1)aimAt(id,0,h)
            else if(h)device.hands.right.updatePinchValue(v)
            else trigger(v)
            return draws
          },[name,v,hand])
          await p.waitForFunction(n=>draws>n+4,before)
        }
      }
      await selectTarget(id)
      await p.waitForFunction(id=>{
        const m=scene.getObjectByName('target-'+id)
        return m && panels()['Fly home'] && Math.abs(m.scale.x/eye.parent.scale.x-.35)<.004
      },id)
      await selectTarget('Fly home')
      await p.waitForFunction(()=>Math.abs(eye.parent.scale.x-40)<.001&&!panels()['Fly home'])
      assert.ok(await p.evaluate(()=>eye.parent.quaternion.angleTo(originalTurn)<.001))
      assert.deepEqual(guideErrors,[])
      console.log('Arrival round trip',room,id,hand,pos)
      await browser.close();process.exit(0)
    }
    if (process.env.HOLD_SOURCE) {
      const hand=!!process.env.HAND;
      if(hand){
        await p.evaluate(()=>{device.primaryInputMode='hand';device.hands.right.poseId='point';});
        await p.waitForFunction(()=>Array.from(xr.getSession().inputSources).some(s=>s.hand));
      }
      const press=value=>p.evaluate(([hand,v])=>hand?device.hands.right.updatePinchValue(v):trigger(v),[hand,value]);
      await p.waitForFunction(()=>!!scene.getObjectByName('Io equal-volume reference'));
      await p.waitForTimeout(2700);
      await p.evaluate(()=>{
        window.readTide=()=>{
          const vec=()=>scene.position.clone();
          const point=id=>scene.getObjectByName('target-'+id).getWorldPosition(vec());
          const angle=id=>{
            const q=scene.getObjectByName('resonance-plane-'+id).children.find(o=>o.isGroup).position;
            return Math.atan2(-q.z,q.x);
          };
          const project=id=>eye.cameras.map(cam=>point(id).project(cam).toArray());
          return {angles:['io','europa','ganymede'].map(angle), io:project('io'), europa:project('europa'),
            reverse:scene.getObjectByName('io tidal field')?.material.uniforms.strength.value,
            field:scene.getObjectByName('europa tidal field')?.material.uniforms.strength.value};
        };
      });
      const read=()=>p.evaluate(()=>readTide());
      const initial=await read();
      assert.ok(initial.europa.length===2 && initial.europa.flat().every(x=>Math.abs(x)<1));
      const aim=async()=>{
        await p.evaluate(hand=>aimAt('europa',0,hand),hand);
        await p.waitForTimeout(350);
      };
      await aim();
      await press(1);
      await p.waitForTimeout(850);
      const held=await read();
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/hold-source-'+room+hand+'.jpg',quality:95});
      assert.ok(held.field>.999);
      assert.deepEqual(held.angles,initial.angles);
      const drag=async direction=>p.evaluate(async ([hand,direction])=>{
        const input=(hand?device.hands:device.controllers).right;
        for(let i=0;i<16;i++){
          input.position.x+=direction*.012;
          const last=draws;
          while(draws===last)await new Promise(requestAnimationFrame);
        }
      },[hand,direction]);
      await drag(1);
      await p.waitForTimeout(300);
      const moved=await read();
      const checkFrame=state=>assert.ok(state.io.flat().every((x,i)=>Math.abs(x-initial.io.flat()[i])<1e-5));
      checkFrame(moved);
      assert.ok(moved.field<.8);
      await drag(-1);
      await press(0);
      await p.waitForTimeout(400);
      const restored=await read();
      checkFrame(restored);
      assert.ok(restored.field>.999);
      assert.ok(restored.angles.every((a,i)=>Math.abs(a-initial.angles[i])<.001));
      assert.ok(await p.evaluate(()=>!!scene.getObjectByName('Io equal-volume reference')));
      console.log(room?'AR':'VR',hand?'hand':'controller','tide strength',held.field,moved.field,restored.field);
      await aim();
      await press(1);
      await p.waitForTimeout(750);
      await press(0);
      await p.waitForTimeout(350);
      assert.equal((await read()).field,undefined);
      checkFrame(await read());
      // Lose focus while the alternative gesture is armed. The release
      // must neither navigate nor toggle the arrows underneath the prompt.
      await aim();
      await press(1);
      await p.waitForTimeout(220);
      await p.evaluate(()=>{
        const session=xr.getSession();
        Object.defineProperty(session,'visibilityState',{value:'visible-blurred',configurable:true});
        session.dispatchEvent(new Event('visibilitychange'));
        delete session.visibilityState;
        session.dispatchEvent(new Event('visibilitychange'));
      });
      await p.waitForTimeout(650);
      await press(0);
      await p.waitForTimeout(400);
      assert.equal((await read()).field,undefined);
      checkFrame(await read());
      await aim();
      await press(1);
      await p.waitForTimeout(800);
      await press(0);
      await p.waitForTimeout(400);
      const paired = await read();
      assert.ok(paired.field > .999);
      await aim();
      await press(1);
      await p.waitForTimeout(140);
      await press(0);
      await p.waitForTimeout(3200);
      const swapped = await read();
      assert.ok(swapped.europa.every(([x,y])=>Math.hypot(x,y)<.15));
      assert.ok(swapped.reverse > .999, 'Io must raise the tide on Europa after following the source');
      assert.equal(swapped.field, undefined);
      assert.deepEqual(swapped.angles, paired.angles);
      console.log('Short press reached Europa with Io’s tide at the same alignment');
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (audio) {
      await p.evaluate(() => {
        const get = navigator.mediaDevices.getUserMedia;
        navigator.mediaDevices.getUserMedia = async () => {
          navigator.mediaDevices.getUserMedia = get;
          throw new DOMException('Denied for test', 'NotAllowedError');
        };
      });
      await select('Talk to Stella');
      await p.waitForFunction(() => !!panels()['Allow mic · Retry']);
      assert.equal(await p.evaluate(() => audioInputs.length), 0);
      await audio.verify(select, 'Allow mic · Retry');
      assert.deepEqual(guideErrors, []);
      await browser.close();
      process.exit(0);
    }
    if(process.env.XR_START){
      const index=Number(process.env.XR_START)-1;
      const labels=room?['Earth at night','Window to Kraken Mare','Io’s volcanoes','Window to Saturn’s rings','Inside Io','Inspect Dragonfly']
        :['Earth at night','Kraken Mare','Io’s volcanic plains','Visit the ring ice','Inside Io','Land beside Dragonfly'];
      try{
        await p.waitForFunction(()=>panels()['Nearby scenes']?.visible);
        assert.ok(await p.evaluate(()=>!panels()['Close scenes'] && !scene.getObjectByName('Io mantle')));
        if(index===3){
          await select('Talk to Stella');
          await p.waitForFunction(()=>window.guide);
          const say=message=>p.evaluate(message=>guide.onMessage({source:'user',message}),message);
          await say('Show me those choices');
          await p.waitForFunction(labels=>messages.some(m=>m.includes(labels.join(', '))),labels);
          await say('Preview Saturn’s rings');
          await p.waitForFunction(()=>messages.some(m=>m.includes('silent preview')));
          await p.waitForTimeout(950);
          assert.equal(await p.evaluate(()=>!!scene.getObjectByName('Approach to Encke')),false);
          await say('Open that one');
        }else{
          await select('Nearby scenes');
          await p.waitForFunction(labels=>labels.every(k=>panels()[k]?.material.map.image.width===240),labels);
          await p.waitForTimeout(500);
          const bounds=await p.evaluate(labels=>eye.cameras.map(cam=>labels.map(label=>
            panels()[label].getWorldPosition(scene.position.clone()).project(cam).toArray())),labels);
          for(const eye of bounds)assert.ok(eye.every(([x,y],i)=>Math.abs(x)<.85 && y>.08 && y<.8 && (i%3===0||x>eye[i-1][0]) && (i<3||y<eye[i-3][1]-.08)),JSON.stringify(eye));
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/start-'+(room?'ar':'vr')+'.png'});
          await select(labels[index]);
        }
        await p.waitForFunction(()=>!panels()['Close scenes']);
        if(index===0)await p.waitForFunction(()=>panels()['Earth']);
        else if(index===2)await p.waitForFunction(room=>!!scene.getObjectByName(room?'JIRAM 4.8 μm':'surface-tiles-io'),room);
        else if(index===4)await p.waitForFunction(()=>scene.getObjectByName('Io mantle')&&scene.getObjectByName('Tide map')?.visible);
        else if(index===5)await p.waitForFunction(room=>scene.getObjectByName(room?'Room rotorcraft':'Dragonfly LV')?.visible,room);
        else if(index===3)await p.waitForFunction(()=>!!scene.getObjectByName('Approach to Encke'));
        else await p.waitForFunction(()=>scene.getObjectByName('Titan surface')?.visible);
        if(room){
          assert.ok(!await p.evaluate(()=>panels()['Back to my room']));
          if(index===1 || index===3){
            assert.ok(await p.evaluate(()=>!!panels()['Close window']));
            await select('Close window');
            await p.waitForFunction(()=>!!panels()['Nearby scenes']&&!panels()['Close window']);
          }
        }
        assert.deepEqual(guideErrors,[]);
        console.log('Opened',labels[index],room?'AR':'VR');
      }finally{console.log(await p.evaluate(()=>[Object.keys(panels()),window.messages?.slice(-2).map(s=>s.slice(0,155))]))}
      await browser.close();process.exit(0);
    }
    if(process.env.XR_JOURNEY_GALLERY || process.env.XR_CHAPTERS){
      await p.evaluate(()=>window.keepHeadsetScene=true);
      const titles=['Outer Worlds','The Ocean Worlds','The Life and Death of Rings',
        'The Dance of the Moons','Standing in the Shadow','The Impossible Worlds',
        'The Human Footprint','The Long Way Home','A Pale Blue Dot'];
      const hand=!!process.env.HAND;
      if(hand){
        await p.evaluate(()=>{device.primaryInputMode='hand';device.hands.right.poseId='point'});
        await p.waitForFunction(()=>Array.from(xr.getSession().inputSources).some(s=>s.hand));
      }
      const point=label=>p.waitForFunction(([name,hand])=>{
        if(!panels()[name])return false;
        aimAt(name,0,hand);
        return panels()[name].scale.z>1;
      },[label,hand]);
      const pick=async label=>{
        await point(label);
        for(const value of [1,0]){
          const n=await p.evaluate(([hand,v])=>{
            if(hand)device.hands.right.updatePinchValue(v);
            else trigger(v);
            return draws;
          },[hand,value]);
          await p.waitForFunction(n=>draws>n+4,n);
        }
      };
      try{
        if(process.env.XR_CHAPTERS){
          const { checkHeadsetChapters }=await import('./check-headset-chapters.mjs');
          await checkHeadsetChapters(p,pick,room,process.env.XR_CHAPTERS==='dance');
          assert.deepEqual(guideErrors,[]);
          console.log('Journey pictures',hand?'pinch':'controller',room?'room':'space');
          await browser.close();
          process.exit(0);
        }
        await pick('Guided journeys');
        await p.waitForFunction(names=>names.every(n=>panels()[n]?.material.map.image.width===240),titles);
        const bounds=await p.evaluate(names=>eye.cameras.map(cam=>names.map(label=>
          panels()[label].getWorldPosition(scene.position.clone()).project(cam).toArray())),titles);
        for(const eye of bounds)assert.ok(eye.every(([x,y],i)=>Math.abs(x)<.85 && y>0 && y<.8 &&
          (i%3===0||x>eye[i-1][0]) && (i<3||y<eye[i-3][1]-.08)),JSON.stringify(eye));
        for(const label of titles)await point(label);
        await p.waitForTimeout(450);
        assert.ok(await p.evaluate(()=>!window.guide && !panels()['Journey notes'] && panels()['Close journeys']));
        await pick('Nearby scenes');
        await p.waitForFunction(()=>panels()['Close scenes'] && panels()['Earth at night']);
        await pick('Guided journeys');
        await pick('Close journeys');
        await p.waitForFunction(()=>!panels()['Close journeys']);
        await p.evaluate(()=>device.quaternion.set(-Math.sin(.26),0,0,Math.cos(.26)));
        await p.waitForTimeout(450);
        await p.evaluate(()=>device.quaternion.set(0,0,0,1));
        const view=room?'Mercury telescope':'Mercury dawn landscape';
        if(process.env.XR_BROWSE_VOICE){
          await pick('Talk to Stella');
          await p.waitForFunction(()=>!!window.guide);
          const say=message=>p.evaluate(message=>guide.onMessage({source:'user',message}),message);
          await say('Stella, show me the journeys');
          await p.waitForFunction(()=>messages.some(m=>m.includes('three rows')) && panels()['Close journeys']);
          await say('Tell me about the sixth journey');
          await p.waitForFunction(()=>messages.some(m=>m.includes('Catch two sunrises')) &&
            panels()['The Impossible Worlds']?.scale.z>1);
          assert.ok(!await p.evaluate(name=>!!scene.getObjectByName(name),view));
          await say('Open that one');
        }else{
          await pick('Guided journeys');
          await pick('The Impossible Worlds');
        }
        await p.waitForFunction(name=>!!scene.getObjectByName(name) && panels()['Journey notes'],view);
        assert.ok(!await p.evaluate(()=>!!panels()['Close journeys']));
        if(room)assert.ok(await p.evaluate(()=>!panels()['Back to my room']));
        assert.deepEqual(guideErrors,[]);
        if(process.env.XR_CHAPTER_JOURNAL){
          const reveal=async()=>{
            await p.evaluate(()=>device.quaternion.set(-Math.sin(.26),0,0,Math.cos(.26)));
            await p.waitForTimeout(450);
            await p.evaluate(()=>device.quaternion.set(0,0,0,1));
          };
          await reveal();
          await pick('Next stop');
          const venus = room ? 'Venus probe window' : 'Venus descent';
          await p.waitForFunction(name=>scene.getObjectByName(name) && panels()['Journey notes'],venus);
          if(process.env.XR_BROWSE_VOICE){
            await p.evaluate(()=>guide.onMessage({source:'user',message:'Stella, save this chapter.'}));
          }else{
            await pick('Journey notes');
            await pick('Save chapter to journal');
          }
          await pick('Save on this headset');
          await p.waitForFunction(()=>!panels()['Save on this headset'] && panels()['Close journal']);
          await pick('Close journal');
          await p.evaluate(()=>xr.getSession().end());
          await p.waitForTimeout(850);
          await p.reload();
          if(!process.env.XR_SPACE)await enter.click();
          await p.waitForFunction(()=>window.xr?.isPresenting && draws>75);
          await p.evaluate(()=>window.keepHeadsetScene=true);
          if(hand){
            await p.evaluate(()=>{device.primaryInputMode='hand';device.hands.right.poseId='point'});
            await p.waitForFunction(()=>Array.from(xr.getSession().inputSources).some(s=>s.hand));
          }
          await reveal();
          await pick('Expedition journal');
          await pick('Visit saved chapter');
          await p.waitForFunction(name=>scene.getObjectByName(name) && panels()['Journey notes'],venus);
          if(room)assert.ok(!await p.evaluate(()=>panels()['Back to my room']));
          console.log('Chapter confirmed and revisited in a fresh session');
        }
        console.log('Journey pictures, switching, dismissal and Mercury passed',hand?'hand':'controller',room?'room':'VR');
      }finally{console.log(await p.evaluate(()=>[Object.keys(panels()),window.messages?.slice(-2).map(s=>s.slice(0,140))]))}
      await browser.close();process.exit(0);
    }
    if(process.env.OUTER_SILENT){
      // Exercise the ordinary controller path without opening Stella.
      const press = async label=>{
        console.log('Select',label);
        await p.evaluate(()=>device.quaternion.set(-Math.sin(.25),0,0,Math.cos(.25)));
        await p.waitForTimeout(400);
        await p.evaluate(()=>device.quaternion.set(0,0,0,1));
        await p.waitForFunction(name=>!!panels()[name],label);
        await select(label);
      };
      await press('Guided journeys');
      await select('Outer Worlds');
      await p.waitForFunction(()=>!!scene.getObjectByName('Titan surface'));
      await p.waitForTimeout(750);
      if(process.env.XR_CAPTURE)await p.screenshot({path:process.env.XR_CAPTURE+'-window.jpg'});
      await press('Enter Kraken Mare');
      const lines=['light break','water ice','Ganymede','outlines','ridges'];
      let count=0;
      for(const mesh of ['Titan surface','Saturn from Encke','resonance-plane-io','Tide portrait io','surface-tiles-europa']){
        await p.waitForFunction(name=>!!scene.getObjectByName(name) && panels()['Journey notes'],mesh);
        if (process.env.JOURNEY_VOICE) {
          if (!count) {
            assert.equal(await p.evaluate(()=>readings.length),0);
            await press('Journey notes');
            await press('Narrate journey');
          }
          await p.waitForFunction(i=>readings[i]?.starts===1,count);
          const all=await p.evaluate(()=>readings);
          assert.equal(all.length,count+1);
          assert.ok(all[count].text.includes(lines[count]) && all[count].local);
          assert.ok(all.slice(0,-1).every(r=>r.canceled));
          console.log('Local narration',lines[count++]);
        }
        if(mesh==='surface-tiles-europa')break;
        if(mesh==='Saturn from Encke'){
          await press('Journey notes');
          await p.waitForTimeout(550);
          if(process.env.XR_CAPTURE)await p.screenshot({path:process.env.XR_CAPTURE+'-notes.jpg'});
          await press('Close journey notes');
        }
        await press('Next stop');
      }
      await press('Journey notes');
      await press('End journey');
      await p.waitForFunction(()=>!panels()['Journey notes'] && !panels()['End journey']);
      if(process.env.JOURNEY_VOICE)await p.waitForFunction(()=>readings.length===5 && readings.every(r=>r.canceled));
      assert.ok(await p.evaluate(()=>!window.guide && !!scene.getObjectByName('surface-tiles-europa')));
      assert.deepEqual(guideErrors,[]);
      console.log('All five stops without starting a call');
      await browser.close();
      process.exit(0);
    }
    await select('Talk to Stella');
    const context = (fragment) =>
      p.waitForFunction((fragment) => window.messages?.at(-1)?.includes(fragment), fragment);
    const say = (message) => p.evaluate((message) => guide.onMessage({ source: 'user', message }), message);
    if (process.env.XR_RISE_GUIDE) {
      await p.waitForFunction(()=>window.guide);
      if (process.env.XR_RISE_GUIDE === 'picker') {
        await p.evaluate(()=>guide.clientTools.navigate_to_planet({name:'Jupiter'}));
        await p.waitForFunction(()=>!!panels()['Fly home'] && Math.abs(eye.parent.scale.x-.9/.35)<.001);
        await say('Show me nearby scenes');
        await p.waitForFunction(()=>!!panels()['Rise from Europa']);
        await say('Preview Rise from Europa');
        await p.waitForFunction(()=>messages.some(m=>m.includes('silent preview of Rise from Europa')));
        assert.ok(await p.evaluate(()=>!scene.getObjectByName('surface-tiles-europa')));
        await p.waitForFunction(()=>panels()['Rise from Europa']?.material.map.image.width===240);
        await p.evaluate(()=>{
          window.riseFrames=0;
          panels()['Rise from Europa'].material.map.onUpdate=()=>riseFrames++;
        });
        await p.waitForFunction(()=>window.riseFrames>=4);
        if (process.env.SHOTS) await p.screenshot({path:`/tmp/headset-rise-picker-${room?'room':'vr'}.jpg`, quality:95});
        await select('Rise from Europa');
      } else await say('Rise from Europa');
      if (room) {
        await context('[AR · Europa launch site]');
        await say('Rise from Europa');
        await p.waitForTimeout(300);
        assert.ok(await p.evaluate(()=>!scene.getObjectByName('surface-tiles-europa')));
        await select('Enter Europa');
      }
      await context('[VR · Europa]');
      await p.waitForFunction(()=>!!scene.getObjectByName('surface-tiles-europa'));
      await p.waitForTimeout(800);
      await say('Rise from Europa');
      await context('[VR · Europa ascent]');
      await say('Pause ascent');
      await context('ascent] paused');
      await say('Back to my spot');
      await context('[VR · Europa]');
      assert.deepEqual(guideErrors,[]);
      console.log('Stella launch, deliberate ascent, hold and return passed',room);
      await browser.close();
      process.exit(0);
    }
    if (process.env.XR_EARLY_COAST) {
      await p.waitForFunction(()=>window.guide && window.releaseShore);
      const before = await p.evaluate(()=>draws);
      await say(room?'Open a window to Kraken Mare':'Show me Kraken Mare');
      await p.waitForFunction(n=>draws>n+5,before);
      const waiting=await p.evaluate(()=>({
        mounted:!!scene.getObjectByName('Titan surface'),
        cancel:!!panels()['Cancel Kraken Mare'],context:messages.at(-1)?.slice(0,180),
        elapsed:performance.now(),
      }));
      console.log('Worker response held', waiting);
      assert.equal(waiting.mounted,false);
      assert.ok(waiting.cancel);
      assert.match(waiting.context,/Preparing Kraken Mare/);
      const action=process.env.XR_EARLY_COAST;
      if(action==='back')await select('Cancel Kraken Mare');
      if(action==='switch')await say('Open a window to Europa');
      if(action==='leave')await select('Leave');
      if(action==='interrupt'){
        await p.evaluate(()=>device.updateVisibilityState('visible-blurred'));
        await p.waitForTimeout(140);
        await p.evaluate(()=>device.updateVisibilityState('visible'));
      }
      if(action==='cancel')await say('Cancel');
      if(action==='leave')await p.waitForFunction(()=>!xr.isPresenting);
      await p.evaluate(()=>releaseShore());
      await p.waitForFunction(()=>performance.getEntriesByName('kraken-coast-ready').length===1);
      if(action==='open'){
        await p.waitForFunction(()=>!!scene.getObjectByName('Titan surface'));
        if(room)await context('circular window');
        else await context('Kraken Mare');
        await p.waitForTimeout(550);
        assert.ok(await p.evaluate(room=>!!panels()[room?'Enter Kraken Mare':'Fly over Kraken Mare'],room));
      } else {
        if(action==='switch')await p.waitForFunction(()=>!!scene.getObjectByName('surface-tiles-europa'));
        await p.waitForTimeout(650);
        assert.ok(await p.evaluate(()=>!scene.getObjectByName('Titan surface')&&!panels()['Cancel Kraken Mare']));
      }
      assert.deepEqual(guideErrors,[]);
      console.log('Early Kraken',room?'room':'VR',action,'passed');
      await browser.close();
      process.exit(0);
    }
    if(process.env.HOME_JOURNEY || process.env.FOOTPRINT_JOURNEY || process.env.IMPOSSIBLE_JOURNEY) {
      const robots=!!process.env.FOOTPRINT_JOURNEY;
      const title=process.env.IMPOSSIBLE_JOURNEY?'The Impossible Worlds':robots?'The Human Footprint':'The Long Way Home';
      const count=process.env.IMPOSSIBLE_JOURNEY||robots?5:6;
      await p.waitForFunction(()=>window.guide);
      await p.evaluate(()=>window.keepHeadsetScene=true);
      try{
      await say('Stella, start '+title);
      for(let n=1;n<=count;n++){
        await context(title+' '+n+' of '+count);
        if(count===6 && n===1){
          await say('Send a flash from the Sun');
          await context('One flash spreads');
          await p.waitForFunction(()=>scene.getObjectByName('Sunlight travel')?.material.uniforms.cursor.value>95);
          if(process.env.SHOTS) await p.screenshot({path:'/tmp/home-light-'+room+'.jpg',quality:95});
          await say('Where is the flash?');
          await context('Jupiter is next');
          // Point at Uranus on the strip and jump to its chapter.
          await p.evaluate(()=>aimAt('Sunlight travel',0,false,.22,[.086,.031,0]));
          await p.waitForTimeout(350);
          await p.evaluate(()=>trigger(1));
          await p.waitForTimeout(160);
          await p.evaluate(()=>trigger(0));
          await p.waitForFunction(()=>!scene.getObjectByName('Sunlight travel'));
          continue;
        }
        if(count===5 && n===1){
          await say('Show me this step');
          await context(robots?'Perseverance left those paired tracks':'Follow the Sun from its first peek');
        }
        if(n===3){
          await say('Pause journey');
          await context('Journey paused');
          await say('Resume journey');
          await context(title+' 3 of '+count);
        }
        if(n<count)await say('Next stop');
      }
      await say('End journey');
        if(count===6)await p.waitForFunction(name=>!!scene.getObjectByName(name),room?'Earth sky window':'Observer horizon');
        assert.deepEqual(guideErrors,[]);
      }finally{console.log(await p.evaluate(()=>messages.slice(-3).map(s=>s.slice(-230))))}
      await browser.close();process.exit(0);
    }
    if(process.env.SHADOW_JOURNEY){
      await p.waitForFunction(()=>window.guide);
      try{
        await say('Start Standing in the Shadow');
        await context('Standing in the Shadow 1 of 3');
        await say('Next stop');
        await context('Standing in the Shadow 2 of 3');
        await say('Show me this step');
        await context('Only then is the whole Moon');
        await say('Next stop');
        if(room){
          await context('Enter Tycho');
          assert.equal(await p.evaluate(()=>!!scene.getObjectByName('Tycho floor')),false);
          await select('Enter Tycho');
        }
        await context('Standing in the Shadow 3 of 3');
        await p.waitForFunction(()=>!!scene.getObjectByName('Tycho floor'));
        await say('Show me this step');
        await context('Two people on the Moon');
        assert.deepEqual(guideErrors,[]);
        console.log('Eclipse journey and visitor consent passed',room);
      } finally {console.log(await p.evaluate(()=>messages.slice(-2).map(s=>s.slice(-300))))}
      await browser.close();
      process.exit(0);
    }
    if(process.env.XR_LUNAR){
      await p.waitForFunction(()=>window.guide);
      const mesh=name=>p.waitForFunction(name=>!!scene.getObjectByName(name),name);
      const offset=()=>p.evaluate(()=>scene.getObjectByName('Shadow Moon').material.uniforms.offset.value.toArray());
      await say('Show me a lunar eclipse');
      await mesh('Shadow Earth');
      await say('Show me totality');
      await context('06:58');
      await checkEclipseMaps(p, delayedMoon.resolve);
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/eclipse-space-'+room+'.png'});
      const held=await offset();
      await say('Show me the Moon from Earth');
      await p.waitForFunction(()=>!scene.getObjectByName('Shadow Earth'));
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/eclipse-moon-'+room+'.png'});
      assert.deepEqual(await offset(),held);
      await say('Show me the eclipse from Tycho');
      if(room){
        await context('Choose VR');
        assert.equal(await p.evaluate(()=>!!scene.getObjectByName('Tycho floor')),false);
      } else {
        await mesh('Tycho floor');
        await p.waitForFunction(()=>scene.getObjectByName('Tycho eclipse').material.uniforms.sunlight.value===0);
      }
      await say('Show me the eclipse from space');
      await mesh('Shadow Earth');
      assert.deepEqual(await offset(),held);
      await say('Resume');
      await p.waitForFunction(x=>scene.getObjectByName('Shadow Moon').material.uniforms.offset.value.x!==x,held[0]);
      assert.deepEqual(guideErrors,[]);
      console.log(room?'AR':'VR','lunar eclipse',held);
      await browser.close();
      process.exit(0);
    }
    if(process.env.WELCOME){
      await p.waitForFunction(()=>window.guide);
      assert.match(await p.evaluate(()=>guide.overrides.agent.firstMessage),/familiar.*beautiful.*terrifying/);
      const choice=process.env.WELCOME;
      await say(choice);
      assert.match(await p.evaluate(()=>guide.clientTools.navigate_to_planet({name:'Mars'})),/already handled/);
      if(choice==='Beautiful'){
        if(room)await p.waitForFunction(()=>messages.some(m=>m.includes('still in their room')&&m.includes('Enter Kraken Mare')));
        else await p.waitForFunction(()=>!!scene.getObjectByName('Titan surface'));
      }else if(choice==='Familiar'){
        await p.waitForFunction(()=>messages.some(m=>m.includes('Turning the model toward Earth')));
      }else await p.waitForFunction(name=>!!scene.getObjectByName(name),room?'JIRAM 4.8 μm':'surface-tiles-io');
      await p.waitForTimeout(2400);
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/arrival-'+room+'-'+choice+'.jpg',quality:95});
      assert.deepEqual(guideErrors,[]);
      console.log(room?'AR':'VR',choice,await p.evaluate(()=>messages.at(-1).slice(0,110)));
      await browser.close();
      process.exit(0);
    }
    if (process.env.XR_CLOUD) {
      await p.waitForFunction(()=>!!window.guide);
      const planet = process.env.WORLD || 'Jupiter';
      assert.ok(['Jupiter','Saturn','Uranus','Neptune'].includes(planet));
      const visit = 'Visit ' + planet + ' clouds';
      await p.evaluate(name => { window.cloudMesh = () => scene.getObjectByName(name + ' cloud flight'); }, planet);
      const open = () => say('Fly through ' + planet + '’s clouds');
      const read = () => p.evaluate(()=>{
        const u=window.cloudMesh().material.uniforms;
        return {eye:u.eye.value.toArray(),height:u.eye.value.length()-1,clock:u.seconds.value,
          eyes:eye.cameras.length,draws};
      });
      if(room){
        await open();
        await context('Only the visitor can enter space');
        assert.equal(await p.evaluate(()=>!!window.cloudMesh()),false);
        await select('Go to space');
        await context('[Go to space active]');
      }
      await open();
      await context('[VR · ' + planet + ' clouds] Hovering');
      await p.waitForTimeout(900);
      const initial = await read();
      const capture = async id => {
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/xr-'+(planet==='Jupiter'?'jove':planet)+'-'+(room?'room':'vr')+id+'.jpg',quality:95});
      };
      if (planet === 'Jupiter') {
        await p.waitForFunction(()=> {
          const u=window.cloudMesh().material.uniforms;
          return ['ioMap','europaMap','ganymedeMap','callistoMap'].every(k=>u[k]?.value?.image.width>0);
        });
        await say('Which moons are up?');
        await context('Current moon directions');
        const report=await p.evaluate(()=>messages.findLast(m=>m.includes('Current moon directions')));
        console.log(report);
        assert.match(report,/Io .*Europa .*Callisto .*enlarged 14 times/);
        await say('Where is Ganymede?');
        await context('Ganymede is below the horizon');
        assert.deepEqual((await read()).eye, initial.eye);
      }
      if (process.env.XR_CLOUD_MOON && planet === 'Jupiter') {
        const hand = !!process.env.HAND;
        const name = hand ? 'Europa' : 'Io';
        if (hand) {
          await p.evaluate(()=>{device.primaryInputMode='hand';device.hands.right.poseId='point';});
          await p.waitForFunction(()=>Array.from(xr.getSession().inputSources).some(s=>s.hand));
        }
        // Aim along the rendered sky direction from an offset controller.
        await p.evaluate(hand=>{
          const u=cloudMesh().material.uniforms;
          const d=scene.position.clone().copy(u.discs.value[hand?1:0]).applyMatrix3(u.skyFrame.value.clone().transpose());
          const c=hand?device.hands.right:device.controllers.right;
          c.position.set(.19,1.36,-.24);
          c.quaternion.set(d.y,-d.x,0,1-d.z).normalize();
        },hand);
        await p.waitForFunction(i=>cloudMesh().material.uniforms.aimedMoon.value===i,hand?1:0);
        await capture('aim-'+name);
        const pressMoon = async()=>{
          for (const value of [1,0]) {
            await p.evaluate(([hand,v])=>hand?device.hands.right.updatePinchValue(v):trigger(v),[hand,value]);
            await p.waitForTimeout(160);
          }
        };
        if (!hand) {
          // Fill the weather volume to hide the same disk and exercise
          // the real GPU transmission check before restoring the sky.
          await p.evaluate(()=>{
            const field=cloudMesh().material.uniforms.field.value;
            window.savedClouds=field.image.data.slice();
            field.image.data.fill(255);
            field.needsUpdate=true;
          });
          await p.waitForTimeout(300);
          await pressMoon();
          await p.waitForTimeout(350);
          assert.ok(await p.evaluate(()=>!!cloudMesh()));
          await p.evaluate(()=>{
            const field=cloudMesh().material.uniforms.field.value;
            field.image.data.set(window.savedClouds);
            field.needsUpdate=true;
          });
          await p.waitForTimeout(300);
        }
        const departure = await read();
        await pressMoon();
        const orbit = name=>p.waitForFunction(n=>!cloudMesh() && panels()['Back to Jupiter clouds'] && panels()['Visit '+n+' surface'],name);
        await orbit(name);
        const orbitSample = () => p.evaluate(() => {
          const angles = {};
          scene.traverse(o => {
            const id = o.userData.destination?.id;
            if (!o.parent?.parent?.userData.satelliteId || !id) return;
            const { x, z } = o.parent.position;
            angles[id] = Math.atan2(-z, x);
          });
          return angles;
        });
        const start = await orbitSample();
        await p.waitForTimeout(3100);
        const end = await orbitSample();
        const sweep = id => {
          const delta = end[id] - start[id];
          return Math.atan2(Math.sin(delta), Math.cos(delta));
        };
        console.log('Orbital sweeps (radians)', start, end, sweep('io'), sweep('europa'));
        assert.ok(sweep('amalthea') > sweep('io') && sweep('amalthea') < .05);
        assert.ok(sweep('io') > 0 && sweep('io') < .02);
        assert.ok(Math.abs(sweep('io') / sweep('europa') - 2) < .15);
        await capture('orbit-'+name);
        const back = async()=>{
          await say('Back to the clouds');
          await p.waitForFunction(()=>cloudMesh() && panels()['Start flying']);
          const result=await read();
          assert.deepEqual(result.eye,initial.eye);
          // At least part of the 3.1s spent in orbit must be reflected
          // immediately on return. Allow for the slow-frame simulation cap.
          assert.ok(result.clock > departure.clock + 1, JSON.stringify({departure,result}));
        };
        await back();
        await say('Pause');
        await context('Paused.');
        const held = await read();
        await say('Focus on Ganymede');
        await orbit('Ganymede');
        const still = await orbitSample();
        await p.waitForTimeout(800);
        assert.deepEqual(await orbitSample(), still);
        await back();
        assert.equal((await read()).clock, held.clock);
        await say('How hard are Io and Europa pulling on each other?');
        await context('two forces are equal');
        await say('Which moon raises the strongest tide on Io?');
        await context('Jupiter’s tide was about');
        await say('Show the pull between Io and Europa');
        await p.waitForFunction(()=>!cloudMesh() && panels()['Back to Jupiter clouds'] &&
          scene.getObjectByName('Gravity toward io') && scene.getObjectByName('Gravity toward europa'));
        await p.waitForTimeout(2100);
        const strength = () => p.evaluate(()=>scene.getObjectByName('Gravity toward io').material.uniforms.force.value);
        const force = await strength();
        assert.ok(force > .5 && force < 1);
        await capture('pull');
        await p.waitForTimeout(300);
        assert.ok(Math.abs(force - await strength()) < .0001);
        await back();
        assert.equal((await read()).clock, held.clock);
        assert.deepEqual(guideErrors,[]);
        console.log('Sky selection and return, then Stella round trip passed',name);
        await browser.close();
        process.exit(0);
      }
      await capture('entry');
      if (planet === 'Uranus') {
        // Project the PDS Epsilon radius independently of the ring map.
        // A bright crest must stand out in both eyes at the predicted height.
        const crests=await p.evaluate(()=>new Promise(resolve=>{
          const after=scene.onAfterRender;
          scene.onAfterRender=function(renderer,...args){
            after.call(this,renderer,...args);
            scene.onAfterRender=after;
            const gl=renderer.getContext();
            const u=cloudMesh().material.uniforms;
            const ray=u.eye.value.clone().set(0,0,51149/25559).sub(u.eye.value)
              .applyMatrix3(u.skyFrame.value.clone().transpose()).normalize();
            resolve(eye.cameras.map(cam=>{
              const {x,y,z:w,w:h}=cam.viewport;
              const ndc=ray.clone().transformDirection(cloudMesh().matrixWorld).transformDirection(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
              const scan=new Uint8Array(17*4);
              gl.readPixels(x+Math.floor((1+ndc.x)*w/2),y+Math.floor((1+ndc.y)*h/2)-8,1,17,gl.RGBA,gl.UNSIGNED_BYTE,scan);
              const green=scan.filter((_,i)=>i%4===1);
              return Math.max(...green.slice(6,11))-Math.max(green[0],green[16]);
            }));
          };
        }));
        console.log('Epsilon contrast',crests);
        assert.equal(crests.length,2);
        assert.ok(crests.every(delta=>delta>18));
        await say('What are those arcs?');
        await context('51,149 km');
        await say('Where are the rings?');
        await context('Epsilon arches highest straight ahead');
        assert.deepEqual((await read()).eye, initial.eye);
      }
      if (planet === 'Saturn') {
        await say('What is that dark gap?');
        await context('Cassini Division');
        assert.deepEqual((await read()).eye, initial.eye);
      }
      if (planet !== 'Jupiter') assert.ok(await p.evaluate(() => !panels()['Show lightning']));
      if (planet === 'Jupiter' && process.env.XR_LIGHTNING) {
        await say('Show me lightning');
        await context('Slow lightning glow enabled');
        await p.waitForFunction(()=>window.cloudMesh().material.uniforms.storm.value.w>.95);
        await capture('lightning');
        await say('Is the lightning real?');
        await context('near Jupiter’s north pole');
        await say('Hide lightning');
        await context('Lightning off.');
        await p.waitForFunction(()=>window.cloudMesh().material.uniforms.storm.value.w===0);
        await say('Show controls');
        await p.waitForTimeout(350);
      }
      if (process.env.XR_SOUND) {
        await p.evaluate(() => {
          const make = AudioContext.prototype.createPanner;
          AudioContext.prototype.createPanner = function() {
            window.jet = make.call(this);
            const splitter=this.createChannelSplitter(2);
            jet.connect(splitter);
            window.ears=[0,1].map(i=>{
              const analyser=this.createAnalyser();
              analyser.fftSize=16384;
              splitter.connect(analyser,i);
              return analyser;
            });
            return jet;
          };
        });
        if (await p.evaluate(name=>!panels()['Enable illustrated '+name+' sounds'],planet)) await select('More controls');
        await select('Enable illustrated '+planet+' sounds');
        await p.waitForFunction(()=>window.jet?.context.state==='running' && jet.panningModel==='HRTF');
        const turnHead = async angle => {
          await p.evaluate(a=>device.quaternion.set(0,Math.sin(a/2),0,Math.cos(a/2)),angle);
          await p.waitForTimeout(550);
          return p.evaluate(()=>[jet.positionX.value,...ears.map(ear=>{
            const f=new Float32Array(ear.fftSize);
            ear.getFloatTimeDomainData(f);
            return Math.sqrt(f.reduce((s,x)=>s+x*x,0)/f.length);
          })]);
        };
        // Face north, then south to put the zonal jet in opposite ears.
        // Jupiter opens 68 degrees east of north toward the rising moons.
        const north=planet==='Jupiter'?68*Math.PI/180:0;
        const start=await turnHead(north), turned=await turnHead(north+Math.PI);
        console.log('Wind direction and stereo RMS',start,turned);
        const direction=planet==='Uranus' ? -1 : 1;
        assert.ok(direction*(start[1]-start[2])>0 && direction*(turned[1]-turned[2])<0);
        assert.ok(start[0]*turned[0]<-.6);
        await turnHead(0);
        await say('Are these sounds real?');
        await context('filtered noise');
        await say('Mute '+planet+' sounds');
        await p.waitForFunction(()=>jet.context.state==='closed');
        await say('Show controls');
        await p.waitForTimeout(350);
      }
      await select('Start flying');
      await context('Flying on a fixed bearing');
      await p.waitForTimeout(1600);
      await capture('flight');
      const moved = await read();
      console.log(initial,moved,guideErrors);
      assert.ok(moved.eyes===2 && Math.hypot(...initial.eye.map((x,i)=>x-moved.eye[i]))>.001);
      await say('Hover');
      await context('Hovering');
      await say('Rise above the clouds');
      await p.waitForFunction(()=>window.cloudMesh().material.uniforms.eye.value.length()>1.029);
      await capture('high');
      if (planet === 'Saturn') {
        await say('Show me the ring shadows');
        await context('above the northern clouds');
        await p.waitForFunction(()=>cloudMesh().material.uniforms.eye.value.y > .45);
        const shadow = await read();
        await say('What is that bright stripe?');
        await context('Cassini photographed');
        await p.waitForTimeout(900);
        assert.deepEqual((await read()).eye, shadow.eye);
        await capture('shadow');
        await say('Show me Cassini’s photo');
        await context('Cassini’s RGB composite');
        await say('Find Mimas');
        await context('Close-up of Mimas');
        await p.waitForTimeout(600);
        await capture('mimas');
        await say('Back to flight');
        await context('above the northern clouds');
        assert.deepEqual((await read()).eye, shadow.eye);
        await say('Show controls');
        await p.waitForTimeout(350);
        await say('Start flying');
        await context('Flying on a fixed bearing');
        await p.waitForFunction(y => cloudMesh().material.uniforms.eye.value.y < y - .002, shadow.eye[1]);
        await say('Hover');
      }
      await say('Descend');
      await p.waitForFunction(()=>window.cloudMesh().material.uniforms.eye.value.length()<1.014);
      await say('Pause');
      await context('Paused.');
      const held=await read();
      await p.evaluate(()=>device.quaternion.set(0,Math.sin(.6),0,Math.cos(.6)));
      await p.waitForTimeout(500);
      const turned=await read();
      assert.deepEqual(turned.eye,held.eye);
      assert.equal(turned.clock,held.clock);
      await capture('turn');
      if (planet === 'Uranus') {
        await say('Which way should I look for the rings?');
        await context('69° to your right');
        assert.deepEqual((await read()).eye, held.eye);
      }
      await say('Go back');
      await p.waitForFunction(id=>!window.cloudMesh() && scene.getObjectByName('target-'+id),planet.toLowerCase());
      await p.evaluate(()=>device.quaternion.set(0,0,0,1));
      await say('Show controls');
      await p.waitForTimeout(450);
      if(await p.evaluate(label=>!panels()[label] && !!panels()['More controls'],visit)) await select('More controls');
      await select(visit);
      await p.waitForFunction(()=>!!window.cloudMesh());
      if(room){
        await select('Start flying');
        await p.evaluate(()=>{device.position.x+=.72});
        await p.waitForFunction(()=>!window.cloudMesh());
        await p.evaluate(()=>{device.position.x-=.72});
        await p.waitForTimeout(600);
        assert.equal(await p.evaluate(()=>!!window.cloudMesh()),false);
      }else {
        await select('Back to '+planet);
        await p.waitForFunction(()=>!window.cloudMesh());
        if (planet==='Neptune') {
          await open();
          await context('[VR · Neptune clouds] Hovering');
          await say('Fly through the clouds of Uranus');
          await context('[VR · Uranus clouds] Hovering');
          await p.waitForFunction(()=>!window.cloudMesh() && scene.getObjectByName('Uranus cloud flight')?.material.uniforms.seconds.value>.3);
          await say('Go back to Uranus');
          await p.waitForFunction(()=>!scene.getObjectByName('Uranus cloud flight') && panels()['A year on Uranus']);
          // The live microphone takes a dock slot. The wind icon can be in More.
          if (await p.evaluate(()=>!panels()['Visit Uranus clouds'])) await select('More controls');
          await select('Visit Uranus clouds');
          await p.waitForFunction(()=>!!scene.getObjectByName('Uranus cloud flight'));
        }
      }
      assert.deepEqual(guideErrors,[]);
      console.log(planet,'cloud flight, hover, height, pause and back passed',room);
      await browser.close();
      process.exit(0);
    }
    if (process.env.XR_WINDOW) {
      assert.ok(room);
      await p.waitForFunction(()=>!!window.guide);
      await p.evaluate(()=>{window.initial=xr.getSession();window.call=guide;});
      const press = async label => {
        await p.evaluate(() => device.quaternion.set(-Math.sin(.25),0,0,Math.cos(.25)));
        await p.waitForTimeout(400);
        await p.evaluate(() => device.quaternion.set(0,0,0,1));
        await p.waitForFunction(name => !!panels()[name], label);
        await select(label);
      };
      const capture=async name=>{
        if(process.env.XR_CAPTURE)await p.screenshot({path:process.env.XR_CAPTURE+'-'+name+'.jpg'});
      };
      const read=()=>p.evaluate(()=>{
        const shore=scene.getObjectByName('Titan surface');
        if(!shore)return;
        const u=shore.children[0].material.uniforms;
        window.firstSky??=shore;
        return {mask:u.aperture.value.toArray(),t:u.seconds.value,same:shore===firstSky};
      });
      if(process.env.RINGS_LINK){
        await p.waitForFunction(()=>!!panels()['Enter Saturn’s rings']);
        const distance=()=>p.evaluate(()=>scene.getObjectByName('Approach to Encke').material.uniforms.travel.value);
        await p.evaluate(()=>{
          const saturn=scene.getObjectByName('Saturn from Encke');
          const after=saturn.onAfterRender;
          window.drawnEyes=new Set();
          saturn.onAfterRender=function(...args){
            drawnEyes.add(eye.cameras.indexOf(args[2]));
            after.apply(this,args);
          };
        });
        const first=await distance();
        await p.waitForTimeout(500);
        assert.ok(first>100000 && await distance()===first);
        assert.ok(await p.evaluate(()=>drawnEyes.has(0)&&drawnEyes.has(1)),'Saturn missing in stereo');
        await capture('preview');
        await press('Enter Saturn’s rings');
        await context('Approaching the inner edge');
        await p.waitForTimeout(1100);
        await say('pause');
        await context('Approach paused');
        const at=await distance();
        await capture('pause');
        await p.waitForTimeout(400);
        assert.ok(at<first && await distance()===at);
        await say('resume');
        await context('Each piece of ice');
        await capture('arrival');
        await say('Enter Saturn’s shadow');
        await p.waitForFunction(()=>scene.getObjectByName('A ring ice').material.uniforms.sunlight.value===0);
        await p.waitForTimeout(900);
        await capture('shadow');
        await say('Why did the ice go dark?');
        await context('cuts off direct sunlight');
        await press('Restore sunlight');
        await p.waitForFunction(()=>scene.getObjectByName('A ring ice').material.uniforms.sun.value.z>.18);
        await say('Replay the approach');
        await context('Approaching the inner edge');
        await press('Skip approach');
        await context('Each piece of ice');
        await press('Back to my room');
        await p.waitForFunction(()=>!scene.getObjectByName('Encke Gap'));
        await say('Fly through Saturn’s rings');
        await context('circular window');
        assert.ok(await p.evaluate(()=>initial===xr.getSession() && guide===call && !!panels()['Enter Saturn’s rings']));
        assert.deepEqual(guideErrors,[]);
        console.log('Ring window link, entry, voice hold, arrival, replay and return passed');
        await browser.close();process.exit(0);
      }
      await say('Open a window to Kraken Mare');
      await context('circular window');
      await p.waitForTimeout(1200);
      // Measure the opaque span across the horizon in the actual stereo
      // framebuffer. Passthrough must remain transparent outside the disc.
      const spans=()=>p.evaluate(()=>new Promise(resolve=>{
        const after=scene.onAfterRender;
        scene.onAfterRender=function(renderer,...args){
          after.call(this,renderer,...args);
          scene.onAfterRender=after;
          const gl=renderer.getContext();
          resolve(eye.cameras.map(({viewport:{x,y,z:w,w:h}})=>{
            const scan=new Uint8Array(w*4);
            gl.readPixels(x,y+Math.floor(h/2),w,1,gl.RGBA,gl.UNSIGNED_BYTE,scan);
            const alpha=scan.filter((_,i)=>i%4===3);
            const start=alpha.findIndex(a=>a>240);
            const end=alpha.findLastIndex(a=>a>240);
            return {left:alpha[0],right:alpha[w-1],width:start<0?0:(end-start+1)/w,center:(end+start)/2/w};
          }));
        };
      }));
      const initial=await read();
      const straight=await spans();
      assert.equal(initial.mask[3],0);
      await capture('still');
      await p.evaluate(()=>device.position.x+=.24);
      await p.waitForTimeout(600);
      await capture('lean');
      const leaned=await read();
      const shifted=await spans();
      console.log({straight,shifted});
      for(const [i,disc] of straight.entries()){
        assert.equal(disc.left+disc.right,0);
        assert.ok(disc.width>.35 && disc.width<.6);
        assert.ok(disc.center-shifted[i].center>.07);
        assert.ok(Math.abs(disc.width-shifted[i].width)<.01);
      }
      assert.ok(straight[0].center-straight[1].center>.01);
      assert.deepEqual(leaned.mask,initial.mask);
      assert.ok(leaned.t>initial.t);
      await say('Enter Kraken Mare');
      await p.waitForTimeout(450);
      assert.equal((await read()).mask[3],0);
      await press('Enter Kraken Mare');
      await capture('opening');
      await context('rocky bank of Kraken Mare');
      await p.waitForTimeout(1500);
      await capture('inside');
      const inside=await read();
      for(const eye of await spans())assert.ok(eye.width>.99);
      console.log({initial,leaned,inside});
      assert.ok(inside.same && inside.mask[3]===-1 && inside.t>leaned.t);
      // Sample the very first stereo frame without the landscape. Waiting
      // for the next controller action would miss the dark dome fading out.
      await p.evaluate(() => {
        const after = scene.onAfterRender;
        scene.onAfterRender = function(renderer, s, camera, ...args) {
          after.call(this, renderer, s, camera, ...args);
          if (camera !== eye || s.getObjectByName('Titan surface')) return;
          scene.onAfterRender = after;
          const gl = renderer.getContext();
          window.firstRoom = camera.cameras.map(({viewport:{x,y,z:w,w:h}}) => {
            const row = new Uint8Array(w * 4);
            gl.readPixels(x, y + Math.floor(h / 2), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, row);
            const error = gl.getError();
            if (error) throw Error('Room readback failed ' + error);
            let open = 0;
            for (let i = 3; i < row.length; i += 4) if (row[i] < 200) open++;
            return open / w;
          });
        };
      });
      await press('Back to my room');
      await p.waitForFunction(()=>window.firstRoom);
      const firstRoom = await p.evaluate(()=>window.firstRoom);
      console.log('First frame passthrough fractions', firstRoom);
      assert.equal(firstRoom.length, 2);
      assert.ok(firstRoom.every(f => f > .5), 'room obscured immediately after leaving Kraken Mare');
      await p.evaluate(()=>device.position.x-=.24);
      await p.waitForTimeout(350);
      await press('Window to Kraken Mare');
      await context('circular window');
      await press('Next window');
      await context('Encke Gap');
      await p.waitForTimeout(1200);
      await capture('rings');
      await say('Open a window to Europa');
      await context('Europa’s illustrated ice');
      await p.waitForTimeout(1800);
      await capture('europa');
      console.log('Europa spans',await spans());
      const prepared = () => p.evaluate(() => {
        let hiddenDeck = false;
        scene.traverse(m=>{ if (m.material?.uniforms?.hazeRate && m.material.uniforms.field) hiddenDeck = true; });
        const tiles = scene.getObjectByName('surface-tiles-europa').children;
        return { hiddenDeck, prepared:tiles.filter(t=>t.geometry.userData.preparedIce).length };
      });
      console.log('Europa entry', await prepared());
      const expected = process.env.XR_COLD_ICE ? 0 : 4;
      assert.deepEqual(await prepared(), { hiddenDeck:false, prepared:expected });
      await press('Previous window');
      await context('Encke Gap');
      for (const [name,mesh] of [['Saturn’s rings','A ring ice'],['Europa','surface-tiles-europa']]){
        if(name==='Europa'){
          await say('Open a window to Europa');
          await context('Europa’s illustrated ice');
        }
        await p.waitForFunction(m=>!!scene.getObjectByName(m),mesh);
        await p.waitForTimeout(1250);
        if(name==='Europa') assert.equal((await prepared()).prepared,expected);
        const first=await spans();
        console.log(name,first,guideErrors);
        await p.evaluate(m=>{window.entryMesh=scene.getObjectByName(m);device.position.x+=.24},mesh);
        await p.waitForTimeout(650);
        await capture(name+'-lean');
        const off=await spans();
        for(const [i,disc] of first.entries()){
          assert.equal(disc.left+disc.right,0);
          assert.ok(Math.abs(disc.width-straight[i].width)<.01);
          assert.ok(disc.center-off[i].center>.07);
        }
        await p.evaluate(()=>device.quaternion.set(0,1,0,0));
        await p.waitForTimeout(350);
        await capture(name+'-away');
        for(const eye of await spans())assert.ok(eye.width===0,'turning away must reveal passthrough');
        await p.evaluate(()=>device.quaternion.set(0,0,0,1));
        await p.waitForTimeout(400);
        await say('Go inside');
        await p.waitForTimeout(400);
        assert.ok(await p.evaluate(()=>!!panels()['Close window']));
        await press('Enter '+name);
        await p.waitForTimeout(1500);
        await capture(name+'-entry');
        assert.ok(await p.evaluate(m=>entryMesh===scene.getObjectByName(m),mesh));
        for(const eye of await spans())assert.ok(eye.width>.99);
        await press('Back to my room');
        await p.waitForFunction(m=>!scene.getObjectByName(m),mesh);
        await p.evaluate(()=>device.position.x-=.24);
      }
      await say('Open a window to Kraken Mare');
      await context('circular window');
      await press('Close window');
      await p.waitForFunction(()=>!scene.getObjectByName('Titan surface'));
      await say('Open a window to Kraken Mare');
      await context('circular window');
      await p.evaluate(()=>device.position.x+=.51);
      await p.waitForFunction(()=>!scene.getObjectByName('Titan surface'));
      assert.ok(await p.evaluate(()=>initial===xr.getSession() && call===guide));
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.XR_JOURNEY || process.env.LUNAR_TIDE) {
      await p.waitForFunction(()=>!!window.guide);
      await p.evaluate(()=>{window.initial=xr.getSession();window.call=guide;});
      const press = async label => {
        await p.evaluate(() => device.quaternion.set(-Math.sin(.25),0,0,Math.cos(.25)));
        await p.waitForTimeout(400);
        await p.evaluate(() => device.quaternion.set(0,0,0,1));
        await p.waitForFunction(name => !!panels()[name], label);
        await select(label);
      };
      if (process.env.OCEAN_ENTRY) {
        const link = new URL(process.env.OUTER_LINK, guide.href);
        const moon = link.pathname.endsWith('europa') ? 'Europa' : 'Enceladus';
        const probe = link.searchParams.has('cryobot');
        const enter = probe ? 'Watch the cryobot' : 'Enter ' + moon + ' ocean';
        const ocean = 'Beneath the ice of ' + moon;
        await p.waitForTimeout(1200);
        console.log(await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)?.slice(0,200)]));
        if (process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+'-start.png'});
        if (room) {
          await context('Only the visitor can enter the ocean');
          await say(probe ? 'Show me the cryobot' : 'Dive under the ice');
          await p.waitForTimeout(500);
          assert.ok(await p.evaluate(()=>!panels()['Back to my room'] && !scene.getObjectByName('Ocean exhibit')));
          // Capture the first ocean frame and the first frame back in
          // passthrough. A later screenshot can miss a one-frame blackout.
          await p.evaluate(() => {
            const after = scene.onAfterRender;
            window.crossings = [];
            scene.onAfterRender = function(renderer, s, camera, ...args) {
              after.call(this, renderer, s, camera, ...args);
              const submerged = !!s.getObjectByName('Ocean exhibit');
              if (camera !== eye || submerged !== (crossings.length === 0)) return;
              const gl = renderer.getContext();
              crossings.push(camera.cameras.map(({viewport:{x,y,z:w,w:h}}) => {
                const row = new Uint8Array(w * 4);
                gl.readPixels(x,y+Math.floor(h/2),w,1,gl.RGBA,gl.UNSIGNED_BYTE,row);
                if (gl.getError()) throw Error('Ocean readback failed');
                // Jupiter and the moons can cover most of the center row
                // on return. Count lit bodies as well as open passthrough.
                let visible = 0;
                for (let j=0;j<row.length;j+=4) {
                  const lit = Math.max(row[j],row[j+1],row[j+2]) > 8;
                  if (submerged ? lit && row[j+3]>240 : lit || row[j+3]<200) visible++;
                }
                return visible / w;
              }));
              if (crossings.length === 2) scene.onAfterRender = after;
            };
          });
          await press(enter);
        }
        await p.waitForFunction(name=>!!scene.getObjectByName(name),ocean);
        assert.equal(await p.evaluate(name=>scene.getObjectByName(name).position.y,ocean),
          link.searchParams.get('depth')==='floor'?31:0);
        if (probe) {
          await p.evaluate(()=>device.quaternion.set(Math.sin(.3),0,0,Math.cos(.3)));
          await p.waitForFunction(()=>scene.getObjectByName('Europa cryobot')?.material.uniforms.nose.value < 1.401);
          await context('A cryobot would use heat');
        } else assert.ok(await p.evaluate(()=>!scene.getObjectByName('Europa cryobot')));
        if (process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+'-dive.png'});
        await press(room?'Back to my room':'Back to '+moon);
        await p.waitForFunction(()=>!scene.getObjectByName('Ocean exhibit'));
        if (room) {
          await p.waitForFunction(()=>crossings.length === 2);
          const fractions = await p.evaluate(()=>crossings);
          console.log('First visible ocean and room fractions',fractions);
          assert.ok(fractions.every(pair=>pair.length === 2 && pair.every(f=>f>.1)));
          if (process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+'-return.png'});
        }
        assert.ok(await p.evaluate(name=>!panels()[name],enter));
        assert.deepEqual(guideErrors,[]);
        console.log('Ocean link and return',moon,probe,room);
        await browser.close();
        process.exit(0);
      }
      if(process.env.SITE_JOURNAL) {
        const wait=label=>p.waitForFunction(key=>!!panels()[key],label);
        const snap=async()=>p.evaluate(()=>{
          const [a,b]=eye.cameras.map(cam=>scene.position.clone().setFromMatrixPosition(cam.matrixWorld));
          const rain=scene.getObjectByName('Methane shower');
          return [rain.visible,rain.material.uniforms.seconds.value,...a.lerp(b,.5).toArray()];
        });
        const europaPose=()=>p.evaluate(()=>{
          const tiles=scene.getObjectByName('surface-tiles-europa');
          const [left,right]=eye.cameras.map(camera=>scene.position.clone().setFromMatrixPosition(camera.matrixWorld));
          const midpoint=tiles.worldToLocal(left.lerp(right,.5)).divideScalar(tiles.parent.geometry.parameters.radius);
          const forward=eye.getWorldDirection(scene.position.clone()).applyQuaternion(tiles.getWorldQuaternion(tiles.quaternion.clone()).invert());
          return [...midpoint.toArray(),...forward.toArray()];
        });
        const rows=()=>p.evaluate(()=>new Promise((resolve,reject)=>{
          const open=indexedDB.open('space-explorer-journal');
          open.onsuccess=()=>{
            const db=open.result;
            const read=db.transaction('entries').objectStore('entries').getAll();
            read.onsuccess=()=>{db.close();resolve(read.result)};
            read.onerror=()=>reject(read.error);
          };
        }));
        try{
          if(room){
            await press('Go to space');
            await press('Hover over Kraken Mare');
          }
          await p.waitForFunction(()=>!!scene.getObjectByName('Titan surface'));
          await p.waitForTimeout(750);
          const sea=await snap();
          await say('Save this view');
          await wait('Save on this headset');
          assert.deepEqual(await rows(),[]);
          if(process.env.HAND){
            await p.evaluate(()=>{device.primaryInputMode='hand';device.hands.right.poseId='point'});
            await p.waitForFunction(()=>Array.from(xr.getSession().inputSources).some(s=>s.hand));
            await p.waitForFunction(()=>{
              aimAt('Save on this headset',0,true);
              return panels()['Save on this headset'].scale.z>1;
            });
            await p.evaluate(()=>device.hands.right.updatePinchValue(1));
            await wait('Visit saved spot');
            await p.evaluate(()=>{device.hands.right.updatePinchValue(0);device.primaryInputMode='controller'});
          }else await select('Save on this headset');
          await wait('Visit saved spot');
          const [item]=await rows();
          assert.deepEqual(Object.keys(item).sort(),['path','saved']);
          assert.match(item.path,/scene=kraken/);
          await say('Close the journal');
          await wait('Fly over Kraken Mare');
          await say('Land on Europa');
          await p.waitForFunction(()=>!!scene.getObjectByName('surface-tiles-europa'));
          await p.waitForTimeout(700);
          const europa=await europaPose();
          await press('Expedition journal');
          await wait('Save on this headset');
          await select('Save on this headset');
          await wait('Visit saved spot');
          assert.equal((await rows()).length,2);
          await say('Previous entry');
          await p.waitForTimeout(550);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/journal-'+room+'.jpg',quality:95});
          await select('Visit saved spot');
          await p.waitForFunction(()=>!!scene.getObjectByName('Titan surface'));
          await p.waitForTimeout(800);
          const restored=await snap();
          console.log({sea,restored});
          assert.equal(restored[0],sea[0]);
          assert.ok(restored.slice(1).every((x,i)=>Math.abs(x-sea[i+1])<.001));
          if(room)await press('Back to my room');
          await say('Open my journal');
          await wait('Visit saved spot');
          await select('Visit saved spot');
          await p.waitForFunction(()=>!!scene.getObjectByName('surface-tiles-europa'));
          await p.waitForTimeout(750);
          const returned=await europaPose();
          console.log({europa,returned});
          assert.ok(returned.every((v,i)=>Math.abs(v-europa[i])<.00001));
          await say('Open my journal');
          await wait('Remove saved spot');
          await select('Remove saved spot');
          await select('Cancel removal');
          assert.equal((await rows()).length,2);
          await select('Remove saved spot');
          await select('Confirm removal');
          await wait('Visit saved spot');
          assert.deepEqual(await rows(),[item]);
          await select('Close journal');
          assert.ok(await p.evaluate(()=>initial===xr.getSession() && guide===call));
          assert.deepEqual(guideErrors,[]);
          console.log(room?'AR':'VR','journal save, Titan and Europa return, cancel and removal passed');
        }finally{console.log(await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)?.slice(0,120)]))}
        await browser.close();process.exit(0);
      }
      if(process.env.CHAPTER_CHECK) {
        try {
          const title=process.env.CHAPTER_CHECK;
          const enter=process.env.CHAPTER_ENTER;
          if(enter) {
            assert.ok(await p.evaluate(()=>!panels()['Back to my room'] && !scene.getObjectByName('Ocean exhibit')));
            if(enter.endsWith('ocean')) await context('Only the visitor can enter the ocean');
            else await context(' preview]');
            await press(enter);
          }
          await context('['+title+']');
          await press('Journey notes');
          if(process.env.CHAPTER_DEMO) {
            await say('Show me this step');
            await p.waitForFunction(name=>!!scene.getObjectByName(name),process.env.CHAPTER_DEMO);
          }
          if(process.env.CHAPTER_BACK) {
            await say('Previous stop');
            await context('['+process.env.CHAPTER_BACK+']');
          }
          assert.ok(await p.evaluate(()=>initial===xr.getSession() && call===guide));
          assert.deepEqual(guideErrors,[]);
          console.log('Shared chapter',title);
        } catch(e) {
          console.log(guideErrors,await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)?.slice(-580)]));
          throw e;
        }
        await browser.close();
        process.exit(0);
      }
      if(process.env.IO_SECTION){
        try{
          const section=()=>p.waitForFunction(()=>scene.getObjectByName('Io mantle')?.children.length===2);
          await section();
          await p.waitForTimeout(1800);
          await p.screenshot({path:'/tmp/io-stereo.jpg',quality:95});
          const mapState=()=>p.evaluate(()=>{
            const map=scene.getObjectByName('Tide map');
            const u=map.children[0].material.uniforms;
            return {anchor:map.position.toArray(),turn:map.quaternion.toArray(),
              focus:u.focus.value,source:u.source.value,sweep:u.sweep.value.map(v=>v.z),moons:u.moon.value.map(v=>v.toArray())};
          });
          await say('Hide the orbit map');
          await p.waitForFunction(()=>!scene.getObjectByName('Tide map'));
          await say('Show the orbit map');
          await p.waitForFunction(()=>scene.getObjectByName('Tide map')?.visible);
          await say('Explain the orbit map');
          await context('Io in amber');
          const initialMap=await mapState();
          assert.equal(initialMap.focus,0);
          await p.evaluate(()=>device.position.x+=.12);
          await p.waitForTimeout(400);
          const leaning=await mapState();
          assert.deepEqual(leaning.anchor,initialMap.anchor);
          assert.deepEqual(leaning.turn,initialMap.turn);
          await p.evaluate(()=>device.position.x-=.12);
          async function traceMoon(id,hand=false){
            const before=await mapState();
            const index=['io','europa','ganymede'].indexOf(id);
            const [x,y]=before.moons[index];
            await p.evaluate(([id,hand])=>aimAt('Tide dot '+id,0,hand),[id,hand]);
            await p.waitForFunction(i=>scene.getObjectByName('Tide map').children[0].material.uniforms.hover.value===i,index);
            const squeeze=v=>p.evaluate(([hand,v])=>hand?device.hands.right.updatePinchValue(v):trigger(v),[hand,v]);
            await squeeze(1);
            await p.waitForTimeout(120);
            const theta=Math.atan2(y,x);
            for(let i=1;i<=6;i++){
              const a=theta+i*Math.PI/12;
              await p.evaluate(([hand,a])=>aimAt('Tide map',0,hand,.22,[54*Math.cos(a),54*Math.sin(a),0]),[hand,a]);
              await p.waitForTimeout(65);
            }
            await p.waitForTimeout(160);
            const after=await mapState();
            assert.ok(after.sweep.every(c=>c<1));
            assert.ok(Math.abs(after.sweep[index]-Math.SQRT1_2)<.025);
            if(process.env.SHOTS)await p.screenshot({path:'/tmp/map-drag-'+id+'-'+hand+'.jpg',quality:96});
            await squeeze(0);
            await p.waitForTimeout(300);
            const [u,v]=after.moons[index];
            const angle=Math.atan2(x*v-y*u,x*u+y*v);
            console.log('Map drag',hand?'pinch':'trigger',id,angle,after.focus,after.source);
            assert.ok(Math.abs(angle-Math.PI/2)<.045);
            assert.deepEqual(after.anchor,before.anchor);
            assert.equal(after.focus,before.focus);
            assert.equal(after.source,before.source);
            const released=await mapState();
            assert.deepEqual(released.sweep,[1,1,1]);
            for(let i=0;i<3;i++)for(let j=0;j<4;j++)
              assert.ok(Math.abs(released.moons[i][j]-after.moons[i][j])<.00001);
            for(let i=0;i<3;i++)assert.notDeepEqual(after.moons[i],before.moons[i]);
          }
          const dot=async(id,hold,hand=false)=>{
            await p.waitForFunction(([id,hand])=>{
              aimAt('Tide dot '+id,0,hand);
              return scene.getObjectByName('Tide map').children[0].material.uniforms.hover.value===
                ['io','europa','ganymede','jupiter'].indexOf(id);
            },[id,hand],{timeout:4500});
            const squeeze=value=>p.evaluate(([hand,v])=>hand?device.hands.right.updatePinchValue(v):trigger(v),[hand,value]);
            await squeeze(1);
            await p.waitForTimeout(hold?850:130);
            await squeeze(0);
            await p.waitForTimeout(240);
          };
          await say('Pause');
          await p.waitForTimeout(400);
          await traceMoon('europa');
          await traceMoon('io');
          await say('Resume');
          await dot('europa',true);
          await p.waitForFunction(()=>!!scene.getObjectByName('europa tidal field'));
          const pairedMap=await mapState();
          assert.equal(pairedMap.source,1);
          assert.notDeepEqual(pairedMap.moons,initialMap.moons);
          await say('Hide controls');
          await p.waitForTimeout(850);
          await p.screenshot({path:'/tmp/io-tide-map.png'});
          await dot('europa',true);
          await p.waitForFunction(()=>!scene.getObjectByName('europa tidal field'));
          await say('Close the cutaway');
          await p.waitForFunction(()=>!scene.getObjectByName('Io mantle'));
          await say('Show controls');
          await press('Inside Io');
          await section();
          await say('What are those glowing seams?');
          await context('Internal friction');
          await say('Show me the outbound flex peak');
          await p.waitForFunction(()=>messages.some(s=>s.includes('Paused on the outbound flex peak')));
          await p.waitForFunction(()=>scene.getObjectByName('Tide map').children[0].material.uniforms.moon.value[0].y>30);
          await p.evaluate(()=>aimAt('Io flex inbound'));
          await p.waitForTimeout(320);
          await p.evaluate(()=>trigger(1));
          await p.waitForTimeout(180);
          await p.evaluate(()=>trigger(0));
          await p.waitForTimeout(500);
          const picked=await mapState();
          console.log('Inbound flex',picked.moons[0]);
          assert.ok(picked.moons[0][1]<-30);
          assert.equal(await p.evaluate(()=>scene.getObjectByName('Io mantle').children[0].children[0].material.uniforms.activity.value),1);
          await say('Show controls');
          await press('Halve Io’s eccentricity');
          await p.waitForFunction(()=>scene.getObjectByName('Io tidal power')?.material.uniforms.power.value===.25);
          await say('How much tidal heating is left?');
          await p.waitForFunction(()=>messages.some(s=>s.includes('about 25%')));
          await say('Show controls');
          await press('Restore original orbit');
          await say('Show controls');
          await press('Turn off resonant tugs');
          await say('Resume');
          await p.waitForFunction(()=>scene.getObjectByName('Io mantle').children[0].children[0].material.uniforms.oval.value<.55);
          assert.ok(await p.evaluate(()=>scene.getObjectByName('Io original orbit')?.visible));
          await say('How much eccentricity is left?');
          await context('original eccentricity');
          await say('Restore resonant tugs');
          await context('Resonant tugs on');
          await p.waitForFunction(()=>scene.getObjectByName('Io mantle').children[0].children[0].material.uniforms.oval.value>.9);
          await say('Resume');
          await p.waitForFunction(()=>scene.getObjectByName('Io mantle').children[0].children[0].material.uniforms.activity.value>.7);
          await say('Compare circular orbits');
          await p.waitForTimeout(1150);
          const activity=()=>p.evaluate(()=>scene.getObjectByName('Io mantle').children[0].children[0].material.uniforms.activity.value);
          assert.equal(await activity(),0);
          await say('Restore eccentric orbits');
          await p.waitForFunction(()=>scene.getObjectByName('Io mantle').children[0].children[0].material.uniforms.activity.value>.2);
          await press('Go to space');
          await section();
          await p.waitForTimeout(900);
          await p.screenshot({path:'/tmp/io-stereo-full.jpg',quality:95});
          await press('Close cutaway');
          await p.waitForFunction(()=>!scene.getObjectByName('Io mantle'));
          await say('Show me what happens if Europa and Ganymede stop tugging on Io');
          await section();
          await p.waitForFunction(()=>scene.getObjectByName('Io original orbit')?.visible);
          await say('Restore resonant tugs');
          await p.waitForFunction(()=>scene.getObjectByName('Io original orbit')?.visible===false);
          // Closing the experiment restores the baseline orbit. Test
          // paused moon swaps below on that original, unmodified model.
          await say('Close the cutaway');
          await p.waitForFunction(()=>!scene.getObjectByName('Io mantle'));
          await say('Show me inside Io');
          await section();
          await p.waitForFunction(()=>scene.getObjectByName('Io mantle').children[0].children[0].material.uniforms.oval.value===1);
          const hands=!!process.env.HAND;
          if(hands){
            await p.evaluate(()=>{device.primaryInputMode='hand';device.hands.right.poseId='point'});
            await p.waitForFunction(()=>Array.from(xr.getSession().inputSources).some(s=>s.hand));
          }
          if(hands){
            await say('Show me the outbound flex peak');
            await p.waitForFunction(()=>scene.getObjectByName('Tide map').children[0].material.uniforms.moon.value[0].y>30);
            await p.evaluate(()=>aimAt('Io flex inbound',0,true));
            await p.waitForTimeout(350);
            await p.evaluate(()=>device.hands.right.updatePinchValue(1));
            await p.waitForTimeout(180);
            await p.evaluate(()=>device.hands.right.updatePinchValue(0));
            await p.waitForTimeout(350);
            const picked=await mapState();
            console.log('Pinch at inbound peak',picked.moons[0]);
            assert.ok(picked.moons[0][1]<-30);
          }
          await dot('europa',true,hands);
          await say('Pause');
          await p.waitForTimeout(450);
          await traceMoon('europa',hands);
          const stopped=await mapState();
          assert.equal(stopped.source,1);
          await dot('europa',false,hands);
          await p.waitForFunction(()=>scene.getObjectByName('Tide map')?.visible && scene.getObjectByName('io tidal field'));
          const reverse=await mapState();
          assert.equal(reverse.focus,1);
          assert.equal(reverse.source,0);
          assert.deepEqual(reverse.moons,stopped.moons);
          await dot('jupiter',false,hands);
          await p.waitForFunction(()=>!scene.getObjectByName('Tide map'));
          if(hands)await p.evaluate(()=>{device.primaryInputMode='controller'});
          await press('Back to my room');
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
          console.log('Io section, orbital comparison, room and space passed');
        }finally{console.log(await p.evaluate(()=>Object.keys(panels())))}
        await browser.close();process.exit(0);
      }
      if(process.env.RAIN_LINK){
        try {
          await p.waitForFunction(()=>!!panels()['Raise coastline'] || !!panels()['Flatten to radar']);
          assert.ok(await p.evaluate(()=>!scene.getObjectByName('Titan surface')));
          await press('Go to space');
          await press('Hover over Kraken Mare');
          await p.waitForFunction(()=>!!scene.getObjectByName('Titan surface'));
          await p.waitForTimeout(750);
          const snapshot=await p.evaluate(()=>{
            const shower=scene.getObjectByName('Methane shower');
            const [a,b]=eye.cameras.map(cam=>scene.position.clone().setFromMatrixPosition(cam.matrixWorld));
            return {rain:shower.visible,seconds:shower.material.uniforms.seconds.value,position:a.lerp(b,.5).toArray()};
          });
          console.log('Installed Kraken arrival',snapshot);
          assert.ok(snapshot.rain);
          assert.equal(snapshot.seconds,73.45);
          assert.ok(snapshot.position.every((v,i)=>Math.abs(v-[2,3.8,-1105][i])<.001));
          await press('More controls');
          await press('Resume');
          await p.waitForFunction(()=>scene.getObjectByName('Methane shower').material.uniforms.seconds.value>74);
          if (process.env.XR_CLOCK) {
            const {checkFlightClock} = await import('./check-kraken-stereo.mjs');
            await checkFlightClock(p, press);
          }
          if (process.env.XR_PACE) {
            const {checkKrakenStereo} = await import('./check-kraken-stereo.mjs');
            await checkKrakenStereo(p, press);
          }
          await press('Back to map');
          await p.waitForFunction(()=>!!panels()['Flatten to radar'] && !scene.getObjectByName('Titan surface'));
          await press('Back to my room');
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
        } finally {console.log(await p.evaluate(()=>Object.keys(panels())))}
        await browser.close();process.exit(0);
      }
      if(process.env.PALE_DOT){
        try{
          await say('Show me A Pale Blue Dot');
          await context('[A Pale Blue Dot]');
          const shot=async id=>{
            await p.waitForTimeout(550);
            if(process.env.SHOTS)await p.screenshot({path:'/tmp/portrait-'+room+'-'+id+'.jpg',quality:96});
          };
          await shot('start');
          if(room){
            await press('Go to space');
            await context('Go to space active');
          }
          if(room)await press('Next stop');
          else{
            await p.evaluate(()=>aimAt('Voyager photograph'));
            for(const value of [1,0]){
              await p.waitForTimeout(300);
              await p.evaluate(v=>trigger(v),value);
            }
          }
          await context('The speck. Paused.');
          await shot('dot');
          await say('Show the flight path');
          await context('Looking back. Paused.');
          await shot('path');
          await say('Show the Earth and Moon');
          await context('Two worlds. Paused.');
          await shot('pair');
          await press('Show true scale');
          await context('Earth to Moon at true scale. Paused.');
          await p.waitForFunction(()=>scene.getObjectByName('Earth diameters')?.parent.visible);
          await shot('gap');
          await press('Next stop');
          await context('Home. Paused.');
          await shot('home');
          await press('Original photograph');
          await context('A photograph from space. Paused.');
          if(room)await press('Back to my room');
          await press('Back to Earth');
          await p.waitForFunction(()=>!scene.getObjectByName('Blue dot exhibit'));
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
          console.log('Pale Blue Dot passed',room);
        }catch(e){console.log(guideErrors,await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)]));throw e}
        await browser.close();process.exit(0);
      }
      if(process.env.NEPTUNE_PASS){
        try{
          await say('Show me Voyager 2 at Neptune');
          await context('[Voyager 2 ·');
          const shot=async id=>{
            await p.waitForTimeout(550);
            if(process.env.SHOTS)await p.screenshot({path:'/tmp/pass-'+room+'-'+id+'.jpg',quality:96});
          };
          await shot('start');
          if(room){
            await press('Go to space');
            await context('Go to space active');
          }
          await press('Closest to Neptune');
          await context('03:55:40 UTC');
          if(room)await press('Whole path');
          else {
            await p.evaluate(()=>aimAt('Encounter neptune'));
            for(const value of [1,0]){
              await p.waitForTimeout(300);
              await p.evaluate(v=>trigger(v),value);
            }
          }
          await context('Whole path.');
          await shot('route');
          await press('Closest to Triton');
          await context('09:10:07 UTC · Triton · 39,734');
          await press('Ride with Voyager');
          await context('Looking at triton from the probe.');
          await shot('moon');
          await press('Resume');
          await context('Playing a 12-hour pass');
          if(room)await press('Back to my room');
          await press('Back to Neptune');
          await p.waitForFunction(()=>!scene.getObjectByName('Encounter exhibit'));
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
          console.log('Voyager 2 passed',room);
        }catch(e){console.log(guideErrors,await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)]));throw e}
        await browser.close();process.exit(0);
      }
      if(process.env.LUNAR_TIDE){
        try{
          await say('Show me lunar tides');
          await context('[Earth and Moon tides]');
          await p.waitForFunction(()=>!!scene.getObjectByName('Tide Moon'));
          const distance=async (x)=>p.waitForFunction(x=>Math.abs(scene.getObjectByName('Tide Moon').position.x-x)<.002,x);
          await distance(1.24);
          await p.evaluate(()=>aimAt('Season target 7'));
          for(const value of [1,0]){
            await p.waitForTimeout(300);
            await p.evaluate(v=>trigger(v),value);
          }
          await distance(.62);
          await context('192,200 km · 8×');
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/p365/'+(room?'room':'vr')+'.png'});
          await press('Move the Moon farther away');
          await distance(1.86);
          await say('Restore the Moon');
          await distance(1.24);
          await press('Back to seasons');
          await context('[Planetary seasons]');
          await press('Explore lunar tides');
          await distance(1.24);
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
          console.log('Lunar tide passed',room);
        }catch(e){console.log(guideErrors,await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)]));throw e}
        await browser.close();process.exit(0);
      }
      if(process.env.SEASONS){
        try{
          await say('Show me a year on Uranus');
          await context('[Planetary seasons]');
          const shot=async id=>{
            await p.waitForTimeout(730);
            if(process.env.SHOTS)await p.screenshot({path:'/tmp/year-'+room+'-'+id+'.jpg',quality:96});
          };
          const sun=()=>p.evaluate(()=>scene.getObjectByName('Seasonal planet').material.uniforms.sunDir.value.y);
          await p.waitForFunction(()=>!!scene.getObjectByName('Seasonal rings'));
          await say('Show me northern summer');
          await context('82.2° N');
          await shot('north');
          assert.ok(await sun()>.99);
          await say('Straighten the axis');
          await context('Hypothetical upright axis');
          await p.waitForFunction(()=>Math.abs(scene.getObjectByName('Seasonal planet').material.uniforms.sunDir.value.y)<1e-7);
          await shot('upright');
          await press('Restore natural tilt');
          await context('82.2° N');
          await p.waitForFunction(()=>scene.getObjectByName('Seasonal planet').material.uniforms.sunDir.value.y>.99);
          if(room){
            await press('Go to space');
            await context('Go to space active');
          }
          if(room)await press('Next season');
          else {
            await p.evaluate(()=>aimAt('Season target 3'));
            for(const value of [1,0]){
              await p.waitForTimeout(300);
              await p.evaluate(v=>trigger(v),value);
            }
          }
          await context('Sun over equator');
          assert.ok(Math.abs(await sun())<.001);
          await shot('crossing');
          await press('Follow planet');
          await shot('follow');
          await press('Compare Saturn');
          await context('Saturn ·');
          await shot('saturn');
          await say('Compare Earth');
          await context('Earth ·');
          await shot('earth');
          await press('Whole orbit');
          await say('Compare Uranus');
          await context('Uranus ·');
          await press('Resume');
          const start=await sun();
          await p.waitForTimeout(1100);
          assert.ok(Math.abs(await sun()-start)>.04);
          if(room)await press('Back to my room');
          await press('Back to Uranus');
          await p.waitForFunction(()=>!scene.getObjectByName('Seasons exhibit'));
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
          await say('Show me Earth without its tilt');
          await context('Hypothetical upright axis');
          await press('Restore natural tilt');
          await context('Earth comparison follows');
          await press('Back to Earth');
          await p.waitForFunction(()=>!scene.getObjectByName('Seasons exhibit'));
          await say('Give Earth rings');
          await context('Imaginary Earth');
          await p.waitForFunction(()=>scene.getObjectByName('Seasonal rings')?.material.uniforms.ringed.value);
          await say('Northern winter');
          await context('23.4° S');
          await say('Where is the ring shadow?');
          await context('north at local noon');
          await shot('ringed');
          await p.evaluate(()=>window.keepHeadsetScene=true);
          await press('Stand beneath the rings');
          await context('[Ringed Earth sunset]');
          await p.waitForFunction(name=>!!scene.getObjectByName(name),room?'Ring sky window':'Ringed Earth sunset');
          await shot('coast');
          await press('Next latitude');
          await context('45° N');
          await press('Back to orbit');
          await p.waitForFunction(()=>!!scene.getObjectByName('Seasonal planet'));
          await press('Remove imaginary rings');
          await p.waitForFunction(()=>!scene.getObjectByName('Seasonal rings') &&
            scene.getObjectByName('Seasonal planet')?.material.uniforms.innerR.value===0);
          await press('Back to Earth');
          assert.deepEqual(guideErrors,[]);
          console.log('Planetary seasons and imaginary rings passed',room);
        }catch(e){console.log(guideErrors,await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)]));throw e}
        await browser.close();process.exit(0);
      }
      if(process.env.OBSERVATORY){
        try{
          await p.evaluate(()=>window.keepHeadsetScene=true);
          await p.clock.setFixedTime(new Date('2026-12-17T01:30:00Z'));
          const shot=async id=>{
            await p.waitForTimeout(750);
            if(process.env.SHOTS)await p.screenshot({path:'/tmp/obs-'+room+'-'+id+'.jpg',quality:96});
          };
          await say('Show me tonight’s sky');
          await context('[Earth observatory]');
          if(process.env.MOON_PAIR){
            await say('Show the Moon near a planet');
            await context('apart at the midpoint');
            if(!room)await p.evaluate(()=>{
              const moon=scene.getObjectByName('Observer moon');
              const v=moon.position.clone().normalize().applyQuaternion(moon.parent.quaternion);
              device.quaternion.set(...moon.quaternion.clone().setFromUnitVectors(v.clone().set(0,0,-1),v).toArray());
            });
            await shot('moonPair');
            await say('Restore my sky');
            await context('2026-12-17 01:30 UTC');
            await p.evaluate(()=>device.quaternion.set(0,0,0,1));
            await press('More controls');
            await press('Show the Moon near a planet');
            await context('apart at the midpoint');
            await press('Restore my sky');
            await context('2026-12-17 01:30 UTC');
            assert.deepEqual(guideErrors,[]);
            await browser.close();process.exit(0);
          }
          if(process.env.METEORS){
            await say('When is the next meteor shower?');
            await context('Quadrantids — our next selected viewing hour');
            assert.ok(await p.evaluate(()=>!scene.getObjectByName('Meteor shower')));
            await say('Show me the next meteor shower');
            await context('Quadrantids preview at 2027-01-04');
            if(!room){
              await p.waitForFunction(()=>scene.getObjectByName('Meteor shower')?.material.uniforms.origin.value.length()>.99);
              await p.evaluate(()=>{
                const mesh=scene.getObjectByName('Meteor shower');
                const v=mesh.material.uniforms.origin.value.clone().applyQuaternion(mesh.parent.quaternion);
                const aim=mesh.quaternion.clone().setFromUnitVectors(v.clone().set(0,0,-1),v);
                device.quaternion.set(...aim.toArray());
              });
            }
            await p.clock.setFixedTime(new Date('2026-12-17T01:30:00.225Z'));
            if(!room)await p.waitForFunction(()=>scene.getObjectByName('Meteor shower').material.uniforms.seconds.value===.225);
            await shot('meteor');
            await say('Stop the meteors');
            await context('2026-12-17 01:30 UTC');
            await p.evaluate(()=>device.quaternion.set(0,0,0,1));
            await press('More controls');
            await press('Preview a meteor shower');
            await context('Quadrantids preview');
            await press('Stop meteors and restore sky');
            assert.deepEqual(guideErrors,[]);
            await browser.close();process.exit(0);
          }
          if(process.env.TWILIGHT){
            await say('Show me the Belt of Venus');
            await context('Belt of Venus at dusk');
            if(!room){
              await p.evaluate(() => {
                const sun=scene.getObjectByName('Observer sun');
                const v=sun.position.clone().negate().applyQuaternion(sun.parent.quaternion);
                const angle=Math.atan2(-v.x,-v.z);
                device.quaternion.set(0,Math.sin(angle/2),0,Math.cos(angle/2));
              });
            }
            await shot('twilight');
            await say('What is that pink band?');
            await context('scattered back');
            await say('Show me the Belt of Venus at dawn');
            await context('Belt of Venus at dawn');
            await say('Show the sky now');
            await context('01:30 UTC');
            await p.evaluate(()=>device.quaternion.set(0,0,0,1));
          }
          if(room){
            await p.waitForFunction(()=>!!scene.getObjectByName('Earth sky window'));
            await p.waitForTimeout(1600);
            await shot('window');
            await press('Sky on my ceiling');
            await context('Ceiling sky above passthrough');
            await p.evaluate(()=>device.quaternion.set(Math.sin(.36),0,0,Math.cos(.36)));
            await shot('ceiling');
            await press('Sky window');
            await context('Circular room window');
            await press('Go to space');
            await context('Go to space active');
          }
          await p.waitForFunction(()=>!!scene.getObjectByName('Observer stars')?.children.some(o=>o.isPoints));
          const direction=()=>p.evaluate(()=>scene.getObjectByName('Observer jupiter').position.toArray());
          const initialPosition=await direction();
          await shot('night');
          const lookUp=()=>p.evaluate(()=>device.quaternion.set(Math.sin(.29),0,0,Math.cos(.29)));
          await lookUp();
          await shot('up');
          // Catch a body that is selectable but culled by the scaled XR frustum.
          const frame=(await p.screenshot()).toString('base64');
          const peaks=await p.evaluate(async frame=>{
            const image=new Image();
            image.src='data:image/png;base64,'+frame;
            await image.decode();
            const ctx=document.createElement('canvas').getContext('2d');
            const j=scene.getObjectByName('Observer jupiter');
            return eye.cameras.map((camera,i)=>{
              const v=j.getWorldPosition(scene.position.clone()).project(camera);
              const x=image.width*(2*i+1+v.x)/4,y=image.height*(1-v.y)/2;
              ctx.drawImage(image,x-5,y-5,10,10,0,0,10,10);
              return ctx.getImageData(0,0,10,10).data.reduce((n,v,i)=>i%4===0?Math.max(n,v):n,0)
            })
          },frame);
          console.log('Jupiter in both eyes',peaks);
          assert.ok(peaks.length===2&&peaks.every(v=>v>160));
          await press('Pause');
          await context('Paused.');
          await say('Where is Mars?');
          await context('Mars');
          await say('Find Jupiter');
          await context('Jupiter');
          await p.waitForFunction(()=>scene.getObjectByName('Observer jupiter')?.children.length===4);
          await press('Show constellations');
          await press('One hour later');
          await context('02:30 UTC');
          assert.notDeepEqual(await direction(),initialPosition);
          await shot('lines');
          await say('One hour earlier');
          await context('01:30 UTC');
          assert.deepEqual(await direction(),initialPosition);
          if(process.env.SKY_ASCENT){
            if(room)await press('Rise above Earth');
            else await say('Rise above Earth');
            await context('Holding above Earth');
            await p.evaluate(()=>device.quaternion.set(-Math.SQRT1_2,0,0,Math.SQRT1_2));
            await p.waitForTimeout(500);
            const radius=()=>p.evaluate(()=>scene.getObjectByName('Sky launch horizon').material.uniforms.radius.value);
            const held=await radius();
            assert.ok(held>1.6&&held<1.9);
            const center=async()=>{
              const image=(await p.screenshot()).toString('base64');
              return p.evaluate(async data=>{
                const img=new Image();
                img.src='data:image/png;base64,'+data;
                await img.decode();
                const ctx=document.createElement('canvas').getContext('2d');
                return [0,1].map(i=>{
                  ctx.drawImage(img,img.width*(.25+.5*i)-26,img.height*.5-26,52,52,0,0,52,52);
                  return Array.from(ctx.getImageData(0,0,52,52).data);
                });
              },image);
            };
            await say('Why does the ocean shine?');
            await context('sunglint');
            const plain=await center();
            await shot('held');
            await say('Mark my launch site');
            await context('gold circle');
            await shot('marked-start');
            const marked=await center();
            const change=marked.map((pixels,i)=>pixels.reduce((n,v,k)=>n+Math.abs(v-plain[i][k]),0));
            console.log('Earth radius ratio and marker pixels',held,change);
            assert.ok(change.every(v=>v>8000),'launch site missing in an eye');
            await say('Hide the marker');
            await p.waitForTimeout(400);
            assert.deepEqual(await center(),plain);
            assert.equal(await radius(),held);
            await p.evaluate(()=>device.quaternion.set(0,0,0,1));
            await say('Resume');
            await p.waitForFunction(()=>!scene.getObjectByName('Sky launch horizon'));
          }else if(room)await press('Fly to Jupiter');
          else {
            await lookUp();
            await p.waitForTimeout(400);
            await p.evaluate(()=>aimAt('Observer jupiter'));
            await p.waitForTimeout(400);
            for(const v of [1,0]){
              await p.evaluate(v=>trigger(v),v);
              await p.waitForTimeout(250);
            }
          }
          await p.waitForFunction(()=>!scene.getObjectByName('Observer horizon'));
          // The hit target is absent while the destination is approaching.
          // Check the actual globe mid-flight, then wait for the handoff.
          if(!process.env.SKY_ASCENT){
            await p.waitForFunction(()=>scene.getObjectByName('Sky launch horizon')?.material.uniforms.progress.value>.35);
            const mid=await p.evaluate(()=>eye.cameras.map(c=>scene.getObjectByName('planet-axis-jupiter')
              .getWorldPosition(scene.position.clone()).project(c).toArray()));
            assert.ok(mid.length===2 && mid.flat().every(v=>Math.abs(v)<1),'lost Jupiter on ascent');
          }
          await p.waitForFunction(()=>!scene.getObjectByName('Sky launch horizon') && !!scene.getObjectByName('target-jupiter'));
          await shot('jupiter');
          const focus=await p.evaluate(()=>scene.getObjectByName('target-jupiter').getWorldPosition(scene.position.clone()).project(eye.cameras[0]).toArray());
          console.log('Jupiter arrival',focus);
          assert.ok(Math.abs(focus[0])<.1&&Math.abs(focus[1])<.1&&focus[2]>0&&focus[2]<1);
          if(process.env.SKY_ASCENT && room)await press('Return to my sky');
          else await say('Return to my sky');
          if(process.env.SKY_ASCENT){
            await p.waitForFunction(()=>scene.getObjectByName('Sky launch horizon')?.material.uniforms.progress.value > .8);
            await p.waitForFunction(()=>scene.getObjectByName('Sky launch horizon')?.material.uniforms.progress.value < .68);
            await say('Pause the descent');
            await context('Holding on the way down');
            await p.evaluate(()=>device.quaternion.set(-Math.SQRT1_2,0,0,Math.SQRT1_2));
            const read=()=>p.evaluate(()=>scene.getObjectByName('Sky launch horizon').material.uniforms.radius.value);
            const held=await read();
            await shot('return');
            assert.equal(await read(),held);
            console.log('Return radius',held);
            assert.ok(held>1.1 && held<2.4);
            await say('Resume the descent');
            await p.waitForFunction(r=>scene.getObjectByName('Sky launch horizon')?.material.uniforms.radius.value<r-.05,held);
            await shot('descending');
            await p.evaluate(()=>device.quaternion.set(0,0,0,1));
          }
          await context('[Earth observatory]');
          await p.waitForFunction(()=>!!scene.getObjectByName('Observer horizon'));
          assert.deepEqual(await direction(),initialPosition);
          if(room)await press('Back to my room');
          await press('Back to Earth');
          await p.waitForFunction(()=>!scene.getObjectByName('Earth observatory'));
          await p.waitForTimeout(1300);
          await p.evaluate(()=>device.quaternion.set(0,0,0,1));
          await p.waitForTimeout(600);
          await p.evaluate(()=>aimAt('earth'));
          for(const v of [1,0]){
            await p.waitForTimeout(300);
            await p.evaluate(v=>trigger(v),v);
          }
          await p.waitForFunction(()=>!!scene.getObjectByName('earth-site-pin'));
          await shot('pin');
          await press('Sky from this spot');
          await context('Marked Earth site');
          await shot('marked');
          if(process.env.SKY_ASCENT){
            if(room)await press('Go to space');
            await p.waitForFunction(()=>!!scene.getObjectByName('Observer horizon'));
            const site=await direction();
            await press('Rise above Earth');
            await context('Holding above Earth');
            await press('Mark launch site');
            await p.waitForFunction(()=>scene.getObjectByName('Sky launch horizon')?.material.uniforms.marker.value);
            const axis=await p.evaluate(()=>scene.getObjectByName('Sky launch horizon').material.uniforms.up.value.toArray());
            assert.ok(Math.abs(axis[2]-.782357)>1e-5,'marked location fell back to Greenwich');
            await p.evaluate(()=>device.quaternion.set(-Math.SQRT1_2,0,0,Math.SQRT1_2));
            await shot('above-site');
            await say('Descend');
            await p.waitForFunction(()=>scene.getObjectByName('Sky launch horizon')?.material.uniforms.radius.value<1.4);
            await p.waitForFunction(()=>!!scene.getObjectByName('Observer horizon'));
            assert.deepEqual(await direction(),site);
            // Look level again before making a new downward reveal gesture.
            await p.evaluate(()=>device.quaternion.set(0,0,0,1));
            await p.waitForTimeout(650);
            await press('Rise above Earth');
            await context('Holding above Earth');
            await say('Restore my launch moment');
            await context('Marked Earth site');
            await p.waitForFunction(()=>!!scene.getObjectByName('Observer horizon'));
            assert.deepEqual(await direction(),site);
            assert.equal(await p.evaluate(()=>!!scene.getObjectByName('Sky launch horizon')),false);
            if(room)await press('Back to my room');
          }
          await press('Back to Earth');
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
          console.log('Earth sky',room,initialPosition);
        }catch(e){console.log(guideErrors,await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)]));throw e}
        await browser.close();process.exit(0);
      }
      if(process.env.VENUS_DROP){
        try{
          await p.evaluate(()=>window.keepHeadsetScene=true);
          const shot=async id=>{
            await p.waitForTimeout(600);
            if(process.env.SHOTS)await p.screenshot({path:'/tmp/venus-'+room+'-'+id+'.jpg',quality:96});
          };
          await say('Take me down through the clouds of Venus');
          await context('[Descent to Venus]');
          if(room){
            await p.waitForFunction(()=>!!scene.getObjectByName('Venus probe window'));
            await shot('window');
            await press('Go to space');
            await context('Go to space active');
          }
          await p.waitForFunction(()=>!!scene.getObjectByName('Venus cloud deck'));
          const height=()=>p.evaluate(()=>scene.getObjectByName('Venus cloud deck').material.uniforms.height.value);
          const hold=await height();
          await shot(0);assert.equal(await height(),hold);
          await press('Resume');
          await p.waitForTimeout(770);
          assert.ok(await height()<hold);
          await say('Stop at Earth pressure');
          await context('Near Earth pressure paused');
          await press('Show instruments');
          await press('Show pressure balloon');
          await p.waitForFunction(()=>Math.abs(scene.getObjectByName('Venus gas volume')?.scale.x-1)<.001);
          await shot(1);
          assert.ok(Math.abs(await height()-50.4)<.01);
          await say('Go to 5 kilometers');
          await context('5.0 km');
          await shot(2);
          await press('Land on Venus');
          await context('On the surface paused');
          await shot(3);
          assert.equal(await height(),0);
          await press('Match air temperature');
          await p.waitForFunction(()=>{
            const gas=scene.getObjectByName('Venus gas volume');
            return gas?.material.uniforms.thermal.value && Math.abs(gas.scale.x**3-.0232)<.0001;
          });
          await shot('warm');
          await say('Hide balloon');
          await p.waitForFunction(()=>!scene.getObjectByName('Venus gas volume'));
          await press('Hide instruments');
          await shot(4);
          await say('Show me the greenhouse effect');
          await p.waitForFunction(()=>scene.getObjectByName('Venus infrared paths')?.material.uniforms.clock.value>.3);
          await shot(5);
          await say('Hide the heat');
          await p.waitForFunction(()=>!scene.getObjectByName('Venus infrared paths'));
          if(room){
            await press('Back to my room');
            await p.waitForFunction(()=>!scene.getObjectByName('Venus cloud deck')&&!!scene.getObjectByName('Venus probe window'));
            await say('Show me the pressure balloon');
            await context('1.09% of initial volume');
            await shot('room-balloon');
            await press('Hide pressure balloon');
          }
          await press('Back to Venus');
          await p.waitForFunction(()=>!scene.getObjectByName('Venus probe'));
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
          console.log('Venus descent',room);
        }catch(e){console.log(await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)]));throw e}
        await browser.close();process.exit(0);
      }
      if(process.env.DOUBLE_ECLIPSE){
        await p.evaluate(()=>window.keepHeadsetScene=true);
        await say('Show me a double eclipse');
        await p.waitForFunction(()=>!!scene.getObjectByName('Moon approach graph'),undefined,{timeout:11000});
        const point=()=>p.evaluate(()=>scene.getObjectByName('Dated position io').position.toArray());
        const start=await point();
        await p.waitForTimeout(800);
        assert.notDeepEqual(await point(),start);
        await say('Pause when both are in shadow');
        const dark=()=>p.waitForFunction(()=>['io','europa'].every(id=>scene.getObjectByName('Dated '+id).material.uniforms.offset.value < -1),undefined,{timeout:4000});
        await dark();
        const middle=await point();
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/double-'+(room?'room':'vr')+'.png'});
        await press('Restart double eclipse');
        await p.waitForTimeout(600);
        assert.notDeepEqual(await point(),middle);
        await press('Pause with both moons in shadow');
        await dark();
        assert.deepEqual(await point(),middle);
        await press('Back to Jupiter');
        await p.waitForFunction(()=>!scene.getObjectByName('Jovian encounter'));
        await press('Play Jupiter’s double eclipse');
        await p.waitForFunction(()=>!!scene.getObjectByName('Moon approach graph'));
        await press('Pause with both moons in shadow');
        await dark();
        assert.deepEqual(await point(),middle);
        assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
        assert.deepEqual(guideErrors,[]);
        console.log('Double eclipse in headset',room);
        await browser.close();process.exit(0);
      }
      if(process.env.JOVIAN_DATE){
        p.setDefaultTimeout(9000);
        const point=()=>p.evaluate(()=>scene.getObjectByName('Dated position io').position.toArray());
        const shot=async label=>{if(process.env.SHOTS)await p.screenshot({path:(process.env.JOVIAN_SHOTS||'/tmp/')+label+(room?'-room':'-vr')+'.png'})};
        try{
          await p.evaluate(()=>window.keepHeadsetScene=true);
          // Anchor this run to an approach that includes a full Io eclipse.
          await p.clock.setFixedTime(new Date('2026-12-17T05:30:00Z'));
          await say('Show me the next Io and Europa alignment');
          await p.waitForFunction(()=>!!scene.getObjectByName('Moon approach graph'));
          await p.waitForTimeout(1000);
          await shot('start');
          const angle=()=>p.evaluate(()=>{
            const v=id=>scene.getObjectByName('Dated position '+id).position.clone().setY(0);
            return v('io').angleTo(v('europa'))*180/Math.PI;
          });
          const initialPoint=await point();
          await p.waitForTimeout(500);
          assert.notDeepEqual(await point(),initialPoint);
          await press('Show selected alignment');
          await context('Io and Europa paused');
          const end=await point();
          await p.waitForTimeout(550);
          assert.deepEqual(await point(),end);
          assert.ok(await angle()<.01);
          await shot('aligned');
          await select('Moon approach graph',[0,0,0]);
          await p.waitForTimeout(500);
          assert.notDeepEqual(await point(),end);
          assert.ok(Math.abs(await angle()-90)<6);
          await shot('half');
          await say('Show me Io in Jupiter’s shadow');
          await p.waitForFunction(()=>scene.getObjectByName('Dated io').material.uniforms.offset.value < -1);
          await shot('eclipse');
          await say('Show them on opposite sides');
          await context('mutual pull is 1.0 times');
          await p.waitForFunction(()=>scene.getObjectByName('Dated position io').position.angleTo(scene.getObjectByName('Dated position europa').position)>3.12);
          assert.ok(await angle()>179.99);
          await say('Go back to that alignment');
          await p.waitForTimeout(350);
          assert.deepEqual(await point(),end);
          await press('Europa and Ganymede');
          await p.waitForTimeout(550);
          await press('Show selected alignment');
          await context('Europa and Ganymede paused');
          await shot('outer');
          await press('Hide tide graph');
          await p.waitForFunction(()=>!scene.getObjectByName('Moon approach graph'));
          await say('Show the tide graph');
          await p.waitForFunction(()=>!!scene.getObjectByName('Moon approach graph'));
          await press('Back to Jupiter');
          await p.waitForFunction(()=>!scene.getObjectByName('Jovian encounter'));
          await press('Jupiter’s moon approaches');
          await press('4 : 2 : 1 resonance');
          await p.waitForFunction(()=>!scene.getObjectByName('Jovian encounter'));
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
          console.log('Dated moon approaches',room);
        }catch(e){await shot('error');console.log(await p.evaluate(()=>[Object.keys(panels()),messages.slice(-3).map(m=>m.slice(0,340))]),guideErrors);throw e}
        await browser.close();process.exit(0);
      }
      if(process.env.SHACKLETON){
        try{
          await p.evaluate(()=>window.keepHeadsetScene=true);
          await say('Show me the lunar south pole');
          await p.waitForFunction(()=>!!scene.getObjectByName('Lunar polar shadows'),undefined,{timeout:12000});
          await press('Show persistent shadows');
          await p.waitForFunction(()=>scene.getObjectByName('Lunar polar shadows').material.uniforms.mark.value===1);
          await say('Pause');
          await context('Paused. Shadow overlay on');
          await press('Back to the Moon');
          await p.waitForFunction(()=>!scene.getObjectByName('Shackleton lookout'));
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
          console.log('Shackleton',room);
        }catch(e){console.log(await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)]));throw e}
        await browser.close();process.exit(0);
      }
      if(process.env.MERCURY_DAWN){
        try{
          await p.evaluate(()=>window.keepHeadsetScene=true);
          const request='Show me the double sunrise on Mercury';
          await say(request);
          await p.waitForFunction(()=>!!panels()['Ice on Mercury']);
          await press('Ice on Mercury');
          await p.waitForFunction(()=>!!scene.getObjectByName('Mercury polar shadows'));
          await say('Show me noon');
          await context('Local noon paused');
          await p.waitForTimeout(650);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/prokofiev-'+room+'.png'});
          await press('Hide cold traps');
          await p.waitForFunction(()=>scene.getObjectByName('Mercury polar shadows').material.uniforms.mark.value===0);
          await press('Double sunrise on Mercury');
          if(room){
            await p.waitForFunction(()=>!!scene.getObjectByName('Mercury telescope'));
            assert.ok(!await p.evaluate(()=>!!scene.getObjectByName('MESSENGER ridge')));
            await say('Show me the first sunrise');
            await p.waitForTimeout(800);
            if(process.env.SHOTS)await p.screenshot({path:'/tmp/dawn-room.jpg'});
            await press('Go to space');
            await context('Go to space active');
          }
          await context('[Double sunrise on Mercury]');
          await p.waitForFunction(()=>!!scene.getObjectByName('MESSENGER ridge'));
          const angle=()=>p.evaluate(()=>scene.getObjectByName('Mercury solar disk').material.uniforms.angle.value);
          const shot=async id=>{
            await p.waitForTimeout(600);
            if(process.env.SHOTS)await p.screenshot({path:'/tmp/dawn-'+room+'-'+id+'.jpg',quality:96});
          };
          await say('Show me the first sunrise');
          await shot(1);
          await press('Open telescope');
          await p.waitForFunction(()=>!!scene.getObjectByName('Mercury telescope'));
          await shot('lens');
          const a=await angle();
          await say('Show me the reversal');
          await shot(2);
          assert.ok(await angle()<a-.015);
          await say('Show me the second sunrise');
          await shot(3);
          assert.ok(await angle()>a);
          await press('Try a circular orbit');
          await context('Circular orbit');
          await shot(4);
          await press('Restore elliptical orbit');
          await press('Replay sunrise');
          await p.waitForTimeout(420);
          const t=await angle();
          await p.waitForTimeout(420);
          assert.ok(await angle()>t);
          if(room){
            await press('Back to my room');
            await p.waitForFunction(()=>!scene.getObjectByName('MESSENGER ridge')&&!!scene.getObjectByName('Mercury telescope'));
          }
          await press('Back to Mercury');
          await p.waitForFunction(()=>!scene.getObjectByName('Mercury lookout'));
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
          console.log('Mercury double sunrise',room);
        }catch(e){console.log(await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)]));throw e}
        await browser.close();process.exit(0);
      }
      if(process.env.OCEANS){
        try {
          if(process.env.OCEAN_LINK){
            await p.waitForFunction(()=>!!scene.getObjectByName('Enceladus south pole') && !!panels()['Journey notes']);
          }else await say('Start The Ocean Worlds');
          if (process.env.CHAPTERS) await checkSpokenStops(p, say, context, room);
          for(let i=1;i<=5;i++){
            await context('[The Ocean Worlds '+i+' of 5]');
            console.log('Ocean Worlds',i,room);
            if(i!==4)await say('Show me this step');
            if(i===1&&room){
              await say('Next stop');
              await context('Go to space');
              assert.ok(!await p.evaluate(()=>!!scene.getObjectByName('Ocean exhibit')));
              await press('Go to space');
              await context('Go to space active');
            }
            if(i===2||i===5){
              const name='Beneath the ice of '+(i===2?'Enceladus':'Europa');
              await p.waitForFunction(({name,i})=>{
                const dive=scene.getObjectByName(name);
                return dive && (i===2?dive.position.y===31:dive.children[0].material.uniforms.lamp.value<.03)
              },{name,i});
              if(i===5)await say('Turn on the lamp');
              await press('Enable illustrated ocean sounds');
              await press('Raise ocean sounds');
              await say('Mute ocean sounds');
              await context('ocean sounds off');
              await p.waitForTimeout(920);
              if(process.env.SHOTS)await p.screenshot({path:'/tmp/sea-'+room+'-'+i+'.jpg'});
            }
            if(i<5)await say('Next stop');
          }
          await say('End journey');
          await p.waitForFunction(()=>!panels()['Journey notes']);
          const startAnswer=await p.evaluate(()=>messages.length);
          await say('What keeps the water liquid?');
          await p.waitForFunction(n=>messages.slice(n).some(m=>m.includes('repeating rhythm')),startAnswer);
          assert.ok(await p.evaluate(()=>!!scene.getObjectByName('Beneath the ice of Europa')));
          if (room) {
            await press('About the ocean');
            await press('Show the cryobot');
          } else await say('Show me the cryobot');
          await p.waitForFunction(()=>scene.getObjectByName('Europa cryobot')?.material.uniforms.nose.value < 4.5);
          assert.equal(await p.evaluate(()=>scene.getObjectByName('Beneath the ice of Europa').position.y),0);
          if(room){
            await press('About the ocean');
            await press('Why might Europa’s ocean stay liquid?');
          }else await say('Show me why Europa has an ocean');
          await context('[The Dance of the Moons 5 of 7]');
          await say('Show me this step');
          await p.waitForFunction(()=>!!scene.getObjectByName('io tidal field'));
          for(const i of [6,7]){
            await say('Next stop');
            await context('[The Dance of the Moons '+i+' of 7]');
          }
          await p.waitForFunction(()=>!!scene.getObjectByName('Beneath the ice of Europa'));
          await say('End journey');
          if(room)await press('Back to my room');
          else await press('Back to Europa');
          await p.waitForFunction(()=>!scene.getObjectByName('Ocean exhibit'));
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
        }catch(e){console.log(await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)]));throw e}
        await browser.close();process.exit(0);
      }
      if(process.env.PLUMES){
        const shot=async id=>{
          await p.waitForTimeout(1550);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/enc-'+room+'-'+id+'.jpg',quality:96});
        };
        try{
          if(process.env.PLUME_LINK){
            await p.waitForFunction(()=>!!scene.getObjectByName('Enceladus exhibit'));
            if(process.env.PLUME_PHOTO){
              await context('Cassini PIA11688');
              await press('Back to the plume model');
              await context('Across the limb.');
            }
          }else if(room){
            await p.evaluate(()=>guide.clientTools.navigate_to_planet({name:'Saturn'}));
            await p.waitForTimeout(2500);
            await press('Enceladus plumes');
          }else await say('Show me the plumes of Enceladus');
          await context('[Enceladus plumes]');
          await p.waitForFunction(()=>scene.getObjectByName('Enceladus south pole')?.material.uniforms.mapped.value);
          console.log('mapped',room);
          await shot(0);
          await say('Show me what Cassini saw');
          await context('Cassini PIA14599');
          await shot('limb');
          await press('Geyser mosaic');
          await context('Cassini PIA11688');
          await shot('mosaic');
          await press('Inspect the jets');
          await context('Cropped detail');
          await shot('detail');
          await press('Back to the plume model');
          await context('Across the limb.');
          await say('Show the tiger stripes');
          await context('Looking down on four tiger stripes');
          await shot(1);
          await press('Compare ice grains');
          await p.waitForFunction(()=>!!scene.getObjectByName('145 m/s ice grain'));
          await shot(2);
          if(room){
            await say('Fly through the plumes');
            await context('Go to space');
            assert.ok(!await p.evaluate(()=>!!panels()['Fly through the plumes']));
            await press('Go to space');
            await context('Go to space active');
          }
          await say('Fly through the plumes');
          await context('South polar flyover');
          await p.waitForFunction(()=>scene.getObjectByName('Enceladus plume system')?.scale.x>40);
          await shot(3);
          await say('Show me the ring shadows');
          await context('Turn toward Saturn');
          await press('Pause');
          const clock=()=>p.evaluate(()=>scene.getObjectByName('Enceladus ice jets').material.uniforms.elapsed.value);
          const held=await clock();await p.waitForTimeout(430);assert.equal(await clock(),held);
          await press('Resume');await p.waitForTimeout(460);assert.ok(await clock()>held);
          if(room){
            await press('Back to my room');
            await p.waitForFunction(()=>scene.getObjectByName('Enceladus plume system')?.scale.x<1);
            assert.ok(!await p.evaluate(()=>!!scene.getObjectByName('Saturn over Enceladus')));
          }
          await press('Back to Enceladus');
          await p.waitForFunction(()=>!scene.getObjectByName('Enceladus exhibit'));
          assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
          assert.deepEqual(guideErrors,[]);
          console.log('Enceladus, ice flights, return',room);
        }catch(e){console.log(guideErrors,await p.evaluate(()=>[Object.keys(panels()),messages.at(-1)?.slice(0,360)]));throw e}
        await browser.close();process.exit(0);
      }
      if(process.env.INTERIOR){
        if(room)await p.evaluate(()=>guide.clientTools.navigate_to_planet({name:'Jupiter'}));
        await p.waitForTimeout(2500);
        const visible=()=>p.evaluate(()=>Object.keys(panels()));
        try{
          if(room)await press('Inside Jupiter');
          else await say('Show me inside Jupiter');
          await context('[Inside Jupiter]');
          await p.waitForFunction(()=>scene.getObjectByName('Jupiter cloud shell')?.material.uniforms.clouds.value?.image.width===3600);
          await p.waitForTimeout(1250);
          console.log('Cutaway',await visible());
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/inside-'+room+'.jpg',quality:95});
          await say('Show me the fuzzy core');
          await context('Diffuse core highlighted');
          await say('Highlight metallic hydrogen');
          await context('Metallic hydrogen highlighted');
          await p.waitForFunction(()=>scene.getObjectByName('Illustrative magnetic field')?.material.uniforms.amount.value===1);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/field-'+room+'.jpg',quality:95});
          await press('Trace Io’s footprint');
          await p.waitForFunction(()=>scene.getObjectByName('Auroral footprints')?.getObjectByName('io')?.material.uniforms.ready.value);
          await p.waitForTimeout(1300);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/footprint-'+room+'.png'});
          await press('Compare all three footprints');
          await context('Three auroral footprints');
          await p.waitForFunction(()=>['io','europa','ganymede'].every(id=>scene.getObjectByName('Jupiter cutaway')?.getObjectByName(id)?.material.uniforms.ready.value));
          await p.waitForTimeout(1450);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/footprints-'+room+'.png'});
          await say('Trace Europa’s footprint');
          await context('Europa auroral footprint');
          await press('Trace Ganymede');
          await p.waitForFunction(()=>!!scene.getObjectByName('Auroral footprints')?.getObjectByName('ganymede'));
          await press('Show magnetic field');
          await press('Close cutaway');
          await p.waitForFunction(()=>!scene.getObjectByName('Jupiter section 0').visible);
          console.log('closed');
          await p.evaluate(hand=>{
            if(hand){device.primaryInputMode='hand';for(const h of Object.values(device.hands))h.poseId='point'}
            window.grasp=(v)=>{for(const c of Object.values(hand?device.hands:device.controllers))hand?c.updatePinchValue(v):c.updateButtonValue('trigger',v)};
            window.spread=x=>{
              const input=hand?device.hands:device.controllers;
              input.right.position.set(x,1.48,-.32);input.left.position.set(-x,1.48,-.32);
              for(const c of Object.values(input))c.quaternion.set(0,0,0,1);
            };
            spread(.07);
          },room);
          await p.waitForTimeout(600);
          await p.evaluate(()=>grasp(1));await p.waitForTimeout(340);
          await p.evaluate(async()=>{
            for(let i=1;i<=20;i++){
              spread(.07+.009*i);
              await new Promise(resolve=>requestAnimationFrame(resolve));
            }
          });
          await p.waitForTimeout(320);
          await p.evaluate(()=>grasp(0));
          await p.waitForFunction(()=>scene.getObjectByName('Jupiter section 0')?.visible);
          await context('100% open');
          console.log('spread',room?'hands':'controllers');
          await p.evaluate(hand=>aimAt('Jupiter cutaway',0,hand),room);
          await p.waitForTimeout(400);
          for(const v of [1,0]){
            await p.evaluate(([hand,v])=>hand?device.hands.right.updatePinchValue(v):trigger(v),[room,v]);
            await p.waitForTimeout(220);
          }
          await context('Diffuse core highlighted');
          await say('Back to Jupiter');
          await p.waitForFunction(()=>!scene.getObjectByName('Jupiter exhibit'));
          assert.ok(await p.evaluate(()=>initial===xr.getSession() && call===guide));
          assert.deepEqual(guideErrors,[]);
          console.log('Picked core and returned');
        }catch(e){ console.log(await visible(),await p.evaluate(()=>messages.at(-1).slice(0,400)));throw e; }
        await browser.close();
        process.exit(0);
      }
      if(process.env.RINGS){
        if(room)await say('Start the Life and Death of Rings');
        else {
          await p.evaluate(()=>guide.clientTools.navigate_to_planet({name:'Saturn'}));
          await p.waitForTimeout(2400);
          await press('The Life and Death of Rings journey');
        }
        for(let i=1;i<=5;i++){
          await context('[The Life and Death of Rings '+i+' of 5]');
          console.log('Arrived',i);
          await p.waitForTimeout(1800);
          await say('Show me this step');
          if(i===2)await p.waitForFunction(()=>!!scene.getObjectByName('Inner fragment'));
          if(i===3)await p.waitForFunction(()=>scene.getObjectByName('Inner wake')?.material.uniforms.pull.value===0);
          if(i===4)await p.waitForFunction(()=>scene.getObjectByName('A ring ice')?.parent.position.y===0);
          if(i===5)await p.waitForFunction(()=>scene.getObjectByName('Charged grains')?.visible);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/lr-'+i+'-'+room+'.jpg',quality:94});
          if(i===3&&room){
            await say('Next stop');
            await context('Go to space');
            await press('Go to space');
            await context('Go to space active');
          }
          if(i<5)await say('Next stop');
        }
        await say('End journey');
        await p.waitForFunction(()=>!panels()['Journey notes']);
        assert.ok(await p.evaluate(()=>initial===xr.getSession() && call===guide));
        assert.deepEqual(guideErrors,[]);
        await browser.close();
        process.exit(0);
      }
      const sharedStop = process.env.OUTER_LINK && new URL(process.env.OUTER_LINK,guide.href).searchParams;
      if (room && sharedStop && sharedStop.get('journey')==='dance-of-moons' && sharedStop.get('stop')==='europa-ocean') {
        await context('Enter Europa ocean');
        await say('Resume journey');
        await p.waitForTimeout(500);
        assert.equal(await p.evaluate(()=>!!scene.getObjectByName('Beneath the ice of Europa')),false);
        await press('Enter Europa ocean');
        await context('[The Dance of the Moons 7 of 7]');
        await say('Show me this step');
        await context('If the ocean touches rock');
        await p.waitForFunction(()=>scene.getObjectByName('Beneath the ice of Europa')?.position.y===31);
        await say('Previous stop');
        await context('[The Dance of the Moons 6 of 7]');
        assert.ok(await p.evaluate(()=>initial===xr.getSession() && call===guide));
        assert.deepEqual(guideErrors,[]);
        console.log('Europa ocean room entry and surface return passed');
        await browser.close();
        process.exit(0);
      }
      if(process.env.DANCE){
        if(room)await say('Start the Dance of the Moons');
        else {await press('Guided journeys'); await select('The Dance of the Moons');}
        for(let i=1;i<=7;i++){
          await context('[The Dance of the Moons '+i+' of 7]');
          console.log('Arrived',i);
          await p.waitForTimeout(1800);
          if(i===1){
            await press('Journey notes');
            await press('Count one Ganymede orbit');
            if(process.env.GUIDED_COUNT){
              await context('Each filled dot');
              const cue=text=>p.waitForFunction(t=>messages.at(-1)?.includes(t),text,{timeout:50000});
              await cue('at least half');
              await cue('Four laps for Io');
              await say('Show me this step');
              await context('Io and Europa line up');
              await p.waitForFunction(()=>scene.getObjectByName('Gravity toward io')?.material.uniforms.force.value>.99);
              if(process.env.SHOTS)await p.screenshot({path:'/tmp/meeting-'+room+'.jpg',quality:96});
              await say('Show me this step');
              await context('Each filled dot');
            }
          }else if(i<6)await say('Show me this step');
          if(i===2)await p.waitForFunction(()=>scene.getObjectByName('Tide clock io')?.material.uniforms.highlight.value>.01);
          if(i===3)await p.waitForFunction(()=>!!scene.getObjectByName('europa tidal field'));
          if(i===4)await p.waitForFunction(()=>scene.getObjectByName('JIRAM 4.8 μm')?.material.uniforms.chosen.value>=0);
          if(i===4){
            await context('Open the spacecraft images');
            await say('Show me this step');
            await context('Compare the islands at Loki Patera');
            await press('Zoom in');
            await context('Juno infrared detail');
            await press('Show Voyager 1');
            await context('Voyager 1 detail');
            const x=()=>p.evaluate(()=>scene.getObjectByName('Telescope photograph').material.map.offset.x);
            const left=await x();
            await say('Show me Juno’s view');
            await context('Juno infrared detail');
            assert.ok(Math.abs(await x()-left-251/651)<.0001);
            if(process.env.SHOTS)await p.screenshot({path:'/tmp/loki-detail-'+room+'.jpg',quality:95});
            await say('Back to Io');
            await context('Selected on Io: Loki Patera');
          }
          if(i===5)await p.waitForFunction(()=>!!scene.getObjectByName('io tidal field'));
          if(process.env.GUIDED_TIDES && (i===3 || i===5)){
            await context(i===3?'far arrow':'1.86 times');
            await say('Show me this step');
            await context('teal arrows are brightest');
            const mesh=(i===3?'europa':'io')+' tidal field';
            await p.waitForFunction(n=>scene.getObjectByName(n)?.material.uniforms.strength.value>.999,mesh);
            await say('Show me this step');
            await context('84 times stronger');
            await p.waitForFunction(n=>Math.abs(scene.getObjectByName(n)?.material.uniforms.strength.value-(249300/1092900)**3)<.0001,mesh);
            if (i===3) {
              for (const [expected, line] of [[1, 'Gold shows how fast'],[0, 'Less bending'],[1, 'Jupiter supplies']]) {
                await say('Show me this step');
                await p.waitForFunction(value => {
                  const u=scene.getObjectByName('Io mantle')?.children[0].children[0].material.uniforms;
                  return u && u.oval.value===value && u.activity.value===value;
                },expected);
                await context(line);
                if (process.env.SHOTS) {
                  await p.waitForTimeout(1100);
                  await p.screenshot({path:'/tmp/guided-io-'+room+'-'+expected+'.jpg',quality:95});
                }
              }
              await say('Show me this step');
              await context('far arrow');
              await p.waitForFunction(()=>!scene.getObjectByName('Io mantle') && !!scene.getObjectByName('europa tidal field'));
            }
          }
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/jr-'+i+'-'+room+'.jpg',quality:94});
          if(i===5&&room){
            await say('Next stop');
            await context('Go to space');
            await press('Go to space');
            await context('Go to space active');
          }
          if(i===7){
            if (process.env.OCEAN_PREP) {
              const warm = await p.evaluate(()=>scene.getObjectByName('Beneath the ice of Europa')
                ?.children.some(m=>m.geometry?.userData.preparedOcean));
              assert.ok(warm,'Expected prepared Europa ocean in both eyes');
            }
            await say('Show me this step');
            await context('If the ocean touches rock');
            await p.waitForFunction(()=>scene.getObjectByName('Beneath the ice of Europa')?.position.y===31);
            await press('Ascend to the ice');
            await context('Look up at the underside');
            await p.waitForFunction(()=>scene.getObjectByName('Beneath the ice of Europa')?.position.y===0);
          }else await say('Next stop');
        }
        await say('End journey');
        await p.waitForFunction(()=>!panels()['Journey notes']);
        assert.ok(await p.evaluate(()=>initial===xr.getSession() && call===guide));
        assert.deepEqual(guideErrors,[]);
        await browser.close();
        process.exit(0);
      }
      if (room && process.env.OUTER_LINK && !process.env.OUTER_LINK.includes('scene=kraken')) {
        const link = new URL(process.env.OUTER_LINK,guide.href);
        const target = link.searchParams.get('scene') || link.searchParams.get('stop');
        const index = ['kraken','ice','resonance','tide-lineup','europa'].indexOf(target)+1;
        const stop = n => context('[Outer Worlds '+n+' of 5]');
        if(index===2 || index===5){
          await context('[Outer Worlds preview]');
          assert.equal(await p.evaluate(()=>!!panels()['Back to my room']),false);
          await press(index===2?'Enter Saturn’s rings':'Enter Europa');
          await stop(index);
        }else{
          await stop(index);
          assert.equal(await p.evaluate(()=>!!panels()['Back to my room']),false);
          await say(index===3?'Previous stop':'Next stop');
          await context('[Outer Worlds preview]');
          await press('Close window');
          await stop(index);
          await say(index===3?'Previous stop':'Next stop');
          await context('[Outer Worlds preview]');
          await press(index===3?'Enter Saturn’s rings':'Enter Europa');
          await stop(index===3?2:5);
        }
        assert.ok(await p.evaluate(()=>initial===xr.getSession() && call===guide));
        assert.deepEqual(guideErrors,[]);
        if(index===5){
          const sizes=()=>p.evaluate(()=>{
            const widths={};
            scene.traverseVisible(m=>{
              const id=m.userData.destination?.id;
              if(!['jupiter','io','ganymede','callisto'].includes(id)||m.geometry?.type!=='SphereGeometry')return;
              const center=m.getWorldPosition(m.position.clone());
              const r=m.geometry.parameters.radius*m.getWorldScale(m.position.clone()).x;
              widths[id]=eye.cameras.map(cam=>2*Math.asin(r/center.distanceTo(center.clone().setFromMatrixPosition(cam.matrixWorld)))*180/Math.PI);
            });
            return widths;
          });
          await p.waitForTimeout(1400);
          const before=await sizes();
          if(process.env.SKY_FOLLOW){
            await p.evaluate(()=>{
              const globe=scene.getObjectByName('planet-axis-jupiter');
              const center=eye.parent.worldToLocal(globe.getWorldPosition(scene.position.clone()));
              const v=center.sub(scene.position.clone().copy(device.position)).normalize();
              const q=scene.quaternion.clone().setFromUnitVectors(scene.position.clone().set(0,0,-1),v);
              device.quaternion.set(...q.toArray());
            });
            await p.waitForTimeout(500);
            await say('What am I looking at?');
            await context('Jupiter was in your line of sight');
            await say('Take me there');
            await context('Focusing on Jupiter from orbit.');
            await p.waitForFunction(()=>panels().Jupiter && panels()['Fly home']);
            assert.deepEqual(guideErrors,[]);
            console.log('Immersive Jupiter focus from Europa passed');
            await browser.close();
            process.exit(0);
          }
          await say('Show me this step');
          await p.waitForTimeout(1600);
          const natural=await sizes();
          console.log('Apparent widths',before,natural);
          if(process.env.XR_CAPTURE)await p.screenshot({path:process.env.XR_CAPTURE});
          for(const angle of natural.jupiter)assert.ok(Math.abs(angle-12.23)<.04);
          for(const id of ['io','ganymede','callisto'])assert.ok(natural[id].every(angle=>angle<1));
          await say('Which moon is casting that shadow on Jupiter?');
          await context('Answer in place. When you asked, ');
          await say('Show me the local tide');
          await p.waitForFunction(()=>scene.getObjectByName('Local tide')?.material.map.version>1);
          await say('Which way is Jupiter pulling here?');
          await context('Answer in place. On Europa you’re');
          if(process.env.TIDE_CAPTURE)await p.screenshot({path:process.env.TIDE_CAPTURE});
          await say('Hide the local tide');
          await p.waitForFunction(()=>!scene.getObjectByName('Local tide'));
          await say('Show our shadow on Jupiter');
          await context('Paused at an illustrated alignment');
          await p.waitForTimeout(500);
          await say('Which moon is casting that shadow on Jupiter?');
          await context('Europa was casting a shadow near the center');
          await press('More controls');
          await p.evaluate(() => { messages.length = 0; });
          await press('Restore the previous sky');
          await p.waitForFunction(() => messages.some(m => m.includes('Offer “Show our shadow on Jupiter”')));
          await say('Enlarge Jupiter');
          await p.waitForTimeout(1500);
          const restored=await sizes();
          assert.ok(Math.abs(restored.jupiter[0]-before.jupiter[0])<.1);
          const position = () => p.evaluate(() => {
            const terrain = scene.getObjectByName('surface-tiles-europa');
            const head = eye.cameras[0].position.clone().lerp(eye.cameras[1].position, .5);
            return terrain.worldToLocal(eye.parent.localToWorld(head)).toArray();
          });
          const original = await position();
          const checkSite = async expected=>{
            await p.waitForTimeout(750);
            const point=await position();
            const cosine=-point[0]/Math.hypot(...point);
            console.log('Tide arc',expected,cosine);
            assert.ok(Math.abs(cosine-expected)<.015);
            await say('Back to my spot');
            await p.waitForTimeout(800);
            assert.ok((await position()).every((v,i)=>Math.abs(v-original[i])<.00001));
          };
          const beforeTide=await p.evaluate(()=>messages.length);
          await say('Take me where the tide pulls sideways on the far side');
          await p.waitForFunction(()=>scene.getObjectByName('Local tide')?.material.map.version>1);
          // Opening the diagram also sends a scene update after the arrival.
          await p.waitForFunction(n=>messages.slice(n).some(m=>m.includes('At the far diamond.')),beforeTide);
          await checkSite(-1/Math.sqrt(3));
          await select('Local tide',[(216+127/Math.sqrt(3)-256)*.45/512,127*Math.sqrt(2/3)*.45/512,0]);
          await checkSite(1/Math.sqrt(3));
          await say('Take me to the far side');
          await context('On the far side. Jupiter is beneath us');
          await p.waitForTimeout(700);
          await say('Which way is Jupiter pulling here?');
          await context('Jupiter pulls the center more strongly than this far side');
          const far = await position();
          assert.ok(far[0] / Math.hypot(...far) > .999);
          await say('Back to my spot');
          await p.waitForTimeout(800);
          const returned = await position();
          console.log('Europa tide trip',original,far,returned);
          assert.ok(returned.every((v,i)=>Math.abs(v-original[i])<.00001));
          await say('Hide the local tide');
          await p.waitForFunction(()=>!scene.getObjectByName('Local tide'));
          if(process.env.XR_MAPS) await checkFlightMaps(p, releaseSky);
          await checkIcePlayback(p,say,context,press);
          assert.deepEqual(guideErrors,[]);
        }
        console.log('Outer Worlds shared chapter and room entry passed',target);
        await browser.close();
        process.exit(0);
      }
      if(room){
        if(!process.env.OUTER_LINK){
          await press('Guided journeys');
          await select('Outer Worlds');
          await context('[Outer Worlds preview]');
          await press('Close window');
          await p.waitForFunction(()=>!scene.getObjectByName('Titan surface') && panels()['Guided journeys']);
          await say('Start the Outer Worlds journey');
        }
        await context('[Outer Worlds preview]');
        await p.waitForFunction(()=>!!scene.getObjectByName('Titan surface'));
        await p.evaluate(()=>window.firstShore=scene.getObjectByName('Titan surface'));
        await say('Enter Kraken Mare');
        await context('Only the visitor can enter');
        assert.equal(await p.evaluate(()=>!!panels()['Back to my room']),false);
        await press('Enter Kraken Mare');
        await context('Go to space active');
        assert.ok(await p.evaluate(()=>scene.getObjectByName('Titan surface')===firstShore));
      }else {await press('Guided journeys'); await select('Outer Worlds');}
      const arrived=async (index,mesh)=>{
        await context('[Outer Worlds '+index+' of 5]');
        if(mesh)await p.waitForFunction(m=>!!scene.getObjectByName(m),mesh);
        console.log('Stop',index,mesh);
      };
      await arrived(1,'Titan surface');
      await press('Journey notes');
      if(process.env.XR_CAPTURE)await p.screenshot({path:process.env.XR_CAPTURE});
      await say('Pause journey');
      await context('Journey paused');
      await say('Resume journey');
      await arrived(1,'Titan surface');
      if(process.env.TITAN_JOURNEY){
        await say('Show me this step');
        await context('spreading rings');
        await press('Journey notes');
        await press('Land beside Dragonfly');
        await context('Follow a grain into Dragonfly');
        await say('Show me this step');
        await context('gold grains');
        await p.waitForFunction(()=>!!scene.getObjectByName('DrACO sample route'));
        await say('Show me this step');
        await context('scouting loop');
        await say('Show me this step');
        await context('solid line');
        const readFlight=()=>p.evaluate(()=>({
          eyes:eye.cameras.map(c=>c.matrixWorld.toArray()),
          t:scene.getObjectByName('Dragonfly LV').material.uniforms.scoutTime.value,
        }));
        const first=await readFlight();
        await say('Show me this step');
        await context('pause at the top');
        await p.waitForFunction(()=>scene.getObjectByName('Dragonfly flight path') &&
          scene.getObjectByName('Dragonfly LV').material.uniforms.scoutTime.value>=14,undefined,{timeout:26000});
        await context('6.2 meters');
        await p.waitForTimeout(550);
        assert.deepEqual(await readFlight(),{...first,t:14});
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/xr-scout-top.jpg'});
        await say('Show me this step');
        await context('two meters across');
        await context('shrinking');
        await context('Back on the same tracks');
        assert.deepEqual(await readFlight(),{...first,t:0});
        assert.deepEqual(guideErrors,[]);
        await say('Next stop');
        await arrived(2,'Saturn from Encke');
        await say('Next stop');
        await arrived(3,'resonance-plane-io');
        await browser.close();
        process.exit(0);
      }
      await p.evaluate(()=>{
        const draw=scene.onBeforeRender;
        window.crossing=[];
        const previous=scene.getObjectByName('Titan surface');
        scene.onBeforeRender=function(...args){
          draw.apply(this,args);
          const ice=scene.getObjectByName('A ring ice');
          if(!ice || !previous.parent)return;
          const coast=previous.children[0].material.uniforms;
          crossing.push([coast.aperture.value.w, coast.seconds.value, ice.material.uniforms.elapsed.value]);
        };
      });
      await say('Next stop');
      if(process.env.XR_CAPTURE){
        await p.waitForFunction(()=>crossing.some(row=>row[0]>2.06));
        await p.screenshot({path:process.env.XR_CAPTURE.replace('.jpg','-crossing.jpg')});
      }
      await arrived(2,'Saturn from Encke');
      const windowFrames=await p.evaluate(()=>crossing.filter(row=>row[0]>2&&row[0]<3));
      console.log('Shared frames',windowFrames.length,windowFrames[0],windowFrames.at(-1));
      assert.ok(windowFrames.length>5 && windowFrames[0][1]<windowFrames.at(-1)[1] && windowFrames[0][2]<windowFrames.at(-1)[2]);
      assert.equal(await p.evaluate(()=>!!scene.getObjectByName('Titan surface')),false);
      await press('Back to Saturn');
      await p.waitForFunction(()=>!scene.getObjectByName('Encke Gap'));
      if(process.env.JUPITER_ARRIVAL)await p.evaluate(()=>{
        const gl=scene.__r3f.root.getState().gl;
        const init=gl.initTexture.bind(gl);
        window.warmed=[];
        gl.initTexture=t=>{
          init(t);
          if(t.image?.width>=1024)warmed.push({frame:draws,map:t,gpu:gl.properties.get(t).__webglTexture});
        };
      });
      await say('Resume journey');
      await arrived(2,'Saturn from Encke');
      await say('Show me this step');
      await context('Ride alongside Pan');
      await p.waitForFunction(()=>scene.getObjectByName('Inner wake')?.material.uniforms.pull.value===1);
      await say('Show me this step');
      await context('ripples disappear');
      await p.waitForFunction(()=>scene.getObjectByName('Inner wake')?.material.uniforms.pull.value===0);
      await press('Journey notes');
      await press('Bring back the wakes');
      await p.waitForFunction(()=>scene.getObjectByName('Inner wake')?.material.uniforms.pull.value===1);
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/outer-pan-'+room+'.jpg',quality:94});
      if(room)await say('Show me Cassini’s photograph of Pan');
      else await press('See Cassini’s photograph of Pan');
      await context('One Cassini exposure');
      await p.waitForFunction(()=>scene.getObjectByName('Cassini PIA07528')?.material.map.image.width===1003);
      await press('Find Pan in the photograph');
      await context('That bright speck');
      await p.waitForFunction(()=>scene.getObjectByName('Cassini PIA07528')?.material.map.repeat.x<.4);
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/pan-close-xr-'+room+'.jpg',quality:94});
      await press('Back to Pan’s wakes');
      await context('Ride alongside Pan');
      await say('Next stop');
      await arrived(3,'resonance-plane-io');
      if(process.env.JUPITER_ARRIVAL){
        await p.waitForFunction(()=>jupiterClouds());
        const report=await p.evaluate(()=>{
          const gl=scene.__r3f.root.getState().gl;
          const globe=scene.getObjectByName('planet-axis-jupiter').children.find(m=>m.userData.destination?.id==='jupiter');
          const map=gl.properties.get(globe.material).uniforms.opalClouds.value;
          return {frames:warmed.map(t=>t.frame),reused:warmed.some(t=>t.map===map && t.gpu && t.gpu===gl.properties.get(map).__webglTexture)};
        });
        console.log('Stereo arrival',report);
        assert.ok(report.reused);
        assert.equal(report.frames.length,6);
        assert.equal(new Set(report.frames).size,6);
      }
      await say('Next stop');
      await arrived(4,'Tide portrait io');
      await say('Next stop');
      await arrived(5,'surface-tiles-europa');
      await say('End journey');
      await p.waitForFunction(()=>!panels()['Journey notes']);
      assert.ok(await p.evaluate(()=>initial===xr.getSession() && call===guide));
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.XR_RING_ICE) {
      await p.waitForFunction(() => window.guide);
      await p.evaluate(() => guide.clientTools.navigate_to_planet({name:'Saturn'}));
      await p.waitForTimeout(2400);
      const press = async label => {
        await p.evaluate(() => device.quaternion.set(-Math.sin(.25),0,0,Math.cos(.25)));
        await p.waitForTimeout(400);
        await p.evaluate(() => device.quaternion.set(0,0,0,1));
        await p.waitForFunction(name => !!panels()[name], label);
        await select(label);
      };
      if(process.env.BREAKUP){
        const study=async tabletop=>{
          await say('Show me a moon breaking apart');
          await p.waitForFunction(()=>!!scene.getObjectByName('Ice moon fragments'));
          await context('[Ice moon experiment]');
          await p.waitForTimeout(600);
          const read=()=>p.evaluate(()=>{
            const m=scene.getObjectByName('Ice moon fragments');
            const xs=m.geometry.attributes.center.array.filter((_,i)=>i%3===0);
            return Math.max(...xs)-Math.min(...xs);
          });
          assert.ok(await read()<800);
          await say('Follow two pieces');
          await p.waitForFunction(()=>!!scene.getObjectByName('Inner fragment'));
          await say('Show me the end');
          await context('Paused at 180');
          await p.waitForTimeout(600);
          const extended=await read();
          assert.ok(extended>6500);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/disrupt-'+tabletop+'.jpg',quality:95});
          await say('Show both orbits');
          await context('Both orbits at the same scale');
          await p.waitForFunction(()=>!!scene.getObjectByName('Wide ice moon fragments'));
          await p.waitForTimeout(420);
          assert.ok(await p.evaluate(()=>{
            const near=scene.getObjectByName('Ice moon fragments');
            const wide=scene.getObjectByName('Wide ice moon fragments');
            const xs=wide.geometry.attributes.center.array.filter((_,i)=>i%3===0);
            return Math.max(...xs)-Math.min(...xs)<800 && near.parent.scale.x===wide.parent.scale.x;
          }));
          assert.equal(await read(),extended);
          await say('How far apart are they?');
          await context('close orbit 7281 m, wide orbit 624 m');
          await say('Show me when they are a kilometer apart');
          await context('close orbit 1000 m');
          await p.waitForFunction(()=>scene.getObjectByName('Close fragment distance')?.userData.metres===1000);
          await say('Show me the end');
          await p.waitForFunction(()=>scene.getObjectByName('Wide fragment distance')?.userData.metres===624 &&
            scene.getObjectByName('Close fragment distance')?.userData.metres===7281);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/both-orbits-'+tabletop+'.jpg',quality:95});
          await press('Return to one orbit');
          await p.waitForFunction(()=>!scene.getObjectByName('Wide ice moon fragments'));
          await press('Show both orbits');
          await p.waitForFunction(()=>!!scene.getObjectByName('Wide ice moon fragments'));
          const pickIce = async name => {
            await p.evaluate(id=>{
              const a=scene.getObjectByName(id).geometry.attributes.center.array;
              let i=0;
              for(let j=3;j<a.length;j+=3)if(a[j]>a[i])i=j;
              aimAt(id,0,false,.22,[a[i],a[i+1],a[i+2]]);
            },name);
            await p.waitForTimeout(300);
            await p.evaluate(()=>trigger(1));
            await p.waitForTimeout(150);
            await p.evaluate(()=>trigger(0));
            await p.waitForFunction(()=>!scene.getObjectByName('Wide ice moon fragments'));
          };
          await pickIce('Ice moon fragments');
          assert.equal(await read(),extended);
          await say('Show both orbits');
          await p.waitForFunction(()=>!!scene.getObjectByName('Wide ice moon fragments'));
          await p.waitForTimeout(400);
          await pickIce('Wide ice moon fragments');
          await context('Wide orbit, 215,000');
          await p.waitForTimeout(400);
          assert.ok(await read()<800);
          await press('Move closer to Saturn');
          await p.waitForTimeout(500);
          assert.equal(await read(),extended);
          await press('Restart experiment');
          await p.waitForTimeout(650);
          assert.ok(await read()<800);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/intact-'+tabletop+'.jpg',quality:95});
          await press(tabletop?'Back to Saturn':'Back to ring ice');
          await p.waitForFunction(()=>!scene.getObjectByName('Ice moon fragments'));
          console.log('Same three-hour comparison in stereo',tabletop,extended);
        };
        if(room){
          await study(true);
          await press('Go to space');
          await context('Go to space active');
        }
        await press('Visit the ring ice');
        await context('Each piece of ice');
        await study(false);
        await press('Back to Saturn');
        assert.deepEqual(guideErrors,[]);
        await browser.close();
        process.exit(0);
      }
      const checkPan=async inRoom=>{
        await p.waitForFunction(()=>!!scene.getObjectByName('Pan'));
        await context('The amber inner ice');
        await press('Trace ice near Pan');
        await context('horseshoe turn');
        await p.waitForFunction(()=>scene.getObjectByName('Horseshoe path')?.material.uniforms.clock.value>2);
        await say('Pause');
        await context('Ice paused');
        const grain=()=>p.evaluate(()=>scene.getObjectByName('Horseshoe grain').position.toArray());
        const heldGrain=await grain();
        await p.waitForTimeout(450);
        assert.deepEqual(await grain(),heldGrain);
        assert.equal(await p.evaluate(()=>scene.getObjectByName('Inner wake').material.uniforms.tracing.value),1);
        await p.screenshot({path:'/tmp/paths-'+(inRoom?'table':'space')+'.png'});
        await press('Back to Pan’s wakes');
        await p.waitForFunction(()=>!scene.getObjectByName('Horseshoe path'));
        await say('Resume');
        await p.waitForTimeout(800);
        await p.screenshot({path:'/tmp/pan-'+(inRoom?'table':'space')+'.jpg',quality:95});
        const hand=!!process.env.PAN_HAND;
        if(hand){
          await p.evaluate(()=>{device.primaryInputMode='hand';device.hands.right.poseId='point';});
          await p.waitForTimeout(600);
        }
        await p.waitForFunction(hand=>{
          aimAt('Pan',0,hand);
          return scene.getObjectByName('Pan').material.uniforms.focus.value===1;
        },hand);
        for (const v of [1,0]) {
          await p.waitForTimeout(240);
          await p.evaluate(([hand,v])=>hand?device.hands.right.updatePinchValue(v):trigger(v),[hand,v]);
        }
        await p.waitForFunction(()=>scene.getObjectByName('Inner wake').material.uniforms.pull.value===0);
        if(hand)await p.evaluate(()=>{device.primaryInputMode='controller'});
        await say('Turn on Pan’s gravity');
        await p.waitForFunction(()=>scene.getObjectByName('Outer wake').material.uniforms.pull.value===1);
        await say('Pause');
        await p.waitForTimeout(300);
        const read=()=>p.evaluate(()=>scene.getObjectByName('Inner wake').material.uniforms.elapsed.value);
        const held=await read();
        await p.waitForTimeout(400);
        assert.equal(await read(),held);
        await say('Show me Daphnis');
        await context('Daphnis is about 8 km');
        await press('Find Daphnis');
        await p.waitForFunction(()=>scene.getObjectByName('Cassini PIA21056')?.material.map.repeat.x < .4);
        await press('Rippling shadows');
        await context('long thin shadow');
        await say('Zoom in');
        await p.waitForFunction(()=>scene.getObjectByName('Cassini PIA11654')?.material.map.repeat.x < .4);
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/ring287/shadows-xr-'+inRoom+'.png'});
        await press('Explore Daphnis’s waves in 3D');
        await context('Sun 1.5°');
        const sunlight=high=>p.waitForFunction(high=>{
          const slope=scene.getObjectByName('Daphnis')?.material.uniforms.slope.value;
          return high?slope>.32:slope>0&&slope<.027;
        },high);
        await sunlight(false);
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/ring288/low-xr-'+inRoom+'.png'});
        await say('Raise the Sun');
        await context('Sun 18°');
        await sunlight(true);
        await press('Lower the Sun');
        await sunlight(false);
        await press('Back to the photograph');
        await p.waitForFunction(()=>!scene.getObjectByName('Daphnis')&&scene.getObjectByName('Cassini PIA11654')?.material.map.repeat.x < .4);
        await press('Back to Pan’s wakes');
        assert.equal(await read(),held);
        await say('Resume');
        await p.waitForTimeout(400);
        assert.ok(await read()>held);
        await press(inRoom?'Back to Saturn':'Back to ring ice');
        await p.waitForFunction(()=>!scene.getObjectByName('Pan'));
        console.log('Pan toggle, voice, pause and back passed',{inRoom,hand});
      };
      if(room && process.env.XR_PAN){
        await say('Show me Pan');
        await checkPan(true);
        assert.equal(await p.evaluate(()=>!!scene.getObjectByName('Saturn from Encke')),false);
      }
      if (room) {
        await say('show me the ring ice');
        await context('Go to space');
        assert.equal(await p.evaluate(()=>!!scene.getObjectByName('Encke Gap')),false);
        await press('Go to space');
        await context('Go to space active');
      }
      await press('Visit the ring ice');
      await context('Each piece of ice');
      await p.waitForFunction(() => {
        const globe = scene.getObjectByName('Saturn from Encke');
        if (!globe || eye.cameras.length !== 2) return false;
        if (!window.saturnCloudCheck) {
          window.saturnCloudCheck = { ready: false };
          const after = globe.onAfterRender;
          globe.onAfterRender = function (renderer, ...args) {
            after.call(this, renderer, ...args);
            const u = renderer.properties.get(this.material).uniforms;
            if (u?.loaded.value && u.bands.value?.image.width > 0) {
              window.saturnCloudCheck.ready = true;
              this.onAfterRender = after;
            }
          };
        }
        return window.saturnCloudCheck.ready;
      });
      if(process.env.XR_PAN){
        await say('Show me Pan’s wakes');
        await checkPan(false);
      }
      // Both textures change on descent. Exercising only the visible
      // icon misses the hint canvas that stalls the Quest render loop.
      const checkControlPair = async label => {
        const pair = await p.evaluate(name => ['Control icon', 'Control hint'].map(kind => {
          const canvas = scene.getObjectsByProperty('name', kind)
            .map(m => m.material.map)
            .find(map => (kind === 'Control icon' ? map.name : map.image._label) === name)?.image;
          return canvas?.getContext('2d').getContextAttributes().willReadFrequently;
        }), label);
        assert.deepEqual(pair, [true, true], label);
      };
      await checkControlPair('Descend to ring plane');
      await press('Descend to ring plane');
      await p.waitForFunction(()=>scene.getObjectByName('A ring ice').parent.position.y===0);
      await checkControlPair('Rise above the rings');
      await say('pause');
      const elapsed = () => p.evaluate(()=>scene.getObjectByName('A ring ice').material.uniforms.elapsed.value);
      await p.waitForTimeout(400);
      const t = await elapsed();
      await p.waitForTimeout(500);
      assert.equal(await elapsed(),t);
      await say('Pause at contact');
      await p.waitForFunction(()=>scene.getObjectByName('Colliding ice 0').material.uniforms.elapsed.value===0);
      const contact = await p.evaluate(()=>{
        const {body,neighbor}=scene.getObjectByName('Colliding ice 0').material.uniforms;
        const a=body.value,b=neighbor.value;
        return [a.x+a.w,b.x-b.w,a.y-b.y,a.z-b.z];
      });
      assert.ok(Math.abs(contact[0]-contact[1])<1e-6 && !contact[2] && !contact[3]);
      if(process.env.XR_CAPTURE) await p.screenshot({path:process.env.XR_CAPTURE});
      await say('Compare the bounces');
      await p.waitForFunction(()=>scene.getObjectByName('Elastic rebound')?.visible);
      if(process.env.BOUNCE_CAPTURE) await p.screenshot({path:process.env.BOUNCE_CAPTURE});
      await say('Two seconds before impact');
      await p.waitForFunction(()=>scene.getObjectByName('Colliding ice 0').material.uniforms.elapsed.value===-2);
      await say('Two seconds after impact');
      await p.waitForFunction(()=>scene.getObjectByName('Colliding ice 0').material.uniforms.elapsed.value===2);
      await p.waitForFunction(()=>scene.getObjectByName('Elastic rebound').visible);
      assert.equal(await elapsed(),t);
      const [a,b,c,d] = await p.evaluate(()=>scene.getObjectByName('Rebound distances').material.uniforms.spans.value.toArray());
      assert.ok(Math.abs((b-a)/(d-c)-.45)<1e-6);
      await press('Hide elastic bounce');
      await p.waitForFunction(()=>!scene.getObjectByName('Elastic rebound')?.visible);
      await press('Resume');
      await p.waitForTimeout(450);
      assert.ok(await elapsed()>t);
      await press('Replay ice collision');
      await p.waitForFunction(()=>scene.getObjectByName('Colliding ice 0').material.uniforms.elapsed.value < -2);
      await p.waitForFunction(()=>scene.getObjectByName('Colliding ice 0').material.uniforms.elapsed.value > .5);
      console.log('Ice impact, hold and replay passed',contact);
      await press('Back to Saturn');
      await p.waitForFunction(()=>!scene.getObjectByName('Encke Gap'));
      await say('show me the ring ice');
      await context('Each piece of ice');
      if (room) await p.evaluate(()=>device.position.x+=1.5);
      else await say('back to Saturn');
      await p.waitForFunction(()=>!scene.getObjectByName('Encke Gap'));
      assert.deepEqual(guideErrors,[]);
      console.log('Stereo ring ice, descent, pause, resume, return, voice re-entry and exit passed', {room});
      await browser.close();
      process.exit(0);
    }
    if (process.env.XR_SPACE) {
      assert.ok(room);
      await p.waitForFunction(() => window.guide);
      await p.evaluate(() => {
        window.originalCall = guide;
        window.originalSession = xr.getSession();
        guide.clientTools.navigate_to_moon({name:'Titan'});
      });
      await context('Illustrated visible haze');
      await p.waitForTimeout(2400);
      const coast = () => p.evaluate(() => guide.clientTools.explore_scene({scene:'kraken'}));
      const refused = await coast();
      assert.equal(await p.evaluate(() => !!scene.getObjectByName('Titan surface')), false);
      const press = async label => {
        await p.evaluate(() => device.quaternion.set(-Math.sin(.25),0,0,Math.cos(.25)));
        await p.waitForTimeout(400);
        await p.evaluate(() => device.quaternion.set(0,0,0,1));
        await p.waitForFunction(name => !!panels()[name], label);
        await select(label);
      };
      await press('Go to space');
      await p.waitForFunction(() => panels()['Back to my room']);
      await context('[Go to space active]');
      assert.ok(await p.evaluate(() => !messages.at(-1).includes('No passthrough')));
      const result = await coast();
      assert.match(result, /Opening a stationary Titan view/);
      assert.match(refused, /Go to space/);
      const atSea = async () => {
        await context('rocky bank of Kraken Mare');
        await p.waitForFunction(() => eye.cameras.length === 2 &&
          scene.getObjectByName('Titan surface')?.children[1].material.uniforms.mare.value);
      };
      await atSea();
      if (process.env.XR_SOUND) {
        // Meter the nearest breaking wave separately from the diffuse wind.
        await p.evaluate(() => {
          window.pans = [];
          window.breakers = [];
          const stereo = AudioContext.prototype.createStereoPanner;
          AudioContext.prototype.createStereoPanner = function() {
            const pan = stereo.call(this);
            pans.push(pan);
            return pan;
          };
          const spatial = AudioContext.prototype.createPanner;
          AudioContext.prototype.createPanner = function() {
            const pan = spatial.call(this);
            if (!breakers.length) {
              const split = this.createChannelSplitter(2);
              pan.connect(split);
              window.ears = [0,1].map(i=>{
                const analyser = this.createAnalyser();
                analyser.fftSize = 8192;
                split.connect(analyser,i);
                return analyser;
              });
            }
            breakers.push(pan);
            return pan;
          };
        });
        await press('Enable illustrated Titan sounds');
        await p.waitForFunction(() => breakers.length===3 && breakers.every(p =>
          p.context.state==='running' && p.panningModel==='HRTF') && breakers[0].positionY.value < -1);
        const turnHead = async (yaw,pitch=0) => {
          await p.evaluate(([a,b]) => {
            const c=Math.cos(a/2),s=Math.sin(a/2),d=Math.cos(b/2),t=Math.sin(b/2);
            device.quaternion.set(c*t,s*d,-s*t,c*d);
          },[yaw,pitch]);
          await p.waitForTimeout(750);
          return p.evaluate(()=>({
            points:breakers.map(p=>[p.positionX.value,p.positionY.value,p.positionZ.value]),
            rms:ears.map(analyser=>{
              const v=new Float32Array(analyser.fftSize);
              analyser.getFloatTimeDomainData(v);
              return Math.sqrt(v.reduce((sum,x)=>sum+x*x,0)/v.length);
            }),
          }));
        };
        const front=await turnHead(0);
        console.log('Shoreline relative to head',front);
        const [x,y,z]=front.points[0];
        const bearing=Math.atan2(-x,-z);
        const left=await turnHead(bearing-Math.PI/2),right=await turnHead(bearing+Math.PI/2);
        const behind=await turnHead(bearing+Math.PI),down=await turnHead(bearing,-Math.PI/2);
        console.log('Breaker ears',left.rms,right.rms,'behind',behind.points[0],'down',down.points[0]);
        assert.ok(left.rms[0]>left.rms[1]*1.1 && right.rms[1]>right.rms[0]*1.1);
        assert.ok(behind.points[0][2]>0 && Math.abs(down.points[0][2]-y)<.2);
        for(const pose of [left,right,behind,down])
          assert.ok(Math.abs(Math.hypot(...pose.points[0])-Math.hypot(x,y,z))<.25);
        await turnHead(0);
        if(process.env.XR_RAIN){
          await say('Make it rain');
          await context('Methane shower selected');
          await p.waitForFunction(()=>scene.getObjectByName('Methane shower')?.visible && pans.length===5 &&
            scene.getObjectByName('Methane shower').material.uniforms.rain.value===1);
          await p.screenshot({path:'/tmp/rain-xr.jpg',quality:95});
          await say('Pause');
          await p.waitForTimeout(450);
          const elapsed=()=>p.evaluate(()=>scene.getObjectByName('Methane shower').material.uniforms.seconds.value);
          const held=await elapsed();
          await p.waitForTimeout(600);
          assert.equal(await elapsed(),held);
          await say('What are those curtains?');
          await context('wind tilts sheets');
          await say('Does it rain on Titan?');
          await context('Cassini saw evidence');
          await say('Stop the rain');
          await p.waitForFunction(()=>!scene.getObjectByName('Methane shower').visible);
          await say('Resume');
          await p.waitForTimeout(400);
          assert.ok(await elapsed()>held);
          await press('Make it rain');
          await p.waitForFunction(()=>scene.getObjectByName('Methane shower').visible);
          console.log('Two eyes, three breakers, ripple, wind and rain, shower start, pause, stop, resume and restart passed');
        }
        await say('Are these sounds real?');
        await context('artistic interpretation');
        await say('Mute Titan sounds');
        await p.waitForFunction(()=>pans[2].context.state === 'closed');
      }
      await say('Fly over the waves');
      await context('Flying at Kraken Mare');
      await press('Back to my room');
      await context('Illustrated visible haze');
      await p.waitForFunction(() => !scene.getObjectByName('Titan surface'));
      await press('Go to space');
      await context('[Go to space active]');
      await say('Take me to Kraken Mare');
      await atSea();
      await p.waitForTimeout(900);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/space-kraken.jpg'});
      await say('Land on Titan');
      await context('Stationary surface view');
      await press('Kraken Mare');
      await atSea();
      await p.evaluate(() => { device.position.x += .85; });
      await p.waitForFunction(() => !scene.getObjectByName('Titan surface') && !panels()['Back to my room']);
      await say('Take me to Kraken Mare');
      await context('Go to space');
      assert.ok(!await p.evaluate(() => !!scene.getObjectByName('Titan surface')));
      for (const command of ['Land beside Dragonfly', 'Fly over Io', 'Visit the surface of Ganymede',
        'Fly over Callisto', 'Land on Europa']) {
        const before = await p.evaluate(() => messages.length);
        await say(command);
        await p.waitForFunction(n => messages.length > n && messages.at(-1).includes('Select the star icon')
          && !!panels()['Go to space'], before);
      }
      await press('Go to space');
      await context('[Go to space active]');
      await say('Land on Europa');
      await context('[VR · Europa] Hovering');
      await p.waitForFunction(() => scene.getObjectByName('surface-tiles-europa'));
      await press('Back to my room');
      await p.waitForFunction(() => !scene.getObjectByName('surface-tiles-europa'));
      assert.ok(await p.evaluate(() => !window.finished && guide === originalCall &&
        xr.getSession() === originalSession && xr.isPresenting));
      assert.deepEqual(guideErrors, []);
      console.log('Same room session and Stella call reached Kraken by tool and transcript, flew, returned and stepped clear');
      await browser.close();
      process.exit(0);
    }
    if (process.env.DRAGNS) {
      await p.waitForFunction(()=>window.guide);
      await p.clock.setFixedTime(new Date('2026-12-21T12:00Z'));
      await p.route('**/api/astronomy-news', r=>r.fulfill({json:[{
        title:'NASA’s Dragonfly Gears Up to Probe Titan, Element by Element', published:'2026-12-18',
        link:'https://science.nasa.gov/directorates/smd/nasas-dragonfly-gears-up-to-probe-titan-element-by-element/',
        excerpt:'Engineers on Earth installed DraGNS on Dragonfly.',
      }]}));
      await say('Any Dragonfly news?');
      await context('show me the detectors');
      await say('Show me the detectors');
      await p.waitForFunction(()=>!!scene.getObjectByName('DraGNS signals')?.instanceColor);
      await context('Gold traces represent gamma rays');
      await say('Back to the story');
      await p.waitForFunction(()=>!scene.getObjectByName('DraGNS signals') &&
        messages.filter(m=>m.includes('show me the detectors')).length >= 2);
      assert.ok(await p.evaluate(()=>xr.isPresenting && eye.cameras.length === 2));
      assert.deepEqual(guideErrors,[]);
      console.log(room?'AR':'VR','DraGNS report round trip passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.NEWS_TOOL) {
      await p.waitForFunction(() => window.guide);
      await checkNewsTool(p, true);
      await say('Read the second one');
      await context('https://science.nasa.gov/test-3');
      assert.equal(await p.locator('dialog[open]').count(), 0);
      assert.ok(await p.evaluate(() => xr.isPresenting && eye.cameras.length === 2));
      assert.deepEqual(guideErrors, []);
      console.log(room ? 'AR' : 'VR', 'Spoken selection kept the stereo scene active');
      await browser.close();
      process.exit(0);
    }
    if (process.env.RADAR_VISIT) {
      await p.waitForFunction(()=>window.guide);
      await p.evaluate(()=>{window.initial=xr.getSession();window.call=guide;});
      await say('What is the strangest place in the solar system?');
      await context('My pick is Titan');
      await say('How do we know?');
      await context('Cassini sent radar');
      await say('Yes');
      await context('PIA17655');
      await say('Find Kraken Mare');
      await context('gold ring marks Kraken Mare');
      await p.waitForTimeout(650);
      const shot=async label=>{
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/radar-'+label+'-'+(room?'ar':'vr')+'.png'});
      };
      await shot('before');
      await p.evaluate(()=>{messages.length=0});
      await say('Take me there');
      await context(room?'circular window':'Hovering at Kraken Mare');
      await p.waitForTimeout(1700);
      await shot('visit');
      assert.ok(await p.evaluate(()=>initial===xr.getSession() && call===guide));
      await say(room?'Close the window':'Back to the map');
      await context('gold ring marks Kraken Mare');
      await p.waitForTimeout(650);
      await shot('after');
      assert.deepEqual(guideErrors,[]);
      if (room) {
        await select('Window to Kraken Mare');
        await p.waitForFunction(()=>!!panels()['Enter Kraken Mare']);
        await select('Enter Kraken Mare');
        await context('rocky bank of Kraken Mare');
        await p.waitForTimeout(1600);
        await shot('enter');
        await p.evaluate(()=>{messages.length=0});
        await say('Back to the map');
        await context('gold ring marks Kraken Mare');
      }
      await say('Find Ligeia Mare');
      await context('gold ring marks Ligeia Mare');
      await p.waitForTimeout(500);
      assert.ok(await p.evaluate(()=>!panels()['Window to Kraken Mare'] && !panels()['Hover over Kraken Mare']));
      assert.ok(await p.evaluate(()=>initial===xr.getSession() && call===guide));
      assert.deepEqual(guideErrors,[]);
      console.log(room?'AR':'VR','Returned to Kraken Mare marker within the same session');
      await browser.close();
      process.exit(0);
    }
    if (process.env.MOONFALL) {
      await p.waitForFunction(()=>window.guide);
      await p.evaluate(()=>{window.initial=xr.getSession();window.call=guide;});
      await p.clock.setFixedTime(new Date('2026-12-26T12:00Z'));
      await p.route('**/api/astronomy-news',r=>r.fulfill({json:[{
        title:'MoonFall lunar drones',published:'2026-12-23',
        link:'https://www.nasa.gov/missions/moonfall/nasas-moonfall-lunar-drones-taking-shape-at-jpl/',
        excerpt:'Three drones would explore the lunar south pole.',
      }]}));
      try {
        await say('Any news about MoonFall?');
        await context('72 hours');
        await say('Why three days?');
        await context('fixed solar arrays');
        await say('Show me Shackleton crater');
        await p.waitForFunction(()=>!!scene.getObjectByName('Lunar polar shadows'));
        await say('Show me 72 hours of sunlight');
        await p.waitForFunction(()=>scene.getObjectByName('Three days of sunlight')?.visible);
        await context('Three Earth days later');
        if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+(room?'/room':'/space')+'.png'});
        await say('Back to the story');
        await context('72 hours');
        await p.waitForFunction(()=>!scene.getObjectByName('Lunar polar shadows'));
        assert.ok(await p.evaluate(()=>initial===xr.getSession()&&call===guide));
        assert.deepEqual(guideErrors,[]);
        console.log('MoonFall, polar arc and report return',room);
      }catch(e){console.log(await p.evaluate(()=>messages.slice(-3)),guideErrors);throw e}
      await browser.close();process.exit(0);
    }
    if (process.env.STRANGE) {
      await p.waitForFunction(() => window.guide);
      await say('What is the strangest place in our solar system?');
      await context(room ? 'Want to see Cassini’s radar map?' : 'Want to visit an imagined shoreline');
      await say('Another one?');
      await context(room ? 'Want to see the hot spots Juno measured?' : 'Want to look across an imagined volcanic plain');
      await say('How do we know?');
      await context('Juno saw bright rings');
      assert.match(await p.evaluate(()=>guide.clientTools.go_back({})),/already handled/);
      assert.ok(!await p.evaluate(()=>!!scene.getObjectByName('JIRAM 4.8 μm')));
      await say('Show me the evidence');
      await context('266 hot spots mapped');
      await p.waitForFunction(() => scene.getObjectByName('JIRAM 4.8 μm'));
      await p.waitForTimeout(2700);
      if(process.env.SHOTS) await p.screenshot({path:'/tmp/strange-'+(room?'ar':'vr')+'.png'});
      await say('What heats Io?');
      await context('changing tides bend');
      await say('How do we know?');
      await context('Juno’s radio signal');
      assert.ok(await p.evaluate(()=>!!scene.getObjectByName('JIRAM 4.8 μm')));
      await say('Can you show me how?');
      await context('The dashed outline marks a sphere');
      await p.waitForFunction(() => scene.getObjectByName('Io equal-volume reference') && !scene.getObjectByName('JIRAM 4.8 μm'));
      await p.waitForTimeout(3000);
      if(process.env.SHOTS) await p.screenshot({path:'/tmp/strange-flex-'+(room?'ar':'vr')+'.png'});
      await say('How did Juno measure that?');
      await context('measure how much Io flexes');
      await say('Show me where');
      await context('266 hot spots mapped');
      await p.waitForFunction(() => scene.getObjectByName('JIRAM 4.8 μm'));
      assert.deepEqual(guideErrors,[]);
      console.log(room?'AR':'VR','Offered a reachable visit and opened Juno observations only on request');
      await browser.close();
      process.exit(0);
    }
    if (process.env.UNSEEN) {
      await p.waitForFunction(() => window.guide);
      await say('Show me how Jupiter stretches Io');
      await context('The dashed outline marks a sphere');
      await p.waitForFunction(() => scene.getObjectByName('Io equal-volume reference') && !scene.getObjectByName('JIRAM 4.8 μm'));
      await p.waitForTimeout(3500);
      await say('Compare the tides');
      await context('[Tidal comparison]');
      await p.waitForFunction(() => scene.getObjectByName('Tide portrait europa')?.material.map);
      await p.waitForTimeout(3500);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/before-fresh-'+room+'.png'});
      await say('Stella, take us somewhere we’ve never been to before');
      assert.match(await p.evaluate(()=>guide.clientTools.explore_scene({scene:'discover'})), /already handled/);
      await context('266 hot spots mapped');
      await p.waitForFunction(() => scene.getObjectByName('JIRAM 4.8 μm') && !scene.getObjectByName('Tide comparison'));
      await p.waitForTimeout(4100);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/after-fresh-'+room+'.png'});
      assert.deepEqual(guideErrors, []);
      console.log(room ? 'Room' : 'VR', 'Skipped the visited Io flexing view, confirmed Juno');
      for (const [request, name] of [
        ['Show me Europa’s tides', 'Europa'],
        ['Show me another scene', 'Ganymede'],
      ]) {
        await say(request);
        await p.waitForFunction(name => !!scene.getObjectByName(name+' equal-volume reference'),name);
        await context('The dashed outline');
        await p.waitForTimeout(3700);
        assert.ok(await p.evaluate(name => xr.isPresenting && eye.cameras.length === 2 &&
          !!scene.getObjectByName(name+' equal-volume reference') && !scene.getObjectByName('JIRAM 4.8 μm'),name));
        if (process.env.SHOTS) await p.screenshot({path:'/tmp/discover-'+name+'-'+room+'.png'});
      }
      await say('Any suggestions?');
      await context('compare all three moons');
      assert.ok(await p.evaluate(()=>!!scene.getObjectByName('Ganymede equal-volume reference')));
      await say('Yes');
      await context('[Tidal comparison]');
      await p.waitForFunction(()=>['io','europa','ganymede'].every(id=>scene.getObjectByName('Tide portrait '+id)?.material.map));
      await p.waitForTimeout(3500);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/discover-lineup-'+room+'.png'});
      assert.deepEqual(guideErrors, []);
      console.log(room ? 'Room' : 'VR', 'Followed Europa’s tides to Ganymede and accepted the comparison');
      await browser.close();
      process.exit(0);
    }
    if (process.env.DIRECT_TIDE) {
      await p.waitForFunction(() => window.guide);
      const label = title => p.waitForFunction(title => {
        const visible = Object.keys(panels()).filter(name => name.includes('’s tide on '));
        return visible.length === 1 && visible[0] === title;
      }, title);
      await say('Show me Europa’s tide on Io');
      await p.waitForFunction(() => scene.getObjectByName('europa tidal field')?.material.uniforms.companion.value);
      await label('Europa’s tide on Io');
      const checkArcs = ratio => p.waitForFunction(expected => {
        const limits = scene.getObjectByName('Tide map')?.children[0]?.material.uniforms.gradientLimits.value;
        return limits && Math.abs(Math.acos(limits[1])/Math.acos(limits[0])-expected)<.001;
      }, ratio);
      await checkArcs(1.86);
      await say('What do those mint arcs mean?');
      await context('The ratio stays fixed');
      await say('Show the strongest tide');
      await p.waitForFunction(() => messages.some(m => m.includes('Held at strongest modeled tide between Io and Europa')));
      await p.waitForFunction(() => scene.getObjectByName('europa tidal field').material.uniforms.strength.value > .99999);
      await say('Which way is stronger?');
      await context('1.86 times as strong');
      await label('Europa’s tide on Io');
      await say('Show me the reverse');
      await p.waitForFunction(() => scene.getObjectByName('io tidal field')?.material.uniforms.strength.value > .99999);
      await label('Io’s tide on Europa');
      await checkArcs(1/1.86);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/tide-map-'+(room?'room':'vr')+'.png'});
      await say('Show the weakest tide');
      await p.waitForFunction(() => messages.some(m => m.includes('Held at weakest modeled tide between Io and Europa')));
      await p.waitForFunction(() => scene.getObjectByName('io tidal field').material.uniforms.strength.value < .012);
      await say('How much does it change?');
      await context('84 times as strong');
      await say('Swap the moons');
      await label('Europa’s tide on Io');
      await p.waitForFunction(() => scene.getObjectByName('europa tidal field')?.material.uniforms.strength.value < .012);
      assert.deepEqual(guideErrors, []);
      console.log(room ? 'AR' : 'VR', 'Direct tides, held reversal and range passed');
      await browser.close();
      process.exit(0);
    }
    if(process.env.MELAS) {
      const summit=!!process.env.OLYMPUS;
      const name=summit?'Olympus Mons':'Melas Chasma';
      const flight=summit?'Olympus flight':'Melas flight';
      await p.waitForFunction(()=>window.guide);
      if (room) {
        await say('Go to Mars');
        await p.evaluate(()=>guide.clientTools.navigate_to_planet({name:'Mars'}));
        await p.waitForTimeout(1500);
        await select('Nearby scenes');
        await select(summit?name:'Valles Marineris');
      } else await say(summit?'Show me Olympus Mons':'Fly through Valles Marineris');
      await p.waitForTimeout(1400);
      console.log(await p.evaluate(()=>[messages.at(-1)?.slice(0,480),Object.keys(panels())]));
      await context(summit?'Olympus Mons summit calderas':'Melas Chasma in Valles Marineris');
      await p.evaluate(({name,flight})=>{window.mapName=name;window.marsFlight=flight},{name,flight});
      const shot = async tag => p.screenshot({path:(summit?'/tmp/olympus-':'/tmp/melas-')+(room?'ar':'vr')+'-'+tag+'.jpg',quality:94});
      await p.waitForFunction(()=>scene.getObjectByName(mapName)?.parent.scale.z>4.99);
      await shot('model');
      if(!room){
        await say('Show controls');
        await select(summit?'Enter caldera':'Enter canyon');
        await p.waitForFunction(()=>scene.getObjectByName(marsFlight));
        await p.waitForTimeout(600);
        await shot('scarp');
        await say('Back to the map');
        await p.waitForFunction(()=>scene.getObjectByName('Elevation comparison'));
        await say('Clear points');
        await p.waitForFunction(()=>!scene.getObjectByName('Elevation comparison') && scene.getObjectByName(mapName)?.parent.scale.z>4.999);
      }
      for(const index of summit?[48,144]:[56,120]){
        const point=await p.evaluate(index=>{
          const mesh=scene.getObjectByName(mapName);
          return mesh.position.clone().fromBufferAttribute(mesh.geometry.attributes.position,(mapName==='Olympus Mons'?96:104)*256+index).toArray();
        },index);
        await select(name,point);
        await p.waitForTimeout(420);
        console.log(await p.evaluate(()=>[messages.at(-1)?.slice(0,460),Object.keys(panels())]));
      }
      await context(summit?'selected points differ by about 2.46 km':'selected points differ by about 5.63 km');
      const comparison = () => p.evaluate(()=>{
        const bar = scene.getObjectByName('Elevation comparison');
        const points = bar.geometry.attributes.position;
        return (points.getZ(2)-points.getZ(3)) * 463.0576672 / .006;
      });
      assert.ok(Math.abs(await comparison()-(summit?2460:5630))<.01);
      await shot('raised');
      if(room) { await say('Show controls'); await p.waitForTimeout(500); await select('True scale'); } else await say('True scale');
      await p.waitForFunction(()=>scene.getObjectByName(mapName)?.parent.scale.z<1.01);
      await context('Height at map scale');
      await context(summit?'2.46 km':'5.63 km');
      assert.ok(Math.abs(await comparison()-(summit?2460:5630))<.01);
      await shot('scale');
      if(!room){
        await say('Fly this route');
        await p.waitForFunction(()=>scene.getObjectByName(marsFlight));
        await context('Hovering on the selected route.');
        await p.waitForTimeout(1000);
        await shot('start');
        // Read the four source samples beneath each rendered position independently.
        await p.evaluate(()=>{
          const mesh=scene.getObjectByName(marsFlight);
          const f=mesh.userData.flight;
          window.crossing={frames:0,last:-1,min:Infinity};
          mesh.onAfterRender=()=>{
            if(crossing.last===f.distance)return;
            const row=463.0576672;
            const x=Math.floor(f.eye.x/(row*Math.cos((mapName==='Olympus Mons'?18.375:10.75)*Math.PI/180)));
            const z=Math.floor(f.eye.z/row);
            const at=(128+z)*768+128+x;
            for(const offset of [0,1,768,769])
              crossing.min=Math.min(crossing.min,f.eye.y-f.grid.getInt16(2*(at+offset)));
            crossing.frames++;
            crossing.last=f.distance;
          };
        });
        await say('Start flying');
        await context('Flying toward the second pin.');
        await p.waitForTimeout(3500);
        await say('Hover');
        await p.waitForTimeout(500);
        await shot('hold');
        const distance=()=>p.evaluate(()=>scene.getObjectByName(marsFlight).userData.flight.distance);
        const held=await distance();
        assert.ok(held>0);
        await p.evaluate(()=>device.quaternion.set(-Math.sin(.18),0,0,Math.cos(.18)));
        await p.waitForTimeout(500);
        assert.equal(await distance(),held);
        await say('Start flying');
        for(const km of [8,12,16,22]){
          await p.waitForFunction(d=>scene.getObjectByName(marsFlight).userData.flight.distance>=d,km*1000);
          await shot('km'+km);
        }
        await p.waitForFunction(()=>scene.getObjectByName(marsFlight).userData.flight.arrived,undefined,{timeout:45000});
        await context('Hovering over the second pin.');
        await shot('end');
        const samples=await p.evaluate(()=>window.crossing);
        console.log('Rendered crossing',samples);
        assert.ok(samples.frames>100 && samples.min>450 && Math.abs(samples.last-(summit?42190:29120))<10);
        await p.evaluate(()=>device.quaternion.set(0,1,0,0));
        await p.waitForTimeout(500);
        await shot('lookback');
        await p.evaluate(()=>device.quaternion.set(0,0,0,1));
        await say('Back to the map');
        await p.waitForFunction(()=>scene.getObjectByName('Elevation comparison'));
      }
      if(room){
        await say('Fly this route');
        await context('The map stays in the room');
        assert.equal(await p.evaluate(()=>!!scene.getObjectByName(marsFlight)),false);
      }
      if(!process.env.MELAS_TRIP){
        await say('Clear points');
        await p.waitForFunction(()=>!scene.getObjectByName('Elevation comparison'));
      }
      await say('Show credits');
      await p.waitForFunction(()=>scene.getObjectByName('Photo attribution')?.visible);
      await say('Back');
      await p.waitForFunction(()=>!scene.getObjectByName(mapName));
      assert.deepEqual(guideErrors,[]);
      await p.evaluate(()=>xr.getSession().end());
      await p.getByRole('heading',{name:'Space Explorer'}).waitFor();
      const link=p.getByRole('link',{name:'Fly this route · Mars'});
      if (process.env.MELAS_TRIP) {
        assert.equal(await link.getAttribute('href'),summit?'/planets/mars?scene=orbit&terrain=1&olympus=24624-24720':'/planets/mars?scene=orbit&terrain=1&melas=26680-26744');
        await link.click();
        await p.waitForURL('**/planets/mars?*');
        await p.waitForFunction(()=>window.marsView);
        const read=()=>p.evaluate(()=>window.marsView);
        await p.waitForTimeout(600);
        const first=await read();
        const target=summit?[225.75+144.5/128,-19.125+96.5/128]:[284+120.5/128,10+104.5/128];
        await p.waitForFunction(t=>marsView.every((v,i)=>Math.abs(v-t[i])<.00001),target,{timeout:45000});
        const end=await read();
        console.log(name,'browser route',first,end);
        await p.screenshot({path:summit?'/tmp/olympus-landing.jpg':'/tmp/melas-landing.jpg',quality:92});
        assert.ok(summit ? first[0]>=225.75+48.5/128 && first[0]<target[0] : first[0]<284.85 && first[0]>284.43);
        assert.ok(end.every((v,i)=>Math.abs(v-target[i])<.00001));
        await p.waitForTimeout(350);
        assert.ok(Math.abs((await read())[0]-end[0])<.00001);
      } else assert.equal(await link.count(),0);
      assert.deepEqual(guideErrors,[]);
      console.log(name,'relief passed',room?'AR':'VR');
      await browser.close();
      process.exit(0);
    }
    if (lesson) {
      await p.waitForFunction(()=>window.guide);
      if(lesson==='sweep'){
        await p.waitForFunction(()=>scene.getObjectByName('Moon trail'));
        await p.waitForTimeout(2400);
        const read=()=>p.evaluate(()=>['io','europa','ganymede'].map(id=>{
          const arc=scene.getObjectByName(id+' equal-time arc');
          const path=arc.geometry.attributes.position;
          const middle=arc.position.clone().fromBufferAttribute(path,(path.count/2-1)/2);
          return {moon:arc.parent.children.find(c=>c.isGroup).position.toArray(),past:middle.toArray()};
        }));
        const before=await read();
        await p.evaluate(point=>aimAt('io equal-time arc',0,false,.22,point),before[0].past);
        await p.waitForFunction(()=>['io','europa','ganymede'].every(id=>
          Math.abs(scene.getObjectByName(id+' equal-time arc').material.uniforms.preview.value-.5)<.01));
        await select('io equal-time arc',before[0].past);
        await p.waitForTimeout(350);
        const after=await read();
        for(const [i,m] of after.entries())
          assert.ok(Math.hypot(...m.moon.map((x,j)=>x-before[i].past[j]))<.01);
        await say('Go back half a trail');
        await p.waitForTimeout(400);
        const spoken=await read();
        for(const [i,m] of spoken.entries())
          assert.ok(Math.hypot(...m.moon.map((x,j)=>x-after[i].past[j]))<.01);
        assert.ok(await p.evaluate(()=>messages.some(m=>m.includes('Moved all three moons back by one sixteenth'))));
        assert.deepEqual(guideErrors,[]);
        console.log(room?'AR':'VR','Revisited Io’s trail on all three moons with controller and Stella');
        await browser.close();
        process.exit(0);
      }
      if (process.env.SUGGEST && lesson==='titan') {
        await say('What should we see next?');
        await context(room?'miniature Dragonfly':'real Cassini radar image');
        assert.match(await p.evaluate(()=>guide.clientTools.go_back({})),/already handled/);
        await say('No thanks');
        await context('We can stay here');
        await say('Any suggestions?');
        await say('Yes please');
        await context(room?'Dragonfly miniature ready':'PIA17655');
        assert.match(await p.evaluate(()=>guide.clientTools.explore_scene({scene:'discover'})),/already handled/);
        assert.deepEqual(guideErrors,[]);
        console.log('Headset recommendation opened after acceptance',room);
        await browser.close();
        process.exit(0);
      }
      if (lesson === 'craft') {
        await context('Rotor assemblies highlighted');
        await say('What do those do?');
        await context('That makes eight');
        await say('Highlight the dish');
        await context('High-gain antenna highlighted');
        const name = room ? 'Room rotorcraft' : 'Dragonfly LV';
        // Aim the controller at the visible rail and hub, then raise it above
        // the folded dish. These are mesh-local metres on both versions.
        const skid = [.85,.08,.4];
        await select(name, skid);
        await context('Landing skids highlighted');
        await say('What do those do?');
        await context('Landing skids. The two long runners');
        await p.waitForFunction(()=>!!scene.getObjectByName('Titan grains')?.instanceColor);
        await p.screenshot({path:'/tmp/draco-'+(room?'room':'space')+'.jpg',quality:95});
        await say('What are those glowing grains?');
        await context('DraMS mass spectrometer');
        await say('Show me the detectors');
        await context('Gold traces represent gamma rays');
        await p.waitForFunction(()=>!!scene.getObjectByName('DraGNS signals')?.instanceColor && !scene.getObjectByName('Titan grains'));
        await p.screenshot({path:'/tmp/dragns-'+(room?'room':'space')+'.jpg',quality:95});
        await say('Show me the drill');
        await p.waitForFunction(()=>!!scene.getObjectByName('Titan grains') && !scene.getObjectByName('DraGNS signals'));
        await select(name, skid);
        await p.waitForFunction(()=>!scene.getObjectByName('Titan grains'));
        await context('Offer “show me the rotors”');
        await select(name, [1.32,1,.5]);
        await context('Rotor assemblies highlighted');
        await select(name, room ? [0,1.32,-.35,1.95] : [0,1.35,0,1.8]);
        await context('High-gain antenna highlighted');
        await select(name, [0,.56,0]);
        await context('Offer “show me the rotors”');
        await say(room ? 'Back to Titan' : 'Back to my spot');
        await context(room ? 'Titan' : 'Hovering over the dunes');
        assert.deepEqual(guideErrors, []);
        await browser.close();
        process.exit(0);
      }
      if (lesson === 'titan') {
        await context('Hovering at Kraken Mare');
        await say('How high are we?');
        await context('about 3.8 m above');
        await say('How fast are we going?');
        await context('ground speed was zero');
        await say('Start flying');
        await context('Flying at Kraken Mare');
        assert.deepEqual(guideErrors,[]);
        await browser.close();
        process.exit(0);
      }
      await context(lesson === 'lineup' ? 'Tidal comparison' : '4:2:1 illustration');
      await say('How many laps so far?');
      await context('Io 2, Europa 1, Ganymede 0.');
      if (lesson === 'site') {
        await say('Why is that spot so bright?');
        await context('Answer in place. Loki Patera averaged 46.5 GW/μm');
        await say('Is it erupting now?');
        await context('earlier flybys');
      } else if (lesson === 'lineup') {
        await checkPortraitGuide(p, say, context, room?'room':'vr');
        await say('Follow that one');
        await p.waitForFunction(()=>panels()['Back to comparison'] && !!scene.getObjectByName('target-ganymede'));
        await p.waitForTimeout(2400);
        await select('Back to comparison');
        await p.waitForFunction(()=>scene.getObjectByName('Tide clock europa')?.material.uniforms.completed.value===1);
        await say('Show the heat map here');
        await context('Amber lights on Io');
        await p.waitForFunction(()=>scene.getObjectByName('Tide portrait io')?.getObjectByName('JIRAM 4.8 μm'));
        await say('What are those lights?');
        await context('A stretch does not predict');
        await select('Juno infrared hot spots');
        await p.waitForFunction(()=>!scene.getObjectByName('Tide portrait io')?.getObjectByName('JIRAM 4.8 μm'));
        await p.waitForFunction(()=>scene.getObjectByName('Tide clock europa')?.material.uniforms.completed.value === 1);
      } else {
        await say('Why does this alignment matter?');
        await context('2,700 times as strong as Ganymede');
        await say('How far apart are they?');
        await context('399,000 km');
      }
      if (lesson === 'lineup') {
        const beforeLap = await p.evaluate(()=>messages.length);
        await say('Show me one lap of stretching');
        console.log('Lap command',await p.evaluate(n=>messages.slice(n).map(text=>text.slice(0,320)),beforeLap));
        await p.waitForFunction(n=>messages.slice(n).some(text=>text.includes('Each track brightens')),beforeLap);
        // This fixture opens the circular comparison. Counts advance
        // while all three guides stay steady at an intermediate level.
        const read = () => p.evaluate(()=>['io','europa','ganymede'].map(id=>{
          const u=scene.getObjectByName('Tide clock '+id).material.uniforms;
          return [u.angle.value,u.highlight.value];
        }));
        await p.waitForTimeout(650);
        const first=await read();
        await p.waitForTimeout(650);
        const next=await read();
        assert.ok(first.every(([angle,light],i)=>light>.1 && light<.7 && Math.abs(light-next[i][1])<.0001 && Math.abs(angle-next[i][0])>.03));
        console.log('Circular comparison held light as the three moons moved',next);
      }
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/xr-lesson-'+lesson+'.jpg',quality:96});
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.LUNAR_GALLERY) {
      await p.waitForFunction(()=>window.guide);
      await say('Go to the Moon');
      await p.evaluate(()=>guide.clientTools.navigate_to_moon({name:'Moon'}));
      await p.waitForTimeout(1500);
      await select('Nearby scenes');
      await p.waitForFunction(()=>!!panels()['Earthset']);
      if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+(room?'/room.png':'/stereo.png')});
      await select('Earthset');
      await p.waitForFunction(()=>!!scene.getObjectByName('Orion window'));
      await select('Earthrise');
      await select('Back to photo');
      await p.waitForFunction(()=>!!panels()['Crescent Earth']);
      await select('Back to model');
      await p.waitForFunction(()=>!!panels()['Nearby scenes']);
      await select('Nearby scenes');
      await say('Preview Earthset');
      await context('Earthset');
      await say('Open Earthset');
      await p.waitForFunction(()=>!!scene.getObjectByName('Orion window'));
      await say('Back to the Moon');
      await p.waitForFunction(()=>!!panels()['Nearby scenes'] && !scene.getObjectByName('Orion window'));
      assert.deepEqual(guideErrors,[]);
      console.log(room?'AR':'VR','Lunar gallery, replay, photo and return passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.APOLLO) {
      await p.waitForFunction(()=>window.guide);
      await say('Show me the Apollo 11 photo');
      await p.waitForFunction(()=>!!panels()['Find Neil Armstrong']);
      await say('Find Neil Armstrong');
      await p.waitForFunction(()=>!!panels()['Full image']);
      await context('Centered on the visor');
      await say('Close the photo');
      await p.waitForFunction(()=>!scene.getObjectByName('Telescope photograph'));
      assert.deepEqual(guideErrors,[]);
      console.log('Apollo 11 voice entry, reflection and return passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.SELFIE || process.env.ODYSSEY || process.env.EARTHSET || process.env.HAUMEA) {
      const checkPlate = process.env.SELFIE ? (await import('./check-selfie.mjs')).checkSelfie : process.env.EARTHSET ? (await import('./check-earthset.mjs')).checkEarthset : process.env.HAUMEA ? (await import('./check-haumea.mjs')).checkHaumea : (await import('./check-odyssey.mjs')).checkOdyssey;
      await p.waitForFunction(()=>window.guide);
      await checkPlate(p, say, true);
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.ROVER) {
      const mode = room ? 'AR' : 'VR';
      const live = process.env.ROVER === 'live';
      const title = live ? 'Mars Rovers Close Out' : 'Curiosity’s view across Valle Grande';
      if (live) await say('Any news about Mars?');
      else {
        await say('Open the NASA archive');
        await context('NASA archive');
        for (let i=0;i<12;i++) {
          if (await p.evaluate(text=>messages.at(-1).includes(text),title)) break;
          await say('Next story');
        }
      }
      await context(title);
      const singing=!!process.env.SINGING;
      await say(singing?'Show me Singing Canyon':'Show me the panorama');
      const snap=async label=>{
        await p.waitForFunction(name=>scene.getObjectByName(name)?.material.map.isCanvasTexture,singing?'Perseverance panorama':'Curiosity panorama');
        await p.waitForTimeout(300);
        const path='/tmp/rover-'+mode+'-'+label+'.jpg';
        await p.screenshot({path,quality:96});
        const data=await p.evaluate(()=>{
          const mesh=scene.getObjectByName('Perseverance panorama')??scene.getObjectByName('Curiosity panorama');
          const {image}=mesh.material.map;
          const pixels=image.getContext('2d').getImageData(0,0,image.width,image.height).data;
          // Dark rock shadows are real. Missing coverage forms long black
          // strips along the edges, while tile seams have partial alpha.
          let gaps=0,run=0,edge=0,hash=0;
          for(let i=0;i<pixels.length;i+=4){
            if(pixels[i+3]!==255)gaps++;
            if((i/4)%image.width===0)run=0;
            if(i<image.width*4 || i>=pixels.length-image.width*4){
              run=pixels[i]<5 && pixels[i+1]<5 && pixels[i+2]<5 ? run+1 : 0;
              edge=Math.max(edge,run);
            }
            if(i%64===0)hash=(Math.imul(hash,31)+pixels[i])|0;
          }
          const extent=eye.cameras.map(cam=>[-1,1].map(x=>mesh.localToWorld(mesh.position.clone().set(x*1.6*Math.sin(1.1),0,1.6*(1-Math.cos(1.1)))).project(cam).x));
          return {gaps,edge,hash,extent};
        });
        console.log(mode,label,data);
        assert.ok(data.extent.every(([a,b])=>a<-.95 && b>.95));
        assert.ok(!data.gaps && data.edge<80);
        return data.hash;
      };
      if(singing){
        await context('the crest above Singing Canyon');
        const first=await snap('singing');
        await say('Can I hear the wind on Mars?');
        await context('Playing filtered wind.');
        await say('Play the original');
        await context('Playing original audio with rover noise.');
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/rover-'+mode+'-listening.png'});
        await say('Filter out the rover');
        await context('Playing filtered wind.');
        await say('Stop the recording');
        await context('Audio off. Offer');
        await say('Find the wheel tracks');
        await context('curving wheel tracks. Zoomed in.');
        const tracks=await snap('tracks');
        await say('Show me the layers');
        await context('layered hillside at Singing Canyon. Zoomed in.');
        assert.equal(new Set([first,tracks,await snap('bands')]).size,3);
        await say('Back to the story');
        await context(title);
        await p.waitForFunction(()=>!scene.getObjectByName('Perseverance panorama'));
        assert.deepEqual(guideErrors,[]);
        await browser.close();
        process.exit(0);
      }
      await context('View centered on the layered slopes');
      const start=await snap('start');
      await say('Show me the layers');
      await context('slopes of Mishe Mokwa. Zoomed in.');
      const layers=await snap('layers');
      await say('Show me the valley');
      await context('View centered on Valle Grande');
      const valley=await snap('valley');
      await say('Find Cordillera');
      await context('View centered on the right side toward Cordillera');
      const far=await snap('far');
      assert.equal(new Set([start,layers,valley,far]).size,4);
      await say('Recenter');
      await context('slopes of Mishe Mokwa. Wide view.');
      assert.equal(await snap('home'),start);
      await p.evaluate(()=>aimAt('Curiosity panorama'));
      await p.waitForTimeout(200);
      await p.evaluate(()=>trigger(1));
      await p.waitForTimeout(180);
      for(let i=0;i<8;i++){
        await p.evaluate(()=>device.controllers.right.position.x-=.06);
        await p.waitForTimeout(75);
      }
      await p.evaluate(()=>trigger(0));
      await p.waitForTimeout(400);
      const dragged=await snap('drag');
      assert.notEqual(dragged,start);
      await p.evaluate(()=>aimAt('Curiosity panorama'));
      await p.waitForTimeout(200);
      await p.evaluate(()=>trigger(1));
      await p.waitForTimeout(150);
      await p.evaluate(()=>trigger(0));
      await context('Zoomed in.');
      assert.notEqual(await snap('tap'),dragged);
      await say('Back to the story');
      await context(title);
      await p.waitForFunction(()=>!scene.getObjectByName('Curiosity panorama'));
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.GLINT_STORY) {
      await p.waitForFunction(()=>window.guide);
      await say('Open the Cassini story');
      await context('Cassini caught sunlight bouncing');
      await say('Show me the reflection');
      await context('Titan · Near infrared');
      await say('Find the glint');
      await context('saturated Cassini');
      await say('Why is it so bright?');
      await context('Kraken Mare acted like a mirror');
      await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph')?.material.map);
      await say('Fly over Kraken Mare');
      if (room) await context('Select the star icon');
      else {
        await context('back to the map');
        await p.waitForFunction(()=>scene.getObjectByName('Titan surface')?.visible);
        await say('Take me back to the image');
        await context('saturated Cassini');
      }
      await say('Back to the story');
      await context('Cassini caught sunlight bouncing');
      assert.deepEqual(guideErrors,[]);
      console.log(room?'AR':'VR','Cassini archive → infrared → glint → story passed');
      await browser.close(); process.exit(0);
    }
    if (process.env.DISR) {
      try {
        const capture=async name=>{
          await p.waitForTimeout(550);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/disr-'+name+(room?'-room':'-vr')+'.png'});
        };
        await context('from 17 to 8 km');
        await capture('high');
        if(room)await say('Go lower');
        else await select('Telescope photograph',[0,0,0]);
        await context('from 7 km down to 500 m');
        await capture('low');
        if(room)await say('Show me the touchdown photo');
        else await select('Telescope photograph',[-.074,-.065,0]);
        await context('Huygens photographed Titan');
        await say('Compare the pebbles');
        await p.waitForFunction(()=>!!scene.getObjectByName('Huygens size comparison'));
        await capture('pebbles');
        await say('Back to the photo');
        await p.waitForFunction(()=>!scene.getObjectByName('Huygens size comparison'));
        await say('Go back');
        await context('from 7 km down to 500 m');
        await say('Go back');
        await context('from 17 to 8 km');
        assert.deepEqual(guideErrors,[]);
        console.log(room?'Room':'VR','Huygens link, descent, landing and size comparison passed');
      } catch(error) {
        console.log(await p.evaluate(()=>[Object.keys(panels()),messages.slice(-3).map(m=>m.slice(0,320))]),guideErrors);
        throw error;
      }
      await browser.close();process.exit(0);
    }
    if (process.env.IO_CONTACT) {
      try {
        await context('[Io transit]');
        if (room) {
          await say('Show controls');
          const label = 'Replay and pause at full transit';
          await p.waitForFunction(() => panels()['More controls'] || panels()['Replay and pause at full transit']);
          if (await p.evaluate(name => !panels()[name], label)) await select('More controls');
          await select(label);
        } else {
          await say('Pause at full transit');
          await context('Replaying from the start');
        }
        await p.waitForFunction(()=>messages.some(m=>m.includes('Paused. Io is fully projected')));
        const at = () => p.evaluate(()=>scene.getObjectByName('target-io').getWorldPosition(scene.position.clone()).toArray());
        const alignment = await p.evaluate(() => {
          const cone = scene.getObjectByName('Europa sightline');
          const tip = cone.localToWorld(scene.position.clone().set(0,.5,0));
          const disks = {};
          scene.traverseVisible(m => {
            const id=m.userData.destination?.id;
            if (m.geometry?.type !== 'SphereGeometry' || !['io','jupiter'].includes(id)) return;
            const ray=m.getWorldPosition(tip.clone()).sub(tip);
            disks[id]={ray, radius:Math.asin(m.geometry.parameters.radius * m.getWorldScale(tip.clone()).x / ray.length())};
          });
          const {io,jupiter}=disks;
          return {gap:io.ray.angleTo(jupiter.ray)+io.radius-jupiter.radius, near:io.ray.length()<jupiter.ray.length()};
        });
        console.log('Io limb from the Europa marker',alignment);
        assert.ok(alignment.near && alignment.gap<0);
        const stopped = await at();
        await p.waitForTimeout(800);
        assert.deepEqual(await at(),stopped);
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/io-held-'+(room?'room':'vr')+'.png'});
        await checkTransitSite(p,{room,say,select,context,at,stopped,alignment});
        assert.deepEqual(guideErrors,[]);
        console.log(room?'Room':'VR','Io link, full transit and resume passed');
      } catch(error) {
        console.log(await p.evaluate(()=>[Object.keys(panels()),messages.slice(-4).map(m=>m.slice(0,320))]),guideErrors);
        throw error;
      }
      await browser.close();process.exit(0);
    }
    if (process.env.PLUME_STORY) {
      await p.waitForFunction(()=>window.guide);
      const heard = text=>p.waitForFunction(text=>messages.some(m=>m.includes(text)),text);
      try {
        await say('Open the Enceladus story');
        await heard('Cassini catches a plume');
        await say('When was this taken?');
        await heard('NASA released it on March');
        await say('Show me the photo');
        await heard('Cassini PIA14599');
        await say('Next photo');
        await heard('Cassini PIA11688');
        await say('Back to the model');
        await heard('Across the limb.');
        await say('Compare the grains');
        await p.waitForFunction(()=>!!scene.getObjectByName('145 m/s ice grain'));
        await say('Back to the story');
        await p.waitForFunction(()=>!scene.getObjectByName('Enceladus exhibit'));
        await p.waitForFunction(()=>messages.at(-1)?.includes('Cassini catches a plume') || messages.filter(m=>m.includes('Cassini catches a plume')).length>=2);
        assert.deepEqual(guideErrors,[]);
        console.log(room?'Room':'VR','Enceladus story, observations, grains and return passed');
      } catch(e) { console.log(await p.evaluate(()=>[Object.keys(panels()),messages.slice(-5).map(m=>m.slice(0,300))]),guideErrors);throw e; }
      await browser.close();process.exit(0);
    }
    if (process.env.GAIA) {
      await p.waitForFunction(()=>window.guide);
      try {
        if(process.env.GAIA==='live'){
          await say('Any news about Gaia?');
          await p.waitForFunction(()=>messages.some(m=>m.includes('show me the star dance')));
        }
        await say('Show me the star dance');
        await p.waitForFunction(()=>scene.getObjectByName('Gaia stars')?.material.uniforms.year.value>.25);
        await say('Go to 2016');
        await p.waitForFunction(()=>scene.getObjectByName('Gaia trails')?.material.uniforms.year.value===2);
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/gaia-'+(room?'room':'vr')+'.jpg',quality:97});
        await select('Follow one star');
        await p.waitForFunction(()=>scene.getObjectByName('Gaia stars').material.uniforms.zoom.value>.95);
        if (await p.evaluate(()=>!panels()['Parallax only'])) await select('More controls');
        await select('Parallax only');
        await p.waitForFunction(()=>scene.getObjectByName('Gaia stars').material.uniforms.motion.value.x<.01);
        await say('Show proper motion');
        await p.waitForFunction(()=>scene.getObjectByName('Gaia stars').material.uniforms.motion.value.y<.01);
        await say(process.env.GAIA==='live'?'Back to the story':'Go back');
        await p.waitForFunction(()=>!scene.getObjectByName('Gaia stars'));
        assert.deepEqual(guideErrors,[]);
        console.log(room?'Room':'VR','Gaia, focus, parallax, drift and return passed');
      } catch(error) {
        console.log(await p.evaluate(()=>[Object.keys(panels()),messages.slice(-3).map(m=>m.slice(0,200))]),guideErrors);
        throw error;
      }
      await browser.close();process.exit(0);
    }
    if (process.env.SUNSETS) {
      await p.waitForFunction(()=>window.guide);
      const sky=()=>p.evaluate(()=>scene.getObjectByName('Sunset panorama')?.material.uniforms.sun.value);
      const update=text=>p.waitForFunction(t=>messages.some(line=>line.includes(t)),text);
      try {
        if (process.env.SUNSETS==='live') {
          await say('Any news about sunsets?');
          await update('A Year of California Sunsets');
        }
        await say('Show me a year of sunsets');
        await p.waitForFunction(()=>!!scene.getObjectByName('Sunset panorama'));
        await say('Show me June');
        await update('29.3° north');
        await p.waitForTimeout(500);
        assert.ok(await sky()>.33);
        await say('Why does it move?');
        await update('57 degrees apart');
        await say('Compare June and December');
        await update('57.3 degrees');
        await p.waitForFunction(()=>scene.getObjectByName('Sunset panorama')?.material.uniforms.comparing.value);
        if (process.env.SUNSET_CAPTURE) {
          await p.waitForTimeout(550);
          await p.screenshot({path:process.env.SUNSET_CAPTURE});
        }
        await say('Show me December');
        await update('28.0° south');
        await p.waitForTimeout(500);
        assert.ok(await sky()<-.32);
        await say(process.env.SUNSETS==='live'?'Back to the story':'Go back');
        await p.waitForFunction(()=>!scene.getObjectByName('Sunset panorama'));
        assert.deepEqual(guideErrors,[]);
        await say('Show me the northern sunsets');
        await p.waitForFunction(()=>!!scene.getObjectByName('Sunset panorama'));
        await say('Show me June');
        await update('55.1° north');
        await say('Compare June and December');
        await update('105.5 degrees');
        await p.waitForFunction(()=>scene.getObjectByName('Sunset panorama')?.material.uniforms.comparing.value);
        await say('Go back');
        await p.waitForFunction(()=>!scene.getObjectByName('Sunset panorama'));
        assert.deepEqual(guideErrors,[]);
        console.log(room?'Room':'VR','sunset bearings, explanation and return passed');
      } catch(error) {
        console.log(await p.evaluate(()=>messages.slice(-3)),guideErrors);
        throw error;
      }
      await browser.close();process.exit(0);
    }
    if (process.env.JUNO_STORY) {
      await p.waitForFunction(()=>window.guide);
      await say('Open the Juno story');
      await context('How Juno looked inside Io');
      await say('How did Juno measure that?');
      await context('radio signals from Juno and Galileo');
      assert.equal(await p.evaluate(()=>!!scene.getObjectByName('Io mantle')),false);
      await say('Show me inside Io');
      await p.waitForFunction(()=>scene.getObjectByName('Io mantle') && scene.getObjectByName('Tide map')?.visible);
      await say('Turn off resonant tugs');
      await p.waitForFunction(()=>messages.some(s=>s.includes('Resonant tugs off')));
      await say('Back to the story');
      await context('How Juno looked inside Io');
      assert.deepEqual(guideErrors,[]);
      console.log(room?'AR':'VR','Juno archive, evidence and Io cutaway passed');
      await browser.close();process.exit(0);
    }
    if (process.env.DRAGON_STORY) {
      await p.waitForFunction(()=>window.guide);
      await say('Open the Dragonfly story');
      await context('Dragonfly’s landing region');
      await say('Show me the landing map');
      await context('Dragonfly · Landing region');
      await say('Zoom in');
      await context('gold ring points into');
      await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph')?.material.map);
      await say('Land there');
      if (room) await context('Select the star icon');
      else {
        await context('back to the map');
        await p.waitForFunction(()=>scene.getObjectByName('Titan surface')?.visible);
        await say('Take me back to the map');
        await context('Dragonfly · Landing region');
      }
      await say('Back to the story');
      await context('Dragonfly’s landing region');
      assert.deepEqual(guideErrors,[]);
      console.log(room?'AR':'VR','Dragonfly story round trip');
      await browser.close(); process.exit(0);
    }
    if (process.env.BENNU) {
      const mode = room ? 'AR' : 'VR';
      const archived = process.env.BENNU === 'archive';
      const title = archived ? 'chemistry of life in Bennu' : 'Bennu Sample';
      if (archived) {
        await say('Open the NASA archive');
        await context('NASA archive');
        for (let i=0;i<12;i++) {
          if (await p.evaluate(text=>messages.at(-1).includes(text),title)) break;
          await say('Next story');
        }
      } else await say('Any news about Bennu?');
      await context(title);
      const detail = Promise.withResolvers();
      await p.route('**/bennu-ola.bin', async route => {
        await detail.promise;
        await route.continue();
      });
      await say('Show me Bennu');
      await context('Bennu in low resolution');
      await p.waitForFunction(() => scene.getObjectByName('Bennu OLA v21')?.geometry.attributes.position?.count === 6139);
      await say('Pause');
      await context('Spin paused');
      const yaw = await p.evaluate(() => scene.getObjectByName('Bennu OLA v21').rotation.z);
      await p.screenshot({path:'/tmp/bennu-'+mode+'-preview.jpg',quality:95});
      detail.resolve();
      await context('Bennu 3D view');
      assert.equal(await p.evaluate(() => scene.getObjectByName('Bennu OLA v21').rotation.z), yaw);
      await say('Pause');
      const snap = async label => {
        await p.waitForTimeout(420);
        await p.screenshot({path:'/tmp/bennu-'+mode+'-'+label+'.jpg',quality:95});
        return p.evaluate(() => {
          const mesh=scene.getObjectByName('Bennu OLA v21');
          const eyes=eye.cameras.map(c=>scene.position.clone().setFromMatrixPosition(c.matrixWorld));
          const site=mesh.parent.getObjectByName('Nightingale guide');
          const center=site.getWorldPosition(scene.position.clone());
          return {scale:mesh.scale.x, yaw:mesh.rotation.z, vertices:mesh.geometry.attributes.position.count,
            ipd:eyes[0].distanceTo(eyes[1])/eye.parent.scale.x,ring:site.visible,site:eye.cameras.map(c=>center.clone().project(c).toArray())};
        });
      };
      const whole=await snap('orbit');
      console.log(mode,whole);
      assert.equal(whole.vertices,295639);
      await p.evaluate(()=>aimAt('target-bennu'));
      await p.waitForTimeout(250);
      await p.evaluate(()=>trigger(1));
      await p.waitForTimeout(150);
      await p.evaluate(()=>trigger(0));
      await context('Nightingale centered');
      const close=await snap('site');
      console.log(mode,close);
      assert.ok(close.ring && Math.abs(close.scale/whole.scale-21)<.01);
      assert.ok(Math.abs(close.ipd-whole.ipd)<.00001 && Math.abs(close.ipd-.063)<.0001);
      assert.ok(close.site.every(([x,y,z])=>Math.abs(x)<.1 && Math.abs(y)<.1 && z>0 && z<1));
      await say('Change the light');
      await context('Light from the left');
      await p.waitForTimeout(900);
      await snap('light');
      await say('Show me the other side');
      await p.waitForFunction(yaw=>Math.abs(scene.getObjectByName('Bennu OLA v21').rotation.z-yaw)>3,close.yaw);
      const far=await snap('far');
      assert.ok(!far.ring && far.scale===close.scale);
      await say('Show me the whole asteroid');
      await p.waitForFunction(()=>scene.getObjectByName('Bennu OLA v21').scale.x===.00145);
      await p.waitForTimeout(600);
      await p.evaluate(()=>aimAt('target-bennu'));
      await p.waitForTimeout(200);
      await p.evaluate(()=>trigger(1));
      await p.waitForTimeout(200);
      for (let i=0;i<8;i++) {
        await p.evaluate(()=>device.controllers.right.position.x+=.035);
        await p.waitForTimeout(90);
      }
      await p.evaluate(()=>trigger(0));
      const turned=await snap('drag');
      assert.ok(Math.abs(turned.yaw-.6)>.5 && turned.scale===whole.scale);
      await p.evaluate(()=>{
        aimAt('target-bennu');
        device.controllers.left.position.set(-.22,1.35,-.23);
      });
      await p.waitForTimeout(250);
      await p.evaluate(()=>{device.controllers.left.updateButtonValue('trigger',1);trigger(1)});
      await p.waitForTimeout(250);
      for (let i=0;i<8;i++) {
        await p.evaluate(()=>{
          device.controllers.right.position.x+=.025;
          device.controllers.left.position.x-=.025;
        });
        await p.waitForTimeout(90);
      }
      await p.evaluate(()=>{trigger(0);device.controllers.left.updateButtonValue('trigger',0)});
      const enlarged=await snap('enlarged');
      assert.ok(enlarged.scale>turned.scale*1.4 && enlarged.scale<turned.scale*2.2);
      await say('Back to the story');
      await context(title);
      await p.waitForFunction(()=>!scene.getObjectByName('Bennu exhibit'));
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.ESCAPADE || process.env.TERRA || process.env.CLIPPER) {
      const gold = !!process.env.ESCAPADE;
      const clipper = !!process.env.CLIPPER;
      const liveClipper = process.env.CLIPPER === 'live';
      const title = gold ? process.env.ESCAPADE === 'live' ? 'A Gold View of the Blue Planet' : 'ESCAPADE’s farewell view' : liveClipper ? 'Europa Clipper Snaps Earth Images' : clipper ? 'Earth in infrared from Europa Clipper' : 'Terra’s Parting Shot';
      await p.waitForFunction(() => window.guide);
      if (process.env.ESCAPADE === 'live') await say('Any ESCAPADE news?');
      else if (liveClipper) await say('Any news about Europa Clipper?');
      else if (gold || clipper || process.env.TERRA !== 'live') {
        // Exercise the archive after Terra rotates out of the 30-day feed.
        await say('Open the NASA archive');
        await p.waitForFunction(()=>window.messages?.at(-1)?.includes('NASA archive'));
        for (let i=0;i<12;i++) {
          if (await p.evaluate(title=>messages.at(-1).includes(title),title)) break;
          await say('Next story');
        }
      } else await say('Any news about Terra?');
      await context(title);
      if (clipper) {
        await say('Show me the flyby');
        await p.waitForFunction(()=>!!scene.getObjectByName('Room flyby'));
        await say('Back to the story');
        await context(title);
        await p.waitForFunction(()=>!scene.getObjectByName('Room flyby'));
      }
      if (!clipper) {
        await say('When were these images taken?');
        await context(gold ? 'November 9, 2026' : 'November 30, 2026');
      }
      await say('Compare the images');
      await context(gold ? '[ESCAPADE · Earth]' : clipper ? 'PIA26821' : 'Terra MODIS Gulf Coast comparison');
      const captures = {};
      const snap = async name => {
        await p.waitForTimeout(350);
        const path = process.env.SHOTS ? '/tmp/'+(gold?'gold-':clipper?'clipper17-':'terra17-')+(room?'AR':'VR')+name+'.png' : undefined;
        captures[name] = (await p.screenshot({path})).toString('base64');
      };
      if (clipper) {
        await select('Earth flyby');
        await p.waitForFunction(()=>scene.getObjectByName('Clipper Earth')?.material.uniforms.surfaceMap.value);
        await say('Closest approach');
        await context('20:14:12 UTC');
        const radius = () => p.evaluate(()=>scene.getObjectByName('Europa Clipper position').position.length());
        await p.waitForTimeout(300);
        assert.ok(Math.abs(await radius()-1.507)<.002);
        await p.screenshot({path:'/tmp/flyby-'+(room?'ar':'vr')+'.jpg',quality:94});
        await select('Flyby playback',[0,0,0]);
        await p.waitForFunction(()=>scene.getObjectByName('Europa Clipper position').position.length()>1.525);
        const point = await p.evaluate(()=>Array.from(scene.getObjectByName('Clipper trajectory').geometry.attributes.position.array.slice(270,273)));
        await select('Flyby scrub',point);
        await p.waitForTimeout(250);
        const paused = await radius();
        await p.waitForTimeout(160);
        assert.equal(await radius(),paused);
        assert.ok(paused>2.4 && paused<3.6);
        await say('Back to the image');
        await p.waitForFunction(()=>!!scene.getObjectByName('Telescope photograph'));
        await context('PIA26821');
        console.log('3D flyby, closest approach, controller playback, path selection and return passed');
      }
      await snap('pair');
      for (const [side,subject,description] of gold ? [
        ['left','infrared','Thermal infrared.'],
        ['right','visible light','Visible light.'],
      ] : clipper ? [
        ['left','South America','Only the two-band view'],
        ['right','the atmosphere','Only the longer wavelength'],
      ] : [['left',2000,'Only 2000 is visible.'],['right',2026,'Only 2026 is visible.']]) {
        await say('Show me '+subject);
        await context(description);
        await snap(side);
      }
      await say(clipper ? 'Compare both views' : 'Compare both');
      await context(gold ? 'Infrared on the left' : clipper ? 'Left is the two-band view' : '2000 is on the left');
      await p.evaluate(()=>aimAt('Telescope photograph'));
      await p.waitForTimeout(250);
      await p.evaluate(()=>trigger(1));
      await p.waitForTimeout(150);
      for (let i=0;i<7;i++) {
        await p.evaluate(()=>device.controllers.right.position.x += .055);
        await p.waitForTimeout(70);
      }
      await p.evaluate(()=>trigger(0));
      await snap('drag');
      // Compare each side to the same pixels in the two single-layer
      // renders. Skip clouds that look alike in both frames.
      const matches = await p.evaluate(async pictures => {
        const pixels = async encoded => {
          const img = new Image();
          img.src = 'data:image/png;base64,'+encoded;
          await img.decode();
          const c = document.createElement('canvas');
          c.width=img.width;
          c.height=img.height;
          const ctx=c.getContext('2d');
          ctx.drawImage(img,0,0);
          return ctx.getImageData(0,0,c.width,c.height).data;
        };
        const [early,late,pair,drag] = await Promise.all(['left','right','pair','drag'].map(id=>pixels(pictures[id])));
        return [0,700].map(offset => [250,395,470].map((x,k) => {
          let valid=0,matched=0;
          for (let j=245;j<390;j++) for (let i=x-10;i<=x+10;i++) {
            const at=4*(j*1400+i+offset)+1;
            if (Math.abs(early[at]-late[at]) < 18) continue;
            valid++;
            if (Math.abs(pair[at]-(k===0?early:late)[at])<4 &&
                Math.abs(drag[at]-(k===2?late:early)[at])<4) matched++;
          }
          return [matched,valid];
        }));
      }, captures);
      console.log(title,'stereo pixel matches', matches);
      assert.ok(matches.flat().every(([matched,valid])=>valid>100 && matched/valid>.94));
      await say('Zoom in');
      await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph')?.material.map.repeat.x < .4);
      await say('Show me the full image');
      await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph')?.material.map.repeat.x === 1);
      await say('Back to the story');
      await context(title);
      assert.deepEqual(guideErrors, []);
      console.log(room?'AR':'VR',title,'report, comparison, zoom and return passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.EARTH_VIEW) {
      await p.waitForFunction(() => window.guide);
      await say('Stella, show me Earth at night');
      await p.waitForFunction(() => messages.some(m=>m.includes('Turning the model toward Earth’s night side')));
      await p.waitForFunction(() => Math.abs(eye.parent.scale.x - .32/.35) < .00001);
      await p.evaluate(() => {
        const globe = scene.getObjectByName('planet-axis-earth');
        const light = scene.getObjectsByProperty('isPointLight',true).find(l=>l.intensity>0);
        const sky = scene.getObjectByName('Room star field');
        const start = sky?.quaternion.clone();
        window.checkEarth = () => {
          const center = globe.getWorldPosition(scene.position.clone());
          const sun = light.getWorldPosition(center.clone()).sub(center).normalize();
          return {
            drift: start?.angleTo(sky.quaternion) ?? 0,
            anchor: eye.parent.worldToLocal(center.clone()).toArray(),
            phases: eye.cameras.map(cam=>center.clone().setFromMatrixPosition(cam.matrixWorld).sub(center).normalize().dot(sun)),
          };
        };
      });
      const verify = async (side) => {
        await p.waitForFunction(night => checkEarth().phases.every(d=>night ? d < -.55 : d > .79), side==='night');
        await p.waitForTimeout(650);
        const result = await p.evaluate(()=>checkEarth());
        console.log(room?'AR':'VR', side, result);
        assert.ok(result.drift < .001);
        if (process.env.SHOTS) await p.screenshot({path:'/tmp/headset-'+(room?'AR':'VR')+'-Earth-'+side+'.jpg',quality:96});
        return result;
      };
      const night = await verify('night');
      await say('Take me back to the sunlit side.');
      const day = await verify('day');
      assert.ok(day.anchor.every((value,i)=>Math.abs(value-night.anchor[i])<.001));
      await say('Show me the city lights');
      await verify('night');
      await p.evaluate(() => {
        const hand = device.controllers.right;
        hand.position.set(.22, 1.4, -.2);
        hand.quaternion.set(0, 0, 0, 1);
      });
      await p.waitForTimeout(160);
      await p.evaluate(()=>trigger(1));
      await p.waitForTimeout(160);
      await p.evaluate(()=>device.controllers.right.position.x += .06);
      await p.waitForTimeout(160);
      await p.evaluate(()=>device.controllers.right.position.x += .15);
      await p.waitForFunction(()=>checkEarth().anchor[0] > .12);
      await p.evaluate(()=>trigger(0));
      const manual = await p.evaluate(()=>eye.parent.quaternion.toArray());
      await p.waitForTimeout(700);
      assert.ok(await p.evaluate(q=>eye.parent.quaternion.angleTo(eye.parent.quaternion.clone().fromArray(q)) < .001, manual));
      console.log('Manual placement released solar tracking');
      assert.deepEqual(guideErrors, []);
      await browser.close();
      process.exit(0);
    }
    if (process.env.RING_LIGHT) {
      for (const name of ['Saturn','Uranus']) {
        await p.evaluate(name=>guide.clientTools.navigate_to_planet({name}),name);
        await p.waitForTimeout(2700);
        await say('Where is the ring shadow?');
        await context('sunlight meets the ring plane');
        const sample=await p.evaluate(id=>{
          const ring=scene.getObjectByName('planet-axis-'+id).getObjectByName('rings');
          const sun=scene.getObjectByProperty('isPointLight',true);
          const dir=sun.getWorldPosition(scene.position.clone()).sub(ring.getWorldPosition(scene.position.clone())).normalize();
          const u=ring.material.uniforms;
          return {error:dir.distanceTo(u.ringSun.value),answer:messages.at(-1)};
        },name.toLowerCase());
        console.log(name,sample);
        assert.ok(sample.error<1e-5);
        await say(name==='Saturn'?'Where is the Cassini Division?':'Point out the Epsilon ring');
        await context('temporary gold guide');
        await p.waitForTimeout(350);
        const radius=await p.evaluate(id=>{
          const u=scene.getObjectByName('planet-axis-'+id).getObjectByName('rings').material.uniforms;
          return u.cueOpacity.value>0 ? u.cueRadius.value : 0;
        },name.toLowerCase());
        assert.ok(Math.abs(radius-(name==='Saturn'?119775/60268:51149/25559))<.00001);
        const label=name==='Saturn'?'B ring':'Epsilon ring';
        await p.evaluate(id=>{
          const ring=scene.getObjectByName('planet-axis-'+id).getObjectByName('rings');
          const r=ring.material.uniforms.uPlanetRadius.value*(id==='saturn'?104000/60268:51149/25559);
          const c=device.controllers.right;
          c.position.set(.22,1.35,-.23);
          const toRoom=v=>eye.parent.worldToLocal(ring.localToWorld(v));
          const origin=toRoom(scene.position.clone().set(0,0,0));
          const normal=toRoom(scene.position.clone().set(0,0,1)).sub(origin).normalize();
          const side=normal.cross(origin.clone().sub(c.position)).normalize();
          const dir=origin.addScaledVector(side,r*ring.matrixWorld.getMaxScaleOnAxis()/eye.parent.matrixWorld.getMaxScaleOnAxis()).sub(c.position).normalize();
          c.quaternion.set(dir.y,-dir.x,0,1-dir.z).normalize();
        },name.toLowerCase());
        await p.waitForTimeout(180);
        await p.evaluate(()=>trigger(1));
        await p.waitForTimeout(125);
        await p.evaluate(()=>trigger(0));
        await p.waitForTimeout(300);
        const picked=await p.evaluate(label=>{
          const panel=panels()[label];
          if(!panel)throw Error('Missing '+label+' among '+Object.keys(panels()));
          return eye.cameras.map(cam=>panel.getWorldPosition(scene.position.clone()).project(cam).toArray());
        },label);
        console.log('Selected by controller',label,picked);
        assert.ok(picked.every(point=>point.every(v=>Math.abs(v)<1)));
        await say('What is that ring?');
        await context(name==='Saturn'?'25,525 km':'display width is illustrative');
        const stamp=()=>p.evaluate(id=>scene.getObjectByName('planet-axis-'+id).getObjectByName('rings').userData.cueUntil,name.toLowerCase());
        const start=await stamp();
        await p.evaluate(()=>trigger(1));
        await p.waitForTimeout(140);
        await p.evaluate(()=>device.controllers.right.position.x+=.06);
        await p.waitForTimeout(100);
        await p.evaluate(()=>device.controllers.right.position.x+=.09);
        await p.waitForTimeout(120);
        await p.evaluate(()=>trigger(0));
        await p.waitForTimeout(150);
        assert.equal(await stamp(),start,'drag retriggered the guide');
        await p.waitForFunction(label=>!panels()[label],label);
        await p.evaluate(()=>guide.onMessage({source:'user',message:'Go back'}));
        await p.evaluate(()=>guide.clientTools.go_back({}));
        await p.waitForTimeout(2100);
      }
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.CORONAGRAPH) {
      const mode = room ? 'AR' : 'VR';
      try {
        await p.emulateMedia({reducedMotion:'reduce'});
        const frame = async (which) => {
          await say('Show me the ' + which + ' frame');
          await context('Holding the ' + which + ' frame');
          await p.waitForTimeout(160);
          return p.evaluate(() => new Promise(resolve => {
            const mesh = scene.getObjectByName('Telescope photograph');
            const eyes = [];
            mesh.onAfterRender = (renderer, _, cam) => {
              const gl = renderer.getContext();
              const {x,y,z:w,w:h} = cam.viewport;
              const center = mesh.getWorldPosition(scene.position.clone()).project(cam);
              const pixels = new Uint8Array(128*128*4);
              gl.readPixels(x+(1+center.x)*w/2-64,y+(1+center.y)*h/2-64,128,128,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
              eyes[eye.cameras.indexOf(cam)] = Array.from(pixels.filter((_,i) => i%4===1));
              if (eyes[0] && eyes[1]) {
                mesh.onAfterRender = () => {};
                resolve(eyes);
              }
            };
          }));
        };
        await say('Show me a sunset on Mars');
        await context('Four Curiosity photographs');
        await p.waitForFunction(()=> {
          const plate = scene.getObjectByName('Telescope photograph');
          const video = plate?.material.map?.image;
          return video?.paused && video.currentTime===0 &&
            Math.abs(plate.geometry.parameters.width / plate.geometry.parameters.height - 1344/1080)<.001;
        });
        if (process.env.GALE_SHOT) await p.screenshot({path:process.env.GALE_SHOT});
        await say('Why is the sky blue?');
        await context('The Sun itself has not turned blue');
        const dusk = await frame('last');
        const sunUp = await frame('first');
        const delta = sunUp.map((eye,i) => eye.filter((v,j) => Math.abs(v-dusk[i][j])>10).length);
        console.log(mode, 'Gale sunset changed pixels per eye',delta);
        assert.ok(delta.every(n=>n>500));
        await say('Show me the blue glow');
        await context('Magnified view of the ridge');
        await say('Show me the last frame');
        await p.waitForFunction(()=> {
          const map = scene.getObjectByName('Telescope photograph')?.material.map;
          return map?.image.currentTime===7 && map.image.paused && Math.abs(map.repeat.x-1/3)<.001;
        });
        await say('Replay');
        await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph')?.material.map.image.currentTime<2);
        await say('Show me Saturn’s hexagon');
        await context('Eight false-color mosaics');
        await say('Show me the pale storm');
        await context('Fixed 3× crop');
        await say('Show me the last frame');
        await p.waitForFunction(()=> {
          const map = scene.getObjectByName('Telescope photograph')?.material.map;
          return map?.image.currentTime===3.75 && map.image.paused && Math.abs(map.repeat.x-1/3)<.001;
        });
        await say('Show me the Roman coronagraph sequence');
        await context('Holding the first frame');
        await p.waitForTimeout(300);
        assert.ok(await p.evaluate(() => {
          const video = scene.getObjectByName('Telescope photograph').material.map.image;
          return video.paused && video.currentTime === 0 && messages.at(-1).includes('back to the model');
        }));
        await say('Back to the model');
        await p.waitForFunction(() => !scene.getObjectByName('Telescope photograph'));
        await p.emulateMedia({reducedMotion:'no-preference'});
        await say('Any news about Beta Carinae?');
        await context('beta-carinae/');
        await say('Play the video');
        await p.evaluate(() => {
          window.screenMesh = () => scene.getObjectByName('Telescope photograph');
          window.clip = () => screenMesh()?.material.map.image;
        });
        await p.waitForFunction(() => clip()?.currentTime > .25);
        await p.evaluate(() => aimAt('Telescope photograph'));
        await p.waitForTimeout(200);
        await p.evaluate(() => trigger(1));
        await p.waitForTimeout(140);
        await p.evaluate(() => trigger(0));
        await p.waitForFunction(() => clip().paused && clip().currentTime < 7);
        const first = await frame('first');
        const last = await frame('last');
        const changed = first.map((eye,i) => eye.filter((v,j) => Math.abs(v-last[i][j])>10).length);
        console.log(mode,'changed pixels per eye',changed);
        assert.ok(changed.every(n => n>500));
        await p.evaluate(() => trigger(1));
        await p.waitForTimeout(150);
        for (let i=1;i<=10;i++) {
          await p.evaluate(i => {
            const mesh = screenMesh();
            const point = eye.parent.worldToLocal(mesh.localToWorld(scene.position.clone().set(i*.025*mesh.geometry.parameters.width,0,0)));
            const c = device.controllers.right;
            const dir = point.sub(c.position).normalize();
            c.quaternion.set(dir.y,-dir.x,0,1-dir.z).normalize();
          },i);
          await p.waitForTimeout(45);
        }
        await p.evaluate(() => trigger(0));
        await p.waitForTimeout(300);
        console.log('scrub',await p.evaluate(()=>[clip().currentTime,clip().paused]));
        await p.waitForFunction(() => clip().paused && Math.abs(clip().currentTime-6)<.25);
        await say('Replay');
        await p.waitForFunction(() => !clip().paused && clip().currentTime<1);
        await say('Back to the story');
        await p.waitForFunction(() => !screenMesh() && messages.slice(-3).some(text=>text.includes('beta-carinae/')));
        await say('Show me the Roman coronagraph sequence');
        await p.waitForFunction(() => clip()?.currentTime>.2);
        await say('Back to the model');
        await p.waitForFunction(() => !screenMesh());
        assert.deepEqual(guideErrors,[]);
        console.log(mode,'Roman playback passed');
      } catch (e) {
        console.log(guideErrors, await p.evaluate(()=>messages.slice(-4)));
        throw e;
      }
      await browser.close();
      process.exit(0);
    }
    if (process.env.OPAL) {
      const mode = room ? 'AR' : 'VR';
      const position = () => p.evaluate(() => {
        let root;
        scene.traverseVisible(o => {
          if(o.isMesh && o.children.length && o.userData.destination?.id==='europa') root=o;
        });
        const [a,b]=eye.cameras.map(cam=>scene.position.clone().setFromMatrixPosition(cam.matrixWorld));
        return root.worldToLocal(a.lerp(b,.5)).divideScalar(root.geometry.parameters.radius).toArray();
      });
      if (room) {
        await p.evaluate(()=>guide.clientTools.navigate_to_planet({name:'Jupiter'}));
        await p.waitForTimeout(1800);
      } else {
        await say('Show me Jupiter from Europa');
        await context('[VR · Europa] Hovering');
        await p.waitForTimeout(1600);
      }
      const initial = !room && await position();
      await say('Where is the Great Red Spot?');
      await p.waitForFunction(()=>messages.some(s=>s.includes('side facing you')||s.includes('far side in this model')));
      console.log(mode,await p.evaluate(()=>messages.at(-1)?.slice(0,110)));
      await say('Show controls');
      await p.waitForTimeout(450);
      await select('Hubble map of Jupiter');
      await context('Original June 2019 global mosaic');
      await p.waitForTimeout(450);
      await select('Great Red Spot');
      await context('Centered on the Great Red Spot');
      await p.waitForTimeout(600);
      const crop=await p.evaluate(()=>{
        const m=scene.getObjectByName('Telescope photograph');
        const {offset,repeat,image}=m.material.map;
        const ring=scene.getObjectByName('Telescope landmark');
        const {width,height}=m.geometry.parameters;
        return {x:(offset.x+repeat.x*(.5+ring.position.x/width))*image.width,
          y:(1-offset.y-repeat.y*(.5+ring.position.y/height))*image.height,
          width:image.width,zoom:1/repeat.x,eyes:eye.cameras.length};
      });
      console.log(mode,crop);
      assert.equal(crop.width,3600);
      assert.equal(crop.zoom,4);
      assert.equal(crop.eyes,2);
      assert.ok(Math.abs(crop.x-725)<1 && Math.abs(crop.y-1128)<1);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/opal82'+mode+'.jpg',quality:96});
      if (room) {
        await say('Show controls');
        await select('Compare with Earth');
      } else await say('Put Earth next to the Great Red Spot');
      await context('Earth for scale');
      await p.waitForFunction(()=>scene.getObjectByName('Earth for scale')?.position.x > 0);
      await p.waitForTimeout(500);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/storm-'+mode+'.jpg',quality:96});
      const measure = () => p.evaluate(()=>{
        const earth = scene.getObjectByName('Earth for scale');
        const plate = scene.getObjectByName('Telescope photograph');
        const { offset,repeat } = plate.material.map;
        const { width,height } = plate.geometry.parameters;
        const stormX = ((725/3600-offset.x)/repeat.x-.5)*width;
        const stormY = ((1-1128/1800-offset.y)/repeat.y-.5)*height;
        const diameter = 2*earth.geometry.parameters.radius;
        return {distance:(earth.position.x-stormX)/diameter, stormY,
          pixels:diameter/width*repeat.x*3600, eyes:eye.cameras.length};
      });
      if (room) await select('Show winds');
      else await say('Show the winds');
      await context('Wind trails moving');
      const clock = () => p.evaluate(()=>scene.getObjectByName('Hubble wind paths').material.uniforms.elapsed.value);
      await p.waitForTimeout(600);
      assert.ok(await clock()>0);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/winds-'+mode+'.jpg',quality:97});
      await say('Pause winds');
      await context('Wind trails held');
      await p.waitForTimeout(250);
      const frozen = await clock();
      await p.waitForTimeout(250);
      assert.equal(await clock(),frozen);
      await say('Resume winds');
      await context('Wind trails moving');
      await p.waitForTimeout(300);
      assert.ok(await clock()>frozen);
      await say('Hide winds');
      await p.waitForFunction(()=>!scene.getObjectByName('Hubble wind paths'));
      const side=await measure();
      console.log('Earth and storm',side);
      assert.ok(Math.abs(side.distance-1.36)<.001 && Math.abs(side.stormY)<.001);
      assert.ok(side.pixels>112 && side.pixels<115 && side.eyes===2);
      // Drag halfway with a real trigger gesture. A tap alone toggles the ends.
      await p.evaluate(()=>aimAt('Telescope photograph',0,false,.22,[.57,0,0]));
      await p.waitForTimeout(180);
      await p.evaluate(()=>trigger(1));
      await p.waitForTimeout(160);
      for (let i=1; i<=6; ++i) {
        await p.evaluate(x=>aimAt('Telescope photograph',0,false,.22,[x,0,0]),.57-.09*i);
        await p.waitForTimeout(65);
      }
      await p.evaluate(()=>trigger(0));
      await p.waitForTimeout(250);
      const middle = await measure();
      console.log('Dragged Earth', middle.distance);
      assert.ok(middle.distance>.52 && middle.distance<.9);
      await say('Move Earth back');
      await p.waitForTimeout(500);
      await select('Telescope photograph',[.57,0,0]);
      await p.waitForTimeout(550);
      assert.ok(Math.abs((await measure()).distance)<.001);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/storm-over-'+mode+'.jpg',quality:96});
      await say('Move Earth back');
      await p.waitForFunction(()=>scene.getObjectByName('Earth for scale')?.position.x > 0);
      await say('Slide Earth over the storm');
      await p.waitForFunction(()=>scene.getObjectByName('Earth for scale')?.position.x < 0);
      await say('Show the whole map');
      await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph')?.material.map.repeat.x===1);
      await say('Find the Great Red Spot');
      await context('Centered on the Great Red Spot');
      await say('Show controls');
      await p.waitForTimeout(400);
      await select('Photo credits');
      await p.waitForFunction(()=>scene.getObjectByName('Photo attribution')!=null);
      await select(room?'Back to model':'Back to surface');
      await p.waitForFunction(()=>!scene.getObjectByName('Telescope photograph'));
      await p.waitForTimeout(850);
      if (!room) {
        const restored=await position();
        console.log('Europa positions',initial,restored);
        assert.ok(Math.hypot(...restored.map((v,i)=>v-initial[i]))<1e-5);
      }
      if (!room) {
        await say('Show controls');
        await select('Start flying');
        await context('Flying on a fixed bearing');
        await p.waitForTimeout(1200);
        const moving = await position();
        assert.ok(Math.hypot(...moving.map((v,i)=>v-initial[i]))*3000>1);
      }
      await say('Show me the original Hubble map');
      await context('Original June 2019 global mosaic');
      await say('Back to my spot');
      await p.waitForFunction(()=>!scene.getObjectByName('Telescope photograph'));
      assert.match(await p.evaluate(()=>guide.clientTools.go_back({})),/already handled/);
      if (!room) {
        await context('[VR · Europa] Hovering');
        await p.waitForTimeout(450);
        const held = await position();
        await p.waitForTimeout(800);
        const last = await position();
        const drift = Math.hypot(...last.map((v,i)=>v-held[i]))*3000;
        console.log('Drift after returning from flight',drift);
        assert.ok(drift < .02);
      }
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.PULL_TRANSITION) {
      await checkPullTransition(p, true);
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if(process.env.VOYAGER){
      await p.waitForTimeout(700);
      console.log('Stella controls',await p.evaluate(()=>[Object.keys(panels()),window.messages?.length]),guideErrors);
    }
    if(process.env.MOON_ECLIPSE){
      await context('Eclipse paused');
      if(room){
        await say('Resume');
        await context('Eclipse playing');
        await p.waitForTimeout(2150);
        await say('Pause');
        await context('Eclipse paused');
        await say('What is blocking the Sun?');
        await context('Io blocked the Sun');
        console.log('Room observer',await p.evaluate(()=>messages.at(-1)));
        await say('Resume');
        await context('Eclipse playing');
        await p.waitForTimeout(5100);
        await say('Pause');
        await context('Eclipse paused');
        await say('What is blocking the Sun?');
        await context('clear of Jupiter');
        await say('Replay the Europa eclipse');
        await context('Eclipse playing');
        await say('Show controls');
        await select('Back to Europa');
        await p.waitForFunction(()=>!scene.getObjectByName('Europa observer'));
        assert.deepEqual(guideErrors,[]);
        await browser.close();
        process.exit(0);
      }
      const sample=()=>p.evaluate(()=>{
        const disk=scene.getObjectByName('Jovian sunlight');
        let io;
        scene.traverseVisible(m=>{
          if(m.geometry?.type==='SphereGeometry' && m.userData.destination?.id==='io')io=m;
        });
        return eye.cameras.map(cam=>{
          const pos=scene.position.clone().setFromMatrixPosition(cam.matrixWorld);
          const sun=disk.getWorldPosition(pos.clone()).sub(pos).normalize();
          const moon=io.getWorldPosition(pos.clone()).sub(pos);
          const separation=moon.angleTo(sun);
          const radius=Math.asin(io.geometry.parameters.radius/moon.length());
          return separation-radius;
        });
      });
      const shot=async label=>{
        const image=await p.screenshot({path:process.env.SHOTS?'/tmp/vr-ice-'+label+'.jpg':undefined,type:'jpeg',quality:96});
        return p.evaluate(async data=>{
          const img=new Image();
          img.src='data:image/jpeg;base64,'+data;
          await img.decode();
          const ctx=document.createElement('canvas').getContext('2d');
          ctx.canvas.width=1400;
          ctx.canvas.height=700;
          ctx.drawImage(img,0,0);
          return [0,700].map(x=>{
            const pixels=ctx.getImageData(x+190,470,340,125).data;
            let total=0;
            for(let i=1;i<pixels.length;i+=4)total+=pixels[i];
            return total*4/pixels.length;
          });
        },image.toString('base64'));
      };
      const still=async()=>{
        const initial=await sample();
        await p.evaluate(()=>device.quaternion.set(0,Math.sin(.31),0,Math.cos(.31)));
        await p.waitForTimeout(350);
        const turned=await sample();
        await p.evaluate(()=>device.quaternion.set(0,0,0,1));
        await p.waitForTimeout(420);
        const restored=await sample();
        for(let i=0;i<2;i++){
          assert.ok(Math.abs(initial[i]-turned[i])<.001);
          assert.ok(Math.abs(initial[i]-restored[i])<.00001);
        }
      };
      console.log('Start',await sample(),guideErrors);
      await still();
      await say('Hide controls');
      await p.waitForTimeout(500);
      const before=await shot('before');
      await say('Show controls');
      await select('Resume');
      await p.waitForTimeout(2100);
      await say('Pause');
      await p.waitForTimeout(380);
      console.log('Paused',await sample(),await p.evaluate(()=>messages.at(-1).slice(0,330)));
      await still();
      await say('What is blocking the Sun?');
      await context('Io blocked the Sun');
      await say('Hide controls');
      await p.waitForTimeout(420);
      const shadow=await shot('shadow');
      assert.ok((await sample()).every(v=>v<-.011));
      await say('Resume');
      await p.waitForTimeout(5070);
      const after=await shot('after');
      console.log({before,shadow,after},await sample(),guideErrors);
      assert.ok((await sample()).every(v=>v>.011));
      for(let i=0;i<2;i++)assert.ok(shadow[i]<.78*Math.min(before[i],after[i]));
      await say('Replay the Europa eclipse');
      await p.waitForTimeout(400);
      assert.ok((await sample()).every(v=>v>.011));
      await say('Back to orbit');
      await p.waitForFunction(()=>!scene.getObjectByName('Jovian sunlight'));
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    await context(room?'room view':'VR overview');
    if (process.env.WORLD_PEEK) {
      const movies = new Set();
      p.on('request', r => {
        const path = new URL(r.url()).pathname;
        if (path.endsWith('.mp4')) movies.add(path);
      });
      if (process.env.LOCAL_OFFER) {
        await p.evaluate(()=>guide.clientTools.navigate_to_planet({name:'Mercury'}));
        await p.waitForTimeout(2700);
        await say("What's interesting here?");
        await context('Sun rise twice');
        await say('Something else');
        await context('ice can hide');
        assert.equal(movies.size,0);
        assert.ok(await p.evaluate(()=>!panels()['Close scenes'] && !scene.getObjectByName('Mercury polar shadows')));
        await say('Preview it');
        await context('Requested a silent preview of Ice on Mercury');
        await p.waitForFunction(()=>panels()['Ice on Mercury']?.material.map.image.width===240);
        await p.evaluate(()=>{
          const map=panels()['Ice on Mercury'].material.map;
          window.offerFrames=0;
          map.onUpdate=()=>offerFrames++;
        });
        await p.waitForFunction(()=>window.offerFrames>=4);
        assert.deepEqual([...movies],['/scenes/prokofiev.mp4']);
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/offered-'+room+'.png'});
        await say(room?'Yes':'Open that one');
        await p.waitForFunction(()=>!!scene.getObjectByName('Mercury polar shadows'));
        assert.deepEqual(guideErrors,[]);
        console.log('Local suggestion, preview and opening passed',room);
        await browser.close();
        process.exit(0);
      }
      if (process.env.STUDY_PEEK) {
        await say('Which one is Mercury?');
        await context('Tracing its orbit in gold');
        await say('What can I see there?');
        await context('Double sunrise, Ice on Mercury');
        await say('Show me the scenes there');
        await p.waitForFunction(()=>panels()['Ice on Mercury']?.material.map.image.width===240);
        assert.equal(movies.size,0);
        await p.evaluate(()=>{
          const map=panels()['Ice on Mercury'].material.map;
          window.uploads=0;
          map.onUpdate=()=>uploads++;
        });
        await say('Preview ice on Mercury');
        await context('Requested a silent preview');
        await p.waitForFunction(()=>uploads>=5);
        assert.deepEqual([...movies],['/scenes/prokofiev.mp4']);
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/mercury-scenes-'+room+'.png'});
        await say('What is that one?');
        await context('Blue marks persistent modeled shadow');
        await say('Open that one');
        await p.waitForFunction(()=>!!scene.getObjectByName('Mercury polar shadows'));
        console.log('Mercury scene preview and selection passed',room);
        await browser.close();
        process.exit(0);
      }
      const titan = process.env.WORLD_PEEK==='saturn';
      const planet = titan ? 'Saturn' : 'Jupiter';
      const labels = titan
        ? room ? ['Cassini radar','Dragonfly landing map','Huygens surface photo']
          : ['Land beside Dragonfly','Kraken Mare','Cassini radar','Dragonfly landing map']
        : ['Compare tides','Watch Io cross Jupiter','Eclipse on Europa','Orbital resonance','Io’s auroral footprint'];
      await say('Which one is '+planet+'?');
      await context('Tracing its orbit in gold');
      await say('What can I see there?');
      await context(labels.join(', '));
      const moon = titan?'titan':'ganymede';
      assert.ok(await p.evaluate(id=>!panels()['Close scenes'] && !scene.getObjectByName('target-'+id),moon));
      await say('Show me the scenes there');
      await p.waitForFunction(labels=>labels.every(name=>panels()[name]?.material.map.image.width===240),labels);
      await p.waitForTimeout(2700);
      const eyes=await p.evaluate(labels=>eye.cameras.map(cam => labels.map(name=>
        panels()[name].getWorldPosition(scene.position.clone()).project(cam).toArray())),labels);
      assert.equal(eyes.length,2);
      for(const row of eyes) {
        assert.ok(row.flat().every(n=>Math.abs(n)<1));
        assert.ok(row.every(([x],i)=>!i || x>row[i-1][0]));
      }
      if(process.env.SHOTS) await p.screenshot({path:'/tmp/world-peek-'+planet+room+'.jpg',quality:96});
      if (process.env.XR_CLIPS) {
        assert.equal(movies.size,0);
        await p.evaluate(names=>{
          window.poster = names.map(name=>panels()[name].material.map);
          window.uploads = names.map(()=>0);
          window.readFrame = i=>poster[i].image.toDataURL();
          window.stills = names.map((_,i)=>readFrame(i));
          poster.forEach((map,i)=>map.onUpdate=()=>uploads[i]++);
          aimAt(names[0]);
        },labels);
        await p.waitForTimeout(145);
        await p.evaluate(()=>aimAt('Close scenes'));
        await p.waitForTimeout(650);
        assert.equal(movies.size,0);
        await p.evaluate(name=>aimAt(name),labels[0]);
        if (room && titan) {
          await p.waitForTimeout(850);
          await say('Preview the second one');
          await context('Use the still picture');
          await say('What is that one?');
          await context('Choice 2 is Dragonfly landing map');
          await p.evaluate(()=>aimAt('Close scenes'));
          await p.waitForTimeout(220);
          assert.equal(movies.size,0);
        } else {
          await p.waitForFunction(()=>uploads[0]>=5 && readFrame(0)!==stills[0]).catch(async error=>{
            console.log([...movies],await p.evaluate(()=>({uploads,visible:Object.keys(panels())})));
            throw error;
          });
          const frame=await p.evaluate(()=>readFrame(0));
          await p.waitForFunction(last=>readFrame(0)!==last,frame);
          assert.deepEqual([...movies],[titan?'/scenes/titan.mp4':'/scenes/tide-lineup.mp4']);
          await say('Preview the second one');
          await context('Requested a silent preview');
          await p.waitForFunction(()=>uploads[1]>=5 && readFrame(1)!==stills[1] && readFrame(0)===stills[0]);
          assert.equal(movies.size,2);
          await say('What is that one?');
          await context('Choice 2 is '+labels[1]);
          await p.waitForFunction(names=>panels()[names[1]].scale.x > panels()[names[0]].scale.x,labels);
          if(process.env.CLIP_FRAMES) {
            const dir=process.env.CLIP_FRAMES;
            await mkdir(dir,{recursive:true});
            const start=performance.now();
            for(let i=0;i<64;i++){
              await p.screenshot({path:dir+'/'+i+'.jpg',quality:96,clip:{x:0,y:0,width:700,height:700}});
            }
            console.log('64 frames ms',performance.now()-start);
          }
          await p.emulateMedia({reducedMotion:'reduce'});
          await p.waitForFunction(()=>readFrame(1)===stills[1]);
          await say('Preview the last one');
          await context('Use the still picture');
          assert.equal(movies.size,2);
          await say('What is that one?');
          await context('Choice '+labels.length+' is '+labels.at(-1));
          await p.emulateMedia({reducedMotion:'no-preference'});
          await p.evaluate(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true}));
          await say('Preview the first one');
          await context('Use the still picture');
          await p.evaluate(()=>delete navigator.connection);
          assert.equal(movies.size,2);
          console.log('Preview texture uploads',await p.evaluate(()=>uploads));
        }
      }
      await say('What is the second one?');
      await context('Choice 2 is '+labels[1]);
      await p.evaluate(label=>aimAt(label),labels[0]);
      await p.waitForTimeout(500);
      await say('What is this one?');
      await context('Choice 1 is '+labels[0]);
      assert.match(await p.evaluate(()=>guide.clientTools.go_back({})),/already handled/);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/world-aim-'+planet+room+'.jpg',quality:96});
      assert.ok(await p.evaluate(()=>!!panels()['Close scenes']));
      if(titan){
        if(room){
          assert.ok(await p.evaluate(()=>!panels()['Land beside Dragonfly'] && !panels()['Kraken Mare']));
          await say('Open this one');
          await p.waitForFunction(()=>panels()['Back to model']);
        }else{
          if(process.env.XR_CLIPS){
            await say('Preview the second one');
            await context('Requested a silent preview');
            await say('Open that one');
          }else await say('Open the second one');
          await context('rocky bank of Kraken Mare');
        }
      }else{
        await say('Go back');
        await context('Closed choices');
        await p.waitForFunction(()=>!panels()['Close scenes'] && scene.getObjectByName('target-ganymede'));
        await say('Which one is Ganymede?');
        await context('Ganymede orbits Jupiter');
        await say('What can we see there?');
        await context('Watch Ganymede flex');
        await say('Open the scenes there');
        await p.waitForFunction(()=>panels()['Watch Ganymede flex']?.material.map.image.width===240);
        await say('Open the first one');
        await context('The dashed outline');
        await p.waitForFunction(()=>!!scene.getObjectByName('resonance-plane-ganymede'));
      }
      assert.deepEqual(guideErrors,[]);
      console.log(room?'AR':'VR',planet,'spoken inquiry, stereo previews and selection passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.XR_AURORA) {
      await say('Open the Ganymede story');
      await context('2015-03-12');
      await say('Show me the aurora model');
      await context('ultraviolet auroras');
      await p.waitForFunction(() => {
        const ribbons = scene.getObjectByName('ganymede-aurora');
        return ribbons?.parent.userData.destination.id === 'ganymede' && eye.cameras.length === 2 &&
          ribbons.material.uniforms.seconds.value > .25;
      });
      await say('What if there were no ocean?');
      await context('gold trace follows');
      await p.waitForFunction(()=>scene.getObjectByName('ganymede-aurora')?.count===6);
      await say('Show me what Hubble saw');
      await context('Ganymede composite released');
      await say('Zoom in');
      await context('A detail is enlarged');
      await say('Back to Ganymede');
      await p.waitForFunction(()=>scene.getObjectByName('ganymede-aurora')?.count===6);
      await say('Hide the gold trace');
      await p.waitForFunction(()=>scene.getObjectByName('ganymede-aurora')?.count===4);
      await say('Show controls');
      await p.waitForFunction(()=>panels()['Compare without an ocean']);
      await select('Compare without an ocean');
      await p.waitForFunction(()=>scene.getObjectByName('ganymede-aurora')?.count===6);
      await say('Show me orbital resonance');
      await p.waitForFunction(() => scene.getObjectByName('resonance-plane-ganymede') &&
        !scene.getObjectByName('ganymede-aurora'));
      assert.deepEqual(guideErrors, []);
      console.log(room ? 'AR' : 'VR', 'Ganymede auroras, Stella context and clean resonance passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.ORBIT_GUIDE) {
      // Keep the spare controller away from the scene. It otherwise rests
      // on Jupiter while the right ray is aimed at a different moon.
      await p.evaluate(()=>{
        device.controllers.left.quaternion.set(0,1,0,0);
        aimAt('jupiter');
      });
      await p.waitForTimeout(500);
      await p.evaluate(()=>device.controllers.right.quaternion.set(0,1,0,0));
      await p.waitForTimeout(700);
      await say('What am I pointing at?');
      await context('They pointed to Jupiter.');
      await p.evaluate(()=>{
        aimAt('saturn');
        const c=device.controllers.left;
        c.position.set(-.22,1.35,-.23);
        const v=scene.getObjectByName('target-jupiter').getWorldPosition(scene.position.clone());
        const d=eye.parent.worldToLocal(v).sub(c.position).normalize();
        c.quaternion.set(d.y,-d.x,0,1-d.z).normalize();
      });
      await p.waitForTimeout(350);
      await say('What’s that?');
      await context('Two different targets.');
      await say('Which one is bigger?');
      await context('Jupiter is about 1.19 times as wide as Saturn');
      await p.evaluate(()=>Object.values(device.controllers).forEach(c=>c.quaternion.set(0,1,0,0)));
      await p.waitForFunction(()=>['jupiter','saturn'].every(id=>scene.getObjectByName('pointed-orbit-'+id)));
      await say('Show them to scale');
      await p.waitForFunction(()=>messages.some(m=>m.includes('spheres with proportional diameters')) && messages.some(m=>m.includes('[Size comparison]')));
      await p.waitForFunction(()=>!!panels()['Return to orbits'] && !!scene.getObjectByName('Diameter saturn'));
      const readPair = () => p.evaluate(()=>{
        const a=scene.getObjectByName('Diameter jupiter'),b=scene.getObjectByName('Diameter saturn');
        return [a.scale.x/b.scale.x,...a.parent.position.toArray(),...a.parent.quaternion.toArray()];
      });
      const sizeView=await readPair();
      await p.waitForFunction(()=>scene.getObjectByName('Comparison rings saturn')?.material.uniforms.pole.value.y>.3);
      await say('Show the rings face-on');
      await p.waitForFunction(()=>scene.getObjectByName('Comparison rings saturn')?.material.uniforms.pole.value.y>.99);
      await say('Show the rings edge-on');
      await p.waitForFunction(()=>scene.getObjectByName('Comparison rings saturn')?.material.uniforms.pole.value.y===0);
      const move = async fn=>{
        const before=await p.evaluate(()=>draws);
        await p.evaluate(fn);
        await p.waitForFunction(n=>draws>n+6,before);
      };
      await move(()=>aimAt('Compare target saturn'));
      await move(()=>trigger(1));
      await move(()=>device.controllers.right.position.y-=.1);
      await move(()=>trigger(0));
      await p.waitForFunction(()=>scene.getObjectByName('Comparison rings saturn')?.material.uniforms.pole.value.y>.3);
      await move(()=>device.controllers.right.position.y+=.1);
      if(process.env.SHOTS){
        await p.waitForTimeout(600);
        await p.screenshot({path:room?'/tmp/size-room.png':'/tmp/size-vr.png'});
      }
      assert.ok(Math.abs(sizeView[0]-142984/120536)<1e-6,JSON.stringify(sizeView));
      await p.evaluate(()=>device.position.x+=.08);
      await p.waitForTimeout(450);
      assert.deepEqual(await readPair(),sizeView);
      await p.evaluate(()=>device.position.x-=.08);
      await say('Take me there');
      await context('Ask which world');
      await say('Show Earth and the Moon side by side');
      await p.waitForFunction(()=>!!panels()['Show orbital distance']);
      await say('Show me how far apart they really are');
      await p.waitForFunction(()=>messages.some(m=>m.includes('384,400 km center to center')));
      await p.waitForFunction(()=>scene.getObjectByName('Light travel time')?.material.uniforms.direction.value===1);
      const sizeAndDistance=await p.evaluate(()=>{
        const a=scene.getObjectByName('Diameter earth'),b=scene.getObjectByName('Diameter moon');
        return [a.position.distanceTo(b.position)/(2*a.scale.x),a.scale.x/b.scale.x,...a.parent.position.toArray()];
      });
      assert.ok(Math.abs(sizeAndDistance[0]-384400/12756)<.001);
      assert.ok(Math.abs(sizeAndDistance[1]-12756/3474)<.001);
      assert.deepEqual(sizeAndDistance.slice(2),sizeView.slice(1,4));
      if(process.env.SHOTS){
        await p.waitForTimeout(430);
        await p.screenshot({path:room?'/tmp/beam-room.png':'/tmp/beam-vr.png'});
      }
      await p.waitForFunction(()=>scene.getObjectByName('Light travel time')?.material.uniforms.direction.value===-1);
      if(process.env.PAIR_FOCUS){
        const action=async fn=>{
          const before=await p.evaluate(()=>draws);
          await p.evaluate(fn);
          await p.waitForFunction(n=>draws>n+6,before);
        };
        await action(()=>aimAt('Compare target earth'));
        await say('What am I pointing at?');
        await context('pointed to Earth in the comparison');
        await action(()=>trigger(1));
        await action(()=>device.controllers.right.position.x+=.12);
        await action(()=>trigger(0));
        const spin=await p.evaluate(()=>scene.getObjectByName('Diameter earth')?.material.uniforms.turn.value);
        assert.ok(Math.abs(spin)>.04, 'Earth drag '+spin);
        if(process.env.HAND){
          await p.evaluate(()=>{device.primaryInputMode='hand';device.hands.right.poseId='point'});
          await p.waitForFunction(()=>Array.from(xr.getSession().inputSources).some(s=>s.hand));
          await action(()=>aimAt('Compare target moon',0,true));
          await action(()=>device.hands.right.updatePinchValue(1));
          await action(()=>device.hands.right.updatePinchValue(0));
        }else{
          await action(()=>aimAt('Compare target moon'));
          await action(()=>trigger(1));
          await action(()=>trigger(0));
        }
        await p.waitForFunction(()=>!scene.getObjectByName('Relative diameters')&&scene.getObjectByName('target-moon'));
        await p.waitForFunction(()=>Math.abs(scene.getObjectByName('target-moon').scale.x/eye.parent.scale.x-.35)<.004);
        await p.waitForFunction(()=>{
          let mapped=false;
          scene.traverseVisible(o=>{if(o.material?.normalMap?.name==='LOLA lunar slopes')mapped=true});
          return mapped;
        });
        assert.deepEqual(guideErrors,[]);
        console.log(room?'AR':'VR','pointing, rotation, and focus on the Moon passed');
        await browser.close();
        process.exit(0);
      }
      await say('Bring them together');
      await p.waitForFunction(()=>!scene.getObjectByName('Light travel time')?.visible);
      await say('Back to orbits');
      await p.waitForFunction(()=>messages.some(m=>m.includes('Closed the size comparison')));
      await p.waitForFunction(()=>!scene.getObjectByName('Relative diameters')&&scene.getObjectByName('target-jupiter'));
      await say('Highlight Jupiter’s orbit');
      await context('Tracing its orbit in gold');
      await p.waitForFunction(()=>scene.getObjectByName('pointed-orbit-jupiter'));
      assert.match(await p.evaluate(()=>guide.clientTools.navigate_to_planet({name:'Jupiter'})), /Answer in place/);
      await say('How long is its year?');
      await context('11.9 Earth years');
      await say('Take me there');
      await p.waitForFunction(()=>scene.getObjectByName('target-ganymede'));
      await p.waitForTimeout(3000);
      await p.waitForFunction(()=>{
        aimAt('ganymede');
        return !!scene.getObjectByName('pointed-orbit-ganymede');
      });
      await say('What’s that?');
      await p.evaluate(()=>device.controllers.right.quaternion.set(0,1,0,0));
      await context('They pointed to Ganymede.');
      await context('Ganymede orbits Jupiter');
      await p.waitForFunction(()=>scene.getObjectByName('pointed-orbit-ganymede'));
      assert.match(await p.evaluate(()=>guide.clientTools.navigate_to_moon({name:'Ganymede'})), /Answer in place/);
      await p.waitForFunction(()=>!scene.getObjectByName('pointed-orbit-ganymede'));
      assert.deepEqual(guideErrors,[]);
      await say('Tell me about it');
      await context('Ganymede makes');
      if (room) {
        await say('Take me there');
        await context('flew to Ganymede, a moon of Jupiter');
        await say('Show controls');
        await p.waitForFunction(()=>!!panels()['Ganymede’s tides']);
      } else {
        await say('Show me that rhythm');
        await context('4:2:1 illustration');
        await p.waitForFunction(()=>!!scene.getObjectByName('resonance-plane-io'));
      }
      assert.deepEqual(guideErrors,[]);
      console.log(room?'AR':'VR','orbit cues, travel, expiry and follow-ups passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.ROMAN_VIEWS) {
      await say('Show me Roman’s first images');
      await context('Six of the seven');
      for (const request of ['Open the second image','Show me Orion','Play the video']) {
        await say(request);
        await p.waitForFunction(()=>!!scene.getObjectByName('Telescope photograph')?.material.map.image);
        if (request === 'Play the video') {
          await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph')?.material.map.image.currentTime>.25);
          await say('Show me the last frame');
          await context('Holding the last frame');
        }
        await say('Back to the story');
        await context('Six of the seven');
        await p.waitForFunction(()=>!scene.getObjectByName('Telescope photograph'));
      }
      assert.deepEqual(guideErrors,[]);
      console.log(room?'AR':'VR','Roman gallery, photos, video and return passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.HEADLINES) {
      if (process.env.HEADLINES.endsWith('names')) {
        await checkNamedHeadlines(p,say,true);
        assert.deepEqual(guideErrors,[]);
        await browser.close();
        process.exit(0);
      }
      const feed = p.waitForResponse(r=>r.url().endsWith('/api/astronomy-news'));
      await say('Read me the NASA headlines');
      const items = await (await feed).json();
      await context('NASA headlines.');
      await p.route('**/api/astronomy-news',r=>r.abort());
      await say('Next headlines');
      await context(items[4].title);
      await say('Read the second one');
      await context(items[4].link);
      await say('Back to the headlines');
      await context(items[3].title);
      assert.equal(await p.locator('dialog[open]').count(),0);
      assert.deepEqual(guideErrors,[]);
      console.log('Spoken headline choice passed',room?'AR':'VR');
      await browser.close();
      process.exit(0);
    }
    if (process.env.NEWS_DATES) {
      const feed = p.waitForResponse(r=>r.url().endsWith('/api/astronomy-news'));
      await say('What’s new in space today?');
      const items = await (await feed).json();
      assert.ok(items.length);
      await p.route('**/api/astronomy-news', r=>r.abort());
      for (const ago of [0,1]) {
        const day = new Date(Date.now()-ago*86400000).toISOString().slice(0,10);
        if (ago) await say('What about yesterday?');
        await context('publication dates in UTC: ' + day);
        const reply = await p.evaluate(()=>guide.clientTools.get_astronomy_news({}));
        const filtered = items.filter(x=>x.published===day);
        if (filtered.length) {
          assert.ok(reply.includes(filtered[0].link));
          assert.ok(reply.includes('Spoken report 1 of '+filtered.length+'.'));
        } else assert.match(reply,/No match/);
        assert.equal(await p.locator('dialog[open]').count(),0);
        console.log(room?'AR':'VR',day,filtered.length,'published');
      }
      await say('Show me all the stories');
      await context(' of '+items.length+'. The model has not moved.');
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.XR_NEARBY) {
      const mode = room ? 'AR' : 'VR';
      const choose = async labels => {
        await p.waitForFunction(labels=>labels.every(label=>panels()[label]?.material.map.image.width===240), labels);
        // Cached images can mount between XR frames. Wait for placement
        // and world matrices from the renderer before reading either eye.
        await p.waitForFunction(n => draws >= n + 2, await p.evaluate(() => draws));
        const order = await p.evaluate(labels => eye.cameras.map(cam => labels.map(label =>
          panels()[label].getWorldPosition(scene.position.clone()).project(cam).toArray())),labels);
        assert.equal(order.length,2);
        for (const points of order) {
          assert.ok(points.flat().every(v=>Math.abs(v)<1), JSON.stringify(points));
          assert.ok(points.every(([x],i)=>!i || x>points[i-1][0]));
        }
        assert.ok(await p.evaluate(()=>panels().Leave && !!panels()['Close scenes']));
      };
      const shots = async name => {
        if (process.env.SHOTS) await p.screenshot({path:'/tmp/'+mode+'-nearby-'+name+'.jpg',quality:95});
      };
      await say('Compare the moons’ tides');
      await context('[Tidal comparison]');
      await say('Pause');
      await context('Moon orbits paused.');
      await p.waitForTimeout(2900);
      const phase = () => p.evaluate(()=>scene.getObjectByName('Tide clock europa').material.uniforms.angle.value);
      const held = await phase();
      const moons=['Watch Io flex','Watch Europa flex','Watch Ganymede flex','Orbital resonance'];
      await say('Show me nearby scenes');
      await context(moons.join(', '));
      await choose(moons);
      await shots('tides');
      await say('What is the second one?');
      await context('Choice 2 is Watch Europa flex');
      await choose(moons);
      await say('Go back');
      await context('Closed choices');
      assert.match(await p.evaluate(()=>guide.clientTools.go_back({})),/already handled/);
      await p.waitForFunction(()=>!panels()['Close scenes']);
      assert.equal(await phase(),held);
      await say('Show controls');
      await p.waitForTimeout(350);
      await select('Nearby scenes');
      await choose(moons);
      await say('Open the second one');
      await context('The dashed outline');
      await p.waitForTimeout(2800);
      await select('Back to comparison');
      await context('[Tidal comparison]');
      await p.waitForTimeout(2800);
      assert.equal(await phase(),held);
      await say('Show me nearby scenes');
      await choose(moons);
      await select('Watch Io flex');
      await context('The dashed outline marks a sphere');
      await p.waitForTimeout(2800);
      const checkLayer = async heat => {
        await p.waitForFunction(heat =>
          !!scene.getObjectByName('Io equal-volume reference') === !heat &&
          !!scene.getObjectByName('JIRAM 4.8 μm') === heat, heat);
        const state = await p.evaluate(() => {
          const plane = scene.getObjectByName('resonance-plane-io');
          const center = plane.children.find(o=>o.isGroup);
          const points = scene.getObjectByName('JIRAM 4.8 μm');
          return {
            position: center.position.toArray(),
            eyes: eye.cameras.map(cam=>center.getWorldPosition(scene.position.clone()).project(cam).toArray()),
            count: points?.geometry.attributes.position.count,
          };
        });
        assert.equal(state.count, heat ? 266 : undefined);
        assert.ok(state.eyes.length===2 && state.eyes.flat().every(v=>Math.abs(v)<1));
        return state.position;
      };
      const startingPosition = await checkLayer(false);
      await shots('io-flex');
      await say('Show controls');
      await p.waitForTimeout(450);
      await select('Juno infrared hot spots');
      await context('266 hot spots mapped');
      assert.deepEqual(await checkLayer(true),startingPosition);
      await shots('io-heat');
      await select('Watch Io flex');
      await context('The dashed outline marks a sphere');
      assert.deepEqual(await checkLayer(false),startingPosition);
      await say('Find Loki Patera');
      await context('Selected on Io: Loki Patera (JRM207)');
      assert.deepEqual(await checkLayer(true),startingPosition);
      console.log(mode,'stereo previews, voice and controller, Back, paused phase passed');
      await say('Show me Titan in infrared');
      await context('Cassini infrared selected');
      await p.waitForTimeout(2800);
      await say('Show me nearby scenes');
      await context('Visible haze');
      await p.waitForFunction(()=>panels()['Cassini radar']?.material.map.image.width===240);
      await shots('titan');
      if(room){
        assert.ok(await p.evaluate(()=>!panels()['Land beside Dragonfly'] && !panels()['Kraken Mare']));
        await select('Cassini radar');
        await p.waitForFunction(()=>panels()['Back to model']);
      } else {
        await select('Kraken Mare');
        await context('rocky bank of Kraken Mare');
        await say('Show me nearby scenes');
        const passages=['Headland','Basin','Islands','Narrows'];
        await choose(passages);
        await shots('sea');
        await say('Open the last one');
        await p.waitForFunction(()=>panels()['Previous viewpoint']);
        await select('Previous viewpoint');
        await p.waitForFunction(()=>!panels()['Previous viewpoint'] && panels()['Browse passages']);
      }
      assert.deepEqual(guideErrors,[]);
      console.log(mode,'Titan choices passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.ORBIT_COUNT) {
      await say('Show me the orbital resonance of Jupiter’s moons');
      await context('4:2:1 illustration');
      await p.waitForTimeout(2300);
      if (process.env.ORBIT_ANGLE) {
        await p.waitForTimeout(2800);
        await say('Show me the next Io and Europa alignment');
        await context('Held at Io and Europa conjunction');
        await p.waitForTimeout(1300);
        await p.evaluate(()=>{
          const plane = scene.getObjectByName('resonance-plane-io');
          const sky = scene.getObjectByName('Room star field');
          const stars = sky?.quaternion.clone();
          window.angleSample = () => {
            const center = plane.getWorldPosition(scene.position.clone());
            const pole = plane.localToWorld(center.clone().set(0,1,0)).sub(center).normalize();
            const points = ['io','europa','ganymede'].map(id=>scene.getObjectByName('resonance-plane-'+id).children.find(o=>o.isGroup));
            return {
              sky: stars?.angleTo(sky.quaternion) ?? 0,
              anchor: eye.parent.worldToLocal(center.clone()).toArray(),
              local: points.map(g=>g.position.toArray()),
              eyes: eye.cameras.map(cam=>{
                const head = center.clone().setFromMatrixPosition(cam.matrixWorld);
                const bearing = v=>v.clone().sub(head).normalize();
                const moons=points.map(g=>g.getWorldPosition(center.clone()));
                const dots=moons.map(m=>m.clone().project(cam));
                return {
                  extent: Math.max(...['io','europa','ganymede'].map(id=>{
                    const path=scene.getObjectByName(id+' guide path');
                    const points=path.geometry.attributes.position;
                    const v=center.clone();
                    let edge=0;
                    for(let i=0;i<points.count;i++){
                      v.fromBufferAttribute(points,i).applyMatrix4(path.matrixWorld).project(cam);
                      edge=Math.max(edge,Math.abs(v.x),Math.abs(v.y),v.z>1||v.z< -1?Infinity:0);
                    }
                    return edge;
                  })),
                  opening: 90-bearing(center).negate().angleTo(pole)*180/Math.PI,
                  edge: Math.max(...dots.flatMap(p=>[Math.abs(p.x), Math.abs(p.y)])),
                  gap: bearing(moons[0]).angleTo(bearing(moons[1]))*180/Math.PI,
                };
              }),
            };
          };
        });
        const capture = async label => {
          if (process.env.SHOTS) await p.screenshot({path:'/tmp/'+process.env.SHOTS+'-'+(room?'room':'vr')+'-'+label+'.png'});
          const result = await p.evaluate(()=>angleSample());
          console.log(label, JSON.stringify(result));
          return result;
        };
        const first = await capture('arrival');
        assert.ok(first.eyes.every(e => Math.abs(Math.abs(e.opening)-58) < 1.3));
        assert.ok(first.eyes.every(e=>e.extent < .84));
        for (const [question, label, angle] of [
          ['Show the orbits edge on','edge',0],
          ['Show the orbits from above','above',90],
          ['Tilt the orbits','tilt',58],
        ]) {
          const start = await p.evaluate(()=>messages.length);
          await say(question);
          await p.waitForFunction(n=>messages.slice(n).some(m=>m.includes('Turning the model')),start);
          await p.waitForFunction(angle=>angleSample().eyes.every(e=>Math.abs(Math.abs(e.opening)-angle)<1.3),angle);
          await p.waitForTimeout(450);
          const view = await capture(label);
          assert.deepEqual(view.local,first.local);
          assert.ok(view.sky < .00001);
          assert.ok(view.anchor.every((v,i)=>Math.abs(v-first.anchor[i])<.00001));
          assert.ok(view.eyes.every(e=>e.edge<.95 && e.extent<.95));
        }
        // Tracking should change perspective without reorienting the model.
        const beforeLean = await p.evaluate(()=>({turn:eye.parent.quaternion.toArray(),gap:angleSample().eyes[0].gap}));
        await p.evaluate(()=>{ device.position.x += .18; });
        await p.waitForTimeout(450);
        const lean = await p.evaluate(()=>angleSample());
        assert.deepEqual(await p.evaluate(()=>eye.parent.quaternion.toArray()), beforeLean.turn);
        assert.ok(Math.abs(lean.eyes[0].gap-beforeLean.gap) > .01);
        await say('Resume');
        await p.waitForFunction(old=>Math.abs(angleSample().local[0][2]-old)>.1,first.local[0][2]);
        await say('Show the orbits from above');
        await p.waitForFunction(()=>angleSample().eyes.every(e=>Math.abs(e.opening)>88.6));
        const moving = await p.evaluate(()=>angleSample().local);
        await p.waitForTimeout(500);
        assert.notDeepEqual(await p.evaluate(()=>angleSample().local),moving);
        assert.deepEqual(guideErrors,[]);
        await browser.close();
        process.exit(0);
      }
      if (process.env.CALLISTO_LAP) {
        // A change of visibility also publishes a fresh scene description.
        // Check the reply to this request even if that description follows it.
        const ask = async (question, reply) => {
          const start = await p.evaluate(() => messages.length);
          await say(question);
          await p.waitForFunction(([i, text]) => messages.slice(i).some(m => m.includes(text)), [start, reply]);
        };
        await ask('Compare Callisto', 'mint arc');
        await ask('How far has Callisto gone?', 'outside the inner three');
        await p.waitForFunction(() => scene.getObjectByName('Callisto lap marker')?.position.z < -.35);
        await p.evaluate(() => {
          device.position.y += .8;
          device.position.z += 1;
          device.quaternion.set(-Math.sin(.18), 0, 0, Math.cos(.18));
        });
        await p.waitForTimeout(1200);
        const dot = fraction => {
          const a = 2*Math.PI*7.155/16.69*fraction;
          return [3.2*Math.cos(a),0,-3.2*Math.sin(a),2.15];
        };
        await select('Callisto comparison',dot(1));
        await p.waitForFunction(()=>scene.getObjectByName('Orbit count io').material.uniforms.completed.value===4);
        await select('Callisto comparison',dot(.5));
        await p.waitForFunction(()=>scene.getObjectByName('Orbit count io').material.uniforms.completed.value===2);
        if (process.env.CALLISTO_SHOT) await p.screenshot({path:process.env.CALLISTO_SHOT});
        await p.evaluate(() => trigger(1));
        await p.waitForTimeout(200);
        for (const fraction of [.46,.42,.38,.34,.3,.26,.22,.18]) {
          await p.evaluate(point=>aimAt('Callisto comparison',0,false,.22,point),dot(fraction));
          await p.waitForTimeout(100);
        }
        await p.evaluate(() => trigger(0));
        await p.waitForTimeout(400);
        const angle = await p.evaluate(()=>scene.getObjectByName('Callisto lap marker').rotation.y);
        assert.ok(Math.abs(angle - 2*Math.PI*7.155/16.69*.18)<.04, 'Dragged to '+angle);
        await ask('Pause after two Io orbits', 'Paused after 2 Io orbits');
        await p.waitForFunction(()=>scene.getObjectByName('Orbit count io').material.uniforms.completed.value===2);
        await ask('Hide Callisto', 'count is unchanged');
        await p.waitForFunction(() => !scene.getObjectByName('Callisto comparison'));
        assert.deepEqual(guideErrors, []);
        console.log('Callisto comparison passed');
        await browser.close();
        process.exit(0);
      }
      if (process.env.SPLIT_LINE) {
        await say('Show me all three moons in a line');
        await context('Held at Europa opposite Io and Ganymede.');
        const split = repeats => p.waitForFunction(n => {
          const line = scene.getObjectByName('Split alignment');
          return line?.visible && line.material.uniforms.repeats.value === n &&
            line.material.uniforms.strength.value > .99;
        }, repeats);
        await split(27);
        if(process.env.SPLIT_SHOT) await p.screenshot({path:process.env.SPLIT_SHOT});
        await say('Can all three line up on the same side?');
        await context('timing of their orbits');
        await say('Show me Io on the other side');
        await context('Held at Europa and Ganymede conjunction.');
        await split(8);
        assert.deepEqual(guideErrors, []);
        console.log(room ? 'Room' : 'VR', 'Split alignment passed');
        await browser.close();
        process.exit(0);
      }
      await say('Play one Ganymede lap');
      await context('Counting one Ganymede lap');
      await p.waitForFunction(()=>scene.getObjectByName('Orbit count io')?.material.uniforms.completed.value===1);
      await say('How many laps so far?');
      await context('Io 1, Europa 0, Ganymede 0.');
      const points=await p.evaluate(()=>['io','europa','ganymede'].map(id=>{
        const dots=scene.getObjectByName('Orbit count '+id);
        return dots.visible && eye.cameras.map(cam=>dots.getWorldPosition(scene.position.clone()).project(cam).toArray());
      }));
      await p.waitForFunction(()=>scene.getObjectByName('Conjunction count io')?.visible);
      await say('How many alignments so far?');
      await context('Neighboring conjunctions in the counted interval');
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/jupiter-count-'+(room?'ar':'vr')+'.jpg',quality:96});
      await p.waitForTimeout(900);
      await p.waitForFunction(()=>scene.getObjectByName('Gold mark io')?.visible);
      await p.evaluate(()=>aimAt('Gold mark io'));
      await p.waitForTimeout(160);
      await p.evaluate(()=>trigger(1));
      await p.waitForTimeout(130);
      await p.evaluate(()=>trigger(0));
      await context('Held at the Io and Europa conjunction');
      await p.waitForTimeout(250);
      await say('Why does this alignment matter?');
      await context('19.2 times as strong');
      await say('Show me their pull');
      await p.waitForFunction(()=>scene.getObjectByName('Gravity toward io')?.material.uniforms.force.value > .99999);
      await checkPullReturn(p, say, select);
      await say('Hide gravity arrows');
      await p.waitForFunction(()=>!scene.getObjectByName('Gravity toward io'));
      console.log('Count locations',points);
      assert.ok(points.every(pair=>pair && pair.every(v=>v.every(c=>Math.abs(c)<1))));
      await say('Replay this lap');
      await p.waitForFunction(()=>scene.getObjectByName('Orbit count io').material.uniforms.completed.value===0);
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.LINEUP) {
      const mode = room ? 'AR' : 'VR';
      const read = () => p.evaluate(() => ['io','europa','ganymede'].map(id => {
        const body = scene.getObjectByName('Tide portrait ' + id);
        const dot = scene.getObjectByName('Tide clock ' + id);
        const mark = body.getWorldPosition(scene.position.clone());
        return {
          views: eye.cameras.map(c=>mark.clone().project(c).toArray()),
          sweep: dot.material.uniforms.sweep.value, angle: dot.material.uniforms.angle.value, stretch: body.scale.x,
          count: dot.material.uniforms.completed.value,
          texture: body.material.map?.image?.width,
        };
      }));
      const hit = async name => {
        await p.evaluate(name=>aimAt('Tide portrait ' + name),name);
        await p.waitForTimeout(250);
        await p.evaluate(()=>trigger(1));
        await p.waitForTimeout(160);
      };
      await say('Compare the moons’ tides');
      await context('[Tidal comparison]');
      if (process.env.TIDE_SOUND) {
        await say('Show controls');
        await p.evaluate(()=>{
          const connect=GainNode.prototype.connect;
          GainNode.prototype.connect=function(dest,...rest){
            if(dest===this.context.destination){
              window.ear=this.context.createAnalyser();
              connect.call(this,ear);
              const split=this.context.createChannelSplitter(2);
              connect.call(this,split);
              window.tideEars=[0,1].map(channel=>{
                const analyser=this.context.createAnalyser();
                analyser.fftSize=4096;
                analyser.smoothingTimeConstant=0;
                split.connect(analyser,channel);
                return analyser;
              });
            }
            return connect.call(this,dest,...rest);
          };
        });
        await p.waitForFunction(()=>panels()['More controls'] || panels()['Enable illustrated tide sounds']);
        if (await p.evaluate(()=>!panels()['Enable illustrated tide sounds'])) await select('More controls');
        await select('Enable illustrated tide sounds');
        await say('What am I hearing?');
        await context('Io is the high note');
      }
      await say('Play one Ganymede lap');
      await context('Counting one Ganymede lap');
      await say('Hide controls');
      await p.waitForTimeout(3300);
      if (process.env.TIDE_SOUND) {
        const peak=await p.evaluate(()=>{
          const data=new Float32Array(ear.fftSize);
          ear.getFloatTimeDomainData(data);
          return Math.max(...data);
        });
        console.log(mode,'tide peak',peak);
        assert(peak>.0001);
        // The center portrait should cross the ears as the listener turns.
        for(const yaw of [.6,-.6,0]){
          await p.evaluate(a=>device.quaternion.set(0,Math.sin(a/2),0,Math.cos(a/2)),yaw);
          await p.waitForTimeout(450);
          const [left,right]=await p.evaluate(()=>tideEars.map(ear=>{
            const spectrum=new Float32Array(ear.frequencyBinCount);
            ear.getFloatFrequencyData(spectrum);
            return spectrum[Math.round(294*ear.fftSize/ear.context.sampleRate)];
          }));
          console.log(mode,'Europa stereo',yaw,left,right);
          if(yaw)assert((right-left)*Math.sign(yaw)>3);
          else assert(Math.abs(right-left)<1);
        }
        await say('Stop the music');
        await context('tide sounds off');
        await p.waitForFunction(()=>ear.context.state==='closed');
      }
      await p.screenshot({path:'/tmp/'+mode+'-lineup.jpg',quality:95});
      const first = await read();
      assert.deepEqual(first.map(v=>v.count),[0,0,0]);
      console.log(mode,JSON.stringify(first));
      for (const {views,texture} of first) {
        assert.ok(texture && views.length===2 && views.flat().every(v=>Math.abs(v)<1));
        assert.notEqual(views[0][0],views[1][0]);
      }
      await p.waitForTimeout(600);
      const next = await read();
      assert.ok(next.every((v,i)=>v.angle!==first[i].angle && v.stretch!==first[i].stretch));
      await say('Pause');
      await context('Moon orbits paused.');
      await p.waitForTimeout(350);
      const frozen = await read();
      await hit('europa');
      await p.evaluate(()=>aimAt('Tide portrait ganymede'));
      await p.waitForTimeout(350);
      await p.evaluate(()=>trigger(0));
      await p.waitForTimeout(300);
      const moved = await read();
      assert.notEqual(moved[1].angle,frozen[1].angle);
      await p.waitForTimeout(300);
      assert.equal((await read())[1].angle,moved[1].angle);
      console.log(mode,'paused drag passed');
      await hit('europa');
      await p.evaluate(()=>trigger(0));
      await context('The dashed outline');
      await p.waitForTimeout(2900);
      const closeCount=await p.evaluate(()=>scene.getObjectByName('Orbit count europa')?.material.uniforms.completed.value);
      assert.equal(closeCount,moved[1].count);
      await select('Back to comparison');
      await context('[Tidal comparison]');
      await p.waitForTimeout(2900);
      assert.equal((await read())[1].angle,moved[1].angle);
      assert.deepEqual((await read()).map(m=>m.count),moved.map(m=>m.count));
      await say('Compare circular orbits');
      await context('Circular comparison');
      if(process.env.TIDE_DIAL){
        await say('How do I turn the tracks?');
        await context('Turn the violet track');
        await say('Hide controls');
        await p.waitForTimeout(850);
        const hand = !!process.env.DIAL_HAND;
        if(hand){
          await p.evaluate(()=>{device.primaryInputMode='hand';device.hands.right.poseId='point';});
          await p.waitForTimeout(400);
        }
        const squeeze=v=>p.evaluate(([hand,v])=>hand?device.hands.right.updatePinchValue(v):trigger(v),[hand,v]);
        const aimDial=async angle=>{
          const n=await p.evaluate(([a,hand])=>{
            aimAt('Tide dial ganymede',0,hand,.22,[1.265*Math.cos(a),1.265*Math.sin(a),0]);
            return draws;
          },[angle,hand]);
          await p.waitForFunction(n=>draws>=n+3,n);
        };
        const before=await read();
        const sense=before[0].count>=2?-1:1;
        await aimDial(Math.PI);
        await squeeze(1);
        await p.waitForTimeout(180);
        for(let i=1;i<=20;i++)await aimDial(Math.PI+sense*i*Math.PI/40);
        const quarter=await read();
        await p.screenshot({path:'/tmp/'+mode+'-dial.jpg',quality:96});
        console.log(mode,hand?'pinch':'controller','quarter turn',quarter.map(item=>item.sweep));
        for(let i=0;i<3;i++)assert.ok(Math.abs(quarter[i].sweep-sense*2*Math.PI/2**i)<.08);
        for(let i=19;i>=0;i--)await aimDial(Math.PI+sense*i*Math.PI/40);
        await squeeze(0);
        await p.waitForTimeout(200);
        if(hand)await p.evaluate(()=>{device.primaryInputMode='controller';});
        const back=await read();
        for(let i=0;i<3;i++){
          assert.equal(back[i].sweep,0);
          assert.ok(Math.abs(Math.sin(back[i].angle-before[i].angle))<.08);
        }
      }
      await say('Resume');
      await p.waitForTimeout(2300);
      const circle = await read();
      await p.waitForTimeout(450);
      assert.ok((await read()).every((v,i)=>v.angle!==circle[i].angle && v.stretch===circle[i].stretch));
      await say('Show controls');
      await p.waitForTimeout(500);
      await select('Back to orbits');
      await p.waitForFunction(()=>!scene.getObjectByName('Tide comparison'));
      await select('Compare tides');
      await context('[Tidal comparison]');
      assert.deepEqual(guideErrors,[]);
      await say('Show me another scene');
      await context('The dashed outline marks a sphere');
      await p.waitForTimeout(2800);
      await say('Restore eccentric orbits');
      await context('Eccentric orbits.');
      await say('Resume');
      await p.waitForTimeout(800);
      await p.waitForFunction(()=>!!scene.getObjectByName('resonance-plane-io'));
      await p.evaluate(() => {
        window.ioMotion = [];
        const record = () => {
          const center = scene.getObjectByName('resonance-plane-io').children.find(o=>o.isGroup);
          const map = !!scene.getObjectByName('JIRAM 4.8 μm');
          const reference = !!scene.getObjectByName('Io equal-volume reference');
          ioMotion.push([Math.atan2(-center.position.z,center.position.x),map,reference]);
          if (!window.stopRecording) requestAnimationFrame(record);
        };
        record();
      });
      await p.waitForTimeout(450);
      await say('Show me another scene');
      await context('266 hot spots mapped');
      await p.waitForTimeout(450);
      const frames = await p.evaluate(() => { window.stopRecording=true; return ioMotion; });
      assert.ok(frames.every(([,map,reference])=>map!==reference));
      assert.ok(!frames[0][1] && frames.at(-1)[1]);
      const steps = frames.slice(1).map(([angle],i)=>{
        const d=angle-frames[i][0];
        return Math.atan2(Math.sin(d),Math.cos(d));
      });
      assert.ok(steps.every(d=>d>=0 && d<.2) && steps.reduce((a,b)=>a+b,0)>.2);
      console.log(mode,'Io layer switch',frames.length,'frames, largest step',Math.max(...steps));
      assert.deepEqual(guideErrors,[]);
      console.log(mode,'follow, Back, circles, resume, controls and discovery passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.TIDAL_VIEWS) {
      for (const name of ['Europa','Ganymede']) {
        await say('Show me ' + name + '’s tides');
        await context('The dashed outline');
        await p.waitForFunction(name=>!!scene.getObjectByName(name+' equal-volume reference'),name);
        await say('Show me tidal arrows');
        await context('Gold arrows point outward');
        await p.waitForFunction(()=>!!scene.getObjectByName('Jupiter tidal field'));
        await p.waitForTimeout(3100);
        // When looking straight along the Jupiter line the axes have
        // no readable projection. Capture the next side-on view.
        await p.waitForFunction(()=>{
          const field=scene.getObjectByName('Jupiter tidal field');
          const axis=scene.position.clone().set(1,0,0).transformDirection(field.matrixWorld);
          return eye.cameras.every(c=>{
            const ray=axis.clone().setFromMatrixPosition(field.matrixWorld).sub(axis.clone().setFromMatrixPosition(c.matrixWorld)).normalize();
            return Math.abs(ray.dot(axis))<.75;
          });
        });
        const views = await p.evaluate(name=>{
          const circle=scene.getObjectByName(name+' equal-volume reference');
          return eye.cameras.map(c=>circle.getWorldPosition(scene.position.clone()).project(c).toArray());
        },name);
        assert.ok(views.length===2 && views.flat().every(v=>Math.abs(v)<1), JSON.stringify(views));
        await p.waitForFunction(()=>['left','right'].every(side =>
          scene.getObjectByName('Controller grip '+side)?.visible === false));
        if (process.env.SHOTS) await p.screenshot({path:'/tmp/'+name+(room?'AR':'VR')+'-tides.jpg',quality:94});
        console.log(room?'AR':'VR',name,views);
        await say('Hide the tidal arrows');
        await p.waitForFunction(()=>!scene.getObjectByName('Jupiter tidal field'));
      }
      await say('Compare circular orbits');
      await context('Circular comparison');
      await p.waitForTimeout(800);
      await say('Pause the moons');
      await context('Moon orbits paused.');
      await p.evaluate(() => {
        window.angles = () => ['io','europa','ganymede'].map(id=>{
          const pos = scene.getObjectByName('resonance-plane-'+id).children.find(o=>o.isGroup).position;
          return Math.atan2(-pos.z,pos.x);
        });
        window.pointAcross = (dx,hand) => {
          const center = eye.parent.worldToLocal(scene.getObjectByName('target-ganymede').getWorldPosition(scene.position.clone()));
          const source = (hand ? device.hands : device.controllers).right;
          source.position.set(.22,1.35,-.23);
          center.x += dx;
          const d = center.sub(source.position).normalize();
          source.quaternion.set(d.y,-d.x,0,1-d.z).normalize();
        };
      });
      const read = () => p.evaluate(()=>angles());
      for (const hand of [false,true]) {
        if(hand) {
          await p.evaluate(()=>{device.primaryInputMode='hand';device.hands.right.poseId='point';});
          await p.waitForFunction(()=>Array.from(xr.getSession().inputSources).some(s=>s.hand));
        }
        await p.evaluate(hand=>pointAcross(0,hand),hand);
        if (!hand) {
          await p.waitForFunction(()=>scene.getObjectByName('Controller grip right')?.visible);
          assert.equal(await p.evaluate(()=>scene.getObjectByName('Controller grip left').visible),false);
          await p.waitForFunction(()=>!scene.getObjectByName('Controller grip right').visible);
          // Rotate without translating, then let the grip disappear before selection.
          await p.evaluate(()=>device.controllers.right.quaternion.set(0,1,0,0));
          await p.waitForFunction(()=>scene.getObjectByName('Controller grip right').visible);
          await p.evaluate(()=>pointAcross(0,false));
          await p.waitForFunction(()=>!scene.getObjectByName('Controller grip right').visible);
        }
        await p.waitForTimeout(450);
        const before = await read();
        const press = value => p.evaluate(([hand,v])=>hand ? device.hands.right.updatePinchValue(v) : trigger(v), [hand,value]);
        await press(1);
        await p.waitForTimeout(220);
        if (!hand) assert.equal(await p.evaluate(()=>scene.getObjectByName('Controller grip right').visible),true);
        await p.evaluate(async hand=>{
          for(let i=1;i<=18;i++){
            pointAcross(i*.01,hand);
            const last=draws;
            while(last===draws)await new Promise(requestAnimationFrame);
          }
        },hand);
        await p.waitForTimeout(300);
        const after=await read();
        const change=after.map((angle,i)=>Math.atan2(Math.sin(angle-before[i]),Math.cos(angle-before[i])));
        console.log(room?'AR':'VR',hand?'pinch':'trigger','focused drag',change);
        assert.ok(change[2]>.6 && change[2]<1.05);
        for (const [i,n] of [4,2].entries()) assert.ok(Math.abs(Math.sin((change[i]-change[2]*n)/2))<.001);
        await press(0);
        await p.waitForTimeout(350);
        assert.deepEqual(await read(),after);
        assert.ok(await p.evaluate(()=>!!scene.getObjectByName('Ganymede equal-volume reference')));
      }
      await say('Resume the moons');
      const released=await read();
      await p.waitForTimeout(500);
      assert.notDeepEqual(await read(),released);
      await p.evaluate(()=>pointAcross(0,true));
      await p.waitForTimeout(250);
      await p.evaluate(()=>device.hands.right.updatePinchValue(1));
      await p.waitForTimeout(850);
      const moving = await read();
      await p.evaluate(()=>pointAcross(.09,true));
      await p.waitForTimeout(400);
      const held = await read();
      const step = held[2]-moving[2];
      assert.ok(Math.abs(Math.atan2(Math.sin(step),Math.cos(step))-.404)<.08, 'late drag lost time');
      await p.waitForTimeout(350);
      assert.deepEqual(await read(),held);
      await p.evaluate(()=>device.hands.right.updatePinchValue(0));
      await p.waitForTimeout(500);
      assert.notDeepEqual(await read(),held);
      console.log('Focused pinch held live motion and resumed on release');
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.CASSINI) {
      if (!room) {
        await say('Land on Titan');
        await context('[VR · Titan]');
        await say('Is this where Dragonfly will land?');
        await context('Answer in place. NASA plans to land');
      }
      await say('Show me Dragonfly’s landing map');
      await context('Dragonfly · Landing region');
      const mark = async (x, y) => {
        await p.waitForTimeout(400);
        const uv = await p.evaluate(() => {
          const image = scene.getObjectByName('Telescope photograph');
          const ring = scene.getObjectByName('Telescope landmark');
          const { width, height } = image.geometry.parameters;
          const { offset, repeat } = image.material.map;
          return [offset.x + repeat.x * (.5 + ring.position.x / width),
            1 - offset.y - repeat.y * (.5 + ring.position.y / height)];
        });
        console.log('Landing map marker', uv);
        assert.ok(Math.abs(uv[0] - x) < .001 && Math.abs(uv[1] - y) < .001);
      };
      await say('Zoom in');
      await context('gold ring points into');
      await mark(.75, .15);
      await select('Selk Crater');
      await context('gold ring marks Selk Crater');
      await mark(.815, .074);
      await select('Open Selk radar');
      await context('Cassini radar at Selk');
      await select('Selk Crater');
      await context('Selk Crater enlarged');
      await mark(.48, .51);
      await say('Show me the dunes');
      await context('Linear dunes enlarged');
      await say('What are those lines?');
      await context('The straight square grid');
      await mark(.77, .865);
      await p.screenshot({path:'/tmp/radar-' + (room ? 'ar' : 'vr') + '.jpg',quality:95});
      await select('Back to landing map');
      await mark(.815, .074);
      await p.screenshot({path:'/tmp/selk-' + (room ? 'ar' : 'vr') + '.jpg',quality:95});
      const pose = () => p.evaluate(() => {
        const [left, right] = eye.cameras.map(c => scene.position.clone().setFromMatrixPosition(c.matrixWorld));
        const u = scene.getObjectByName('Titan surface').children[1].material.uniforms;
        return { eye: left.lerp(right, .5).toArray(), grid: u.gridCenter.value.toArray(), sea: u.mare.value };
      });
      if (room) {
        await say('Land there');
        await context('Select the star icon');
        assert.ok(await p.evaluate(() => !scene.getObjectByName('Titan surface') && !panels()['Visit illustrated dunes']));
      } else {
        await say('Land there');
        await context('back to the map');
        await p.waitForFunction(() => scene.getObjectByName('Dragonfly LV')?.material.uniforms.parked.value === 1);
        const site = await pose();
        assert.equal(site.sea, false);
        assert.deepEqual(site.grid, [0,0]);
        await p.waitForTimeout(550);
        assert.deepEqual(await pose(), site);
        await p.screenshot({path:'/tmp/vr-dunes56.jpg',quality:95});
        await select('Back to map');
        await context('gold ring marks Selk Crater');
        await mark(.815, .074);
      }
      await say('Back');
      await context(room ? 'room view' : '[VR · Titan]');
      if (!room) {
        await say('Show me Kraken Mare');
        await context('rocky bank of Kraken Mare');
        await say('Start flying');
        await context('Flying at Kraken Mare');
        await say('Is this water?');
        await context('Answer in place. Kraken Mare is a real sea');
        await say('Did Cassini see the reflection?');
        await context('Answer in place. Cassini caught sunlight');
      }
      await say('Show me Cassini radar');
      await context('Titan · Cassini radar');
      await say('Find Ligeia Mare');
      await context('gold ring marks Ligeia Mare');
      await say('Show me Cassini’s glint');
      await context('Titan · Near infrared');
      await say('Zoom in');
      await context('saturated Cassini');
      await say('Show me Kraken Mare on the map');
      await context('gold ring marks Kraken Mare');
      if (room) await say('Tilt the map');
      else await select('Kraken relief map');
      await context('Kraken Mare relief model');
      const relief = () => p.evaluate(() => {
        const table = scene.getObjectByName('Kraken relief');
        const {lift,marker,showPath} = table.material.uniforms;
        return [lift.value,marker.value.x,marker.value.y,showPath.value];
      });
      await p.waitForFunction(()=>scene.getObjectByName('Kraken relief')?.material.uniforms.lift.value===1);
      await p.screenshot({path:'/tmp/relief-'+(room?'ar':'vr')+'.jpg',quality:95});
      await p.evaluate(()=>aimAt('Kraken relief'));
      await p.waitForTimeout(200);
      await p.evaluate(()=>trigger(1));
      await p.waitForTimeout(120);
      await p.evaluate(()=>trigger(0));
      await context('Cassini radar crop');
      await p.waitForFunction(()=>scene.getObjectByName('Kraken relief').material.uniforms.lift.value===0);
      const start=await relief();
      assert.equal(start[3],false);
      await say('Follow the coast');
      await context('A marker follows');
      await p.waitForTimeout(1900);
      await say('Pause here');
      await context('Tap the map');
      await p.waitForTimeout(250);
      const held=await relief();
      assert.ok(held[3] && held[2]>start[2]);
      await say('Show the radar');
      await context('Cassini radar crop');
      await p.waitForTimeout(1400);
      assert.deepEqual(await relief(),[0,...held.slice(1)]);
      await p.screenshot({path:'/tmp/plate-'+(room?'ar':'vr')+'.jpg',quality:95});
      // Move along the actual radar track with a controller, without
      // toggling the relief or accidentally resuming playback.
      const aimRoute = (x, y) => p.evaluate(([x,y]) => aimAt('Kraken relief',0,false,.22,[
        ((x-1476)/768-.5)*1.36, (.5-(y-1351)/768)*1.36, 0,
      ]), [x,y]);
      await aimRoute(1886,1954);
      await p.waitForTimeout(240);
      await p.evaluate(()=>trigger(1));
      await p.waitForTimeout(200);
      for (const point of [[1906,1895],[1886,1825],[1847,1765],[1864,1692],[1854,1610]]) {
        await aimRoute(...point);
        await p.waitForTimeout(120);
      }
      await p.evaluate(()=>trigger(0));
      await p.waitForTimeout(350);
      const moved = await relief();
      console.log('Kraken after drag', moved);
      assert.equal(moved[0],0);
      assert.ok(Math.abs(moved[2] - (1-(1610-1351)/768)) < .025);
      await p.screenshot({path:'/tmp/seek-'+(room?'ar':'vr')+'.jpg',quality:95});
      await say('Jump to the middle');
      await p.waitForFunction(()=>Math.abs(scene.getObjectByName('Kraken relief').material.uniforms.marker.value.y - (1-(1765-1351)/768)) < .001);
      const middle = await relief();
      await p.waitForTimeout(400);
      assert.deepEqual(await relief(), middle);
      await aimRoute(1847,1765);
      await p.waitForTimeout(250);
      await p.evaluate(()=>trigger(1));
      await p.waitForTimeout(130);
      await p.evaluate(()=>trigger(0));
      await context('A marker follows');
      await p.waitForTimeout(900);
      assert.ok((await relief())[2]>middle[2]);
      console.log('Kraken route',start,held,await relief());
      await say('Show me Kraken Mare on the map');
      await context('gold ring marks Kraken Mare');
      if (!room) {
        await select('Hover over Kraken Mare');
        await context('Hovering at Kraken Mare');
        await p.waitForTimeout(800);
        const site = await pose();
        console.log('Headland from radar', site);
        assert.equal(site.sea, true);
        assert.deepEqual(site.grid, [0,-940]);
        await p.waitForTimeout(550);
        assert.deepEqual(await pose(), site);
        await p.screenshot({path:'/tmp/vr-coast56.jpg',quality:95});
        await p.evaluate(() => { device.position.x += .23; });
        await say('Back to the map');
        await context('gold ring marks Kraken Mare');
        await mark(.69,.66);
      }
      await say('Back');
      await context(room ? 'room view' : 'Hovering at Kraken Mare');
      if (!room) {
        await p.waitForTimeout(500);
        const returned = await pose();
        console.log('Back to original site', returned);
        assert.ok(Math.abs(returned.eye[0] + 26) < .01 && returned.eye[2] > 100);
      }
      assert.deepEqual(guideErrors, []);
      console.log(room?'AR':'VR','Stella Cassini radar, infrared and return passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.ARCHIVE) {
      await p.route('**/api/astronomy-news', route => route.abort());
      await say('Space news');
      await context('feed is unavailable');
      await say('Open the NASA archive');
      await context('NASA archive. Identify');
      await say('Show me the image');
      await context('SN 2023ono · Hubble');
      await say('Back to the story');
      await context('NASA archive. Identify');
      await say('Next story');
      await context('Valle Grande');
      assert.equal(await p.locator('dialog[open]').count(), 0);
      await say('Show me the Hubble image of the Orion Nebula');
      await context('Orion · Hubble');
      await context('Archive photograph');
      await say('Compare Hubble and Roman');
      await context('Roman infrared on the right');
      await say('Roman only');
      await context('Only Roman is visible');
      await say('Center the divider');
      await p.waitForFunction(()=>panels()['Center Orion divider']);
      await say('Show me the Hubble image');
      await context('Orion · Hubble');
      await say('Next photo');
      await context('Galactic center · Roman');
      await say('Where is Sagittarius A star?');
      await context('gold ring marks the direction');
      let release;
      const gate = new Promise(resolve => { release = resolve; });
      await p.route('**/fornax-spiral.webp', async route => {
        await gate;
        await route.continue();
      });
      await say('Show me the Roman image of Fornax A');
      await context('Fornax A · Roman');
      await say('Find the spiral');
      await context('NGC 1317 is the smaller spiral');
      // Compare the same crop in each eye before and after the native tile.
      await p.waitForFunction(() => {
        const map = scene.getObjectByName('Telescope photograph')?.material.map;
        return map?.image.src.endsWith('fornax-a.webp') && Math.abs(map.repeat.x - .064) < .00001;
      });
      const stereoCrop = async loaded => {
        await p.evaluate(loaded => {
          const mesh = scene.getObjectByName('Telescope photograph');
          const previous = mesh.onAfterRender;
          window.spiralEyes = [];
          mesh.onAfterRender = (renderer, _, cam) => {
            const gl = renderer.getContext();
            const program = gl.getParameter(gl.CURRENT_PROGRAM);
            const loc = gl.getUniformLocation(program, 'ready');
            if (!loc || gl.getUniform(program, loc)[1] !== loaded) return;
            const {x,y,z:w,w:h} = cam.viewport;
            const center = mesh.getWorldPosition(scene.position.clone()).project(cam);
            const pixels = new Uint8Array(512*512*4);
            gl.readPixels(x+(1+center.x)*w/2-256,y+(1+center.y)*h/2-256,512,512,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
            spiralEyes[eye.cameras.indexOf(cam)] = Array.from(pixels.filter((_,i) => i%4===1));
            if (spiralEyes[0] && spiralEyes[1]) mesh.onAfterRender = previous;
          };
        }, loaded);
        await p.waitForFunction(() => spiralEyes[0] && spiralEyes[1]);
        return p.evaluate(() => {
          if (!window.overviewEyes) { window.overviewEyes = spiralEyes; return; }
          return spiralEyes.map((pixels,i) => pixels.filter((v,j) => Math.abs(v-overviewEyes[i][j])>5).length);
        });
      };
      await stereoCrop(0);
      release();
      const changes = await stereoCrop(1);
      console.log(room?'AR':'VR','spiral detail pixels per eye',changes);
      assert.ok(changes.every(n => n>500));
      await say('Show me the Roman image of the Orion Nebula');
      await context('Orion · Roman');
      await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph').material.map.image.src.endsWith('roman-orion.jpg'));
      assert.ok(await p.evaluate(()=>!panels()['Sagittarius A*']));
      await say('Next image');
      await context('Orion · Hubble');
      await say('Back to the model');
      await context(room ? 'room view' : 'VR overview');
      assert.deepEqual(guideErrors, []);
      console.log('Stella archive passed without a feed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.S106) {
      await say('News about the Celestial Snow Angel');
      await context('separate Hubble view');
      await say('Show me the image');
      await context('S106 IR');
      await p.waitForFunction(() => scene.getObjectByName('Telescope photograph')?.material.map.image.src.endsWith('heic1118a.jpg'));
      await say('Find the young star');
      await context('dusty region');
      await say('Show me the right wing');
      await context('blue ripples');
      await say('Back to the story');
      await context('separate Hubble view');
      await say('Show me the Hubble image of S106');
      await context('S106 IR');
      assert.deepEqual(guideErrors, []);
      console.log(room ? 'AR' : 'VR', 'Stella followed the S106 feature and reopened the photograph by name');
      await browser.close();
      process.exit(0);
    }
    if (process.env.PHOTOS) {
      const mode = room ? 'AR' : 'VR';
      const log = async () => console.log(mode, await p.evaluate(() => messages.at(-1)?.slice(0,210)));
      for (const [topic, src] of [['supernovae','sn2023ono.jpg'],['Northern Coalsack','potm2612a.jpg'],['Roman','galactic_center_2k.jpg']]) {
        await say('News about ' + topic);
        await context('Spoken report');
        for(let i=0; i<10 && !(await p.evaluate(()=>messages.at(-1).includes('matching telescope photo'))); i++) {
          await say('Next story');
          await p.waitForTimeout(100);
        }
        const report = await p.evaluate(()=>messages.at(-1));
        assert.match(report,/matching telescope photo/);
        if (topic === 'supernovae') {
          await p.route('**/' + src, route => route.fulfill({status:503, body:''}));
          await say('Show me the image');
          await context('image failed to load');
          assert.equal(await p.evaluate(() => !!scene.getObjectByName('Telescope photograph')), false);
          await say('Back to the story');
          await p.waitForFunction(story => messages.filter(v => v===story).length >= 2, report);
          await p.unroute('**/' + src);
          await p.waitForTimeout(250);
        }
        const count = await p.evaluate(story => messages.filter(v => v === story).length, report);
        await say('Show me the image');
        await p.waitForTimeout(1200);
        await log();
        await context('[Headset photo]');
        const image = () => p.evaluate(() => {
          const m = scene.getObjectByName('Telescope photograph');
          return [m.material.map.image.src, m.material.map.repeat.x, m.geometry.parameters.width / m.geometry.parameters.height, eye.cameras.length];
        });
        const full=await image();
        assert.ok(full[0].endsWith(src) && full[1] === 1 && full[3] === 2);
        const shot = async suffix => p.screenshot({path:'/tmp/'+mode+'-'+topic+suffix+'.jpg',quality:95});
        await shot('-whole');
        await p.evaluate(()=>aimAt('Telescope photograph',.12));
        await p.waitForTimeout(180);
        await p.evaluate(()=>trigger(1));
        await p.waitForTimeout(120);
        await p.evaluate(()=>trigger(0));
        await context('A detail is enlarged');
        assert.equal((await image())[1], 1/3);
        await shot('-detail');
        await say(topic === 'Roman' ? 'Where is Sagittarius A star?' : topic === 'supernovae' ? 'Where is the supernova?' : 'Show me the first globule');
        await context('gold ring marks');
        await p.waitForFunction(() => scene.getObjectByName('Telescope landmark'));
        await shot('-marked');
        await say('Show me the full image');
        await context('Point and select');
        await p.waitForFunction(() => !scene.getObjectByName('Telescope landmark'));
        assert.equal((await image())[1],1);
        await say('Back to the story');
        await p.waitForFunction(([story,count]) => messages.filter(v => v===story).length > count, [report,count]);
        await p.waitForFunction(()=>!scene.getObjectByName('Telescope photograph'));
        console.log(mode, topic, 'full frame, selection and same story restored',full);
      }
      assert.deepEqual(guideErrors, []);
      await browser.close();
      process.exit(0);
    }
    if (process.env.MOON_LIFT) {
      await p.waitForFunction(()=>!!window.guide);
      try {
        const name=process.env.LIFT_WORLD || 'Europa';
        if(process.env.MOON_LIFT!=='direct'){
          await say('Show me Io and Europa lining up');
          await context('Held at Io and Europa conjunction.');
        }
        const plume = name === 'Io' && process.env.MOON_LIFT === 'direct';
        await say(plume ? 'Show me the plume on Io' : 'Land on '+name);
        await context('[VR · '+name+'] Hovering');
        if (plume) {
          await say('How high is that plume?');
          await context('Answer in place. Galileo saw a plume');
          await say('Why does it look like a fountain?');
          await context('a different volcano, Tvashtar');
          await say('How long does a grain stay up?');
          await context('seconds to watch');
          if (process.env.FOUNTAIN_SHOT) await p.screenshot({path:process.env.FOUNTAIN_SHOT});
          await say('Compare plume heights');
          await p.waitForFunction(()=>messages.some(m=>m.includes('Two simulated grains')));
          await p.waitForFunction(()=>scene.getObjectByName('Pillan plume path')?.material.uniforms.elapsed.value>240);
          if (process.env.PLUME_SHOT) await p.screenshot({path:process.env.PLUME_SHOT});
          await say('Hide plume paths');
          await p.waitForFunction(()=>!scene.getObjectByName('Pillan plume path'));
          await say('Show me Galileo’s photo of the plume');
          await context('Galileo imaged Io');
          await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph')?.material.map.image.width===1000);
          for(const [command,reply,side] of [
            ['Show me the shadow','Prometheus and its shadow are enlarged','lower'],
            ['Show me Pillan','Pillan is enlarged','upper']
          ]) {
            await say(command);
            await context(reply);
            await p.waitForFunction(side=>{
              const map=scene.getObjectByName('Telescope photograph').material.map;
              return map.repeat.x<.4 && (side==='lower' ? map.offset.y<.25 : map.offset.y>.42);
            },side);
            if(process.env.MOON_SHOTS)await p.screenshot({path:process.env.MOON_SHOTS+'/'+side+'.jpg',quality:95});
          }
          await say('Back to Io');
          await p.waitForFunction(()=>!scene.getObjectByName('Telescope photograph') && scene.getObjectByName('surface-tiles-io'));
          await p.waitForFunction(()=>panels().Leave?.material.depthTest === false && panels()['Back to model']?.material.depthTest === false);
        }
        await p.waitForTimeout(600);
        const sample=()=>p.evaluate(id=>{
          const group=scene.getObjectByName('surface-tiles-'+id);
          const head=eye.cameras[0].position.clone().lerp(eye.cameras[1].position,.5);
          const site=group?.worldToLocal(eye.parent.localToWorld(head))?.toArray();
          const phase=scene.getObjectByName('resonance-plane-europa')?.children.find(o=>o.isGroup).position.toArray();
          return {phase,site,scale:eye.parent.scale.x,ink:scene.getObjectByName('europa guide path')?.material.uniforms.reveal.value,ipd:eye.cameras[0].position.distanceTo(eye.cameras[1].position)};
        },name.toLowerCase());
        const start=await sample();
        const shot=async id=>{
          if(process.env.MOON_SHOTS) await p.screenshot({path:process.env.MOON_SHOTS+'/'+id+'.jpg',quality:94});
        };
        await shot('surface');
        if(process.env.MOON_LIFT==='moving'){
          await say('Resume the moons');
          await say('Show controls');
          await select('Rise from '+name);
        }else await say('Rise from '+name);
        await context('[VR · '+name+' ascent]');
        await p.waitForFunction(s=>eye.parent.scale.x>s*2,start.scale);
        await say('Pause ascent');
        await context('ascent] paused');
        const hold=await sample();
        await p.waitForTimeout(500);
        const later=await sample();
        assert.equal(later.scale,hold.scale);
        assert.ok(hold.site.every((v,i)=>Math.abs(v-later.site[i])<.00001));
        const travel=Math.hypot(...later.phase.map((v,i)=>v-hold.phase[i]));
        assert.ok(process.env.MOON_LIFT==='held'?travel<1e-6:travel>.001, 'check independent orbital motion '+travel);
        await say('Resume ascent');
        await p.waitForFunction(()=>eye.parent.scale.x>.1);
        const mid=await sample();
        await shot('mid');
        await p.waitForFunction(()=>eye.parent.scale.x>.75);
        await shot('leaving');
        await p.waitForFunction(name=>messages.at(-1).includes('From '+name+'.'),name,{timeout:25000});
        const end=await sample();
        assert.ok(Math.abs(end.scale-.9/.35)<1e-6);
        assert.equal(end.ink,1);
        await shot('end');
        await say('Back to my spot');
        await context('[VR · '+name+'] Hovering');
        await p.waitForTimeout(300);
        const returned=await sample();
        assert.ok(returned.site.every((v,i)=>Math.abs(v-start.site[i])<.00001));
        assert.ok([hold,mid,end,returned].every(v=>v.ipd>.05 && Math.abs(v.ipd-start.ipd)<1e-5));
        console.log({start,hold,mid,end,returned});
        assert.deepEqual(guideErrors,[]);
      } catch(e) {
        console.log(guideErrors,await p.evaluate(()=>[messages.slice(-4).map(s=>s.slice(0,185)),Object.keys(panels()),eye.parent.scale.x,xr.getSession().visibilityState]));
        throw e;
      }
      await browser.close();process.exit(0);
    }
    if (process.env.CYCLE_SITE) {
      await say('Show me Io and Europa lining up');
      await context('Held at Io and Europa conjunction.');
      await say('Land on Europa');
      await context('[VR · Europa] Hovering');
      await context('4:2:1 cycle');
      await context('Held at Io and Europa conjunction.');
      await say('Which moons are lining up?');
      await context('Io and Europa were aligned as seen from Jupiter’s center.');
      assert.doesNotMatch(await p.evaluate(() => messages.at(-1)), /gold/i);
      console.log(await p.evaluate(() => messages.at(-1)));
      await say('Where is Jupiter?');
      await context('In this Europa view');
      console.log(await p.evaluate(() => messages.at(-1)));
      // Pitch the headset toward the conjunction, then down to the ground.
      for (const angle of [34, -20]) {
        await p.evaluate(deg => {
          const half = deg * Math.PI / 360;
          device.quaternion.set(Math.sin(half), 0, 0, Math.cos(half));
        }, angle);
        await p.waitForTimeout(400);
        await say('What am I looking at?');
        const answer = await p.evaluate(() => messages.at(-1));
        console.log(answer);
        assert.match(answer, angle > 0 ? /From Europa when you asked, (Io|Jupiter) was in your line of sight/ : /below the local horizon/);
      }
      await p.evaluate(() => device.quaternion.set(0,0,0,1));
      assert.equal(await p.evaluate(() => !!scene.getObjectByName('Tide map')), false);
      await say('Show the orbit map');
      await context('The spoke marks your moon, Europa');
      await p.waitForFunction(() => scene.getObjectByName('Tide map')?.visible);
      const mapFrame = () => p.evaluate(() => {
        const map = scene.getObjectByName('Tide map');
        const u = map.children[0].material.uniforms;
        return {
          anchor: map.position.toArray(), focus: u.focus.value,
          source: u.source.value, width: u.arcWidth.value,
          moons: u.moon.value.map(v => v.toArray()),
          eyes: eye.cameras.map(c => c.position.toArray()),
        };
      });
      await p.waitForTimeout(450);
      const initial = await mapFrame();
      assert.equal(initial.focus, 1);
      assert.equal(initial.source, -1);
      await p.evaluate(() => aimAt('Tide dot io'));
      await p.waitForTimeout(200);
      await p.evaluate(() => trigger(1));
      await p.waitForTimeout(110);
      await p.evaluate(() => trigger(0));
      await p.waitForTimeout(420);
      const selected = await mapFrame();
      console.log('Tide comparison',selected);
      assert.equal(selected.source, 0);
      assert.ok(selected.width > 3.39);
      assert.deepEqual(selected.moons, initial.moons);
      await say('How much does it change?');
      await context('84 times');
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/europa-map.png'});
      await p.evaluate(() => aimAt('Tide dot io'));
      await p.waitForFunction(() => scene.getObjectByName('Tide map').children[0].material.uniforms.hover.value === 0);
      await p.evaluate(() => trigger(1));
      await p.waitForTimeout(160);
      const [x,y] = initial.moons[0];
      for (let i=1; i<=8; i++) {
        await p.evaluate(a => aimAt('Tide map',0,false,.22,[35*Math.cos(a),35*Math.sin(a),0]),
          Math.atan2(y,x) + i*Math.PI/16);
        await p.waitForTimeout(70);
      }
      await p.evaluate(() => trigger(0));
      await p.waitForTimeout(320);
      const turned = await mapFrame();
      const [u,v] = turned.moons[0];
      const angle = Math.atan2(x*v-y*u, x*u+y*v);
      console.log('Surface map turn',angle,turned.anchor,turned.moons);
      assert.ok(Math.abs(angle-Math.PI/2)<.04);
      assert.equal(turned.source, 0);
      assert.ok(turned.width < selected.width);
      assert.deepEqual(turned.anchor,initial.anchor);
      assert.deepEqual(turned.eyes,initial.eyes);
      await p.waitForTimeout(250);
      assert.deepEqual((await mapFrame()).moons,turned.moons);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/europa-map-turn.png'});
      for (const stop of ['weakest', 'strongest']) {
        await say('Show the ' + stop + ' tide');
        await context('Held at ' + stop + ' modeled tide between Io and Europa');
        const held = await mapFrame();
        assert.deepEqual(held.anchor, initial.anchor);
        assert.deepEqual(held.eyes, initial.eyes);
        assert.ok(stop === 'weakest' ? held.width < 1.27 : held.width > 3.39);
      }
      await say('Hide the orbit map');
      await p.waitForFunction(() => !scene.getObjectByName('Tide map'));
      await say('Resume the moons');
      await context('4:2:1 cycle');
      await say('Slow the moons down');
      await context('speed set to 0.5×');
      await say('Pause the moons');
      await context('Moon orbits paused.');
      await say('Land on Io');
      await context('[VR · Io] Hovering');
      await context('Moon orbits paused.');
      await say('Find Loki Patera');
      await context('Reading displayed. Selected on Io: Loki Patera');
      assert.deepEqual(guideErrors, []);
      console.log('VR resonance landing, sky and orbit readings, playback and return to Juno passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.MOON_STEP) {
      const name = process.env.MOON_STEP === '1' ? 'Europa' : process.env.MOON_STEP;
      await p.evaluate(id=>{window.terrainName='surface-tiles-'+id;},name.toLowerCase());
      await say(name==='Europa'?'Show me Jupiter from Europa':name==='Io'?'Land on Io':'Fly over '+name);
      await context('[VR · '+name+'] Hovering');
      await p.waitForTimeout(1400);
      const sample = () => p.evaluate(() => {
        const tiles=scene.getObjectByName(window.terrainName);
        const [l,r]=eye.cameras.map(c=>scene.position.clone().setFromMatrixPosition(c.matrixWorld));
        const ipd=l.distanceTo(r)/eye.parent.scale.x;
        const pos=tiles.worldToLocal(l.lerp(r,.5)).divideScalar(tiles.parent.geometry.parameters.radius);
        const forward=eye.getWorldDirection(scene.position.clone())
          .applyQuaternion(tiles.getWorldQuaternion(tiles.quaternion.clone()).invert());
        return {ipd,pos:pos.toArray(),forward:forward.toArray()};
      });
      const press=async()=>{
        await p.waitForTimeout(240);
        await p.evaluate(()=>trigger(1));
        await p.waitForTimeout(160);
        await p.evaluate(()=>trigger(0));
        await p.waitForTimeout(500);
      };
      const mark=async()=>{
        await p.evaluate(()=>{
          const c=device.controllers.right;
          c.position.set(-.27,1.25,-.24);
          const dir=scene.position.clone().set(-.48,-.42,-1).normalize();
          c.quaternion.set(dir.y,-dir.x,0,1-dir.z).normalize();
          const tiles=scene.getObjectByName(window.terrainName);
          window.contact=null;
          for(const mesh of tiles.children){
            if(mesh.userData.wrapped)continue;
            mesh.userData.wrapped=true;
            const raycast=mesh.raycast;
            mesh.raycast=function(ray,hits){
              const n=hits.length;
              raycast.call(this,ray,hits);
              if(Math.abs(eye.parent.worldToLocal(ray.ray.origin.clone()).x+.27)>.01)return;
              for(const hit of hits.slice(n))if(!window.contact || hit.distance<contact.distance)
                window.contact={distance:hit.distance,site:tiles.worldToLocal(hit.point.clone()).normalize().toArray()};
            };
          }
        });
        await press();
        console.log('Marker',await p.evaluate(()=>[messages.at(-1).slice(0,230),window.contact]),guideErrors);
        await context('Terrain marked');
        return p.evaluate(()=>contact.site);
      };
      const delta=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
      const normal=a=>a.map(x=>x/Math.hypot(...a));
      const start=await sample();
      await mark();
      assert.ok(delta(start.pos,(await sample()).pos)<.00005);
      await say('Cancel marker');
      await p.waitForFunction(()=>!scene.getObjectByName('Moon terrain marker'));
      for(const voice of [false,true]){
        const target=await mark();
        await say('Could I see Jupiter from that marker?');
        await context('From the marked spot at this moment in the model, Jupiter was');
        const preview = await p.evaluate(()=>messages.at(-1).split('Jupiter was ')[1].split('.')[0]);
        assert.ok(delta(start.pos,(await sample()).pos)<.00005);
        await say('Which moons are visible from there?');
        await context('From the marked spot at this moment in the model, among');
        if(voice)await say('Fly there');
        else {
          await p.evaluate(()=>{
            const icon=scene.getObjectByName('Moon terrain marker').children[0];
            icon.name='Selected terrain';
            aimAt('Selected terrain');
          });
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/moon-marker-vr.jpg'});
          await press();
        }
        await context('previous surface viewpoint');
        await p.waitForTimeout(550);
        const arrived=await sample();
        await say('Where is Jupiter?');
        await context('In this '+name+' view when you asked, Jupiter was');
        const reading = await p.evaluate(()=>messages.at(-1).split('Jupiter was ')[1].split('.')[0]);
        console.log({preview,reading});
        assert.equal(reading,preview);
        console.log(name,{voice,ipd:arrived.ipd,miss:delta(normal(arrived.pos),target)});
        assert.ok(delta(normal(arrived.pos),target)<.00005);
        assert.ok(delta(start.pos,arrived.pos)>.001);
        assert.ok(delta(start.forward,arrived.forward)<.03);
        assert.ok(Math.abs(arrived.ipd-.063)<.0001);
        await p.evaluate(()=>device.position.x+=.3);
        await p.waitForTimeout(400);
        assert.ok(Math.abs(3000*delta(arrived.pos,(await sample()).pos)-.3)<.03);
        if(voice) await say('Back to my spot');
        else {
          await say('Show controls');
          await select('Back to my spot');
        }
        await p.waitForTimeout(550);
        const restored=await sample();
        assert.ok(delta(restored.pos,start.pos)<.00005);
        assert.ok(delta(restored.forward,start.forward)<.0001);
      }
      await say('Back to orbit');
      await p.waitForFunction(()=>!scene.getObjectByName(window.terrainName));
      assert.deepEqual(guideErrors,[]);
      console.log('Stereo moon steps, cancel, return and exit passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.MOON_SITE) {
      // Orbit predicts the illustrated disk. After arrival the mesh can
      // reveal a ridge, so validate the extra terrain advice independently.
      const verifyArrival=(actual,forecast)=>{
        const caveat=' Local terrain may obscure the view.';
        if(actual===forecast || !forecast.endsWith(caveat))return assert.equal(actual,forecast);
        const geometry=forecast.slice(0,-caveat.length);
        assert.ok(actual.startsWith(geometry),actual);
        const advice=actual.slice(geometry.length);
        if(advice===' I could not find a clear view past the terrain here.')return;
        const exposed=/^ Look(?: (\d+)° (?:left|right) of its center and)? about (\d+)° above the horizon for the exposed part\.$/.exec(advice);
        assert.ok(exposed && Number(exposed[2])<=90,advice);
      };
      p.on('console',m=>{if(m.type()==='error' && /shader|THREE/.test(m.text()))guideErrors.push(m.text())});
      for (const name of ['Europa','Io','Ganymede','Callisto']) {
        const sample = () => p.evaluate(name=>{
          let root;
          scene.traverse(o=>{
            if(o.userData.destination?.id===name.toLowerCase() && o.isMesh && o.children.length) root=o;
          });
          const tiles=root.children.find(o=>o.isGroup);
          const [a,b]=eye.cameras.map(cam=>scene.position.clone().setFromMatrixPosition(cam.matrixWorld));
          const ipd=a.distanceTo(b)/eye.parent.scale.x;
          const point=root.worldToLocal(a.lerp(b,.5)).divideScalar(root.geometry.parameters.radius);
          return {ipd, pos:point.toArray(), tiles:tiles.visible && tiles.children.length};
        },name);
        await say(name==='Europa'?'Show me Jupiter from Europa':name==='Io'?'Land on Io':'Fly over '+name);
        await context('[VR · '+name+'] Hovering');
        await p.waitForTimeout(1450);
        const initial=await sample();
        assert.ok(initial.tiles>20 && Math.abs(initial.ipd-.063)<.0001);
        const image = await p.screenshot({path:'/tmp/vrsite'+name+'.jpg'});
        // Both halves should contain detailed terrain below the horizon.
        // A loaded mesh can still be discarded by the shared XR frustum.
        const detail = await p.evaluate(async data => {
          const img = new Image();
          img.src = 'data:image/jpeg;base64,'+data;
          await img.decode();
          const ctx = document.createElement('canvas').getContext('2d');
          ctx.canvas.width=1400;
          ctx.canvas.height=700;
          ctx.drawImage(img,0,0);
          return [0,700].map(x=>{
            const pixels = ctx.getImageData(x+470,450,170,190).data;
            let total=0;
            for(let i=1;i<pixels.length-32;i+=4) total+=Math.abs(pixels[i]-pixels[i+32]);
            return total*4/pixels.length;
          });
        },image.toString('base64'));
        assert.ok(detail.every(value=>value>1), 'missing stereo terrain '+detail);
        await say('Where is Jupiter?');
        await context('In this '+name+' view when you asked, Jupiter was');
        await p.evaluate(()=>device.quaternion.set(0,Math.sin(.4),0,Math.cos(.4)));
        await p.waitForTimeout(450);
        const distance=(a,b)=>3000*Math.hypot(...a.pos.map((v,i)=>v-b.pos[i]));
        const drift=distance(initial,await sample());
        assert.ok(drift<.2,'head turn moved the hover site '+drift);
        await p.evaluate(()=>device.quaternion.set(0,0,0,1));
        await p.waitForTimeout(1350);
        await say('Show controls');
        await select('Start flying');

        await context('Flying on a fixed bearing');
        await p.waitForTimeout(1200);
        const travel=distance(initial,await sample());
        assert.ok(travel>1);
        await say('Stop');
        await context('Hovering above the surface');
        const held=await sample();
        await p.waitForTimeout(400);
        assert.ok(distance(held,await sample())<.01);
        await say('Show controls');
        await select('Back to model');
        await p.waitForFunction(()=>!panels()['Back to model'] && eye.parent.scale.x>.01);
        await context('last viewpoint on this moon is saved');
        await say('Can I see Jupiter from there?');
        await context('From the marked spot in this model');
        const predicted=await p.evaluate(()=>messages.at(-1).split('Jupiter was ')[1]);
        assert.ok(predicted && await p.evaluate(()=>eye.parent.scale.x>.01));
        const x=await p.evaluate(()=>device.position.x+=.1);
        await p.waitForFunction(x=>Math.abs((eye.cameras[0].position.x+eye.cameras[1].position.x)/2-x)<.001,x);
        await say('Take me back to my spot');
        await context('[VR · '+name+'] Hovering');
        await p.waitForTimeout(400);
        const restored=await sample();
        const offset=distance(held,restored);
        console.log('Return offset',name,offset);
        assert.ok(offset<.01,'return missed saved site');
        await say('Where is Jupiter?');
        await context('In this '+name+' view when you asked, Jupiter was');
        verifyArrival(await p.evaluate(()=>messages.at(-1).split('Jupiter was ')[1]),predicted);
        await say('Go back to orbit');
        await p.waitForFunction(()=>eye.parent.scale.x>.01);
        // Replace the saved position with a fresh, off-centre controller pick.
        await p.waitForFunction(id=>{
          const target=scene.getObjectByName('target-'+id);
          return panels()['Return to my spot'] && target && Math.abs(target.scale.x / eye.parent.scale.x-.35)<.001;
        },name.toLowerCase());
        const placement=await p.evaluate(id=>{
          const sphere=scene.getObjectByName('target-'+id);
          return eye.parent.worldToLocal(sphere.getWorldPosition(scene.position.clone())).toArray();
        },name.toLowerCase());
        assert.ok(Math.abs(placement[0]-x)<.01 && Math.abs(placement[2]+1.6)<.01,
          'moon should be in front immediately after pulling back '+placement);
        await p.evaluate(id=>aimAt(id,.15),name.toLowerCase());
        await p.waitForTimeout(180);
        await p.evaluate(()=>trigger(1));
        await p.waitForTimeout(140);
        await p.evaluate(()=>trigger(0));
        await context('Site marked on the rotating moon');
        await p.waitForFunction(()=>panels()['Visit marked site']);
        await p.waitForTimeout(350);
        await say('Can we see Jupiter from that spot?');
        await context('From the marked spot in this model');
        const forecast=await p.evaluate(()=>messages.at(-1).split('Jupiter was ')[1]);
        assert.ok(forecast);
        await say('Land here');
        await context('[VR · '+name+'] Hovering');
        await p.waitForTimeout(500);
        assert.ok(distance(held,await sample())>1);
        await say('Where is Jupiter?');
        await context('In this '+name+' view when you asked, Jupiter was');
        const actual=await p.evaluate(()=>messages.at(-1).split('Jupiter was ')[1]);
        console.log(name,'picked site',forecast,actual);
        verifyArrival(actual,forecast);
        await say('Go back to orbit');
        await p.waitForFunction(()=>eye.parent.scale.x>.01);
        await say('Find a spot with Jupiter on the horizon');
        await p.waitForFunction(()=>panels()['Visit marked site']);
        await say('Can we see Jupiter from there?');
        await context('From the marked spot in this model, Jupiter was crossing');
        await say('Land here');
        await context('[VR · '+name+'] Hovering');
        await p.waitForTimeout(400);
        await say('Where is Jupiter?');
        await context('In this '+name+' view when you asked, Jupiter was crossing');
        await say('Go back to orbit');
        await p.waitForFunction(()=>eye.parent.scale.x>.01);
        await say('Show controls');
        await select('Back to Jupiter');
        await p.waitForFunction(()=>panels()['4 : 2 : 1 resonance']);
        console.log(name,{drift,travel,ipd:initial.ipd,tiles:initial.tiles,detail});
      }
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.COAST_CRAFT) {
      const grid=()=>p.evaluate(()=>scene.getObjectByName('Titan surface').children[1].material.uniforms.gridCenter.value.toArray());
      const shore=()=>p.waitForFunction(()=>!!panels()['Fly over Kraken Mare']);
      const parked=()=>p.waitForFunction(()=>scene.getObjectByName('Dragonfly LV')?.visible);
      await say('Show me Kraken Mare');
      await shore();
      await say('Show me the narrows');
      await p.waitForTimeout(950);
      const start=await grid();
      await say('Inspect Dragonfly');
      await context('Beside the parked Dragonfly');
      await parked();
      await p.waitForTimeout(650);
      if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'-xr.png'});
      await say('Back to my spot');
      await shore();
      assert.deepEqual(await grid(),start);
      await say('Show me Dragonfly’s drill');
      await parked();
      await p.waitForFunction(()=>scene.getObjectByName('Dragonfly LV')?.material.uniforms.craftFocus.value===3);
      if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'-xr-drill.png'});
      await say('Back to my spot');
      await shore();
      assert.deepEqual(await grid(),start);
      assert.deepEqual(guideErrors,[]);
      console.log('Stereo shore position after both returns',start);
      await browser.close();
      process.exit(0);
    }
    if (process.env.TITAN_READINGS) {
      const ask = async text => {
        await say(text);
        return p.evaluate(()=>messages.at(-1));
      };
      await say('Land on Titan');
      await context('[VR · Titan]');
      await p.waitForTimeout(500);
      await say('Show me the Huygens photo');
      await context('Huygens photographed Titan');
      await say('Compare the pebbles');
      await context('The models are life-size');
      await p.waitForFunction(()=>scene.getObjectByName('Huygens size comparison'));
      const sizes=await p.evaluate(()=>[15,4].map(width=>{
        const mesh=scene.getObjectByName('Huygens model '+width+' cm');
        mesh.geometry.computeBoundingBox();
        const bounds=mesh.geometry.boundingBox;
        const point=x=>eye.parent.worldToLocal(mesh.localToWorld(scene.position.clone().set(x,0,0)));
        return point(bounds.min.x).distanceTo(point(bounds.max.x));
      }));
      assert.ok(Math.abs(sizes[0]-.15)<.00001 && Math.abs(sizes[1]-.04)<.00001,JSON.stringify(sizes));
      await say('Back to the photo');
      await p.waitForFunction(()=>!scene.getObjectByName('Huygens size comparison'));
      await p.waitForTimeout(400);
      const frame=await p.evaluate(()=>{
        const photo=scene.getObjectByName('Telescope photograph');
        return [photo.material.map.image.naturalWidth,photo.material.map.repeat.x,photo.material.map.repeat.y];
      });
      console.log('Huygens DISR image and crop',frame);
      assert.deepEqual(frame,[546,310/546,624/693]);
      await select('Photo credits');
      await p.waitForFunction(() => !!scene.getObjectByName('Photo attribution'));
      assert.ok(await p.evaluate(() => {
        const credit = scene.getObjectByName('Photo attribution');
        const photo = scene.getObjectByName('Telescope photograph');
        return credit.position.y - credit.geometry.parameters.height / 2 > photo.geometry.parameters.height / 2;
      }), 'credits overlap the Huygens photograph');
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/huygens-credits.jpg',quality:95});
      await select('Hide credits');
      await p.waitForFunction(() => !scene.getObjectByName('Photo attribution'));
      await say('Zoom in');
      await context('Detail selected');
      await select('Full image');
      await p.waitForFunction(() => !panels()['Full image'] && panels()['Back to surface']);
      await select('Back to surface');
      await context('[VR · Titan]');
      const here=await ask('Where is Dragonfly?');
      const high=await ask('How high are we?');
      console.log(here,high);
      assert.match(here,/6.5 m away horizontally/);
      assert.match(high,/above the dunes/);
      await say('Start flying');
      await context('Flying over the dunes on a fixed heading');
      await p.waitForTimeout(3000);
      await say('Take me back to Dragonfly');
      await context('Stationary surface view');
      assert.match(await ask('Where is Dragonfly?'),/6.5 m away horizontally/);
      await say('Show me Kraken Mare');
      await context('rocky bank of Kraken Mare');
      assert.match(await ask('How did those cliffs form?'), /We imagined these cliffs at Kraken Mare/);
      await say('Show me Vid Flumina');
      await context('Vid Flumina feeds Ligeia Mare');
      await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph')?.material.map?.image?.naturalWidth===1400);
      await say('Zoom in');
      await context('Detail selected');
      await select('Full image');
      await select('Back to surface');
      await context('rocky bank of Kraken Mare');
      assert.match(await ask('Why are some patches smoother?'), /We imagined this wind/);
      assert.match(await ask('Did Cassini see fog here?'), /near Titan’s south pole/);
      assert.match(await ask('Lift the mist'), /Lifting the simulated low mist/);
      await p.waitForFunction(()=>scene.getObjectByName('Titan surface').children[1].material.uniforms.lowMist.value===0);
      await say('Fly over the waves');
      await context('Flying at Kraken Mare');
      await p.waitForTimeout(4700);
      const speed=await ask('How fast are we flying?');
      console.log(speed,await ask('How far to shore?'));
      assert.match(speed,/simulated ground speed/);
      await say('Stop');
      await context('Hovering at Kraken Mare');
      assert.match(await ask('How fast are we going?'), /ground speed was zero/);
      await say('Show me the narrows');
      await context('Hovering over the narrows');
      await p.waitForTimeout(550);
      const glint = await ask("Why can't I see the glint?");
      assert.equal(await ask('Look at the reflection'), glint);
      console.log(glint);
      assert.match(glint, /15 degrees to your left.*ridge blocks direct sunlight/);
      await p.evaluate(()=>device.quaternion.set(0,Math.sin(.3),0,Math.cos(.3)));
      await p.waitForTimeout(450);
      assert.match(await ask('Where is the reflection?'), /19 degrees to your right.*ridge blocks/);
      await p.evaluate(()=>device.quaternion.set(0,0,0,1));
      await p.waitForTimeout(450);
      assert.match(await ask('How fast are we going?'), /ground speed was zero/);
      assert.match(await ask('What is below us?'), /liquid below/);
      await say('Start flying');
      await context('Flying at Kraken Mare');
      await say('Take me to the headland');
      await context('Hovering at Kraken Mare');
      assert.match(await ask('How fast are we going?'), /ground speed was zero/);
      await p.waitForFunction(() => panels()['Previous viewpoint']);
      await say('Back to my spot');
      await p.waitForFunction(() => !panels()['Previous viewpoint'] && panels()['Fly over Kraken Mare']);
      assert.match(await ask('How fast are we going?'), /ground speed was zero/);
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.PACE) {
      await say('Show me the orbital resonance of Jupiter’s moons');
      await context('4:2:1 illustration');
      await p.waitForTimeout(1800);
      await checkMoonReading(p, true);
      await say('Show controls');
      await p.waitForTimeout(400);
      await select('Show gravity arrows');
      await p.waitForFunction(()=>panels()['Show strongest pull'] && panels()['Show weakest pull']);
      await p.waitForTimeout(450);
      assert.ok(await p.evaluate(()=>panels()['Hide gravity arrows'] && panels().Leave && !panels()['Compare tides']));
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/controls41'+room+'.jpg'});
      await select('Compare accelerations');
      await p.waitForFunction(() => panels()['Show equal forces'] &&
        scene.getObjectByName('Gravity toward io')?.material.uniforms.response.value === 1);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/acceleration-'+room+'.jpg'});
      await select('Show equal forces');
      await p.waitForFunction(() => scene.getObjectByName('Gravity toward io')?.material.uniforms.response.value === 0);
      await select('Show strongest pull');
      await context('Held at strongest modeled pull between Io and Europa');
      await say('How hard are they pulling on each other?');
      await context('19.2 times');
      await say('Show controls');
      await p.waitForTimeout(400);
      const held = await p.evaluate(() => scene.getObjectByName('resonance-plane-io').children.find(o=>o.isGroup).position.toArray());
      for (const names of ['Europa and Ganymede', 'Io and Ganymede', 'Io and Europa']) {
        await select('Switch to ' + names);
        await p.waitForFunction(ids => ids.every(id => scene.getObjectByName('Gravity toward ' + id)), names.toLowerCase().split(' and '));
        assert.deepEqual(await p.evaluate(() => scene.getObjectByName('resonance-plane-io').children.find(o=>o.isGroup).position.toArray()), held);
      }
      await select('Hide gravity arrows');
      await p.waitForFunction(()=>panels()['Show gravity arrows'] && panels()['Compare tides']);
      await say('Resume the moons');
      await say('Slow down');
      await context('speed set to 0.5×');
      await say('Show controls');
      await select('Normal speed');
      await context('speed set to 1×');
      await select('Half speed');
      await context('speed set to 0.5×');
      await say('Back to normal speed');
      await context('speed set to 1×');
      assert.deepEqual(guideErrors, []);
      console.log(room?'AR':'VR', 'voice and controller moon speed passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.IO_DESCENT) {
      await say('Show me Loki Patera');
      await context('Reading displayed. Selected on Io: Loki Patera');
      await say('Pause');
      await p.waitForTimeout(500);
      await say('Can I see Jupiter from there?');
      await context('From the marked spot in this model');
      const predicted = await p.evaluate(()=>messages.at(-1).split('Jupiter was ')[1]);
      await say('Land here');
      await context('[VR · Io] Hovering');
      await p.waitForTimeout(1000);
      await say('Where is Jupiter?');
      await context('In this Io view when you asked, Jupiter was');
      const actual = await p.evaluate(()=>messages.at(-1).split('Jupiter was ')[1]);
      console.log('Loki',predicted,actual);
      assert.equal(actual,predicted);
      const eyeOnIo = () => p.evaluate(()=>{
        let globe;
        scene.traverse(o=>{if(o.userData.destination?.id==='io' && o.geometry?.type==='SphereGeometry')globe=o;});
        const position = camera=>scene.position.clone().setFromMatrixPosition(camera.matrixWorld);
        const midpoint = position(eye.cameras[0]).lerp(position(eye.cameras[1]),.5);
        return globe.worldToLocal(midpoint).normalize().toArray();
      });
      const local = await eyeOnIo();
      console.log('Io local',local);
      assert.ok(Math.abs(Math.asin(local[1])*180/Math.PI-12.7)<.005);
      assert.ok(Math.abs((360-Math.atan2(local[2],-local[0])*180/Math.PI)%360-308.7)<.005);
      await p.screenshot({path:'/tmp/VR-loki47.jpg',quality:95});
      await say('Why does Io have volcanoes?');
      await context('Answer in place. Europa and Ganymede');
      await say('Is this lava real?');
      await context('The glowing cracks here are imagined');
      await say('Show me Io flex');
      await p.waitForFunction(()=>!!panels()['Return to my spot']);
      await say('Take me back to my spot');
      await context('[VR · Io] Hovering');
      await p.waitForTimeout(900);
      const returned = await eyeOnIo();
      assert.ok(local.every((v,i)=>Math.abs(v-returned[i])<.0001));
      await say('Go back to orbit');
      await p.waitForFunction(()=>!!panels()['Return to my spot']);
      assert.deepEqual(guideErrors,[]);
      await browser.close();
      process.exit(0);
    }
    if(process.env.JIRAM){
      await say('Which hot spot is brightest on Io?');
      await context('Answer in place. Loki Patera ranks 1 of 266');
      await say('Show me the brightest hot spot on Io');
      await context('Selected on Io: Loki Patera');
      const observe=async code=>{
        const index=ioCatalog.findIndex(row=>row[0]===code);
        await context('Reading displayed. Selected on Io: '+ioCatalog[index][4]);
        const sample=()=>p.evaluate(id=>{
          const map=scene.getObjectByName('JIRAM 4.8 μm');
          const center=map.getWorldPosition(scene.position.clone());
          const local=scene.position.clone().fromBufferAttribute(map.geometry.attributes.position,id);
          const point=map.localToWorld(local.clone());
          const views=eye.cameras.map(cam=>{
            const pos=scene.position.clone().setFromMatrixPosition(cam.matrixWorld);
            const facing=map.worldToLocal(pos).sub(local).normalize().dot(local);
            return {facing,screen:point.clone().project(cam).toArray(),center:center.clone().project(cam).toArray()};
          });
          const sky=scene.getObjectByName('Room star field');
          return {views,chosen:map.material.uniforms.chosen.value,orbit:map.parent.parent.position.toArray(),
            anchor:eye.parent.worldToLocal(center).toArray(),sky:sky?.quaternion.toArray()};
        },index);
        const first=await sample();
        await p.waitForTimeout(420);
        const after=await sample();
        console.log(code,after.views.map(v=>v.facing));
        assert.notDeepEqual(first.orbit,after.orbit);
        if(!room)assert.ok(first.sky.every((x,i)=>Math.abs(x-after.sky[i])<1e-6));
        assert.ok(first.anchor.every((x,i)=>Math.abs(x-after.anchor[i])<1e-5));
        for(const frame of [first,after]){
          assert.equal(frame.chosen,index);
          assert.equal(frame.views.length,2);
          for(const {screen,center,facing} of frame.views){
            assert.ok(facing>.8&&screen.every(x=>Math.abs(x)<1));
            assert.ok(screen[2]<center[2]);
          }
        }
        if(process.env.SHOTS)await p.screenshot({path:'/tmp/site-'+(room?'ar':'vr')+code+'.jpg',quality:96});
      };
      await observe(207);
      await say('Show me Io flex');
      await context('The dashed outline marks a sphere');
      await say('Back to the reading');
      await observe(207);
      await say('Show me the spacecraft image');
      await context('Compare the islands at Loki Patera');
      await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph')?.material.map.image.width===651);
      await say('Zoom in');
      await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph').material.map.repeat.x<.4);
      await say('Show the full image');
      await p.waitForFunction(()=>scene.getObjectByName('Telescope photograph').material.map.repeat.x===1);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/io-loki-'+(room?'ar':'vr')+'.jpg',quality:95});
      await say('Back to Io');
      await context('Selected on Io: Loki Patera');
      await say('Why is that spot so bright?');
      await context('Answer in place. Loki Patera averaged 46.5 GW/μm');
      await say('Is it erupting now?');
      await context('earlier flybys');
      await say('Tell me about Chors Patera');
      await context('exposed lava');
      await say('Compare this and Pele');
      await context('4.1 times the reading for Pele');
      await say('Show me the next brightest');
      await observe(146);
      await say('Find Pele on Io');
      await observe(173);
      await say('Pause');
      await context('Moon orbits paused.');
      const orbit=()=>p.evaluate(()=>scene.getObjectByName('JIRAM 4.8 μm').parent.parent.position.toArray());
      const held=await orbit();
      await say('Find Loki Patera');
      await context('Reading displayed. Selected on Io: Loki Patera');
      assert.deepEqual(await orbit(),held);
      // A deliberate drag during acquisition should leave the globe where
      // the visitor placed it. The pending turn must not take over again.
      await say('Find Pele on Io');
      await context('Turning the model to the selected reading.');
      // Aim off the globe before pressing. A ray left on Io after the
      // photo comparison scrubs its orbital clock instead of moving it.
      await p.evaluate(()=>{
        device.controllers.right.quaternion.set(0,1,0,0);
        device.controllers.right.position.set(.22,1.3,-.25);
      });
      await p.waitForTimeout(80);
      await p.evaluate(()=>trigger(1));
      await p.waitForTimeout(220);
      await p.evaluate(()=>device.controllers.right.position.x+=.08);
      await p.waitForTimeout(220);
      await p.evaluate(()=>device.controllers.right.position.x+=.20);
      await p.waitForTimeout(300);
      await p.evaluate(()=>trigger(0));
      const pose=()=>p.evaluate(()=>{
        const map=scene.getObjectByName('JIRAM 4.8 μm');
        const center=eye.parent.worldToLocal(map.getWorldPosition(scene.position.clone()));
        return [...center.toArray(),...eye.parent.quaternion.toArray()];
      });
      const manual=await pose();
      assert.ok(manual[0]>.1);
      await p.waitForTimeout(1400);
      const final=await pose();
      assert.ok(manual.every((v,i)=>Math.abs(v-final[i])<1e-5));
      assert.deepEqual(await orbit(),held);
      assert.deepEqual(guideErrors,[]);
      console.log('Headset JIRAM comparison and follow-up passed');
      await browser.close();
      process.exit(0);
    }
    const spinTest=async()=>{
      const version=()=>p.evaluate(()=>scene.getObjectByName('Rotor paths').parent.geometry.attributes.position.version);
      const parked=await version();
      if(process.env.XR_SOUND){
        await p.evaluate(()=>{
          window.hubs=[];
          const create=AudioContext.prototype.createPanner;
          AudioContext.prototype.createPanner=function(){
            const hub=create.call(this);
            hubs.push(hub);
            return hub;
          };
        });
        await say('Show controls');
        await p.waitForTimeout(450);
        await select('Enable illustrated '+(room?'Dragonfly':'Titan')+' sounds');
      }
      await say('Spin the rotors');
      await p.waitForFunction(()=>messages.some(s=>s.includes('Starting the rotor demonstration')));
      await p.waitForTimeout(1350);
      assert.ok(await version()>parked+5);
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/spin-'+room+'.jpg',quality:96});
      if(process.env.XR_SOUND){
        await p.waitForFunction(()=>hubs.length===4 && hubs.every(h=>h.context.state==='running'));
        const turn=async yaw=>{
          await p.evaluate(a=>device.quaternion.set(0,Math.sin(a/2),0,Math.cos(a/2)),yaw);
          await p.waitForTimeout(650);
          return p.evaluate(()=>hubs.map(h=>h.positionX.value));
        };
        const left=await turn(-.65),right=await turn(.65);
        console.log({room,left,right});
        assert.ok(left.every((x,i)=>right[i]-x>.35));
        await turn(0);
        await say('Mute '+(room?'Dragonfly':'Titan')+' sounds');
        await p.waitForFunction(()=>hubs[0].context.state==='closed');
      }
      await say('Stop the rotors');
      await p.waitForFunction(()=>messages.some(s=>s.includes('Rotor demonstration off')));
      await p.waitForTimeout(1450);
      const held=await version();
      await p.waitForTimeout(500);
      assert.equal(await version(),held);
      await say('Show controls');
      await p.waitForTimeout(500);
    };
    const inspectParts = async () => {
      await say('Show me the rotors');
      await context('Rotor assemblies highlighted');
      await p.waitForTimeout(450);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/'+(room?'AR':'VR')+'-rotors.jpg',quality:96});
      await say('What do those do?');
      await context('That makes eight');
      if(room)await spinTest();
      await say('Highlight the dish');
      await context('High-gain antenna highlighted');
      await p.waitForTimeout(400);
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/'+(room?'AR':'VR')+'-antenna.jpg',quality:96});
      await say('Clear highlight');
      await p.waitForFunction(()=>messages.some(s=>s.includes('Highlight cleared')));
    };
    if(process.env.MINIATURE){
      await say('Show me Titan in infrared');
      await context('Cassini infrared selected');
      await say('Inspect Dragonfly');
      await context('Dragonfly miniature ready');
      await inspectParts();
      await say('Back to Titan');
      await context('Cassini infrared selected');
      assert.deepEqual(guideErrors,[]);
      console.log('Stella miniature and return to infrared passed');
      await browser.close();
      process.exit(0);
    }
    if(process.env.DUNE_SITE){
      await say('Land on Titan');
      await context('inspect Dragonfly');
      const position = () => p.evaluate(()=>{
        const [l,r]=eye.cameras.map(c=>scene.position.clone().setFromMatrixPosition(c.matrixWorld));
        return {ipd:l.distanceTo(r),point:l.lerp(r,.5).toArray(),turn:eye.getWorldDirection(scene.position.clone()).toArray()};
      });
      const press=async()=>{
        await p.waitForTimeout(200);
        await p.evaluate(()=>trigger(1));
        await p.waitForTimeout(140);
        await p.evaluate(()=>trigger(0));
        await p.waitForTimeout(450);
      };
      const mark=async()=>{
        await p.evaluate(()=>{
          const c=device.controllers.right;
          c.position.set(-.27,1.25,-.24);
          const dir=scene.position.clone().set(-.62,-.19,-1).normalize();
          c.quaternion.set(dir.y,-dir.x,0,1-dir.z).normalize();
        });
        await press();
        console.log('Mark',await p.evaluate(()=>[messages.at(-1).slice(-220),!!scene.getObjectByName('Dune marker')]),guideErrors);
        await context('Dune marked');
      };
      await p.waitForTimeout(500);
      const original=await position();
      await mark();
      assert.deepEqual(await position(),original);
      await say('Cancel marker');
      await p.waitForFunction(()=>!scene.getObjectByName('Dune marker'));
      await mark();
      const aim = await p.evaluate(()=>{
        const icon=scene.getObjectByName('Dune marker').children[0];
        icon.name='Selected dune';
        const point=icon.position.toArray();
        aimAt('Selected dune');
        return point;
      });
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/dune-marker-vr.jpg'});
      await press();
      console.log('stepped',original,aim,await position(),guideErrors);
      await context('previous dune viewpoint');
      const landed=await position();
      for(const i of [0,2])assert.ok(Math.abs(landed.point[i]-aim[i])<.001);
      assert.ok(Math.abs(landed.ipd-original.ipd)<.0001);
      assert.deepEqual(landed.turn,original.turn);
      await p.evaluate(()=>device.position.x+=.27);
      await p.waitForTimeout(400);
      assert.ok(Math.abs((await position()).point[0]-landed.point[0]-.27)<.001);
      await say('Back to my spot');
      await context('inspect Dragonfly');
      await p.waitForTimeout(500);
      const restored=await position();
      assert.ok(restored.point.every((v,i)=>Math.abs(v-original.point[i])<.001));
      await mark();
      await say('Land there');
      await context('previous dune viewpoint');
      await p.waitForTimeout(300);
      const firstSite = await position();
      assert.ok(firstSite.point[2]<-3);
      await mark();
      await say('Land there');
      await context('previous dune viewpoint');
      await p.waitForTimeout(400);
      const secondSite = await position();
      assert.ok(secondSite.point[2] < firstSite.point[2]-1);
      await say('Back to my spot');
      await p.waitForTimeout(500);
      assert.ok((await position()).point.every((v,i)=>Math.abs(v-firstSite.point[i])<.001));
      await say('Back to my spot');
      await p.waitForTimeout(500);
      assert.ok((await position()).point.every((v,i)=>Math.abs(v-original.point[i])<.001));
      assert.deepEqual(guideErrors,[]);
      console.log('VR dune selection, cancel, controller and spoken arrival, tracking and return passed');
      await browser.close();
      process.exit(0);
    }
    if(process.env.DRAGONFLY){
      // Give the session's one-link-per-frame queue time to finish. Each
      // rendered program must share a reference with its preparation material.
      await p.evaluate(async () => {
        for (let i=0; i<14; i++) await new Promise(resolve => scene.__r3f.root.getState().gl.xr.getSession().requestAnimationFrame(resolve));
      });
      await say('Land on Titan');
      await context('inspect Dragonfly');
      await p.waitForFunction(() => scene.getObjectByName('Dragonfly LV')?.visible);
      const prepared = await p.evaluate(() => {
        const gl = scene.__r3f.root.getState().gl;
        const shared = [];
        scene.getObjectByName('Titan surface').traverseVisible(mesh => {
          if (!mesh.material?.isShaderMaterial) return;
          const program = gl.properties.get(mesh.material).currentProgram;
          shared.push(program?.usedTimes >= 2);
        });
        return shared;
      });
      assert.deepEqual(prepared, Array(6).fill(true), 'Sky, sand, three rock fields and Dragonfly reuse XR programs');
      const position = () => p.evaluate(() => {
        const [left,right] = eye.cameras.map(c=>scene.position.clone().setFromMatrixPosition(c.matrixWorld));
        const ipd = left.distanceTo(right);
        const v = left.lerp(right,.5).sub(scene.getObjectByName('Dragonfly LV').position);
        return { angle:Math.atan2(v.x,v.z), distance:Math.hypot(v.x,v.z), ipd };
      });
      const original = await position();
      await say('Show me the skids');
      await context('Beside the parked Dragonfly');
      await p.waitForFunction(()=>messages.some(s=>s.includes('Landing skids highlighted')));
      await say('Back to my spot');
      await context('Stationary surface view');
      await say('Inspect Dragonfly');
      await context('Beside the parked Dragonfly');
      await say('Where is Dragonfly headed?');
      await context('NASA plans to land');
      await say('How big is Dragonfly?');
      await context('3.85 metres');
      await say('Show me the rotors');
      await context('Rotor assemblies highlighted');
      await p.waitForFunction(()=>scene.getObjectByName('Rotor paths')?.visible);
      if(process.env.SCOUT){
        const read=()=>p.evaluate(()=>{
          const body=scene.getObjectByName('Dragonfly LV');
          return {
            t:body.material.uniforms.scoutTime.value,
            point:body.position.toArray(),
            eyes:eye.cameras.map(c=>[...c.matrixWorld.elements]),
            clip:eye.cameras.map(c=>body.position.clone().project(c).toArray()),
          };
        });
        const wash = () => p.evaluate(() => {
          const m = scene.getObjectByName('Rotor wash');
          return [m.visible, m.material.uniforms.strength.value, m.material.uniforms.seconds.value];
        });
        await say('Test the sand');
        await p.waitForFunction(()=>scene.getObjectByName('Rotor wash')?.material.uniforms.strength.value>.92);
        await say('Less rotor wash');
        await p.waitForFunction(()=>scene.getObjectByName('Rotor wash').material.uniforms.strength.value<.3);
        await say('More rotor wash');
        await p.waitForFunction(()=>scene.getObjectByName('Rotor wash').material.uniforms.strength.value>.9);
        await say('Stop the rotors');
        await p.waitForFunction(()=>!scene.getObjectByName('Rotor wash').visible);
        await say('Show the original sand');
        await p.waitForFunction(()=>scene.getObjectByName('Dragonfly LV').material.uniforms.originalBed.value);
        await say('Show the sand marks');
        await p.waitForFunction(()=>{
          const u=scene.getObjectByName('Dragonfly LV').material.uniforms;
          return !u.originalBed.value && u.washLevel.value>.3 && u.washMap.value?.isDataTexture;
        });
        const before=await read();
        await say('Fly Dragonfly');
        await p.waitForFunction(()=>messages.some(s=>s.includes('Starting the scouting flight')));
        const at=t=>p.waitForFunction(v=>scene.getObjectByName('Dragonfly LV').material.uniforms.scoutTime.value>=v,t);
        const observe=async t=>{
          await at(t);
          const sample=await read();
          assert.deepEqual(sample.eyes,before.eyes);
          if(t>=7)assert.ok(await p.evaluate(()=>{
            const u=scene.getObjectByName('Dragonfly flight path').material.uniforms;
            const craft=scene.getObjectByName('Dragonfly LV');
            return u.elapsed.value===craft.material.uniforms.scoutTime.value &&
              eye.cameras.every(cam=>u.skid.value.clone().project(cam).distanceTo(craft.position.clone().project(cam))<1e-6);
          }));
          assert.ok(sample.clip.every(([x,y,z])=>Math.abs(x)<.8 && Math.abs(y)<.8 && z<1));
          console.log(sample.t,sample.point,sample.clip[0]);
          if(process.env.SHOTS)await p.screenshot({path:'/tmp/dragonfly-vr-'+t+'.jpg',quality:95});
        };
        await say('Show the rotors');
        await context('Blue follows one upper blade tip');
        await observe(3);
        assert.ok(await p.evaluate(()=>{
          const paths=scene.getObjectByName('Rotor paths');
          const exposure=scene.getObjectByName('Rotor exposure');
          return paths.visible && paths.material.uniforms.angle.value===exposure.material.uniforms.angle.value;
        }));
        await say('Hide the rotor tracks');
        await p.waitForFunction(()=>!scene.getObjectByName('Rotor paths').visible);
        assert.equal((await wash())[0],true);
        await say('Pause flight');
        await p.waitForTimeout(600);
        const still=await read();
        const grains=await wash();
        await say('Show the flight path');
        await p.waitForFunction(()=>scene.getObjectByName('Dragonfly flight path'));
        await say('How high is Dragonfly?');
        await context('meters above the dunes');
        await say('How fast is it flying?');
        await context('meters per second');
        await p.waitForTimeout(600);
        assert.deepEqual(await read(),still);
        assert.deepEqual(await wash(),grains);
        const aimAtTime = t => p.evaluate(t => {
          const path = scene.getObjectByName('Dragonfly flight path');
          const {position,station} = path.geometry.attributes;
          const i = station.array.findIndex((v,i) => i%3 === 1 && v === t);
          aimAt(path.name, 0, false, .22, Array.from(position.array.slice(i-1,i+2)));
        },t);
        await aimAtTime(14);
        await p.waitForTimeout(350);
        await p.evaluate(()=>trigger(1));
        for (const t of [14, 13, 12, 13, 14]) {
          await aimAtTime(t);
          await p.waitForTimeout(320);
          const high=await read();
          console.log('Selected flight time in VR',t,high.t);
          assert.ok(Math.abs(high.t-t)<.1);
          assert.deepEqual(high.eyes,before.eyes);
          assert.equal((await wash())[0],false);
        }
        await p.evaluate(()=>trigger(0));
        await p.waitForTimeout(200);
        await aimAtTime(12);
        await p.waitForTimeout(400);
        assert.ok(Math.abs((await read()).t-14)<.1, 'Released trigger still moves aircraft');
        // Changing observers at the summit must not restart the flight
        // or rotate either eye. The existing stationary checks resume below.
        const summit = await read();
        await say('Follow Dragonfly');
        await p.waitForFunction(() => {
          const craft = scene.getObjectByName('Dragonfly LV').position;
          const eyePose = eye.cameras[0].matrixWorld.elements;
          return Math.hypot(eyePose[12]-craft.x, eyePose[14]-craft.z) < 6;
        });
        await p.waitForTimeout(350);
        const alongside = await read();
        assert.equal(alongside.t, summit.t);
        assert.deepEqual(alongside.point, summit.point);
        assert.ok(Math.abs((await position()).distance - 3.35*1.48) < .01);
        for (const [i, matrix] of alongside.eyes.entries()) {
          assert.deepEqual(matrix.slice(0,12), summit.eyes[i].slice(0,12));
          assert.ok(matrix[13] > summit.eyes[i][13]+4);
        }
        await p.evaluate(()=>device.quaternion.set(0,Math.sin(.4),0,Math.cos(.4)));
        await p.waitForTimeout(400);
        const looking = await read();
        assert.notDeepEqual(looking.eyes, alongside.eyes);
        assert.deepEqual(looking.point, alongside.point);
        assert.ok(Math.abs((await position()).ipd - original.ipd)<1e-6);
        await p.evaluate(()=>device.quaternion.set(0,0,0,1));
        await say('Watch from the dunes');
        await p.waitForFunction(() => {
          const craft = scene.getObjectByName('Dragonfly LV').position;
          const eyePose = eye.cameras[0].matrixWorld.elements;
          return Math.hypot(eyePose[12]-craft.x, eyePose[14]-craft.z) > 15;
        });
        await p.waitForTimeout(300);
        assert.deepEqual(await read(), summit);
        await say('Jump to 4 seconds');
        await context('Paused at 4.0 seconds');
        await p.waitForFunction(()=>scene.getObjectByName('Dragonfly LV').material.uniforms.scoutTime.value===4);
        await say('Resume flight');
        for(const t of [7,11,14,18,22,25,27])await observe(t);
        await p.waitForFunction(()=>!scene.getObjectByName('Rotor exposure'));
        assert.deepEqual((await read()).point,before.point);
        await say('Back to my spot');
        await context('Stationary surface view');
        assert.deepEqual(guideErrors,[]);
        console.log('Flight, stationary stereo eyes, landing and return passed');
        await browser.close();
        process.exit(0);
      }
      await spinTest();
      const start = await position();
      for (let i=1;i<=8;i++) {
        if(i===1) await select('Step right around Dragonfly');
        else await say('Step right');
        await p.waitForTimeout(350);
        const here = await position();
        assert.ok(Math.cos(here.angle-start.angle-i*Math.PI/4)>.9999, JSON.stringify({i,here,start}));
        assert.ok(Math.abs(here.distance-3.35)<.002 && Math.abs(here.ipd-start.ipd)<.0001);
        assert.ok(await p.evaluate(()=>scene.getObjectByName('Rotor paths').visible));
        if (process.env.SHOTS) await p.screenshot({path:'/tmp/step-'+i+'.jpg',quality:96});
      }
      await say('Step left');
      await p.waitForTimeout(350);
      assert.ok(Math.cos((await position()).angle-start.angle+Math.PI/4)>.9999);
      await inspectParts();
      await p.waitForFunction(()=>!scene.getObjectByName('Rotor paths').visible);
      await say('Back to my spot');
      await context('Stationary surface view');
      await p.waitForTimeout(250);
      const restored = await position();
      assert.ok(Math.abs(original.distance-restored.distance)<.002 && Math.abs(original.angle-restored.angle)<.001);
      assert.deepEqual(guideErrors,[]);
      console.log('VR Stella approach and return passed');
      await browser.close();
      process.exit(0);
    }
    if(process.env.VOYAGER){
      await say('Send a signal to Voyager');
      await context('Model ready');
      await say('Show me the arrival');
      await context('Held at 24.0');
      await p.waitForFunction(()=>scene.getObjectByName('Signal clock').material.map.image._label.startsWith('24:00'));
      const error = await p.evaluate(()=>{
        const point=scene.getObjectByName('Radio signal').getWorldPosition(scene.position.clone());
        const feed=scene.getObjectByName('Voyager 1').localToWorld(scene.position.clone().set(0,2.2,0));
        return point.distanceTo(feed)/eye.parent.scale.x;
      });
      console.log('Signal to dish error in meters',error);
      assert.ok(error<1e-5);
      await say('Inspect Voyager');
      await context('Inspecting the NASA spacecraft');
      assert.match(await p.evaluate(()=>guide.clientTools.navigate_to_planet({name:'Earth'})),/already handled/);
      await say('Send a reply');
      await context('reply.');
      await say('Go back');
      await context('VR overview');
      await select('Leave');
      await p.waitForFunction(()=>window.finished);
      assert.deepEqual(guideErrors,[]);
      console.log('VR signal, arrival, voice inspection and return passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.BANDS) {
      await say('Show me Titan in infrared');
      await context('Cassini infrared selected');
      assert.match(await p.evaluate(()=>guide.clientTools.navigate_to_moon({name:'Titan'})), /already handled/);
      await say('Show me nearby scenes');
      await context('Visible haze');
      await say('Bring the haze back');
      await context('Illustrated visible haze');
      await say('Why is Titan orange?');
      assert.match(await p.evaluate(()=>guide.clientTools.explore_scene({scene:'titan-infrared'})), /Keep the current view/);
      console.log('Stella switched Titan spectra and revealed headset actions');
      await select('Leave');
      await p.waitForFunction(()=>window.finished);
      assert.deepEqual(guideErrors, []);
      await p.close();
      await browser.close();
      process.exit(0);
    }
    const feed = p.waitForResponse(r => r.url().endsWith('/api/astronomy-news'));
    await say('What’s new in space?');
    const stories = await (await feed).json();
    assert.ok(stories.length > 1);
    await context(stories[0].link);
    assert.match(await p.evaluate(()=>guide.clientTools.navigate_to_sun()), /already handled/);
    await say('Next story');
    await context(stories[1].link);
    await say('Previous story');
    await context(stories[0].link);
    assert.ok(await p.evaluate(()=>!panels()['Fly home']));
    await p.route('**/api/astronomy-news', route=>route.fulfill({status:503,json:[]}));
    await say('Space news');
    await context('Do not guess');
    await p.unroute('**/api/astronomy-news');
    console.log('VR spoken news, page changes and feed outage passed');
    await say('Hide controls');
    await context('Hiding optional controls');
    await p.waitForFunction(() => panels().Leave && panels()['Stop Stella']);
    await say('Show controls');
    await context('Revealing the headset controls');
    await say('Show me Europa and Ganymede lining up');
    await context('Held at Europa and Ganymede conjunction.');
    await context('Europa and Ganymede are aligned.');
    await say('Resume');
    await context('Eccentric orbits.');
    await say('Hide controls');
    await p.waitForFunction(() => !panels()['Circular orbits'] && panels()['Stop Stella'] && panels().Leave);
    await say('Show controls');
    await p.waitForFunction(() => panels()['Circular orbits']);

    await say('Freeze there');
    await context('Paused model, angles seen from Jupiter');
    const heldReading = await p.evaluate(() => messages.at(-1));
    assert.match(heldReading, /Next neighboring pair/);
    await say('Resume the moons');
    await context('Eccentric orbits.');
    assert.doesNotMatch(await p.evaluate(() => messages.at(-1)), /Paused model/);
    await say('Compare circular orbits');
    await context('Circular comparison.');
    assert.match(
      await p.evaluate(() => guide.clientTools.navigate_to_planet({ name: 'Mars' })),
      /already handled/,
    );
    await say('Show me Io and Europa lining up');
    await context('Held at Io and Europa conjunction.');
    await context('Io and Europa are aligned. Europa and Ganymede are about 90° apart.');
    // The opening Europa–Ganymede stop is at 16 s. The inner pair
    // meets at 24 s, then again at 8 s across the cycle boundary.
    await context('Next neighboring pair to line up on forward playback: Io and Europa.');
    await say('Next alignment');
    await context('Approaching Io and Europa conjunction.');
    await context('Held at Io and Europa conjunction.');
    await context('Next neighboring pair to line up on forward playback: Europa and Ganymede.');
    await say('Resume');
    await context('Circular comparison.');
    await say('Show me Io');
    await p.evaluate(() => guide.clientTools.navigate_to_moon({ name: 'Io' }));
    await context('flew to Io');
    await say('Restore eccentric orbits');
    await context('Eccentric orbits.');
    assert.match(await p.evaluate(() => messages.at(-1)), /flew to Io/);
    await p.waitForFunction(() => eye.parent.scale.x < 0.6 && panels()["↩ Jupiter"]);
    await context('266 hot spots');
    await say('Show me why Io has volcanoes');
    await say('Show me Io at its closest');
    await context('Held at Io’s closest point to Jupiter.');
    await p.waitForFunction(() => scene.getObjectByName('Io equal-volume reference'));
    await say('Show me Io at its farthest');
    await context('Held at Io’s farthest point from Jupiter.');
    await say('Resume');
    await p.waitForFunction(() => scene.getObjectByName('Io equal-volume reference') && !scene.getObjectByName('JIRAM 4.8 μm'));
    await say('Find Loki Patera');
    await context('Selected on Io: Loki Patera (JRM207)');
    await p.waitForFunction(()=>panels()['Loki Patera · 46.5 GW/μm']);
    assert.match(await p.evaluate(()=>guide.clientTools.navigate_to_moon({name:'Io'})),/already handled/);
    await say('Show me Jupiter’s tides');
    await context('4:2:1 illustration');
    await say('Find Pele on Io');
    await context('Selected on Io: Pele (JRM173)');
    await p.waitForFunction(()=>panels()['Pele · 11.3 GW/μm']);
    await say('Show me Jupiter’s tides');
    await context('flew to Jupiter');
    await say('Show me Io’s volcanoes');
    await context('266 hot spots');
    await say('Show me Io crossing Jupiter from Europa');
    await context('[Io transit]');
    await say('Pause');
    await context('Paused.');
    await say('Resume');
    await context('Playing.');
    await context('fully projected');
    await context('Blue follows the light blocked by Io');
    await context('shadow falls on Jupiter’s observer-facing hemisphere');
    await say('Replay the Io transit');
    await context('disks are separate');
    await say('Land on Titan');
    await context('[VR · Titan]');
    await say('Start flying');
    await context('Flying over the dunes on a fixed heading');
    await say('Stop');
    await context('Hovering over the dunes');
    await say('Land here');
    await context('Stationary surface view');
    await say('Show me Kraken Mare');
    await context('rocky bank of Kraken Mare');
    await say('Fly over the waves');
    await context('Flying at Kraken Mare');
    await say('Stop');
    await context('Hovering at Kraken Mare');
    await say('Take me to the shore');
    await context('rocky bank of Kraken Mare');
    await say('Pause');
    await context('Waves paused');
    await say('Why can’t I see Saturn from Titan?');
    assert.match(await p.evaluate(()=>guide.clientTools.navigate_to_planet({name:'Saturn'})), /Answer in place/);
    assert.ok(await p.evaluate(()=>!!scene.getObjectByName('Titan surface')));
    await say('Go back');
    await p.evaluate(()=>guide.clientTools.go_back({}));
    await context('[Io transit]');
    await say('Show controls');
    await p.waitForFunction(()=>panels()['Return to shore']);
    await say('Take me back to my spot');
    await context('Waves paused');
    await say('Show me this from orbit');
    await context('flew to Titan, a moon of Saturn');
    assert.match(await p.evaluate(()=>guide.clientTools.go_back({})),/already handled/);
    await say('Take me back to my spot');
    await context('Waves paused');
    for (const [i, cue] of [
      'Illustrated organic dunes',
      '[VR · Europa]',
      '[Io transit]',
      'Staged solar eclipse on Europa',
      '4:2:1 illustration',
      '[Tidal comparison]',
      'The dashed outline marks a sphere',
      '266 hot spots mapped',
      '[VR · Io]',
      '[VR · Ganymede]',
      '[VR · Callisto]',
      'rocky bank of Kraken Mare',
    ].entries()) {
      await say(i ? 'Show me another scene' : 'Surprise me');
      assert.match(await p.evaluate(()=>guide.clientTools.explore_scene({scene:'discover'})), /already handled/);
      await context(cue);
      await p.waitForTimeout(1500);
    }
    console.log('VR discovery loop returned to the shore');
    await select('Leave');
    await p.waitForFunction(() => window.finished);
    assert.ok(fallback.includes('/xr-input/generic-trigger/profile.json'), JSON.stringify(fallback));
    assert.ok(fallback.includes('/xr-input/generic-trigger/right.glb'));
    assert.deepEqual(guideErrors, []);
    await p.close();
    console.log('Scripted headset guide passed');
  }
  const headsetContext = await browser.newContext({
    serviceWorkers: process.env.XR_BOOT && !process.env.XR_OFFLINE ? 'block' : 'allow',
    baseURL: base.href,
    viewport: process.env.XR_OFFLINE && process.env.SOFTWARE_RENDERING
      ? {width:800,height:400} : {width:1400,height:700},
  });
  const page = await headsetContext.newPage();
  const errors = [];
  page.on('console',m=>{if(m.type()==='error' && /shader|THREE/i.test(m.text()))errors.push(m.text().slice(0,400))});
  page.on('pageerror', (e) => errors.push(e.message));
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  page.setDefaultTimeout(process.env.SOFTWARE_RENDERING ? 45000 : 11000);
  await page.addInitScript({ content: runtime + '\n;(' + install.toString() + ')(false)' });
  // Hold an emulated microphone prompt across session exit. Do not touch
  // physical audio or allow a real conversation connection.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: () =>
          new Promise((resolve) => {
            window.finishMic = () =>
              resolve({
                getAudioTracks() {
                  return this.getTracks();
                },
                getTracks: () => [
                  {
                    stop() {
                      window.stopped = true;
                    },
                  },
                ],
              });
          }),
      },
    });
  });
  await page.routeWebSocket(/.*/, (ws) => {
    errors.push('Unexpected WebSocket');
    ws.close();
  });
  // Simulate a headset with access to this host only. Regression: losing
  // the public controller registry used to disable every trigger press.
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return url.origin === base.origin ? route.continue() : route.abort();
  });
  page.on('response', (response) => {
    if (response.url().includes('/xr-input/') && !response.ok())
      errors.push(response.status() + ' ' + response.url());
  });
  // Wait for a controller poll between aim, press and release, even
  // during startup or when a terrain frame takes longer than a press.
  const pressController = async (id, lift = 0, local) => {
    for (const step of ['aim', 1, 0]) {
      const before = await page.evaluate(([step, id, lift, local]) => {
        if (step === 'aim') aimAt(id, lift, false, .22, local);
        else trigger(step);
        return draws;
      }, [step, id, lift, local]);
      await page.waitForFunction(n => !xr.isPresenting || draws >= n + 3, before);
    }
  };
  if (process.env.XR_BOOT) {
    const leaveWithController = async () => {
      await pressController('Leave');
      await page.waitForFunction(() => !xr.isPresenting);
    };
    // Watch every tab, including the retiring copy during takeover.
    const uploads = [];
    headsetContext.on('request', request => {
      if (new URL(request.url()).pathname === '/api/ar-log') uploads.push(request.method());
    });
    await page.route('**/api/ar-log**', route => route.abort());
    // An installed launch must acquire exactly one session before the
    // heavy scene graph is fetched. Keep the XR runtime and real renderer.
    await page.addInitScript(() => {
      const start = navigator.xr.requestSession.bind(navigator.xr);
      // Observe the installed shell exit request without closing the test tab.
      window.shellExits = 0;
      window.close = () => { window.shellExits++; };
      window.starts = [];
      window.rates = [];
      navigator.xr.requestSession = async (mode, options) => {
        starts.push({mode, canvas:!!document.querySelector('canvas'), options});
        if (location.search.includes('busy')) {
          if (starts.length === 1) throw new DOMException('Session still releasing','InvalidStateError');
          if (starts.length === 2) await new Promise(resolve => { window.releaseRequest = resolve; });
        }
        if(location.search.includes('refuse') && starts.length===1)
          throw new DOMException('Simulated refusal','NotAllowedError');
        const session = await start(mode, options);
        session.addEventListener('end',()=>{window.launchEnded=true;});
        Object.defineProperties(session, {
          supportedFrameRates:{ value:new Float32Array([90,120,72]) },
          updateTargetFrameRate:{ value:async rate=>rates.push(rate) },
        });
        return session;
      };
    });
    if (process.env.SURVEY_LINK) {
      const mode = process.env.SURVEY_LINK;
      const lift = mode === 'aerial' ? 1 : 0;
      const address = '/?observation=' + mode + '&routeMs=16000&utm_source=ig';
      if (process.env.SURVEY_ROOM) {
        await page.goto(address);
        await page.getByRole('button',{name:'Open this route in headset'}).click();
        await page.waitForURL(url => url.pathname === '/ar' && url.search === '?observation=' + mode + '&routeMs=16000');
        await page.getByRole('button',{name:'In my room'}).click();
      } else {
        await page.goto('/ar?launch=app&link=' + encodeURIComponent(address));
      }
      await page.waitForFunction(lift => {
        const gl = window.scene?.getObjectByName('Kraken relief')?.material.uniforms;
        return window.xr?.isPresenting && gl?.showPath.value && gl.lift.value === lift && gl.paused.value;
      }, lift);
      const point = () => page.evaluate(() =>
        scene.getObjectByName('Kraken relief').material.uniforms.marker.value.toArray());
      const start = await point();
      assert.ok(Math.abs(start[0] - (1847-1476)/768) < .001);
      assert.ok(Math.abs(start[1] - (1-(1765-1351)/768)) < .001);
      await page.waitForTimeout(700);
      assert.deepEqual(await point(), start);
      if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+mode+'-xr.png'});
      await pressController('Kraken relief',0,[(start[0]-.5)*1.36,(start[1]-.5)*1.36,0]);
      await page.waitForTimeout(1200);
      assert.ok((await point())[1] > start[1]);
      await page.evaluate(() => xr.getSession().end());
      const back = page.locator('.ar-page__route');
      await back.waitFor();
      const path = await back.getAttribute('href');
      assert.match(path, /^\/?\?observation=aerial&routeMs=\d+$/);
      assert.ok(Number(new URL(path, base).searchParams.get('routeMs')) > 16000);
      assert.deepEqual(errors, []);
      if (process.env.SURVEY_ROOM) {
        await back.click();
        await page.locator('[data-view=aerial] canvas').waitFor();
        await page.getByRole('button',{name:'Copy coastal route link'}).waitFor();
        assert.equal(new URL(page.url()).search, new URL(path,base).search);
      }
      console.log('Quest link, stationary marker, resume and return',mode,start,path);
      await browser.close();
      process.exit(0);
    }
    if (process.env.LUNAR_LINK) {
      await page.goto('/ar?launch=app&link='+encodeURIComponent('/planets/earth/moons/moon?observation=orion-flyby'));
      await page.waitForFunction(()=>window.xr?.isPresenting && !!scene.getObjectByName('Orion window'));
      await pressController('Back to photo');
      await page.waitForFunction(()=>!!panels()['Crescent Earth']);
      await pressController('Back to model');
      await page.waitForFunction(()=>!!panels()['Nearby scenes'] && !!panels()['The Moon']);
      assert.deepEqual(errors,[]);
      console.log('Moon app link, Orion replay, photograph and return passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.APOLLO) {
      await page.goto('/ar?launch=app&link='+encodeURIComponent('/planets/earth/moons/moon?observation=apollo11'));
      await page.waitForFunction(()=>window.xr?.isPresenting && !!panels()['Find Neil Armstrong']);
      await pressController('Find Neil Armstrong');
      await page.waitForFunction(()=>!!panels()['Full image']);
      const span = () => page.evaluate(()=>scene.getObjectByName('Telescope photograph').material.map.repeat.x);
      assert.ok(Math.abs(await span() - 1/7) < .001);
      if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/stereo.png'});
      await pressController('Full image');
      await page.waitForFunction(()=>!!panels()['Find Neil Armstrong']);
      assert.equal(await span(),1);
      await pressController('Telescope photograph',0,[.02,.62,0]);
      await page.waitForFunction(()=>!!panels()['Full image']);
      const center = await page.evaluate(()=>{
        const map = scene.getObjectByName('Telescope photograph').material.map;
        return map.offset.x + map.repeat.x / 2;
      });
      assert.ok(Math.abs(center-2664/5189)<.0001);
      await leaveWithController();
      assert.deepEqual(errors,[]);
      console.log('Apollo 11 app link, visor and return passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.EARTHSET) {
      await page.goto('/ar?launch=app&link=' + encodeURIComponent('/?observation=earthset'));
      await page.waitForFunction(() => window.xr?.isPresenting && !!panels()['Crescent Earth']);
      await pressController('Replay Earthset');
      await page.waitForFunction(()=>!!scene.getObjectByName('Orion window'));
      await pressController('Earthset');
      await page.waitForFunction(()=>!!panels()['Resume']);
      await pressController('Earthrise');
      await pressController('Resume');
      await page.waitForFunction(()=>!!panels()['Pause']);
      await pressController('Back to photo');
      await page.waitForFunction(()=>!!panels()['Crescent Earth']);
      for (const feature of ['Crescent Earth','Lunar horizon','Impact craters']) {
        await pressController(feature);
        await page.waitForFunction(feature=>!panels()[feature],feature);
      }
      await pressController('Full image');
      await page.waitForFunction(() => !!panels()['Crescent Earth']);
      assert.deepEqual(await page.evaluate(() => scene.getObjectByName('Telescope photograph').material.map.offset.toArray()),[0,0]);
      await leaveWithController();
      assert.deepEqual(errors, []);
      console.log('Earthset installed link, three details and return passed');
      await browser.close();
      process.exit(0);
    }
    if (process.env.HAUMEA) {
      await page.goto('/ar?launch=app&link=' + encodeURIComponent('/?observation=haumea'));
      await page.waitForFunction(() => window.xr?.isPresenting && !!panels()['Possible icy mantle']);
      const crop = () => page.evaluate(() => scene.getObjectByName('Telescope photograph').material.map.offset.toArray());
      const captureLayer = async name => {
        if (!process.env.SHOTS) return;
        await page.waitForTimeout(650);
        await page.screenshot({path:'/tmp/haumea-controller-'+name+'.png'});
      };
      await captureLayer('full');
      await pressController('Core');
      await page.waitForFunction(() => !!panels()['Full image']);
      const core = await crop();
      await pressController('Possible icy mantle');
      await page.waitForFunction(x=>scene.getObjectByName('Telescope photograph').material.map.offset.x<x,core[0]);
      await captureLayer('ice');
      await pressController('Illustrated surface');
      await page.waitForFunction(x=>scene.getObjectByName('Telescope photograph').material.map.offset.x>x,core[0]);
      await pressController('Core');
      await page.waitForFunction(()=>!!panels()['Possible icy mantle']);
      assert.deepEqual(await crop(),core);
      await pressController('Full image');
      await page.waitForFunction(() => !!panels()['Core']);
      assert.deepEqual(await crop(),[0,0]);
      await leaveWithController();
      assert.deepEqual(errors, []);
      console.log('Haumea app link, core, ice and return passed');
      await browser.close();
      process.exit(0);
    }
    if(process.env.DOUBLE_ECLIPSE){
      const link='/planets/jupiter?shadowPair=io-europa&instant=1815601554689';
      await page.goto('/ar?launch=app&link='+encodeURIComponent(link));
      await page.waitForFunction(()=>window.xr?.isPresenting&&!!scene.getObjectByName('Moon approach graph')&&!!panels()['Resume']);
      const dark=()=>page.evaluate(()=>['io','europa'].map(id=>scene.getObjectByName('Dated '+id).material.uniforms.offset.value < -1));
      await page.waitForTimeout(500);
      assert.deepEqual(await dark(),[true,true]);
      await pressController('Resume');
      await page.waitForFunction(()=>scene.getObjectByName('Dated europa').material.uniforms.offset.value>1);
      assert.deepEqual(await dark(),[true,false]);
      await pressController('Back to Jupiter');
      await page.waitForFunction(()=>!scene.getObjectByName('Jovian encounter'));
      assert.equal(await page.evaluate(()=>starts.length),1);
      console.log('Shared double eclipse, emergence and return passed');
      await browser.close();process.exit(0);
    }
    if (process.env.JOVIAN_DATE) {
      // Copied from the desktop Orrery at the midpoint of the Dec 19 alignment.
      const snapshot='/planets/jupiter?meeting=inner&alignment=1797640490965&instant=1797564336006';
      await page.goto('/ar?launch=app&link='+encodeURIComponent(snapshot));
      await page.waitForFunction(()=>window.xr?.isPresenting && !!scene.getObjectByName('Moon approach graph') && !!panels()['Resume']);
      const sample=()=>page.evaluate(()=>{
        const objects=['io','europa','ganymede'].map(id=>scene.getObjectByName('Dated position '+id));
        const positions=objects.map(o=>o.position.toArray());
        const visible=eye.cameras.map(cam=>objects.every(o=>
          o.getWorldPosition(o.position.clone()).project(cam).toArray().every(n=>Math.abs(n)<1)));
        return {positions,visible,angle:objects[0].position.angleTo(objects[1].position)*180/Math.PI};
      });
      await page.waitForTimeout(700);
      const midpoint=await sample();
      console.log(midpoint);
      assert.deepEqual(midpoint.visible,[true,true]);
      assert.ok(Math.abs(midpoint.angle-91.045808)<.00001);
      // Fixed link above. Distinguish this instant from a different orbit with the same angular gap.
      assert.ok(Math.abs(midpoint.positions[2][0]-.98277113249)<1e-8);
      await page.waitForTimeout(500);
      assert.deepEqual(await sample(),midpoint);
      await pressController('Resume');
      await page.waitForTimeout(600);
      assert.ok((await sample()).angle<midpoint.angle);
      if(!await page.evaluate(()=>!!panels()['Next eclipse in this approach']))await pressController('More controls');
      await pressController('Next eclipse in this approach');
      await page.waitForFunction(()=>scene.getObjectByName('Dated io').material.uniforms.offset.value < -1 && !!panels()['Resume']);
      const shadow=await sample();
      await page.waitForTimeout(300);
      assert.deepEqual(await sample(),shadow);
      await pressController('Back to Jupiter');
      await page.waitForFunction(()=>!scene.getObjectByName('Jovian encounter'));
      assert.equal(await page.evaluate(()=>starts.length),1);
      console.log('Installed link to dated Jupiter approach passed');
      await browser.close();process.exit(0);
    }
    if (process.env.LUNAR_TIDE) {
      const snapshot = '/planets/earth?seasons=1&moment=1,earth,tide77,0.25,0,0,1';
      await page.goto('/ar?launch=app&link=' + encodeURIComponent(snapshot));
      await page.waitForFunction(() => window.xr?.isPresenting && !!scene.getObjectByName('Tide Moon'));
      const distance = () => page.evaluate(() => scene.getObjectByName('Tide Moon').position.x);
      assert.ok(Math.abs(await distance() - 1.24*.77) < .002);
      await pressController('Restore mean distance');
      await page.waitForFunction(() => Math.abs(scene.getObjectByName('Tide Moon').position.x - 1.24) < .002);
      await pressController('Back to seasons');
      await page.waitForFunction(() => !!scene.getObjectByName('Seasonal planet'));
      assert.equal(await page.evaluate(() => starts.length),1);
      console.log('Installed link to lunar tides and controller return passed');
      await browser.close();process.exit(0);
    }
    if (process.env.ODYSSEY) {
      await page.goto('/ar?launch=app&link=' + encodeURIComponent('/?observation=odyssey'));
      await page.waitForFunction(() => window.xr?.isPresenting && !!panels()['Open Curiosity panorama']);
      const shot = async name => {
        if (process.env.SHOTS) await page.screenshot({path:'/tmp/odyssey-' + name + '.png'});
      };
      await shot('orbit');
      await pressController('Mount Sharp');
      await page.waitForFunction(() => !!panels()['Full image']);
      const crop = () => page.evaluate(() => scene.getObjectByName('Telescope photograph').material.map.offset.toArray());
      const peak = await crop();
      assert.ok(peak[0] > 0);
      await pressController('Open Curiosity panorama');
      await page.waitForFunction(() => scene.getObjectByName('Curiosity panorama')?.material.map.isCanvasTexture);
      await page.waitForTimeout(1200);
      await shot('rover');
      await pressController('Back to Odyssey');
      await page.waitForFunction(() => !!panels()['Full image'] && !!panels()['Open Curiosity panorama']);
      assert.deepEqual(await crop(),peak);
      await shot('return');
      await leaveWithController();
      assert.deepEqual(errors, []);
      console.log('Odyssey → Curiosity → same orbital crop', peak);
      await browser.close();
      process.exit(0);
    }
    if (process.env.XR_RECOVER) {
      const { checkXRRecovery } = await import('./check-xr-recovery.mjs');
      await checkXRRecovery(page, pressController);
      assert.deepEqual(errors, []);
      assert.deepEqual(uploads, []);
      await browser.close();
      process.exit(0);
    }
    // Hold positional tracking. Rendering can run before the headset
    // knows where to put the model, even with every texture cached.
    await page.addInitScript(()=>{
      window.waitingForTracking=true;
      const pose=XRFrame.prototype.getViewerPose;
      XRFrame.prototype.getViewerPose=function(space){
        const view=pose.call(this,space);
        if(view && window.waitingForTracking) {
          window.poseStart ??= performance.now();
          Object.defineProperty(view,'emulatedPosition',{value:true,configurable:true});
        }
        return view;
      };
    });
    const linkedLaunch = '/ar?launch=app&link=%2Fplanets%2Fsaturn%2Fmoons%2Ftitan';
    if (process.env.XR_OFFLINE) {
      await page.goto('/ar?launch=app');
      await page.waitForFunction(()=>window.xr?.isPresenting && window.draws>50);
      await page.evaluate(()=>Promise.race([
        navigator.serviceWorker.ready.then(()=>true),
        new Promise((_,reject)=>setTimeout(()=>reject(Error('Offline room did not install')),45000)),
      ]));
      const saved=await page.evaluate(async()=>{
        const names=(await caches.keys()).filter(k=>k.startsWith('space-explorer-room-'));
        const paths=(await (await caches.open(names[0])).keys()).map(r=>new URL(r.url));
        const posters=['earth-night','io-heat','io-plains','kraken','ring-ice','inside-io','titan'].every(id=>paths.some(u=>u.pathname==='/scenes/'+id+'.webp'));
        const exhibits=['/models/ice-moon.bin','/textures/cassini/enceladus-south.jpg', '/textures/cassini/PIA07528.jpg',
        '/textures/cassini/PIA21056.jpg', '/textures/cassini/PIA11654.jpg','/data/blue-dot.json',
          '/data/PIA23645.jpg','/data/earth-water-v1.bin','/terrain/tycho.bin','/textures/nasa/BlackMarble_2016_01deg_gray.jpg',
          '/terrain/mercury.bin','/terrain/shackleton.bin','/scenes/shackleton.webp','/terrain/prokofiev.bin','/scenes/prokofiev.jpg','/terrain/venus.bin','/data/neptune-1989.bin',
          '/scenes/perseverance/preview.webp','/scenes/curiosity/preview.webp',
          '/audio/jezero/filtered.mp3','/audio/jezero/original.mp3',
          '/models/voyager.glb','/scenes/bennu-preview.bin','/scenes/bennu-ola.bin'].every(path=>paths.some(u=>u.pathname===path));
        const workers=['entryIce','ocean'].every(name=>paths.some(u=>u.pathname.startsWith('/assets/'+name+'.worker-')));
        const fullTiles=paths.some(u=>/^\/scenes\/(perseverance|curiosity)\/\d+-/.test(u.pathname));
        return [names.length,paths.length,workers && exhibits && !fullTiles && posters && !paths.some(u=>u.pathname.endsWith('.mp4')) && paths.some(u=>u.pathname==='/ar.webmanifest') && paths.every(u=>u.origin===location.origin && !u.search &&
          !/^\/(?:api|ar$|assets\/(?:main-|emulate-))/.test(u.pathname))];
      });
      assert.deepEqual([saved[0],saved[2]],[1,true]);
      console.log('Saved room resources',saved[1]);
      if (process.env.XR_BROKEN_UPDATE) {
        const result = await page.evaluate(async()=>{
          const previous = await navigator.serviceWorker.ready;
          const installed = previous.active;
          const update = await navigator.serviceWorker.register('/room-broken.js',{scope:'/ar?launch=app'});
          const worker = update.installing;
          if (!worker) throw Error('Missing candidate');
          await new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(Error('Incomplete update stalled')),20000);
            worker.addEventListener('statechange',()=>{
              if(worker.state!=='installing'){
                clearTimeout(timer);
                resolve();
              }
            });
          });
          return [worker.state, installed === previous.active, (await caches.keys()).length];
        });
        assert.deepEqual(result,['redundant',true,1]);
      }
      await page.goto('about:blank');
      // A Quest cold launch stalled before the worker could run its own
      // timeout. Hold the fetch handler until the browser opens the room.
      const worker = headsetContext.serviceWorkers().find(w=>w.url()===new URL('/room-worker.js',base).href);
      assert.ok(worker);
      await worker.evaluate(()=>{
        const original=self.openRoom;
        self.openRoom=()=>new Promise(resolve=>{
          self.releaseRoom=()=>{
            self.openRoom=original;
            resolve(new Response('late'));
          };
        });
      });
      try {
        await page.goto('/ar?launch=app&log',{waitUntil:'domcontentloaded',timeout:9000});
        await page.waitForFunction(()=>document.documentElement.hasAttribute('data-room-started'));
        assert.ok(await worker.evaluate(()=>!!self.releaseRoom));
        assert.ok(await page.evaluate(()=>performance.getEntriesByType('resource')
          .some(r=>r.name.includes('/assets/ar-') && r.deliveryType==='cache-storage')));
        console.log('Room opened with its worker stalled');
      } finally {
        await worker.evaluate(()=>self.releaseRoom?.());
      }
      await page.goto('about:blank');
      const missing = [];
      page.on('requestfailed', r => {
        const url = new URL(r.url());
        if (url.origin === base.origin && !url.pathname.startsWith('/api/')) missing.push(url.pathname);
      });
      await headsetContext.setOffline(true);
      const response=await page.goto(linkedLaunch);
      assert.ok(response.fromServiceWorker());
      assert.match(response.headers()['content-security-policy'],/script-src-elem 'self' blob:/);
      await page.evaluate(()=>window.waitingForTracking=false);
      await page.waitForFunction(()=>window.xr?.isPresenting && eye.cameras.length===2 &&
        panels().Titan && scene.getObjectByName('Titan haze') && draws>100);
      // Terrain preparation must be available without a worker download.
      await page.waitForFunction(() => performance.getEntriesByName('kraken-coast-ready').length > 0);
      await page.waitForFunction(() => performance.getEntriesByName('europa-ice-ready').length > 0);
      await page.screenshot({path:'/tmp/offline-room.jpg'});
      // Look down to recall the dock. Wait for actual controller hover,
      // since the dock can still be moving after an XR frame on slow GPUs.
      const look = async angle => {
        const frame=await page.evaluate(a=>{
          device.quaternion.set(-Math.sin(a),0,0,Math.cos(a));
          return draws;
        },angle);
        await page.waitForFunction(n=>draws>=n+4,frame);
      };
      const hit = async label => {
        await page.waitForFunction(k=>{
          const target=panels()[k];
          if (!target) return false;
          aimAt(k);
          return target.scale.z>1;
        },label);
        for (const value of [1,0]) {
          const frame=await page.evaluate(value=>{ trigger(value); return draws; },value);
          await page.waitForFunction(n=>draws>=n+3,frame);
        }
      };
      const choose = async label => {
        // Hold the downward gaze until selection. Looking up first starts
        // a 1.6 second dismissal timer, only a few frames on SwiftShader.
        await look(.28);
        await hit(label);
        await look(0);
      };
      await choose('Go to space');
      assert.equal(await page.evaluate(()=>!!panels()['Talk to Stella']),false);
      await choose('Land on Titan');
      await page.waitForFunction(()=>!!scene.getObjectByName('Titan surface'));
      console.log('Landed on the dunes', missing);
      await page.waitForFunction(()=>scene.getObjectByName('Dragonfly LV')?.material.uniforms.parked.value===1);
      await page.screenshot({path:'/tmp/offline-dunes.jpg'});
      await choose('Fly over dunes');
      // Physics caps dt at 50 ms per frame. Require actual travel even
      // when a software-rendered stereo frame takes several times longer.
      await page.waitForFunction(()=>scene.getObjectByName('Titan surface').children[1].material.uniforms.gridCenter.value.y < -4,
        null,{timeout:process.env.SOFTWARE_RENDERING ? 75000 : 11000});
      await page.screenshot({path:'/tmp/offline-flight.jpg'});
      await choose('Back to my room');
      await page.waitForFunction(()=>!scene.getObjectByName('Titan surface'));
      assert.equal(await page.evaluate(()=>starts.length),1);
      await leaveWithController();
      assert.deepEqual(errors,[]);
      assert.deepEqual(missing,[]);
      console.log('Offline linked Titan, stereo rendering and controller exit passed');
      if (process.env.XR_OFFLINE_JOURNEYS) {
        const stops=[
          ['Outer Worlds','Titan surface'],
          ['The Ocean Worlds','Enceladus plume system'],
          ['The Life and Death of Rings','Ice moon fragments'],
          ['The Dance of the Moons','resonance-plane-io'],
          ['Standing in the Shadow','Shadow Moon'],
          ['The Impossible Worlds','Mercury telescope'],
          ['The Human Footprint','Perseverance panorama'],
          ['The Long Way Home','target-neptune'],
          ['A Pale Blue Dot','Voyager photograph'],
        ];
        for(const [title,mesh] of stops){
          const launch=await page.goto('/ar?launch=app');
          assert.ok(launch.fromServiceWorker());
          await page.evaluate(()=>window.waitingForTracking=false);
          await page.waitForFunction(()=>window.xr?.isPresenting && eye.cameras.length===2 && draws>50);
          await page.evaluate(()=>window.keepHeadsetScene=true);
          await choose('Guided journeys');
          await page.waitForFunction(items=>items.every(([name])=>panels()[name]?.material.map.image.width===240),stops);
          await hit(title);
          await page.waitForFunction(name=>!!scene.getObjectByName(name) && !panels()['Close journeys'],mesh);
          await look(.28);
          if(title==='The Ocean Worlds')
            await page.waitForFunction(()=>scene.getObjectByName('Enceladus south pole')?.material.uniforms.mapped.value);
          if(title==='Outer Worlds')await page.waitForFunction(()=>!!panels()['Enter Kraken Mare']);
          else if(title!=='A Pale Blue Dot')await page.waitForFunction(()=>!!panels()['Journey notes']);
          assert.equal(await page.evaluate(()=>!!panels()['Back to my room']),false);
          await hit('Leave');
          await page.waitForFunction(()=>!xr.isPresenting);
          assert.deepEqual(errors,[]);
          assert.deepEqual(missing,[]);
          console.log('Offline start passed',title);
        }
      }
      if (process.env.XR_OFFLINE_FOOTPRINT) {
        const path='/?observation=perseverance&journey=human-footprint';
        const visit=await page.goto('/ar?launch=app&link='+encodeURIComponent(path));
        assert.ok(visit.fromServiceWorker());
        await page.evaluate(()=>window.waitingForTracking=false);
        const stops=['Perseverance panorama','Curiosity panorama','Telescope photograph','target-bennu','Voyager 1'];
        for (const [index,name] of stops.entries()) {
          await page.waitForFunction(name=>window.xr?.isPresenting && eye.cameras.length===2 &&
            scene.getObjectByName(name) && panels()['Journey notes'],name);
          await look(.28);
          assert.ok(!await page.evaluate(()=>panels()['Talk to Stella']));
          if (index===0) {
            await hit('Hear Martian wind');
            await hit('Play original audio');
            await hit('Filter rover noise');
            await hit('Stop Mars audio');
            await page.waitForFunction(()=>panels()['Hear Martian wind']);
          }
          await hit('Journey notes');
          await hit(['Find the wheel tracks','Explore the layers','Compare their sizes','Locate Nightingale','Send a simulated signal'][index]);
          await look(0);
          await page.waitForTimeout(1900);
          await page.screenshot({path:'/tmp/offline-robot-'+index+'.jpg'});
          if(index<4)await choose('Next stop');
        }
        await look(.28);
        await hit('Journey notes');
        await hit('End journey');
        await hit('Leave');
        await page.waitForFunction(()=>!xr.isPresenting);
        assert.deepEqual(errors,[]);
        assert.deepEqual(missing,[]);
        console.log('All five offline robot exhibits, demonstrations and controller exit passed');
      }
      await browser.close();
      process.exit(0);
    }
    // One edge cached a 404 for a newly deployed entry bundle. Fail
    // before launch.ts can run, then check that only one session starts.
    const entryPattern=/\/assets\/ar-[\w-]+\.js(?:\?.*)?$/;
    const attempts=[];
    const rejectEntry=async route=>{
      const url=new URL(route.request().url());
      attempts.push(url.search);
      if(url.search==='?retry=1')return route.continue();
      return route.fulfill({status:404,contentType:'text/plain',body:'NOT_FOUND'});
    };
    await page.route(entryPattern,rejectEntry);
    await page.goto(linkedLaunch,{waitUntil:'domcontentloaded'});
    const log = () => page.evaluate(()=>localStorage.getItem('ar-launch-log-app'));
    const state = () => page.evaluate(()=>[window.starts,window.rates,window.draws,window.xr?.isPresenting,window.scene&&Object.keys(panels())]);
    try {
      // A screenshot on a software GPU can outlast the orientation grace
      // period. Observe launch and release normal tracking in the same frame.
      const loading = await page.waitForFunction(hold => {
        if (!window.xr?.isPresenting || window.eye.cameras?.length !== 2 ||
            !panels()['Loading the solar system…'] || !panels().Leave) return false;
        window.waitingForTracking = hold;
        return localStorage.getItem('ar-launch-log-app').split('---')[0];
      }, Boolean(process.env.LATE_TRACKING));
      assert.doesNotMatch(await loading.jsonValue(), /flying to the linked page/);
      await page.unroute(entryPattern,rejectEntry);
      assert.deepEqual(attempts,['','?retry=1']);
      assert.equal(new URL(page.url()).searchParams.get('link'),'/planets/saturn/moons/titan');
      assert.equal(await page.locator('#room-reload').count(),0);
      await page.evaluate(()=>navigator.xr.dispatchEvent(new Event('sessiongranted')));
      await page.waitForTimeout(250);
      await page.screenshot({path:'/tmp/installed-loading.jpg'});
      console.log('Launch',await state());
      assert.equal(await page.evaluate(()=>window.shellExits),0);
      if (process.env.LATE_TRACKING) {
        // A headset can start on a desk and acquire tracking much later.
        if (process.env.POSE_SHOT) {
          await page.waitForFunction(() => performance.now() - poseStart >= 4300);
          await page.screenshot({path:process.env.POSE_SHOT});
        }
        await page.waitForFunction(()=>panels().Titan && Math.abs(eye.parent.scale.x-.206/.35)<.001, null,{timeout:100000});
        const measure = async () => page.evaluate(() => {
          const center = scene.getObjectByName('Titan haze').getWorldPosition(scene.position.clone());
          return eye.cameras.map(cam => center.clone().project(cam).toArray());
        });
        const settle = async () => {
          const start=await page.evaluate(()=>draws);
          await page.waitForFunction(n=>draws>=n+48,start);
        };
        const initial = await measure();
        const launch = (await log()).split('---')[0];
        const callback = Number(launch.match(/(\d+) ms  first visible XR callback/)?.[1]);
        const placement = Number(launch.match(/(\d+) ms  provisional room placement/)?.[1]);
        console.log('Visible XR callback and provisional placement (ms)', callback, placement);
        assert.ok(placement > callback && placement - callback < 4000, 'excessive orientation-only wait');
        await page.evaluate(()=>{
          device.position.x+=.55;
          device.position.y+=.25;
          device.quaternion.set(0,Math.sin(.68),0,Math.cos(.68));
          window.waitingForTracking=false;
        });
        await settle();
        const tracked = await measure();
        console.log('Titan initial and tracked projection', initial, tracked);
        assert.match((await log()).split('---')[0], /room aligned to first tracked head pose/);
        assert.ok(tracked.every(([x,y,z])=>Math.abs(x)<.2 && Math.abs(y)<.4 && Math.abs(z)<1));
        await page.evaluate(()=>{ device.position.x+=.38; });
        await settle();
        const moved=await measure();
        assert.ok(moved.every(([x],i)=>Math.abs(x-tracked[i][0])>.025),'scene followed the viewer');
        assert.equal((await log()).split('---')[0].match(/flying to the linked page: titan/g)?.length,1);
        // Return to the corrected pose. The physical controller still uses
        // the headset's original coordinates, including the change of yaw.
        await page.evaluate(()=>{device.position.x-=.38;});
        await settle();
        await page.waitForFunction(()=>{
          if(!panels().Leave) return false;
          const c=device.controllers.right;
          const turn=eye.quaternion.clone().set(0,Math.sin(.68),0,Math.cos(.68));
          const hand=scene.position.clone().set(.22,-.25,-.23).applyQuaternion(turn).add(device.position);
          const button=eye.parent.worldToLocal(panels().Leave.getWorldPosition(scene.position.clone()));
          const dir=button.sub(eye.cameras[0].position.clone().lerp(eye.cameras[1].position,.5))
            .applyQuaternion(turn).add(device.position).sub(hand).normalize();
          c.position.set(hand.x,hand.y,hand.z);
          c.quaternion.set(dir.y,-dir.x,0,1-dir.z).normalize();
          return panels().Leave.scale.z>1;
        },null,{timeout:4500});
        const pressed=await page.evaluate(()=>{trigger(1);return draws});
        await page.waitForFunction(n=>draws>=n+3,pressed);
        await page.evaluate(()=>trigger(0));
        await page.waitForFunction(()=>window.shellExits===1);
        assert.deepEqual(errors,[]);
        console.log('Late tracking and stable room anchor passed');
        await browser.close();
        process.exit(0);
      }
      await page.waitForFunction(()=>!panels()['Loading the solar system…'] && scene.getObjectByName('target-earth') && panels().Leave);
      await page.waitForTimeout(300);
      const [starts,rates]=await state();
      assert.deepEqual(starts,[{mode:'immersive-ar',canvas:false,options:{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking','layers']}}]);
      assert.deepEqual(rates,[120]);
      assert.equal(await page.locator('canvas').count(),1);
      assert.match(await log(),/solar system placed in the room/);
      // The compact controls fade. Check Titan itself at the focused
      // scale and inside both eye frusta after the room is placed.
      await page.waitForFunction(() => {
        const haze = scene.getObjectByName('Titan haze');
        if (!haze || !panels().Titan || Math.abs(eye.parent.scale.x - .206/.35) > .001) return false;
        const center = haze.getWorldPosition(scene.position.clone());
        return eye.cameras.every(cam => center.clone().project(cam).toArray().every(v => Math.abs(v)<1));
      });
      const linkedLog = (await log()).split('---')[0];
      assert.equal(linkedLog.match(/flying to the linked page: titan/g)?.length,1);
      await page.waitForFunction(()=>['left','right'].every(side =>
        scene.getObjectByName('Controller grip '+side)?.visible === false));
      await page.screenshot({path:'/tmp/installed-ready.jpg'});
      await leaveWithController();
      await page.waitForFunction(()=>window.shellExits===1);
      console.log('Installed',await log());
      await page.evaluate(()=>navigator.xr.dispatchEvent(new Event('sessiongranted')));
      await page.waitForTimeout(400);
      assert.equal(await page.evaluate(()=>starts.length),1,'late grant restarted an ended launch');
      await page.goto('/ar?launch=app');
      await page.waitForFunction(()=>window.xr?.isPresenting && panels()['Loading the solar system…'] && panels().Leave && draws>2);
      await leaveWithController();
      await page.waitForFunction(()=>window.shellExits===1);
      assert.doesNotMatch((await log()).split('---')[0],/placed in the room|provisional room placement/);
      await page.goto('/ar?log');
      assert.match(await page.locator('pre').innerText(),/session ended/);
      assert.equal(await page.evaluate(()=>starts.length),0);
      for(const url of ['/ar','/ar?launch=app&scene=titan','/ar?launch=app&scene=europa-eclipse']){
        await page.goto(url);
        await page.getByRole('button',{name:'In space · VR'}).waitFor();
        assert.equal(await page.evaluate(()=>starts.length),0);
      }
      assert.deepEqual(requests.filter(url=>/\/assets\/main-|posthog|analytics|googletag/.test(url)),[]);
      assert.deepEqual(errors,[]);
      // The v2 shell appends the encoded path and query as a single link.
      // Check a tagged social URL, a legacy query snapshot and a clean path.
      for (const [path, name, back, target] of [
        ['/view/resonance/1,0,0,1,1,13,0,0,0/pull/tides/tideSource/europa/pace/2/follow/ganymede/outline/1/lap/13/?utm_source=instagram&pace=1&scene=titan',
          'europa tidal field', 'Fly home', 'target-jupiter'],
        ['/?scene=tide-lineup&viewpoint=1%2C0%2C0%2C1%2C1%2C16%2C1%2C0%2C0%2C16&jiram=map&launch=browser', 'Tide portrait io', 'Back to orbits', 'target-io'],
        ['/planets/jupiter/moons/europa?scene=orbit&viewpoint=1,0.3,0.2,1,1,1,0.6,0,0,0.8,0.016,0.002,1&utm_source=test',
          'Moon site marker', 'Fly home', 'target-jupiter'],
        ['/?scene=titan&utm_source=instagram', 'Dragonfly miniature', 'Back to Titan', 'target-titan'],
        ['/view/kraken/1,-0.32,-0.14,1,2,-1105,3.8,3.8,73.45,1,0/coast/2/', 'Kraken relief', 'Back to model', 'target-titan'],
      ]) {
        await page.goto('/ar?launch=app&link=' + encodeURIComponent(path));
        await page.waitForFunction(()=>window.xr?.isPresenting && panels()['Loading the solar system…']);
        assert.equal(await page.evaluate(id=>!!scene.getObjectByName(id),name),false);
        await page.evaluate(()=>{window.waitingForTracking=false;});
        await page.waitForFunction(id=>{
          const model=scene.getObjectByName(id);
          if (!model) return false;
          if (id === 'europa tidal field') {
            const labeled = panels()['Europa’s tide on Ganymede'];
            // Reference strength from the copied web view at phase 13.
            return labeled && Math.abs(model.material.uniforms.strength.value - .14604503357) < 1e-6;
          }
          if (id === 'Moon site marker') {
            // The room's invisible tap target lacks the visible globe's axial rotation.
            let globe;
            scene.traverseVisible(m => {
              if (m.userData.destination?.id === 'europa' && m.geometry?.type === 'SphereGeometry') globe = m;
            });
            if (!globe) return false;
            const normal = globe.worldToLocal(model.getWorldPosition(scene.position.clone())).normalize();
            return normal.distanceTo(normal.clone().set(-.168,.224,-.96)) < .0001;
          }
          if (id === 'Dragonfly miniature') return model.getObjectByName('Room rotorcraft')?.visible;
          return id==='Kraken relief' ? model.material.uniforms.lift.value===1
            : !!model.getObjectByName('JIRAM 4.8 μm');
        },name);
        assert.equal(await page.evaluate(()=>starts.length),1);
        await page.screenshot({path:'/tmp/installed-'+name.split(' ')[0]+'.jpg'});
        // Controls may have faded by the time a software renderer finishes
        // drawing the relief. Look down to recall them like a headset user.
        const before = await page.evaluate(() => {
          device.quaternion.set(-Math.sin(.22), 0, 0, Math.cos(.22));
          return draws;
        });
        await page.waitForFunction(([button,n]) => draws >= n+4 && !!panels()[button], [back,before]);
        await pressController(back);
        await page.waitForFunction(([name,target]) => !scene.getObjectByName(name) &&
          scene.getObjectByName(target) && xr.isPresenting, [name,target]);
        // The controller aims in tracking space. Finish the flight before aiming again.
        if (back === 'Fly home') await page.waitForFunction(() => Math.abs(eye.parent.scale.x - 40) < .001);
        await leaveWithController();
        await page.waitForFunction(()=>window.shellExits===1);
        console.log('Installed shared view', name, 'and Leave passed');
      }
      // Simulate an old session releasing slowly. A grant during the
      // first-frame retry must not race it for the same headset.
      await page.goto('/ar?launch=app&busy');
      await page.waitForFunction(()=>window.releaseRequest && window.draws>2);
      await page.evaluate(()=>navigator.xr.dispatchEvent(new Event('sessiongranted')));
      await page.waitForTimeout(1600);
      assert.equal(await page.evaluate(()=>starts.length),2,'overlapping XR requests');
      for (const name of ['In my room','In space · VR'])
        assert.ok(await page.getByRole('button',{name}).isDisabled());
      await page.evaluate(()=>releaseRequest());
      await page.waitForFunction(()=>window.xr?.isPresenting && panels().Leave);
      assert.equal(await page.evaluate(()=>starts.length),2);
      await leaveWithController();
      await page.waitForFunction(()=>window.shellExits===1);
      console.log('Busy headset retry, concurrent grant and Leave passed');
      await page.goto('/ar?launch=app&refuse');
      await page.waitForFunction(()=>window.draws>20);
      assert.equal(await page.evaluate(()=>starts.length),1);
      await page.getByRole('button',{name:'In my room'}).click();
      await page.waitForFunction(()=>window.xr?.isPresenting);
      assert.equal(await page.evaluate(()=>starts.length),2);
      await page.evaluate(()=>xr.getSession().end());
      const brokenScene=/\/assets\/ArApp-[^/]+\.js$/;
      await page.route(brokenScene,r=>r.abort());
      await page.goto('/ar?launch=app');
      const retry=page.getByRole('button',{name:'Reload Space Explorer'});
      await retry.waitFor();
      await page.waitForFunction(()=>window.launchEnded);
      await page.unroute(brokenScene);
      await retry.click();
      await page.waitForFunction(()=>window.xr?.isPresenting && window.panels().Leave);
      // Android opens another page for a link. Exercise real same-origin
      // BroadcastChannels. The middle page is still waiting for the device
      // when a third arrives. Each retired page asks to close once, then falls back to blank if refused.
      const waiting = await page.context().newPage();
      waiting.on('pageerror', error=>errors.push(error.message));
      await waiting.route('**/*', r => {
        const url = new URL(r.request().url());
        if (url.origin!==base.origin) return r.abort();
        return url.pathname === '/api/ar-log' ? r.abort() : r.continue();
      });
      await waiting.addInitScript({content: runtime + '\n;(' + install.toString() + ')(false)'});
      await waiting.addInitScript(()=>{
        window.shellExits=0;
        window.close=()=>{window.shellExits++};
        window.attempts=0;
        navigator.xr.requestSession=async ()=>{
          window.attempts++;
          throw new DOMException('Device still in use','InvalidStateError');
        };
      });
      // Synchronous storage survives the about:blank navigation even
      // when the old page has already lost its Playwright bindings.
      await page.evaluate(()=>addEventListener('pagehide',()=>{
        localStorage.setItem('activeExit',JSON.stringify({ended:!!window.launchEnded,closed:shellExits}));
      },{once:true}));
      await waiting.addInitScript(()=>addEventListener('pagehide',()=>{
        const before=attempts;
        navigator.xr.dispatchEvent(new Event('sessiongranted'));
        localStorage.setItem('pendingExit',JSON.stringify({before,after:attempts,closed:shellExits}));
      },{once:true}));
      await waiting.goto('/ar?launch=app',{waitUntil:'domcontentloaded'});
      await page.waitForURL('about:blank');
      await waiting.waitForFunction(()=>window.attempts>0);
      await page.goto(linkedLaunch,{waitUntil:'domcontentloaded'});
      await waiting.waitForURL('about:blank');
      await page.evaluate(()=>{window.waitingForTracking=false;});
      await page.waitForFunction(()=>window.xr?.isPresenting && panels().Titan);
      // Hidden geometry can still receive XR rays. Check all meshes,
      // including those omitted from the visible controller inventory.
      assert.equal(await page.evaluate(()=>{
        let stale = false;
        scene.traverse(m=>{if(m.renderOrder===1000 && m.material?.map?.image?._label==='Leave') stale=true;});
        return stale;
      }),false);
      const retired=await page.evaluate(()=>['activeExit','pendingExit'].map(k=>JSON.parse(localStorage.getItem(k))));
      assert.deepEqual(retired[0],{ended:true,closed:1});
      assert.equal(retired[1].closed,1);
      assert.equal(retired[1].before,retired[1].after,'retired page tried to regain the headset');
      assert.equal(await page.evaluate(()=>starts.length),1);
      await waiting.close();
      await leaveWithController();
      assert.deepEqual(errors,[]);
      assert.deepEqual(uploads, [], 'Quest launch logs must stay on the device');
      console.log('Isolated browser launch, installed handoff, early exit, download recovery and takeover passed.');
    } catch(e) {
      console.log('Launch failure',await state(),await log(),errors);
      throw e;
    }
    await browser.close();
    process.exit(0);
  }
  const checkJupiter = process.env.HOLD_JUPITER ? await delayPlanet(page, 'jupiter') : undefined;
  const flightLink = process.env.XR_FLIGHT_LINK;
  const ascentLink = !!process.env.XR_EUROPA_RISE;
  if (ascentLink) await page.addInitScript(()=>{ window.entrySky = []; });
  const moonLink = ascentLink ? 'europa' : flightLink?.split('-')[0] ?? process.env.XR_MOON_LINK;
  const titanLink = process.env.XR_TITAN;
  const linkedTide = !!(moonLink && !flightLink && process.env.LOCAL_TIDE);
  const moonPath = ascentLink ? '/?scene=resonance&rise=europa' : '/planets/jupiter/moons/'+moonLink+'?scene=orbit&viewpoint=1,0.3,0.2,1,1,1,0.6,0,0,0.8,0.016,0.002,1'
    + (linkedTide ? '&localTide=1' : '');
  let savedContact;
  if (process.env.XR_HANDOFF && moonLink && !flightLink) {
    await page.goto('/ar?launch=app&link=' + encodeURIComponent(moonPath));
  } else if (flightLink) {
    const query = '?scene=' + encodeURIComponent(flightLink);
    await page.goto(process.env.XR_HANDOFF ? '/ar?launch=app&link=' + encodeURIComponent('/' + query) : '/ar' + query);
  } else if (process.env.XR_LESSON) {
    if (process.env.MOON_ECLIPSE) {
      await page.goto('/?scene=europa-eclipse',{waitUntil:'networkidle'});
      await page.waitForFunction(()=>window.iceScene);
      await page.keyboard.press('Space');
      const read=()=>page.evaluate(()=>{
        const scene=window.iceScene,eye=window.iceCamera;
        const center=scene.getObjectByName('planet-axis-jupiter').getWorldPosition(scene.position.clone());
        const sun=center.clone().negate().normalize();
        let io;
        scene.traverseVisible(m=>{
          if(m.geometry?.type==='SphereGeometry' && m.userData.destination?.id==='io')io=m;
        });
        return (eye.isArrayCamera ? eye.cameras : [eye]).map(cam=>{
          const pos=scene.position.clone().setFromMatrixPosition(cam.matrixWorld);
          const ray=io.getWorldPosition(pos.clone()).sub(pos);
          return ray.angleTo(sun)-Math.asin(io.geometry.parameters.radius/ray.length());
        });
      });
      await page.waitForTimeout(400);
      if((await read())[0]>-.02){
        await page.keyboard.press('Space');
        await page.waitForTimeout(1950);
        await page.keyboard.press('Space');
      }
      await page.waitForTimeout(400);
      savedContact=(await read())[0];
      console.log('Saved contact',savedContact);
      assert.ok(savedContact<-.011);
      await page.keyboard.press('m');
      await page.getByRole('button',{name:'More',exact:true}).click();
    } else if (moonLink) {
      await page.goto(moonPath,{waitUntil:'networkidle'});
      if (linkedTide) await page.locator('.local-tide').waitFor();
      await page.waitForTimeout(950);
      if (!await page.getByRole('button',{name:'More',exact:true}).isVisible()) await page.keyboard.press('m');
      await page.getByRole('button',{name:'More',exact:true}).click();
      if (ascentLink && process.env.SHOTS) await page.screenshot({path:'/tmp/headset-rise-web.png'});
    } else if (titanLink) {
      await page.goto(titanLink === 'craft'
        ? '/?scene=titan&part=rotors&viewpoint=1,0.28,0,1,3,6,12,9,18,0,0,0.62,0.34,1'
        : titanLink === 'dunes'
        ? '/?scene=titan&viewpoint=1,0.28,0,1,3,6,12,9,18,0,0'
        : titanLink === 'moving' ? '/?scene=kraken&reach=headland'
        : '/?scene=kraken&coast=2&viewpoint=1,-0.32,-0.14,1,2,-1105,3.8,3.8,73.45,1,0');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1100);
      if (process.env.SHOTS) await page.screenshot({path:'/tmp/titan-transfer-'+titanLink+'.jpg', quality:96});
      await page.keyboard.press('m');
      await page.getByRole('button',{name:'More',exact:true}).click();
    } else if (process.env.XR_SITE) {
      const source = process.env.XR_LESSON === 'ar' ? 'io-flex' : 'io-heat';
      await page.goto('/?scene='+source+'&jiram=JRM173&lap=16&pace=2&viewpoint=1,0,0,1,1,16,0,1,0');
      await page.locator('.pilot-source').getByText('Pele').waitFor();
      if (source === 'io-flex') {
        await page.keyboard.press('m');
        await page.getByRole('button',{name:'More',exact:true}).click();
      }
    } else {
      await page.goto('/?pull=tides&fromPair=europa-ganymede&scene=resonance&follow=europa&outline=1&lap=16&pace=2&viewpoint=1,0,0,0.72,1,16,0,0,0');
      await page.locator('[data-follow="europa"]').waitFor();
      await page.waitForTimeout(850);
      await page.mouse.click(840, 38);
      await page.getByRole('button', {name:'More',exact:true}).click();
    }
    await page.getByRole('button',{name:'Open this view in headset'}).click();
    await page.waitForURL('**/ar?**');
    console.log(page.url());
  } else await page.goto('/ar');

  await page.locator('.ar-page').waitFor();
  assert.equal(await page.locator('canvas').count(), 1);
  // Request a tucked-away action through the actual controller. Never
  // reveal the row for an idle-state check, or bypass normal pointer input.
  const panel = async name => {
    const status = await page.waitForFunction(label => {
      if (panels()[label]) return 'visible';
      if (panels()['More controls'] && scene.getObjectsByProperty('name','Control icon')
        .some(o=>o.material.map.name===label && !o.visible)) return 'more';
    },name);
    if (await status.jsonValue()==='more') {
      await click('More controls');
      await page.waitForFunction(label=>!!panels()[label],name);
    }
  };
  const glance = async () => {
    await page.evaluate(() => device.quaternion.set(-Math.sin(0.22), 0, 0, Math.cos(0.22)));
    await page.waitForTimeout(300);
    await page.evaluate(() => device.quaternion.set(0, 0, 0, 1));
  };
  const click = async (id, lift = 0, local) => {
    if (!(await page.evaluate((id) => !!scene.getObjectByName('target-' + id) || !!scene.getObjectByName(id) || !!panels()[id], id))) {
      await glance();
      await panel(id);
    }
    return pressController(id, lift, local);
  };
  const shot = async (name) => {
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/headset-' + name + '.jpg', quality: 94 });
  };
  if (process.env.XR_LESSON) {
    const mode = process.env.XR_LESSON;
    if (!process.env.XR_HANDOFF)
      await page.getByRole('button',{name: mode==='ar' ? 'In my room' : 'In space · VR'}).click();
    await page.waitForFunction(()=>window.xr?.isPresenting && eye.cameras?.length === 2 && draws > 60);
    if (moonLink) {
      const vr = mode === 'vr';
      await page.waitForFunction(name=>!!scene.getObjectByName(name),vr?'surface-tiles-'+moonLink:'Moon site marker');
      await page.waitForTimeout(800);
      await shot(mode+'-linked-'+moonLink);
      if (checkJupiter) await checkJupiter();
      const readSite = (immersive = vr) => page.evaluate(([id,vr])=>{
        let globe;
        scene.traverseVisible(m=>{if(m.userData.destination?.id===id && m.geometry?.type==='SphereGeometry')globe=m});
        const [a,b]=eye.cameras.map(c=>scene.position.clone().setFromMatrixPosition(c.matrixWorld));
        const midpoint=a.lerp(b,.5);
        const point=vr?midpoint.clone():scene.getObjectByName('Moon site marker').getWorldPosition(a.clone());
        const local=globe.worldToLocal(point.clone());
        const facing=local.clone().normalize().dot(globe.worldToLocal(midpoint).normalize());
        return {normal:local.normalize().toArray(),facing,controls:Object.keys(panels())};
      },[moonLink,immersive]);
      const checkTide = async surface => {
        if (linkedTide && surface)
          await page.waitForFunction(()=>scene.getObjectByName('Local tide')?.material.map.version>1);
        else assert.ok(await page.evaluate(()=>!scene.getObjectByName('Local tide')));
      };
      await checkTide(vr);
      const restored = await readSite();
      console.log(mode,moonLink,restored);
      const expected = !flightLink && !ascentLink ? [-.168,.224,-.96] : moonLink === 'io' ? [-.194662,.364677,.910559] : [-.6,.8,0];
      const errorAtStart = site => Math.hypot(...site.normal.map((v,i)=>v-expected[i]));
      assert.ok(errorAtStart(restored)<.0001);
      // The ascent link starts a moving sky. The marker rotates with Europa.
      if(!vr) assert.ok(restored.facing > (ascentLink ? .9 : .99));
      await glance();
      if (ascentLink) {
        const entry = await page.evaluate(()=>window.entrySky);
        console.log('Visible star points during placement', entry);
        assert.deepEqual(entry, Array(10).fill(vr));
        const checkIce = async () => {
          await page.waitForFunction(()=>!!scene.getObjectByName('surface-tiles-europa'));
          await page.waitForTimeout(700);
          const site = await readSite(true);
          console.log('On ice',site);
          assert.ok(errorAtStart(site)<.0001);
        };
        if (!vr) await click('Enter Europa');
        await checkIce();
        await shot(mode+'-rise-site');
        await glance();
        await page.waitForFunction(()=>!!panels()['Rise from Europa']);
        await click('Rise from Europa');
        await page.waitForFunction(()=>eye.parent.scale.x>.1);
        await click('Pause');
        await page.waitForFunction(()=>!!panels().Resume);
        const scale=await page.evaluate(()=>eye.parent.scale.x);
        await page.waitForTimeout(500);
        assert.equal(await page.evaluate(()=>eye.parent.scale.x),scale);
        await shot(mode+'-rise-mid');
        await click('Resume');
        await page.waitForFunction(()=>scene.getObjectByName('resonance-plane-io') &&
          !scene.getObjectByName('surface-tiles-europa') && Math.abs(eye.parent.scale.x-.9/.35)<.001, undefined, {timeout:30000});
        await shot(mode+'-rise-orbit');
        await click('Return to Europa launch site');
        await checkIce();
        if (!vr) {
          await click('Back to my room');
          await page.waitForFunction(()=>!scene.getObjectByName('surface-tiles-europa'));
        }
        assert.deepEqual(errors,[]);
        console.log('Europa ascent and return passed', mode);
        await browser.close();
        process.exit(0);
      }
      if (flightLink && vr) {
        await click('Pause');
        await page.waitForFunction(()=>panels().Resume);
      }
      await panel('Resume');
      await pressController('Resume');
      await page.waitForFunction(()=>panels().Pause);
      await pressController('Pause');
      await page.waitForFunction(()=>panels().Resume);
      if (process.env.XR_HANDOFF) {
        await click('Go to space');
        await click('Visit marked site');
        await page.waitForFunction(name=>!!scene.getObjectByName(name) && panels().Resume,'surface-tiles-'+moonLink);
        await page.waitForTimeout(950);
        await checkTide(true);
        await shot('immersive-linked-'+moonLink);
        assert.ok(errorAtStart(await readSite(true))<.0001);
        await click('Start flying');
        await page.waitForFunction(()=>panels().Hover);
        await page.waitForTimeout(1400);
        await click('Hover');
        await page.waitForFunction(()=>panels()['Start flying']);
        const flown = await readSite(true);
        assert.ok(errorAtStart(flown)>.0001);
        await click('Back to my room');
        await page.waitForFunction(name=>!scene.getObjectByName(name) && scene.getObjectByName('Moon site marker'),'surface-tiles-'+moonLink);
        await page.waitForTimeout(900);
        await checkTide(false);
        const pin = await readSite();
        assert.ok(pin.facing>.99);
        assert.ok(Math.hypot(...pin.normal.map((v,i)=>v-flown.normal[i]))<.0001);
        await shot('pin-return-'+moonLink);
        await click('Go to space');
        await click('Visit marked site');
        await page.waitForFunction(name=>!!scene.getObjectByName(name) && panels().Resume,'surface-tiles-'+moonLink);
        await page.waitForTimeout(800);
        await checkTide(true);
        const again = await readSite(true);
        assert.ok(Math.hypot(...again.normal.map((v,i)=>v-flown.normal[i]))<.0001);
        console.log('Room return and second hover', pin.normal, again.normal);
        assert.deepEqual(errors, []);
        await browser.close();
        process.exit(0);
      }
      if (vr) {
        await pressController('Start flying');
        await page.waitForFunction(()=>panels().Hover);
        await page.waitForTimeout(1300);
        await pressController('Hover');
        await page.waitForFunction(()=>panels()['Start flying']);
      }
      const last = await readSite();
      if (vr) assert.ok(Math.hypot(...last.normal.map((v,i)=>v-restored.normal[i]))>.0001);
      if (!process.env.DIRECT_EXIT) {
        await pressController(vr ? 'Back to model' : 'Fly home');
        await page.waitForFunction(name=>!scene.getObjectByName(name),vr?'surface-tiles-'+moonLink:'Moon site marker');
      }
      await glance();
      await pressController('Leave');
      await page.waitForFunction(()=>!xr.isPresenting);
      const resume = page.getByRole('link',{name:/^Continue on /});
      await resume.waitFor();
      const link = new URL(await resume.getAttribute('href'));
      assert.equal(link.pathname,'/planets/jupiter/moons/'+moonLink);
      assert.ok(link.searchParams.has('phases'));
      assert.deepEqual([...link.searchParams.keys()].sort(), [...(linkedTide ? ['localTide'] : []),'phases','scene','viewpoint']);
      await resume.click();
      await page.waitForFunction(()=>window.webMoon);
      if (linkedTide) await page.locator('.local-tide').waitFor();
      await page.waitForTimeout(1800);
      const error = await page.evaluate(([id, normal])=>{
        const {scene,camera} = webMoon;
        let globe;
        scene.traverse(m=>{if(m.userData.destination?.id===id && m.geometry?.type==='SphereGeometry')globe=m});
        const eye = camera.getWorldPosition(scene.position.clone());
        return globe.worldToLocal(eye).normalize().distanceTo(scene.position.clone().fromArray(normal));
      }, [moonLink,last.normal]);
      console.log('Returned site error',error);
      await shot(mode+'-return-'+moonLink);
      assert.ok(error<.0001);
      assert.deepEqual(errors, []);
      await browser.close();
      process.exit(0);
    }
    if (process.env.MOON_ECLIPSE) {
      if (mode==='ar') {
        await page.waitForFunction(()=>!!scene.getObjectByName('Europa observer'));
        const contact=()=>page.evaluate(()=>{
          const pos=scene.getObjectByName('Europa observer').getWorldPosition(scene.position.clone());
          const sun=scene.getObjectByName('Table sunlight').position;
          let io;
          scene.traverseVisible(m=>{
            if(m.geometry?.type==='SphereGeometry' && m.userData.destination?.id==='io')io=m;
          });
          const ray=io.getWorldPosition(pos.clone()).sub(pos);
          return ray.angleTo(sun)-Math.asin(io.geometry.parameters.radius/ray.length());
        });
        const restored=await contact();
        console.log('Table contact',restored);
        await shot('table-eclipse');
        assert.ok(Math.abs(restored-savedContact)<.0001);
        assert.ok(await page.evaluate(()=>scene.getObjectByName('Io shadow path').visible && !scene.getObjectByName('Jovian sunlight') && eye.parent.scale.x>.0001));
        await page.evaluate(()=>device.position.x+=.18);
        await page.waitForTimeout(400);
        assert.ok(Math.abs(await contact()-restored)<.000001);
        await page.evaluate(()=>device.position.x-=.18);
        await click('Resume');
        await page.waitForTimeout(5500);
        await shot('table-clear');
        await click('Pause');
        const clear=await contact();
        console.log('After crossing',clear);
        assert.ok(clear>.011);
        await click('Replay Europa eclipse');
        await page.waitForTimeout(2300);
        assert.ok(await contact()<-.011);
        await click('Back to Europa');
        await page.waitForFunction(()=>!scene.getObjectByName('Europa observer') && scene.getObjectByName('target-europa'));
      } else {
        const contact=await page.evaluate(()=>{
          const disk=scene.getObjectByName('Jovian sunlight');
          let io;
          scene.traverseVisible(m=>{
            if(m.geometry?.type==='SphereGeometry' && m.userData.destination?.id==='io')io=m;
          });
          return eye.cameras.map(cam=>{
            const pos=scene.position.clone().setFromMatrixPosition(cam.matrixWorld);
            const sun=disk.getWorldPosition(pos.clone()).sub(pos);
            const ray=io.getWorldPosition(pos.clone()).sub(pos);
            return ray.angleTo(sun)-Math.asin(io.geometry.parameters.radius/ray.length());
          });
        });
        console.log('Restored both eyes',contact);
        assert.ok(contact.every(v=>Math.abs(v-savedContact)<.0001));
        await click('Resume');
        await click('Pause');
        await click('Replay Europa eclipse');
        await click('Back to model');
        await page.waitForFunction(()=>!scene.getObjectByName('Jovian sunlight'));
      }
      assert.deepEqual(errors,[]);
      console.log(mode,'transfer and controller checks passed');
      await browser.close();
      process.exit(0);
    }
    async function returnTitan(label) {
      await glance();
      await click('Leave');
      await page.waitForFunction(()=>!xr.isPresenting);
      const link = page.getByRole('link', { name: label, exact: true });
      await link.waitFor();
      const url = new URL(await link.getAttribute('href'));
      assert.equal(url.origin,base.origin);
      assert.equal(url.searchParams.has('launch'),false);
      await link.click();
      await page.waitForFunction(()=>window.titanWeb);
      await page.waitForTimeout(950);
      const result = await page.evaluate(()=>titanWeb);
      console.log('Web return',result);
      await shot('return-'+titanLink);
      return result;
    }
    if (titanLink === 'craft') {
      assert.equal(new URL(page.url()).searchParams.get('part'),'rotors');
      const name = mode === 'ar' ? 'Room rotorcraft' : 'Dragonfly LV';
      await page.waitForFunction(name => scene.getObjectByName(name)?.visible, name);
      await page.evaluate(name => {
        scene.getObjectByName(name).onAfterRender = renderer => {
          const gl = renderer.getContext(), program = gl.getParameter(gl.CURRENT_PROGRAM);
          const focus = gl.getUniformLocation(program,'craftFocus');
          if (focus) window.highlight = gl.getUniform(program,focus);
        };
      },name);
      await page.waitForFunction(()=>window.highlight===2);
      await page.waitForTimeout(550);
      await shot('craft-transfer-'+mode);
      if (mode === 'vr' && process.env.DIRECT_EXIT) {
        const result = await returnTitan('Inspect Dragonfly');
        assert.equal(result.part,2);
        assert.deepEqual(errors,[]);
        await browser.close();
        process.exit(0);
      }
      await click(name, 0, [.85,.08,.4]);
      await page.waitForFunction(()=>window.highlight===3);
      await shot('craft-skids-'+mode);
      await click(name, 0, [.85,.08,.4]);
      await page.waitForFunction(()=>window.highlight===0);
      const read = () => page.evaluate(() => {
        const [a,b] = eye.cameras.map(c=>scene.position.clone().setFromMatrixPosition(c.matrixWorld));
        const ipd = a.distanceTo(b);
        const pos = a.lerp(b,.5);
        const dir = scene.position.clone().setFromMatrixColumn(eye.cameras[0].matrixWorld,2);
        return {ipd, pos:pos.toArray(), yaw:Math.atan2(dir.x,dir.z)};
      });
      if (mode === 'vr') {
        const {ipd,pos,yaw} = await read();
        assert.ok(Math.abs(ipd-.063)<.0001 && Math.abs(yaw-.62)<.001);
        assert.ok(Math.abs(Math.hypot(pos[0]+.15,pos[2]+6.5)-3.35)<.001);
        await click('Back to my spot');
        await panel('Fly over dunes');
        await page.waitForTimeout(450);
        const restored = await read();
        console.log('Restored hover',restored);
        assert.ok(Math.abs(restored.yaw-.28)<.001);
        assert.ok(restored.pos.every((v,i)=>Math.abs(v-[3,12,6][i])<.001));
        assert.equal(await page.evaluate(()=>window.highlight),0);
      } else {
        await click('Back to Titan');
        await panel('Cassini radar');
        assert.ok(await page.evaluate(()=>!scene.getObjectByName('Room rotorcraft')));
      }
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    if (titanLink) {
      if (mode === 'ar') {
        await panel('Cassini radar');
        assert.ok(await page.evaluate(()=>scene.getObjectByName('target-titan') && !scene.getObjectByName('Titan surface')));
        await shot('transfer-orbit');
      } else {
        await page.waitForFunction(()=>scene.getObjectByName('Titan surface'));
        const read = () => page.evaluate(()=>{
          const [l,r] = eye.cameras.map(cam=>scene.position.clone().setFromMatrixPosition(cam.matrixWorld));
          const dir = scene.position.clone().setFromMatrixColumn(eye.cameras[0].matrixWorld,2);
          const u = scene.getObjectByName('Titan surface').children[1].material.uniforms;
          return {ipd:l.distanceTo(r), pos:l.lerp(r,.5).toArray(), yaw:Math.atan2(dir.x,dir.z),
            mare:u.mare.value, seconds:u.seconds.value};
        });
        const start = await read();
        console.log(start);
        const sea = titanLink !== 'dunes';
        const moving = titanLink === 'moving';
        const values = new URL(page.url()).searchParams.get('viewpoint').split(',').map(Number);
        const expected = moving ? [values[4],values[6],values[5]] : sea ? [2,3.8,-1105] : [3,12,6];
        if (moving) assert.ok(start.pos[2] < -945 && start.seconds > values[8]);
        assert.equal(!!start.mare,sea);
        assert.ok(Math.abs(start.ipd-.063)<.0001);
        assert.ok(start.pos.every((v,i)=>Math.abs(v-expected[i])<.001));
        assert.ok(Math.abs(start.yaw-values[1])<.001);
        await page.waitForTimeout(550);
        assert.deepEqual((await read()).pos,start.pos);
        await shot('transfer-'+titanLink);
        if (sea && !moving) {
          assert.equal(start.seconds,73.45);
          assert.equal((await read()).seconds,start.seconds);
          await click('Resume');
          await page.waitForTimeout(600);
          const live = await read();
          assert.ok(live.seconds > start.seconds);
          assert.deepEqual(live.pos,start.pos);
        }
        if (sea && !moving) {
          await click('Pause');
          await panel('Resume');
          const paused = await read();
          await click('Back to model');
          await panel('Return to hover');
          await click('Return to hover');
          await page.waitForFunction(()=>scene.getObjectByName('Titan surface'));
          await page.waitForTimeout(450);
          assert.deepEqual(await read(),paused);
          await click('Resume');
        }
        const fly = sea ? 'Fly over Kraken Mare' : 'Fly over dunes';
        await glance();
        await panel(fly);
        await page.evaluate(label => aimAt(label), fly);
        await page.waitForFunction(() => scene.getObjectsByProperty('name', 'Control hint')
          .some(m => m.visible && m.material.map.image._label === 'Artist’s impression'));
        await shot('credit-' + titanLink);
        await click(fly);
        await page.waitForFunction(() => !scene.getObjectsByProperty('name', 'Control hint')
          .some(m => m.visible && m.material.map.image._label === 'Artist’s impression'));
        // Verify actual travel in metres, regardless of the renderer's frame rate.
        await page.waitForFunction(([x,,z]) => {
          const [left,right] = eye.cameras.map(cam => scene.position.clone().setFromMatrixPosition(cam.matrixWorld));
          const head = left.lerp(right,.5);
          return Math.hypot(head.x-x,head.z-z)>1;
        }, start.pos);
        const flying = await read();
        console.log('Flying',flying);
        assert.ok(Math.hypot(flying.pos[0]-start.pos[0],flying.pos[2]-start.pos[2])>1);
        await glance();
        await panel('Hover');
        await click('Hover');
        await panel(fly);
        if (sea) {
          await panel('Pause');
          await click('Pause');
          await panel('Resume');
        }
        const stop = await read();
        const result = await returnTitan(sea ? 'Continue over Kraken Mare' : 'Continue on Titan');
        assert.equal(result.mare,sea);
        for (const i of [0,2]) assert.ok(Math.abs(result.position[i]-stop.pos[i])<.00001);
        if (sea) assert.ok(Math.abs(result.seconds-stop.seconds)<.00001);
        await page.waitForTimeout(650);
        assert.deepEqual(await page.evaluate(()=>titanWeb),result);
      }
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    if (process.env.XR_SITE) {
      const params = new URL(page.url()).searchParams;
      assert.equal(params.get('jiram'), 'JRM173');
      assert.equal(params.get('lap'), '16');
      assert.equal(params.get('pace'), '2');
      const index = ioCatalog.findIndex(([id]) => id === 173);
      await page.waitForFunction(()=>panels()['Pele · 11.3 GW/μm']);
      const sample = () => page.evaluate(index => {
        const map = scene.getObjectByName('JIRAM 4.8 μm');
        const local = scene.position.clone().fromBufferAttribute(map.geometry.attributes.position,index);
        const world = map.localToWorld(local.clone());
        return {
          id: map.material.uniforms.chosen.value,
          laps: scene.getObjectByName('Orbit count io').material.uniforms.completed.value,
          orbit: map.parent.parent.position.toArray(),
          eyes: eye.cameras.map(cam => ({
            facing: map.worldToLocal(scene.position.clone().setFromMatrixPosition(cam.matrixWorld)).sub(local).normalize().dot(local),
            point: world.clone().project(cam).toArray(),
          })),
        };
      }, index);
      const start = await sample();
      console.log(mode, start);
      assert.equal(start.id, index);
      assert.equal(start.laps, 2);
      assert.equal(start.eyes.length, 2);
      for (const {facing,point} of start.eyes) {
        assert.ok(facing > .8 && point.every(v=>Math.abs(v)<1));
      }
      await shot('site-'+mode);
      await page.waitForFunction(()=>!panels()['Pele · 11.3 GW/μm']);
      assert.deepEqual((await sample()).orbit,start.orbit);
      if (mode === 'vr') {
        await click('Land at Pele');
        await panel('Start flying');
        await page.waitForTimeout(600);
        const [lat, west] = await page.evaluate(() => {
          let io;
          scene.traverseVisible(obj => {
            if (obj.userData.destination?.id === 'io' && obj.geometry?.type === 'SphereGeometry') io = obj;
          });
          const [a,b] = eye.cameras.map(cam => scene.position.clone().setFromMatrixPosition(cam.matrixWorld));
          const dir = io.worldToLocal(a.lerp(b,.5)).normalize();
          return [Math.asin(dir.y)*180/Math.PI, (360-Math.atan2(dir.z,-dir.x)*180/Math.PI)%360];
        });
        console.log('Landing', lat, west, 'catalog', ioCatalog[index].slice(1,3));
        assert.ok(Math.abs(lat-ioCatalog[index][1]) < .001 && Math.abs(west-ioCatalog[index][2]) < .001);
        // At this fixed phase the old sky sphere clipped above Jupiter.
        // Check for its abrupt blue edge in both rendered eyes.
        const ground = await page.screenshot({path: process.env.SHOTS ? '/tmp/headset-site-ground.png' : undefined});
        const edges = await page.evaluate(async data => {
          const image = new Image();
          image.src = 'data:image/png;base64,' + data;
          await image.decode();
          const ctx = document.createElement('canvas').getContext('2d');
          ctx.canvas.width = image.width;
          ctx.canvas.height = image.height;
          ctx.drawImage(image,0,0);
          function blue(x) {
            const pixels = ctx.getImageData(x,218,30,22).data;
            let sum = 0;
            for (let i=0;i<pixels.length;i+=4) sum += pixels[i+2] - pixels[i];
            return 4*sum/pixels.length;
          }
          return [0,700].map(x => Math.abs(blue(x+405) - blue(x+455)));
        }, ground.toString('base64'));
        console.log('Sky edge contrast', edges);
        assert.ok(edges.every(edge => edge < 4));
        await click('Back to model');
        await page.waitForFunction(()=>scene.getObjectByName('JIRAM 4.8 μm'));
        await page.waitForTimeout(400);
        const returned = await sample();
        assert.deepEqual(returned.orbit,start.orbit);
        assert.equal(returned.laps,start.laps);
      }
      assert.deepEqual(errors,[]);
      await browser.close();
      process.exit(0);
    }
    await page.waitForFunction(()=>scene.getObjectByName('Jupiter tidal field')?.visible);
    const state = () => page.evaluate(() => {
      const ids = ['io','europa','ganymede'];
      return {
        count: ids.map(id => scene.getObjectByName('Orbit count '+id)?.material.uniforms.completed.value ?? -1),
        pos: ids.map(id => scene.getObjectByName('resonance-plane-'+id).children.find(child=>child.isGroup).position.toArray()),
        force: ids.map(id => scene.getObjectByName('Gravity toward '+id)?.material.uniforms.force.value ?? 0),
      };
    });
    const held = await state();
    console.log('Entered',mode,held);
    assert.deepEqual(held.count,[-1,1,-1]);
    await page.waitForTimeout(500);
    assert.deepEqual((await state()).pos,held.pos);
    await shot('shared-'+mode);
    await click('europa');
    await page.waitForFunction(()=>!!scene.getObjectByName('Gravity toward ganymede'));
    await page.waitForTimeout(3100);
    const parent = await state();
    console.log('Returned',mode,parent);
    assert.deepEqual(parent.pos,held.pos);
    assert.deepEqual(parent.count,[2,1,0]);
    assert.deepEqual(parent.force.map(x=>x>.999),[false,true,true]);
    await shot('shared-parent-'+mode);
    await click('Resume');
    await page.waitForFunction(()=>scene.getObjectByName('Orbit count io').material.uniforms.completed.value===4);
    assert.deepEqual((await state()).count,[4,2,1]);
    assert.deepEqual(errors,[]);
    await browser.close();
    process.exit(0);
  }
  const inspectCassini = async (mode) => {
    await click('Cassini radar');
    await panel('Kraken Mare');
    await page.evaluate(() => device.quaternion.set(0,0,0,1));
    const check = async (id,x,y) => {
      await page.waitForFunction(([id,x,y]) => {
        const mesh = scene.getObjectByName('Telescope photograph');
        const map = mesh?.material.map;
        return scene.getObjectByName('Telescope landmark') && map?.image.src.endsWith(id + '.jpg') &&
          Math.abs(map.offset.x + 1/6 - x)<.001 && Math.abs(map.offset.y + 1/6 - y)<.001;
      },[id,x,y]);
      const stereo = await page.evaluate(() => eye.cameras.map(c =>
        scene.getObjectByName('Telescope landmark').getWorldPosition(scene.position.clone()).project(c).toArray()));
      assert.ok(stereo.flat().every(v=>Math.abs(v)<1));
      assert.ok(Math.abs(stereo[0][0]-stereo[1][0])>.001);
      await shot(mode+'-'+id+'-'+x);
    };
    await click('Kraken Mare');
    await check('PIA17655',.69,.34);
    await click('Ligeia Mare');
    await check('PIA17655',.62,.55);
    await click('Punga Mare');
    await check('PIA17655',.517,.45);
    await click('Cassini sunglint');
    await panel('Sunglint');
    if (mode==='VR') {
      await page.evaluate(() => { device.primaryInputMode = 'hand'; device.hands.right.poseId = 'point'; });
      await page.waitForFunction(() => Array.from(xr.getSession().inputSources).some(s=>s.hand));
      await page.evaluate(() => aimAt('Sunglint',0,true));
      await page.waitForTimeout(350);
      await page.evaluate(() => device.hands.right.updatePinchValue(1));
      await page.waitForTimeout(150);
      await page.evaluate(() => device.hands.right.updatePinchValue(0));
      await panel('Full image');
      await page.evaluate(() => { device.primaryInputMode = 'controller'; });
      await page.waitForFunction(() => Array.from(xr.getSession().inputSources).some(s=>!s.hand));
    } else await click('Sunglint');
    await check('PIA18432',.318,.811);
    await click('Photo credits');
    await page.waitForFunction(()=>!!scene.getObjectByName('Photo attribution'));
    await click('Full image');
    await page.waitForFunction(()=>!scene.getObjectByName('Telescope landmark'));
    await page.evaluate(()=>{device.position.x+=.24});
    await page.waitForTimeout(300);
    await click(mode==='VR'?'Back to surface':'Back to model');
    await page.waitForFunction(()=>!scene.getObjectByName('Telescope photograph'));
  };
  const checkRoomReturn = async () => {
    await click('Go to space');
    await panel('Back to my room');
    await page.waitForFunction(()=>!panels()['Talk to Stella'] && panels()['Back to my room'] && panels().Leave);
    // Once the other controls fade, confirm the return button is still
    // interactive by waiting for its controller hint before pressing.
    await page.waitForFunction(()=>{
      aimAt('Back to my room');
      return scene.getObjectsByProperty('name','Control hint')
        .some(m=>m.visible && m.material.map.image._label==='Back to my room');
    });
    await click('Back to my room');
    await panel('Go to space');
  };
  for (const mode of process.env.ROOM_ONLY ? ['AR'] : ['VR', 'AR']) {
    const entry = page.getByRole('button', { name: mode === 'VR' ? 'In space · VR' : 'In my room' });
    await entry.click();
    await page.waitForFunction(
      () =>
        window.xr?.isPresenting &&
        eye.cameras?.length === 2 &&
        panels().Leave &&
        !panels()['Loading the solar system…'] &&
        scene.getObjectByName('target-jupiter'),
    );
    await page.waitForTimeout(1200);
    console.log(mode, 'start', await page.evaluate(() => [draws, ...Object.keys(panels())]));
    // The overview can tuck Go to space into More. Exercise the
    // controller path before checking the room-only action.
    const tucked = mode==='AR' && !await page.evaluate(()=>!!panels()['Go to space']);
    if (tucked) await panel('Go to space');
    assert.equal(await page.evaluate(() => !!panels()['Go to space']), mode === 'AR');
    if (tucked) await click('More controls');
    if (process.env.CHECK_REENTRY) {
      if (mode==='AR') await checkRoomReturn();
      await click('Leave');
      await entry.waitFor();
      continue;
    }
    if (process.env.ROVER || process.env.ODYSSEY) {
      // A nearer orbit can cross the controller ray between sessions.
      await page.waitForFunction(()=>{
        window.marsAim=(window.marsAim ?? 0)+1;
        const x=[.22,-.22,.45,-.45][Math.floor(marsAim/24)%4];
        aimAt('mars',0,false,x);
        if (!panels().Mars || marsAim%24<8) return false;
        trigger(1);
        return true;
      });
      await page.waitForTimeout(150);
      await page.evaluate(()=>trigger(0));
      await page.waitForTimeout(2100);
      await glance();
      await panel('Nearby scenes');
      await click('Nearby scenes');
      if (process.env.ODYSSEY) {
        await panel('Gale Crater from orbit');
        await page.waitForTimeout(500);
        await shot(mode+'-mars-gallery');
        await click('Gale Crater from orbit');
        await panel('Mount Sharp');
        await click('Mount Sharp');
        await panel('Full image');
        await click('Open Curiosity panorama');
        await page.waitForFunction(()=>scene.getObjectByName('Curiosity panorama')?.material.map.isCanvasTexture);
        await click('Back to Odyssey');
        await panel('Full image');
        await shot(mode+'-mars-restored');
        await click('Back to model');
        await page.waitForFunction(()=>!scene.getObjectByName('Telescope photograph'));
        assert.deepEqual(errors,[]);
        console.log(mode,'Mars gallery → Odyssey → Curiosity → crop → Mars');
        await click('Leave');
        await entry.waitFor();
        continue;
      }
      await panel('Curiosity panorama');
      await page.waitForTimeout(350);
      await click('Curiosity panorama');
      await page.waitForFunction(()=>scene.getObjectByName('Curiosity panorama')?.material.map.isCanvasTexture);
      await page.waitForTimeout(4000);
      await shot(mode+'-curiosity');
      const turn=async angle=>{
        await page.evaluate(a=>device.quaternion.set(0,Math.sin(a/2),0,Math.cos(a/2)),angle);
        await page.waitForTimeout(350);
        return page.evaluate(()=>{
          const mesh=scene.getObjectByName('Curiosity panorama');
          return eye.cameras.map(c=>mesh.getWorldPosition(scene.position.clone()).project(c).x);
        });
      };
      const right=await turn(.45),left=await turn(-.45);
      assert.ok(right.every((v,i)=>Math.abs(v-left[i])>.8));
      await turn(0);
      await glance();
      await click('Photo credits');
      await page.waitForFunction(()=>scene.getObjectByName('Photo attribution'));
      await shot(mode+'-curiosity-credit');
      await click('Back to model');
      await page.waitForFunction(()=>!scene.getObjectByName('Curiosity panorama'));
      console.log(mode,'Mars, head turn, credits and return passed');
      assert.deepEqual(errors,[]);
      await click('Leave');
      await entry.waitFor();
      continue;
    }
    if (process.env.EARTH_LIGHT) {
      // Mercury can cross the ray to Earth between sessions. Move the
      // controller sideways until the real hover label confirms the hit.
      await page.waitForFunction(() => {
        window.earthAim = (window.earthAim ?? 0) + 1;
        const x = [.22, -.22, .45, -.45][Math.floor(earthAim / 24) % 4];
        aimAt('earth', 0, false, x);
        window.onEarth = panels().Earth ? (window.onEarth ?? 0) + 1 : 0;
        if (onEarth < 6 || earthAim % 24 < 8) return false;
        window.onEarth = window.earthAim = 0;
        trigger(1);
        return true;
      });
      await page.waitForTimeout(130);
      await page.evaluate(() => trigger(0));
      await page.waitForFunction(()=>Math.abs(eye.parent.scale.x-.32/.35)<.00001);
      await page.evaluate(() => {
        const globe = scene.getObjectByName('planet-axis-earth').children.find(m=>m.userData.destination?.id==='earth');
        window.earthEyes=[];
        globe.onAfterRender=(renderer,_,cam)=>{
          const u=renderer.properties.get(globe.material).uniforms;
          if(!u?.blackMarble?.value || !u.waterReady?.value) return;
          const light=scene.getObjectsByProperty('isPointLight',true).find(l=>l.intensity>0);
          const center=globe.getWorldPosition(scene.position.clone());
          const sun=light.getWorldPosition(center.clone()).sub(center).normalize();
          earthEyes[eye.cameras.indexOf(cam)]=[sun.dot(u.earthSun.value),u.blackMarble.value.image.width];
          if(earthEyes[0] && earthEyes[1]) globe.onAfterRender=()=>{};
        };
      });
      await page.waitForFunction(()=>earthEyes[0] && earthEyes[1]);
      const result=await page.evaluate(()=>earthEyes);
      console.log(mode,'Sun alignment and texture width per eye',result);
      assert.ok(result.every(([dot,size])=>dot>.9999 && size===3600));
      for (const label of ['Earth at night', 'Earth by day']) {
        await glance();
        await panel('Nearby scenes');
        await page.waitForTimeout(300);
        await click('Nearby scenes');
        await panel(label);
        await page.waitForTimeout(350);
        await shot(mode+'-earth-scenes');
        await click(label);
        await page.waitForFunction(night => {
          const center = scene.getObjectByName('planet-axis-earth').getWorldPosition(scene.position.clone());
          const light = scene.getObjectsByProperty('isPointLight', true).find(l=>l.intensity>0);
          const sun = light.getWorldPosition(center.clone()).sub(center).normalize();
          return !panels()['Close scenes'] && eye.cameras.every(cam => {
            const phase = center.clone().setFromMatrixPosition(cam.matrixWorld).sub(center).normalize().dot(sun);
            return night ? phase < -.55 : phase > .79;
          });
        }, label === 'Earth at night');
        console.log(mode, label, 'controller selection passed');
      }
      for (const [label,width] of [['Terra comparison',2877],['Europa Clipper infrared',1600],['ESCAPADE Earth',2160]]) {
        await glance();
        await panel('Nearby scenes');
        await page.waitForTimeout(300);
        await click('Nearby scenes');
        await panel(label);
        await page.waitForTimeout(350);
        await click(label);
        await page.waitForFunction(w=>scene.getObjectByName('Telescope photograph')?.material.map?.image?.naturalWidth===w,width);
        await click('Back to model');
        await page.waitForFunction(()=>!scene.getObjectByName('Telescope photograph'));
        console.log(mode, label, 'and return passed');
      }
      await glance();
      await panel('Nearby scenes');
      await click('Nearby scenes');
      await panel('Explore Bennu');
      await page.waitForTimeout(400);
      await click('Explore Bennu');
      await panel('Nightingale sample site');
      await click('Nightingale sample site');
      await page.waitForFunction(()=>scene.getObjectByName('Nightingale guide')?.visible);
      await click('Back to model');
      await page.waitForFunction(()=>!scene.getObjectByName('Bennu exhibit'));
      // Let XR publish the restored row before aiming. Hold the pointing
      // pose still for the label dwell, as a visitor would.
      const restored = await page.evaluate(() => draws);
      await page.waitForFunction(n => draws >= n + 4 && panels()['Fly home'] && panels().Leave, restored);
      for (const hand of ['left','right']) {
        await page.evaluate(hand => {
          for (const side of ['left','right']) {
            const controller = device.controllers[side];
            controller.position.set(side === 'left' ? -.22 : .22, 1.35, -.23);
            const target = side === hand ? panels().Leave : scene.getObjectByName('target-earth');
            const point = target.getWorldPosition(scene.position.clone());
            const dir = eye.parent.worldToLocal(point).sub(controller.position).normalize();
            controller.quaternion.set(dir.y, -dir.x, 0, 1-dir.z).normalize();
          }
        }, hand);
        const start = await page.evaluate(() => draws);
        await page.waitForFunction(n => draws >= n + 4, start);
        await page.waitForFunction(() => scene.getObjectsByProperty('name', 'Control hint')
          .some(m => m.visible && m.material.map.image._label === 'Leave'));
        console.log(mode, hand, 'Leave hint with the other controller on Earth');
      }
      assert.deepEqual(errors,[]);
      await pressController('Leave');
      await entry.waitFor();
      continue;
    }
    if (process.env.ROWS) {
      const icons = () => page.evaluate(()=>Object.entries(panels()).filter(([,o])=>o.name==='Control icon')
        .map(([label,o])=>[label,o.position.toArray()]));
      await click('jupiter');
      await panel('Fly home');
      await page.waitForTimeout(2900);
      await click('4 : 2 : 1 resonance');
      await panel('All moons');
      await page.waitForTimeout(450);
      const initial = await icons();
      console.log(mode,initial.map(([name])=>name));
      assert.ok(initial.length<=6);
      assert.ok(initial.some(([name])=>name==='More controls'));
      assert.ok(initial.every(([name])=>name!=='Circular orbits'));
      await shot(mode+'-short');
      await click('More controls');
      await panel('Circular orbits');
      const expanded = await icons();
      console.log('Expanded',expanded.map(([name])=>name));
      assert.ok(expanded.length>initial.length);
      for (const [name,position] of initial) {
        const next = expanded.find(([label])=>name===label)[1];
        assert.ok(position.every((v,i)=>Math.abs(v-next[i])<.001), name+' moved');
      }
      await shot(mode+'-extra');
      await click('Circular orbits');
      await page.waitForFunction(()=>scene.getObjectByName('resonance-plane-io').userData.orbit.current.value.eccentricity===0);
      await click('More controls');
      await page.waitForFunction(()=>!panels()['Circular orbits'] && panels()['More controls']);
      assert.equal(await page.evaluate(()=>{
        let inputs=0;
        scene.traverse(o=>{if(o.material?.map?.name==='Circular orbits' && o.pointerEvents!=='none') inputs++;});
        return inputs;
      }),0);
      await page.waitForFunction(()=>!panels()['More controls'] && panels().Leave);
      assert.deepEqual((await icons()).map(([name])=>name),['Leave']);
      await shot(mode+'-unobstructed');
      await page.evaluate(()=>{
        const c=device.controllers.right;
        c.position.set(.22,1.35,-.23);
        c.quaternion.set(Math.sin(.68),0,0,Math.cos(.68));
      });
      await page.waitForTimeout(180);
      await page.evaluate(()=>trigger(1));
      await page.waitForTimeout(120);
      await page.evaluate(()=>trigger(0));
      await page.waitForFunction(()=>panels()['Half speed'] && panels()['More controls']);
      await click('More controls');
      await page.waitForFunction(()=>!panels()['Half speed'] && panels()['All moons']);
      await glance();
      await page.waitForFunction(()=>panels()['Eccentric orbits']);
      await click('Eccentric orbits');
      await page.waitForFunction(()=>scene.getObjectByName('resonance-plane-io').userData.orbit.current.value.eccentricity>.08);
      await click('All moons');
      await panel('Fly home');
      await click('Leave');
      await entry.waitFor();
      assert.deepEqual(errors,[]);
      continue;
    }
    if (process.env.TRACKS) {
      const trace = async (id, hand = false) => {
        await page.evaluate(([id, hand]) => aimAt(id, 0, hand), [id, hand]);
        await page.waitForFunction(id => scene.getObjectByName('pointed-orbit-'+id), id, {timeout:2500});
        const views = await page.evaluate(async id => {
          const stroke = scene.getObjectByName('pointed-orbit-'+id);
          const line = stroke.parent.children.find(o=>o.isLineLoop);
          const vertices = line.geometry.attributes.position;
          const pairs = stroke.geometry.attributes.position;
          for (let i=0; i<vertices.count; i++) {
            const v = scene.position.clone().fromBufferAttribute(vertices,i);
            for (const j of [2*i,2*i+1])
              if (!v.equals(v.clone().fromBufferAttribute(pairs,j))) throw Error('path mismatch');
          }
          // Read each rendered eye while its WebXR framebuffer is bound.
          const eyes = [];
          stroke.onAfterRender = (renderer,_scene,cam) => {
            const index = eye.cameras.indexOf(cam);
            if (eyes[index] !== undefined) return;
            const { x, y, z:w, w:h } = cam.viewport;
            const gl = renderer.getContext();
            const pixels = new Uint8Array(w*h*4);
            gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
            let lit = 0;
            for (let i=0; i<vertices.count; i++) {
              const v = scene.position.clone().fromBufferAttribute(vertices,i)
                .applyMatrix4(stroke.matrixWorld).project(cam);
              if (Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z)) >= 1) continue;
              const k = 4*(Math.floor((v.x+1)*w/2)+Math.floor((v.y+1)*h/2)*w);
              if (pixels[k]>110 && pixels[k]-pixels[k+2]>35) lit++;
            }
            eyes[index] = lit / vertices.count;
          };
          for (let i=0; i<4; i++) await new Promise(requestAnimationFrame);
          return eyes;
        },id);
        console.log(mode,id,hand?'hand':'controller',views);
        assert.equal(views.length,2);
        assert.ok(views[0]>.45 && views[1]>.45,'gold orbit missing from stereo view');
        await shot(mode+'-'+id+(hand?'-hand':''));
      };
      await trace('jupiter');
      await click('jupiter');
      await panel('Fly home');
      await page.waitForTimeout(2900);
      await trace('ganymede');
      await page.evaluate(()=>aimAt('jupiter'));
      await page.waitForFunction(()=>!scene.getObjectByName('pointed-orbit-ganymede'));
      await page.evaluate(()=>{ device.primaryInputMode='hand'; device.hands.right.poseId='point'; });
      await page.waitForFunction(()=>Array.from(xr.getSession().inputSources).some(s=>s.hand));
      await trace('ganymede',true);
      await page.evaluate(()=>{device.primaryInputMode='controller';});
      await page.waitForFunction(()=>Array.from(xr.getSession().inputSources).some(s=>!s.hand));
      await click('4 : 2 : 1 resonance');
      await panel('All moons');
      await page.evaluate(()=>aimAt('io'));
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(()=>!!scene.getObjectByName('pointed-orbit-io')),false);
      await click('Leave');
      await entry.waitFor();
      assert.deepEqual(errors,[]);
      continue;
    }
    if (process.env.XR_NEARBY) {
      await click('jupiter');
      await panel('Nearby scenes');
      await page.waitForTimeout(2900);
      await click('Nearby scenes');
      await panel('Compare tides');
      await page.waitForTimeout(350);
      await click('Compare tides');
      await panel('Back to orbits');
      await page.waitForTimeout(2800);
      await click('Nearby scenes');
      await panel('Watch Europa flex');
      await page.waitForTimeout(350);
      await click('Watch Europa flex');
      await panel('Back to comparison');
      await page.waitForTimeout(2800);
      await click('Back to comparison');
      await panel('Back to orbits');
      await page.waitForTimeout(2800);
      await click('Nearby scenes');
      await panel('Close scenes');
      await page.waitForTimeout(350);
      await click('Close scenes');
      await page.waitForFunction(()=>!panels()['Watch Europa flex'] && !panels()['Back to orbits'] && panels().Leave);
      assert.ok(await page.evaluate(()=>!!scene.getObjectByName('Tide portrait europa')));
      assert.deepEqual(errors,[]);
      console.log(mode, 'controller-only Jupiter, comparison, Europa, Back and dismissal passed');
      await click('Leave');
      await entry.waitFor();
      continue;
    }
    if (process.env.ARCHIVE) {
      await page.route('**/api/astronomy-news', route => route.abort());
      const photo = 'Telescope photograph';
      const check = async file => {
        await page.waitForFunction(file => scene.getObjectByName('Telescope photograph')?.material.map.image.src.endsWith(file),file);
        await page.waitForTimeout(250);
      };
      await click('Telescope photos');
      await check('heic0601a.jpg');
      await shot(mode+'-orion');
      await click('Compare Hubble and Roman');
      await panel('Center Orion divider');
      await page.waitForTimeout(350);
      await shot(mode+'-comparison');
      await page.evaluate(()=>aimAt('Telescope photograph'));
      await page.waitForTimeout(180);
      await page.evaluate(()=>trigger(1));
      await page.waitForTimeout(180);
      for (let i=1;i<=8;i++) {
        await page.evaluate(i=>aimAt('Telescope photograph',0,false,.22,[.05*i,0,0]),i);
        await page.waitForTimeout(48);
      }
      await page.evaluate(()=>trigger(0));
      await page.waitForTimeout(250);
      await shot(mode+'-comparison-slide');
      await page.evaluate(() => {
        const mesh = scene.getObjectByName('Telescope photograph');
        const previous = mesh.onAfterRender;
        window.dividerEyes = [];
        mesh.onAfterRender = (renderer, _, cam) => {
          const gl = renderer.getContext();
          const program = gl.getParameter(gl.CURRENT_PROGRAM);
          const split = gl.getUniformLocation(program, 'terraSplit');
          if (!split) return;
          dividerEyes[eye.cameras.indexOf(cam)] = gl.getUniform(program,split);
          if (dividerEyes[0] && dividerEyes[1]) mesh.onAfterRender = previous;
        };
      });
      await page.waitForFunction(() => dividerEyes[0] && dividerEyes[1]);
      const fractions = await page.evaluate(()=>dividerEyes);
      assert.ok(fractions.every(x=>Math.abs(x-(.5+.4/1.51))<.025),JSON.stringify(fractions));
      console.log(mode,'Orion split per eye',fractions);
      await click('Center Orion divider');
      await click('Previous photo');
      await check('heic0601a.jpg');
      await click('Photo credits');
      await page.waitForFunction(()=>!!scene.getObjectByName('Photo attribution'));
      await shot(mode+'-credit');
      await click('Hide credits');
      await click(photo);
      await panel('Full image');
      const offset = () => page.evaluate(() => scene.getObjectByName('Telescope photograph').material.map.offset.y);
      const start = await offset();
      await page.evaluate(()=>trigger(1));
      await page.waitForTimeout(150);
      for (let i=1;i<=10;i++) {
        await page.evaluate(i=>aimAt('Telescope photograph',i*.04),i);
        await page.waitForTimeout(35);
      }
      await page.evaluate(()=>trigger(0));
      await page.waitForTimeout(180);
      const finish = await offset();
      console.log(mode,'pan',start,finish);
      assert.ok(Math.abs(start - finish - .4 / 1.51 / 3) < .015);
      await click('Full image');
      assert.equal(await offset(),0);
      await click('Next photo');
      await check('galactic_center_2k.jpg');
      await click('Sagittarius A*');
      await page.waitForFunction(()=>!!scene.getObjectByName('Telescope landmark'));
      await click('Next photo');
      await check('potm2612a.jpg');
      await click('First globule');
      await panel('Other globule');
      await click('Other globule');
      await page.waitForTimeout(250);
      await shot(mode+'-globule');
      assert.ok(await page.evaluate(()=>scene.getObjectByName('Telescope photograph').material.map.offset.x>.5));
      await click('Next photo');
      await check('sn2023ono.jpg');
      await click('Supernova');
      await page.waitForFunction(()=>!!scene.getObjectByName('Telescope landmark'));
      await click('Next photo');
      await check('ngc1365.png');
      await click('Galaxy center');
      await panel('Spiral arm');
      await click('Spiral arm');
      await panel('Galaxy center');
      await page.waitForFunction(()=>!!scene.getObjectByName('Telescope landmark'));
      await shot(mode+'-webb-arm');
      await click('Next photo');
      await check('cluster.webp');
      await click('Gravitational lens');
      await panel('Jellyfish galaxy');
      await page.waitForTimeout(500);
      await shot(mode+'-lens');
      await click('Jellyfish galaxy');
      await panel('Gravitational lens');
      await shot(mode+'-jelly');
      await click('Next photo');
      await check('fornax-a.webp');
      await click('Fornax A');
      await panel('NGC 1317');
      await click('NGC 1317');
      await panel('Fornax A');
      await click('Next photo');
      await check('lmc.webp');
      await click('NGC 1916');
      await panel('S-shaped nebula');
      await shot(mode+'-lmc-cluster');
      await click('S-shaped nebula');
      await panel('NGC 1916');
      await shot(mode+'-lmc-nebula');
      await click('Next photo');
      await check('heic1118a.jpg');
      await click('Dusty waist');
      await panel('Right wing');
      await shot(mode+'-s106-waist');
      await click('Right wing');
      await panel('Dusty waist');
      await click('Next photo');
      await check('roman-orion.jpg');
      assert.ok(await page.evaluate(()=>!panels()['Sagittarius A*']));
      await shot(mode+'-roman-orion');
      await click('Next photo');
      await check('heic0601a.jpg');
      await click('Previous photo');
      await check('roman-orion.jpg');
      await click('Previous photo');
      await check('heic1118a.jpg');
      await click('Previous photo');
      await check('lmc.webp');
      await click('Previous photo');
      await check('fornax-a.webp');
      await click('Previous photo');
      await check('cluster.webp');
      await click('Back to model');
      await page.waitForFunction(()=>scene.getObjectByName('target-jupiter') && !scene.getObjectByName('Telescope photograph'));
      await click('Leave');
      await entry.waitFor();
      console.log(mode, 'archive without news or voice passed');
      continue;
    }
    if (process.env.CASSINI && mode==='AR') {
      await click('saturn');
      await panel('Focus Titan');
      await page.waitForTimeout(3000);
      await click('Focus Titan');
      await panel('Cassini radar');
      await page.waitForFunction(()=>Math.abs(eye.parent.scale.x-.206/.35)<.001);
      await inspectCassini(mode);
      await panel('Cassini infrared');
      assert.deepEqual(errors,[]);
      console.log('AR Titan → Cassini → Titan passed');
      await click('Leave');
      await entry.waitFor();
      continue;
    }
    if (process.env.MOON_CONTROLLER) {
      if (mode === 'AR') await checkRoomReturn();
      await click('jupiter');
      await page.waitForFunction(()=>Math.abs(eye.parent.scale.x-.9/.35)<.001);
      const id=await page.evaluate(()=>{
        const viewer=scene.position.clone().setFromMatrixPosition(eye.cameras[0].matrixWorld);
        const distance=id=>scene.getObjectByName('target-'+id).getWorldPosition(scene.position.clone()).distanceTo(viewer);
        return ['io','europa','ganymede','callisto'].sort((a,b)=>distance(a)-distance(b))[0];
      });
      await click(id);
      const title=id[0].toUpperCase()+id.slice(1);
      await panel(title);
      await page.waitForTimeout(1550);
      const visit='Visit '+title+' surface';
      if(mode==='VR'){
        await panel(visit);
        await click(id,.11);
        await panel('Visit marked site');
        await page.waitForTimeout(300);
        await shot('vr-mark');
        const normal = await page.evaluate(id=>{
          const sphere=scene.getObjectByName('target-'+id);
          const marker=scene.getObjectByName('Moon site marker');
          const point=sphere.worldToLocal(marker.getWorldPosition(scene.position.clone()));
          return point.normalize().toArray();
        },id);
        await click('Visit marked site');
        await panel('Start flying');
        await page.waitForTimeout(1300);
        await shot('vr-moon');
        const error=await page.evaluate(([id,normal])=>{
          let globe;
          scene.traverseVisible(m=>{if(m.userData.destination?.id===id && m.geometry?.type==='SphereGeometry')globe=m});
          const [a,b]=eye.cameras.map(c=>scene.position.clone().setFromMatrixPosition(c.matrixWorld));
          return globe.worldToLocal(a.lerp(b,.5)).normalize().distanceTo(scene.position.clone().fromArray(normal));
        },[id,normal]);
        console.log(title,'marker to headset',error);
        assert.ok(error<.00001);
        await click('Start flying');
        await panel('Hover');
        await page.evaluate(()=>device.controllers.right.quaternion.set(0,0,0,1));
        await page.waitForTimeout(650);
        await page.evaluate(()=>trigger(1));
        await page.waitForTimeout(120);
        await page.evaluate(()=>trigger(0));
        await panel('Start flying');
        await click('Back to model');
        await panel('Return to my spot');
        await click('Return to my spot');
        await panel('Start flying');
        await click('Back to model');
        await panel('Back to Jupiter');
        await click('Back to Jupiter');
        await panel('4 : 2 : 1 resonance');
        await page.waitForFunction(()=>!scene.getObjectByName('Moon site marker'));
      }else{
        assert.equal(await page.evaluate(label=>!!panels()[label],visit),false);
      }
      await click('Leave');
      await entry.waitFor();
      console.log(mode, title, 'surface controls checked');
      continue;
    }
    if (process.env.VOYAGER) {
      await page.waitForFunction(()=>draws>50 && panels().Leave);
      await click('earth');
      await panel('Voyager 1');
      await page.waitForFunction(()=>Math.abs(eye.parent.scale.x-.32/.35)<.00001);
      const scale=await page.evaluate(()=>eye.parent.scale.x);
      await click('Voyager 1');
      await panel('Inspect Voyager');
      await page.evaluate(()=>{
        window.signalSample=()=>{
          const pulse=scene.getObjectByName('Radio signal');
          const dish=scene.getObjectByName('Voyager 1');
          const center=dish.getWorldPosition(scene.position.clone());
          return {x:pulse.position.x,visible:pulse.parent.visible,
            hours:scene.getObjectByName('Signal clock').material.map.image._label,
            inbound:pulse.children[1].visible,
            stereo:eye.cameras.map(cam=>center.clone().project(cam).toArray()),
            width:eye.parent.scale.x,yaw:dish.rotation.y,zoom:dish.scale.x};
        };
      });
      const sample=()=>page.evaluate(()=>signalSample());
      const first=await sample();
      await page.waitForTimeout(1050);
      const moved=await sample();
      console.log(mode,first,moved);
      assert.ok(moved.x>first.x && moved.visible && !moved.inbound);
      assert.ok(moved.stereo.every(([x,y])=>Math.abs(x)<.9&&Math.abs(y)<.9));
      assert.ok(Math.abs(moved.stereo[0][0]-moved.stereo[1][0])>.001);
      await click('Pause');
      await panel('Resume');
      const held=await sample();
      await page.waitForTimeout(370);
      assert.equal((await sample()).x,held.x);
      await shot(mode+'-signal');
      // A trigger drag along the pulse should seek without rotating the system.
      const drag=async dx=>{
        await page.evaluate(()=>aimAt('voyager'));await page.waitForTimeout(200);await page.evaluate(()=>trigger(1));
        await page.waitForTimeout(260);
        for(let i=1;i<=10;i++){
          await page.evaluate(x=>device.controllers.right.position.x=x,.22+dx*i/10);
          await page.waitForTimeout(80);
        }
        await page.evaluate(()=>trigger(0));
        await page.waitForTimeout(200);
      };
      await drag(.44);
      console.log('scrub',await sample());
      assert.ok((await sample()).inbound);
      await shot(mode+'-reply');
      await click('voyager');
      await panel('Back to signal');
      await page.waitForTimeout(900);
      assert.equal((await sample()).visible,false);
      const before=await sample();
      await drag(-.24);
      assert.ok(Math.abs((await sample()).yaw-before.yaw)>.4);
      await shot(mode+'-inspect');
      // Place both controllers at a known separation before stretching.
      await page.evaluate(()=>{
        device.controllers.left.position.set(-.22,1.32,-.24);
        aimAt('voyager');
      });
      await page.waitForTimeout(250);
      await page.evaluate(()=>{device.controllers.left.updateButtonValue('trigger',1);trigger(1)});
      await page.waitForTimeout(300);
      await page.evaluate(()=>device.controllers.right.position.x+=.06);
      await page.waitForTimeout(240);
      await page.evaluate(()=>device.controllers.right.position.x+=.13);
      await page.waitForTimeout(300);
      await page.evaluate(()=>{trigger(0);device.controllers.left.updateButtonValue('trigger',0)});
      const enlarged=await sample();
      console.log('Controller stretch',enlarged.zoom/before.zoom);
      assert.ok(enlarged.zoom>before.zoom*1.1 && enlarged.zoom<=before.zoom*1.251);
      await page.waitForTimeout(300);
      await click('Back to signal');
      await page.waitForTimeout(750);
      assert.ok((await sample()).inbound);
      await click('transmit');
      await panel('Pause');
      assert.ok(!(await sample()).inbound);
      await click('Back to model');
      await panel('Voyager 1');
      assert.ok(await page.evaluate(s=>Math.abs(eye.parent.scale.x-s)<.00001&&!scene.getObjectByName('Voyager station'),scale));
      await page.waitForTimeout(600);
      console.log('Back from signal',await page.evaluate(()=>Object.keys(panels())),errors);
      await click('Leave');
      await entry.waitFor();
      assert.deepEqual(errors,[]);
      continue;
    }
    if (process.env.MINIATURE || process.env.BANDS) {
      await click('saturn');
      await panel('Focus Titan');
      await page.waitForTimeout(3000);
      await click('Focus Titan');
      await panel('Cassini infrared');
      await page.waitForFunction(() => Math.abs(eye.parent.scale.x - .206/.35)<.001);
      const band = async (name,value) => {
        await page.waitForFunction(v => scene.getObjectByName('Titan haze')?.material.uniforms.infrared.value === v, value);
        await page.waitForTimeout(200);
        const state = await page.evaluate(() => {
          const haze = scene.getObjectByName('Titan haze');
          const texture = haze.parent.children.find(c=>c.material?.map?.image)?.material.map;
          const center = haze.getWorldPosition(scene.position.clone());
          return {
            name: texture?.image.src?.split('/').pop(), width: texture?.image.width,
            views: eye.cameras.map(cam=>center.clone().project(cam).toArray()),
            scale:eye.parent.scale.x,
            label:!!panels().Titan,
          };
        });
        console.log(mode,name,state);
        assert.ok(state.width>=1024 && state.label);
        assert.ok(Math.abs(state.scale-.206/.35)<.001);
        assert.equal(state.views.length,2);
        assert.ok(state.views.flat().every(v=>Math.abs(v)<1));
        await shot(mode+'-'+name);
      };
      await band('haze',0);
      await click('Cassini infrared');
      await band('infrared',1);
      if(process.env.MINIATURE){
        const sample=()=>page.evaluate(()=>{
          const rig=scene.getObjectByName('Dragonfly miniature');
          const anchor=eye.parent.worldToLocal(rig.getWorldPosition(scene.position.clone()));
          const stereo=eye.cameras.map(cam=>rig.getWorldPosition(scene.position.clone()).project(cam).toArray());
          return {anchor:anchor.toArray(),stereo,yaw:rig.rotation.y,scale:rig.scale.x};
        });
        if(mode==='AR'){
          await page.route('**/models/dragonfly.glb',r=>r.fulfill({status:503,body:''}),{times:1});
          await click('Inspect Dragonfly');
          await panel('Retry Dragonfly');
          // Labels and targets disappear while the retry action is open.
          // Check the actual globe, including its parent visibility.
          await page.waitForFunction(()=>{
            let visible=false;
            scene.traverseVisible(o=>{
              if(o.name==='Titan haze' && o.material.uniforms.infrared.value===1)visible=true;
            });
            return visible;
          });
          await click('Retry Dragonfly');
        }else await click('Inspect Dragonfly');
        // A cached retry can load before the next XR frame. Sample after
        // a draw of the mesh, with both stereo matrices up to date.
        await page.waitForFunction(()=>scene.getObjectByName('Room rotorcraft')?.visible);
        await page.evaluate(()=>{
          const mesh=scene.getObjectByName('Room rotorcraft');
          mesh.onAfterRender=()=>{mesh.userData.rendered=true};
        });
        await page.waitForFunction(()=>scene.getObjectByName('Room rotorcraft')?.userData.rendered);
        const original=await sample();
        console.log(mode,'model',original);
        assert.equal(original.stereo.length,2);
        assert.ok(original.stereo.flat().every(v=>Math.abs(v)<1));
        assert.ok(Math.abs(original.stereo[0][0]-original.stereo[1][0])>.01);
        await shot(mode+'-miniature');
        await page.evaluate(()=>device.position.x+=.12);
        await page.waitForTimeout(400);
        const moved=await sample();
        assert.ok(Math.abs(moved.anchor[0]-original.anchor[0])<.001);
        assert.ok(Math.abs(moved.stereo[0][0]-original.stereo[0][0])>.05);
        await page.evaluate(()=>aimAt('Dragonfly miniature'));
        await page.waitForTimeout(250);
        await page.evaluate(()=>trigger(1));
        await page.waitForTimeout(250);
        for(let i=1;i<=8;i++){
          await page.evaluate(()=>device.controllers.right.position.x-=.025);
          await page.waitForTimeout(100);
        }
        await page.evaluate(()=>trigger(0));
        await page.waitForTimeout(300);
        const turned=await sample();
        assert.ok(Math.abs(turned.yaw-original.yaw)>.5);
        await page.evaluate(()=>{
          device.controllers.left.position.set(-.22,1.35,-.23);
          aimAt('Dragonfly miniature');
        });
        await page.waitForTimeout(300);
        await page.evaluate(()=>{device.controllers.left.updateButtonValue('trigger',1);trigger(1)});
        await page.waitForTimeout(300);
        for(let i=1;i<=8;i++){
          await page.evaluate(()=>device.controllers.right.position.x+=.03);
          await page.waitForTimeout(100);
        }
        await page.evaluate(()=>{trigger(0);device.controllers.left.updateButtonValue('trigger',0)});
        await page.waitForTimeout(300);
        const resized=await sample();
        console.log('Changed pose',resized);
        assert.ok(resized.scale>original.scale*1.15 && resized.anchor[0]>original.anchor[0]+.045);
        await shot(mode+'-moved');
        await click('Recenter Dragonfly');
        await page.waitForFunction(scale=>scene.getObjectByName('Dragonfly miniature').scale.x===scale,original.scale);
        // The rotor arm crosses the model origin from this angle. Tap the hull below it.
        await click('Dragonfly miniature', -.045);
        await page.waitForFunction(()=>!scene.getObjectByName('Dragonfly miniature'));
        await band('returned',1);
        await click('Leave');
        await entry.waitFor();
        continue;
      }
      await click('Visible haze');
      await band('restored',0);
      if (mode==='VR') {
        await click('Kraken Mare');
        await panel('Back to model');
        await page.waitForFunction(()=>!!scene.getObjectByName('Titan surface'));
        await click('Back to model');
        await panel('Return to shore');
        await panel('Cassini infrared');
      } else {
        assert.ok(await page.evaluate(()=>!panels()['Kraken Mare'] && !panels()['Land on Titan']));
      }
      await click('titan');
      await panel('Focus Titan');
      await click('Fly home');
      await page.waitForFunction(()=>Math.abs(eye.parent.scale.x-40)<.001);
      await click('jupiter');
      await page.waitForFunction(() => Math.abs(eye.parent.scale.x - 0.9 / 0.35) < 0.001);
      await page.waitForFunction(() => {
        aimAt('io');
        window.onIo = panels().Io ? (window.onIo ?? 0) + 1 : 0;
        if (window.onIo < 6) return false;
        window.onIo = 0;
        trigger(1);
        return true;
      });
      await page.waitForTimeout(130);
      await page.evaluate(()=>trigger(0));
      await panel('Io’s tides');
      await page.waitForFunction(()=>Math.abs(eye.parent.scale.x - 3643 / 25000 / .35) < .001);
      await click('Io’s tides');
      await panel('Circular orbits');
      await page.waitForFunction(()=>!!scene.getObjectByName('Io equal-volume reference') && !scene.getObjectByName('JIRAM 4.8 μm'));
      await click('Juno infrared hot spots');
      await page.waitForFunction(()=>!!scene.getObjectByName('JIRAM 4.8 μm'));
      await shot(mode+'-direct-Io');
      await click('↩ Jupiter');
      await panel('All moons');
      console.log(mode,'direct Io tides and return to resonance passed');
      await click('Leave');
      await entry.waitFor();
      continue;
    }
    if(mode==='VR' && !process.env.IO_ONLY){
      await click('saturn');
      await panel('Land on Titan');
      await page.waitForTimeout(2900);
      await click('Land on Titan');
      await panel('Back to model');
      const duneBudget = await page.evaluate(() => {
        const site = scene.getObjectByName('Titan surface');
        let triangles = 0;
        site.traverseVisible(mesh => {
          const g = mesh.geometry;
          if (!g || mesh.material?.uniforms?.parked === undefined || mesh.name.startsWith('Dragonfly')) return;
          triangles += (g.index?.count ?? g.attributes.position.count) * (g.instanceCount ?? 1) / 3;
        });
        return [site.children[1].geometry.parameters.widthSegments, triangles];
      });
      assert.equal(duneBudget[0], 128);
      assert.ok(duneBudget[1] > 32000 && duneBudget[1] < 140000, JSON.stringify(duneBudget));
      if(process.env.DRAGONFLY){
        await page.waitForFunction(()=>scene.getObjectByName('Dragonfly LV')?.material.uniforms.parked.value===1);
        const projection=await page.evaluate(()=>{
          const ship=scene.getObjectByName('Dragonfly LV');
          const p=ship.getWorldPosition(scene.position.clone());
          return eye.cameras.map(cam=>p.clone().project(cam).toArray());
        });
        console.log('VR Dragonfly projections',projection);
        assert.ok(projection.flat().every(v=>Math.abs(v)<1));
        assert.ok(Math.abs(projection[0][0]-projection[1][0])>.001);
        await shot('dragonfly');
        const readHead = () => page.evaluate(() => {
          const [left,right]=eye.cameras.map(c=>scene.position.clone().setFromMatrixPosition(c.matrixWorld));
          const ipd=left.distanceTo(right);
          const center=left.lerp(right,.5);
          const craft=scene.getObjectByName('Dragonfly LV').position;
          return {ipd, x:center.x,z:center.z, distance: Math.hypot(center.x-craft.x,center.z-craft.z),
            heading:eye.getWorldDirection(scene.position.clone()).toArray()};
        });
        const start=await readHead();
        // A panel can mount between stereo draws. Check the rendered head
        // pose after the updated origin has reached both eye matrices.
        const renderedHead = async () => {
          const draw = await page.evaluate(()=>draws);
          await page.waitForFunction(n=>draws>=n+3,draw);
          return readHead();
        };
        for (let step = 0; step < Number(process.env.INSPECTIONS || 1); step++) {
          await click('Dragonfly LV',.85);
          await panel('Back to my spot');
          const near=await renderedHead();
          console.log('VR inspection',start,near);
          assert.ok(Math.abs(near.distance-3.35)<.01 && Math.abs(near.ipd-start.ipd)<.0001);
          assert.deepEqual(near.heading,start.heading);
          const stride = step % 2 ? -.16 : .16;
          await page.evaluate(dx=>{device.position.x+=dx;device.quaternion.set(-Math.sin(.12),0,0,Math.cos(.12))},stride);
          await page.waitForTimeout(600);
          assert.ok(Math.abs((await readHead()).x-near.x-stride)<.002);
          await shot('dragonfly-close');
          await click('Dragonfly LV',.85);
          await panel('Back to model');
          const atPanel=await readHead();
          const restored=await renderedHead();
          console.log('Return at panel mount and after three stereo draws',atPanel,restored);
          assert.ok(Math.hypot(restored.x-start.x,restored.z-start.z)<.005);
          assert.ok(Math.abs(restored.ipd-start.ipd)<.0001);
          await page.evaluate(()=>device.quaternion.set(0,0,0,1));
          await page.waitForTimeout(250);
        }
        await click('Kraken Mare');
        await panel('Titan dunes');
        await page.waitForFunction(()=>!scene.getObjectByName('Dragonfly LV'));
        await click('Leave');
        await entry.waitFor();
        assert.deepEqual(errors,[]);
        console.log('VR Dragonfly and return to sea passed');
        await browser.close();
        process.exit(0);
      }
      const readSite=()=>page.evaluate(()=>{
        const [left,right]=eye.cameras.map(c=>scene.position.clone().setFromMatrixPosition(c.matrixWorld));
        const ground=scene.getObjectByName('Titan surface');
        const u=ground.children[1].material.uniforms;
        return {ipd:left.distanceTo(right),pos:left.lerp(right,.5).toArray(), grid:u.gridCenter.value.toArray(),mare:u.mare.value,seconds:u.seconds.value};
      });
      await page.waitForTimeout(800);
      const start=await readSite();
      console.log('VR Titan',start);
      await page.waitForFunction(()=>!panels()['Back to model'] && panels().Leave);
      await shot('dunes');
      if(process.env.STONE_VISIBILITY){
        await checkTitanVisibility(page,'dunes');
        await page.evaluate(()=>device.quaternion.set(-Math.sin(.74),0,0,Math.cos(.74)));
        await page.waitForTimeout(500);
        await shot('underfoot');
        await checkTitanVisibility(page,'underfoot');
      }
      assert.ok(start.ipd>.045 && start.ipd<.085 && !start.mare);
      await page.evaluate(()=>{device.position.x+=.21;device.quaternion.set(-Math.sin(.17),0,0,Math.cos(.17))});
      await panel('Kraken Mare');
      await page.waitForTimeout(650);
      const moved=await readSite();
      await shot('lean');
      if(process.env.STONE_VISIBILITY)await checkTitanVisibility(page,'lean');
      assert.ok(Math.abs(moved.pos[0]-start.pos[0]-.21)<.005);
      assert.deepEqual(moved.grid,start.grid);
      await page.evaluate(()=>{device.position.x-=.21});
      await page.waitForTimeout(400);
      assert.equal(await page.evaluate(() => performance.getEntriesByName('kraken-coast-ready').length), 1,
        'prepare one shared shore field before first landing');
      await click('Kraken Mare');
      await page.evaluate(()=>device.quaternion.set(0,0,0,1));
      await panel('Titan dunes');
      await page.waitForTimeout(850);
      const sea=await readSite();
      await page.waitForFunction(() => {
        const uniforms = scene.getObjectByName('Titan surface').children[1].material.uniforms;
        return uniforms.rockReady.value && uniforms.fracturedRock.value.image.width > 0;
      });
      const trianglesPerEye = await page.evaluate(() => {
        let count = 0;
        scene.getObjectByName('Titan surface').traverseVisible(mesh => {
          if (!mesh.isMesh) return;
          const g = mesh.geometry;
          count += Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position.count) * (g.instanceCount ?? 1) / 3;
        });
        return count;
      });
      console.log('VR Kraken Mare',sea,{trianglesPerEye});
      assert.ok(trianglesPerEye > 0 && trianglesPerEye < 240000, 'Kraken stereo terrain budget');
      await page.waitForFunction(()=>!panels()['Back to model'] && panels().Leave);
      await shot('shore');
      if(process.env.STONE_VISIBILITY) {
        await checkTitanVisibility(page,'shore');
        // Cross a pole, then turn through the seam. Both eyes must also
        // match the uncropped dome when the sky fills the entire frame.
        for (const pitch of [1.53, .82, .46, -.46, -.82, -1.52]) {
          await page.evaluate(pitch=>device.quaternion.set(Math.sin(pitch/2),0,0,Math.cos(pitch/2)),pitch);
          await page.waitForTimeout(350);
          await shot('kraken-pitch-'+pitch);
          await checkTitanVisibility(page,(pitch>0?'turn up ':'turn down ')+pitch);
        }
        for (const yaw of [1.3, -2.5, Math.PI, 0]) {
          await page.evaluate(yaw => {
            device.quaternion.set(0, Math.sin(yaw/2), 0, Math.cos(yaw/2));
          }, yaw);
          await page.waitForTimeout(350);
          await checkTitanVisibility(page,'turn '+yaw);
        }
      }
      assert.ok(Math.abs(sea.pos[0]+26)<.002 && Math.abs(sea.pos[2]-246)<.002);
      await page.evaluate(()=>device.quaternion.set(-Math.sin(.17),0,0,Math.cos(.17)));
      await panel('Back to model');
      await page.waitForTimeout(300);
      assert.ok(sea.mare && sea.seconds>0);
      await click('Pause');
      await panel('Resume');
      const stopped=await readSite();
      await page.waitForTimeout(350);
      assert.equal((await readSite()).seconds,stopped.seconds);
      if (process.env.CASSINI) {
        await inspectCassini(mode);
        await panel('Resume');
        await page.waitForTimeout(400);
        const restored = await readSite();
        assert.equal(restored.seconds, stopped.seconds);
        assert.ok(restored.pos.every((v,i)=>Math.abs(v-stopped.pos[i])<.002));
        assert.ok(Math.abs(restored.ipd-stopped.ipd)<.001);
        console.log('VR paused return after room movement', restored);
        assert.deepEqual(errors,[]);
        await click('Leave');
        await entry.waitFor();
        continue;
      }
      if (process.env.PASSAGES) {
        const browse = async () => {
          await click('Browse passages');
          await panel('Close passages');
          await page.waitForFunction(() =>
            ['Headland', 'Basin', 'Islands', 'Narrows'].every(label =>
              panels()[label]?.material.map.image.width === 240));
        };
        await browse();
        await page.evaluate(() => aimAt('Islands'));
        await page.waitForFunction(() => scene.getObjectByName('Titan surface') &&
          scene.getObjectsByProperty('name', 'Control hint').some(m => m.visible && m.material.map.image._label === 'Islands'));
        await shot('passages');
        assert.deepEqual(await readSite(), stopped);
        await click('Close passages');
        await page.waitForFunction(() => !panels().Islands);
        await browse();
        await page.evaluate(() => { device.position.x += .23; });
        await page.waitForTimeout(250);
        const departure = await readSite();
        await click('Narrows');
        await panel('Previous viewpoint');
        await panel('Fly over Kraken Mare');
        await page.waitForFunction(() => scene.getObjectByName('Titan surface').children[1].material.uniforms.gridCenter.value.y === -2810);
        const narrows = await readSite();
        assert.equal(narrows.seconds, stopped.seconds);
        assert.ok(Math.abs(narrows.ipd - stopped.ipd) < .001);
        await page.evaluate(() => device.quaternion.set(0,0,0,1));
        await page.waitForFunction(() => !panels()['Browse passages'] && panels().Leave);
        await shot('narrows');
        assert.deepEqual((await readSite()).grid, narrows.grid);
        await page.evaluate(() => { device.position.x -= .23; });
        await page.waitForTimeout(250);
        await click('Previous viewpoint');
        await panel('Resume');
        const restored = await readSite();
        assert.ok(Math.abs(restored.pos[0] - departure.pos[0]) < .002);
        assert.ok(Math.abs(restored.pos[0] - stopped.pos[0] - .23) < .002);
        assert.equal(restored.seconds, stopped.seconds);
        await click('Resume');
        await click('Fly over Kraken Mare');
        await panel('Hover');
        await browse();
        const moving = await readSite();
        await page.waitForTimeout(750);
        const later = await readSite();
        assert.ok(later.grid[1] < moving.grid[1] && later.seconds > moving.seconds);
        await page.evaluate(() => { device.primaryInputMode = 'hand'; device.hands.right.poseId = 'point'; });
        await page.waitForFunction(() => Array.from(xr.getSession().inputSources).some(s => s.hand));
        await page.evaluate(() => aimAt('Basin', 0, true));
        await page.waitForTimeout(350);
        await page.evaluate(() => device.hands.right.updatePinchValue(1));
        await page.waitForTimeout(150);
        await page.evaluate(() => device.hands.right.updatePinchValue(0));
        await panel('Previous viewpoint');
        await panel('Fly over Kraken Mare');
        const basin = await readSite();
        assert.equal(basin.grid[1], -1500);
        await page.waitForTimeout(450);
        assert.deepEqual((await readSite()).grid, basin.grid);
        await page.evaluate(() => { device.primaryInputMode = 'controller'; });
        await page.waitForFunction(() => Array.from(xr.getSession().inputSources).some(s => !s.hand));
        await click('Previous viewpoint');
        await page.waitForFunction(() => !panels()['Previous viewpoint']);
        const previous = await readSite();
        assert.ok(previous.grid[1] <= later.grid[1] && previous.grid[1] > later.grid[1] - 10);
        await page.waitForTimeout(400);
        assert.deepEqual((await readSite()).grid, previous.grid);
        console.log('VR passage selection, pause, flight and return', { narrows, basin, previous });
        assert.deepEqual(errors, []);
        await click('Leave');
        await entry.waitFor();
        break;
      }
      // Compare switching sites in place to a fresh mount at the same
      // paused instant. Uniform values alone can miss stale GPU bindings.
      const shoreView = async () => {
        await page.evaluate(()=>device.quaternion.set(0,0,0,1));
        await page.waitForTimeout(400);
        return (await page.screenshot()).toString('base64');
      };
      const switched = await shoreView();
      await click('Back to model');
      await page.evaluate(()=>device.quaternion.set(0,0,0,1));
      await panel('Return to shore');
      await page.waitForFunction(()=>!scene.getObjectByName('Titan surface') && panels().Saturn);
      await page.evaluate(()=>{device.position.x+=.24});
      await page.waitForTimeout(350);
      await click('Return to shore');
      await panel('Resume');
      const restored = await readSite();
      assert.equal(restored.seconds,stopped.seconds);
      assert.ok(restored.mare && Math.abs(restored.pos[0]-sea.pos[0])<.002);
      const fresh = await shoreView();
      const delta = await page.evaluate(async images => {
        const [a, b] = await Promise.all(images.map(async data => {
          const img = new Image();
          img.src = 'data:image/png;base64,' + data;
          await img.decode();
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = Math.floor(img.height * 0.6);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, canvas.width, canvas.height);
        }));
        const sums = [0, 0];
        for(let y=0;y<a.height;y++) for(let x=0;x<a.width;x++) {
          const i=(y*a.width+x)*4+1;
          sums[Number(x>=a.width/2)] += Math.abs(a.data[i]-b.data[i]);
        }
        return sums.map(sum => 2*sum/(a.height*a.width));
      }, [switched, fresh]);
      console.log('Shore sky and horizon mean pixel difference per eye', delta);
      assert.ok(delta.every(d => d < 1), 'Dune-to-shore transition disagrees with restored shore');
      await click('Resume');
      await page.waitForFunction(t=>scene.getObjectByName('Titan surface').children[1].material.uniforms.seconds.value>t, stopped.seconds);
      await Promise.all([
        process.env.TITAN_FRAMES && checkTitanFlight(page),
        // Check the transient flight controls before they fade during capture.
        click('Fly over Kraken Mare').then(() => panel('Hover')),
      ]);
      await page.evaluate(()=>device.quaternion.set(-Math.sin(.095),0,0,Math.cos(.095)));
      if (process.env.TITAN_TURNS) await checkKrakenTurn(page);
      await page.waitForFunction(()=>scene.getObjectByName('Titan surface').children[1].material.uniforms.gridCenter.value.y<237);
      if(process.env.SEA_FRAMES){
        await mkdir(process.env.SEA_FRAMES,{recursive:true});
        const start=performance.now();
        for(let i=0;i<120;i++)
          await page.screenshot({path:process.env.SEA_FRAMES+'/'+i+'.jpg',quality:97});
        console.log('Stereo flight capture ms',performance.now()-start);
      }
      const offshore=await readSite();
      assert.ok(offshore.grid[1]<237 && Math.abs(offshore.ipd-start.ipd)<.001);
      assert.ok(Math.abs(offshore.pos[0]-offshore.grid[0])<.002 && Math.abs(offshore.pos[2]-offshore.grid[1])<.002);
      await click('Hover');
      await panel('Fly over Kraken Mare');
      const held=await readSite();
      await page.waitForTimeout(400);
      const later=await readSite();
      assert.deepEqual(later.grid,held.grid);
      assert.ok(later.seconds>held.seconds);
      await click('Pause');
      await panel('Resume');
      const frozen=await readSite();
      await page.waitForTimeout(350);
      assert.deepEqual(await readSite(),frozen);
      console.log('VR sea flight, hover and pause',offshore,held);
      await click('Back to model');
      await panel('Return to hover');
      await click('Return to hover');
      await panel('Return to bank');
      const returned=await readSite();
      assert.deepEqual(returned.grid,held.grid);
      assert.equal(returned.seconds,frozen.seconds);
      // Resume is already present offshore. Wait for the controller
      // release and the onshore controls before sampling the next grid.
      await click('Return to bank');
      await page.waitForFunction(() => panels().Resume && !panels()['Return to bank']);
      const bank=await readSite();
      assert.deepEqual(bank.grid,sea.grid);
      assert.equal(bank.seconds,frozen.seconds);
      await page.evaluate(()=>device.quaternion.set(0,0,0,1));
      await click('Titan dunes');
      await panel('Kraken Mare');
      const basePoint=await readSite();
      await click('Fly over dunes');
      await panel('Hover');
      await page.waitForFunction(()=>scene.getObjectByName('Titan surface').children[1].material.uniforms.gridCenter.value.y < -4);
      await shot('dune-flight');
      const rising=await readSite();
      assert.ok(rising.pos[1]>basePoint.pos[1]+2 && Math.abs(rising.ipd-start.ipd)<.001);
      await page.evaluate(()=>device.quaternion.set(0,Math.sin(.26),0,Math.cos(.26)));
      await page.waitForTimeout(650);
      const looking=await readSite();
      assert.ok(Math.abs(looking.grid[0]-rising.grid[0])<.002 && looking.grid[1]<rising.grid[1]-.1);
      await page.evaluate(()=>device.quaternion.set(0,0,0,1));
      // Empty selection should arrest motion even when the toolbar has faded.
      await page.evaluate(() => {
        const c = device.controllers.right;
        c.quaternion.set(Math.sin(.68),0,0,Math.cos(.68));
      });
      await page.waitForTimeout(180);
      await page.evaluate(()=>trigger(1));
      await page.waitForTimeout(110);
      await page.evaluate(()=>trigger(0));
      await panel('Fly over dunes');
      // We stopped over Dragonfly. Descent must only appear once clear.
      const overCraft=await readSite();
      assert.ok(Math.abs(overCraft.grid[1]+6.5)<3.2);
      assert.equal(await page.evaluate(()=>!!panels()['Land here']),false);
      // The first visible frame must already have a placed target.
      assert.ok(await page.evaluate(()=>panels()['Fly over dunes'].position.length()>.5));
      await click('Fly over dunes');
      await panel('Hover');
      await page.waitForFunction(()=>scene.getObjectByName('Titan surface').children[1].material.uniforms.gridCenter.value.y < -12);
      await glance();
      await panel('Land here');
      await click('Hover');
      await panel('Fly over dunes');
      const hover=await readSite();
      await page.waitForTimeout(500);
      assert.deepEqual((await readSite()).grid,hover.grid);
      await click('Back to model');
      await panel('Return to dunes');
      await click('Return to dunes');
      await panel('Kraken Mare');
      const duneRestore=await readSite();
      assert.equal(duneRestore.mare,false);
      assert.deepEqual(duneRestore.grid,hover.grid);
      assert.ok(Math.abs(duneRestore.pos[1]-hover.pos[1])<.002);
      await click('Land here');
      await page.evaluate(()=>device.quaternion.set(-Math.sin(.17),0,0,Math.cos(.17)));
      await panel('Hover');
      // The terrain integrator caps time at 50 ms per frame. Check for
      // descent early, then allow the last metres to settle on a slow GPU.
      await page.waitForFunction(y => eye.cameras[0].matrixWorld.elements[13] < y - .5, hover.pos[1]);
      await page.waitForFunction(()=>panels()['Fly over dunes'] && !panels()['Land here'],null,{timeout:30000});
      const landed=await readSite();
      console.log('Dunes takeoff, look, hover, restore, land',basePoint.pos,rising.pos,looking.pos,hover.pos,duneRestore.pos,landed.pos);
      assert.deepEqual(landed.grid,hover.grid);
      assert.ok(landed.pos[1]<hover.pos[1]-2);
      await shot('dune-touchdown');
      // A headset overlay must never leave the rider in motion on return.
      await click('Fly over dunes');
      await panel('Hover');
      await page.waitForTimeout(900);
      await page.evaluate(()=>device.updateVisibilityState('visible-blurred'));
      await page.waitForTimeout(450);
      await page.evaluate(()=>device.updateVisibilityState('visible'));
      await panel('Fly over dunes');
      await panel('Land here');
      const interrupted=await readSite();
      await page.waitForTimeout(450);
      assert.deepEqual((await readSite()).pos,interrupted.pos);
      console.log('Headset interruption returned to hover', interrupted.pos);
      await click('Back to model');
      await panel('Return to dunes');
      await page.evaluate(()=>{device.position.x-=.24});
      await click('Fly home');
      await page.waitForFunction(()=>Math.abs(eye.parent.scale.x-40)<.001);
    }
    if(process.env.TITAN_ONLY){
      await click('Leave');
      await entry.waitFor();
      break;
    }
    if (mode === 'AR') await checkRoomReturn();
    await shot(mode + '-home');
    if (mode === 'VR' && !process.env.IO_ONLY) {
      // Drag away from the sky, then spread and rotate two controllers.
      const start = await page.evaluate(() => {
        const { left, right } = device.controllers;
        for (const c of [left, right]) {
          c.position.set(c === left ? -0.2 : 0.2, 1.4, -0.2);
          c.quaternion.set(0, 0, 0, 1);
        }
        return { position: eye.parent.position.toArray(), turn: eye.parent.quaternion.toArray() };
      });
      await page.waitForTimeout(120);
      await page.evaluate(() => trigger(1));
      await page.waitForTimeout(120);
      await page.evaluate(() => (device.controllers.right.position.x += 0.05));
      await panel('Put it back');
      await page.evaluate(() => (device.controllers.right.position.x += 0.1));
      await page.waitForFunction(position => {
        const current = eye.parent.position;
        return current.distanceTo(current.clone().fromArray(position)) > 2;
      }, start.position);
      await page.evaluate(() => device.controllers.left.updateButtonValue('trigger', 1));
      await page.waitForTimeout(140);
      await page.evaluate(() => {
        device.controllers.left.position.x -= 0.12;
        device.controllers.right.position.x += 0.12;
        device.controllers.right.position.y += 0.18;
      });
      // Home faces Saturn, so its yaw changes the individual quaternion
      // components. Measure the inverse origin motion in the initial frame.
      const gesture = await page.waitForFunction(turn => {
        const { quaternion, scale } = eye.parent;
        const delta = quaternion.clone().fromArray(turn).invert().multiply(quaternion);
        const roll = -2 * Math.atan2(delta.z, delta.w);
        const expected = Math.atan2(.18, .55 + .24);
        if (scale.x < 35 && Math.abs(roll - expected) < .02) return { scale: scale.x, roll };
      }, start.turn);
      console.log('Spread and turn', await gesture.jsonValue());
      await page.evaluate(() => {
        trigger(0);
        device.controllers.left.updateButtonValue('trigger', 0);
      });
      await page.waitForTimeout(150);
      await click('Put it back');
      await page.waitForFunction(() => Math.abs(eye.parent.scale.x - 40) < 0.001 && !panels()['Put it back']);
    }
    // Home faces Saturn. Approach from above the orbital plane as well
    // as from the sides when inner planets intercept the controller ray.
    for (const [x, y] of [[.22, 1.65], [-.22, 1.65], [.22, 1.35], [-.22, 1.35], [.45, 1.1], [-.45, 1.1]]) {
      const before = await page.evaluate(([x, y]) => {
        aimAt('jupiter', 0, false, x, [0, 0, 0, y]);
        return draws;
      }, [x, y]);
      await page.waitForFunction(n => draws >= n + 4, before);
      const labels = await page.evaluate(() => Object.keys(panels()));
      if (labels.includes('Jupiter')) break;
      console.log(mode, 'Jupiter ray at', x, labels);
    }
    await page.waitForFunction(() => !!panels().Jupiter);
    const pressed = await page.evaluate(() => { trigger(1); return draws; });
    await page.waitForFunction(n => draws >= n + 3, pressed);
    await page.evaluate(() => trigger(0));
    await panel('Fly home');
    await panel('4 : 2 : 1 resonance');
    await page.waitForFunction(() => Math.abs(eye.parent.scale.x - 0.9 / 0.35) < 0.001);
    await click('4 : 2 : 1 resonance');
    await panel('All moons');
    await page.waitForTimeout(500);
    assert.deepEqual(
      await page.evaluate(() =>
        ['io', 'europa', 'ganymede', 'callisto'].map((id) => !!scene.getObjectByName('target-' + id)),
      ),
      [true, true, true, false],
    );
    await page.waitForFunction(() =>
      ['io', 'europa', 'ganymede'].every(id => scene.getObjectByName(id + ' equal-time arc')?.visible),
    );
    if (process.env.OPAL) {
      await page.waitForFunction(() => window.jupiterClouds());
      console.log(mode, 'Hubble clouds rendered during resonance');
    }
    await shot(mode + '-resonance');
    if (process.env.CYCLE_SITE) {
      const id = process.env.CYCLE_SITE;
      const title = id[0].toUpperCase() + id.slice(1);
      const visit = 'Visit ' + title + ' surface';
      await page.waitForFunction(([id,title]) => {
        aimAt(id);
        window.ready = panels()[title] ? (window.ready ?? 0) + 1 : 0;
        if (window.ready < 5) return false;
        trigger(1);
        return true;
      }, [id,title]);
      await page.waitForTimeout(100);
      await page.evaluate(() => trigger(0));
      await page.waitForTimeout(1550);
      await panel('Circular orbits');
      const sample = () => page.evaluate(() => ['io','europa','ganymede'].map(id => {
        const plane = scene.getObjectByName('resonance-plane-' + id);
        let body;
        plane.traverseVisible(m => { if (m.userData.destination?.id === id && m.geometry?.type === 'SphereGeometry') body = m; });
        return { center: body.parent.position.toArray(), stretch: body.scale.x };
      }));
      if (mode === 'VR') {
        await click('Half speed');
        await click(visit);
        await panel('Start flying');
        await page.waitForTimeout(500);
        await shot('cycle-' + id);
        const moving = await sample();
        assert.ok(moving.every(m => m.stretch === 1));
        assert.equal(await page.evaluate(() => !!scene.getObjectByName('JIRAM 4.8 μm')), false);
        await click('Pause');
        await panel('Resume');
        const held = await sample();
        assert.notDeepEqual(moving, held);
        await page.waitForTimeout(400);
        assert.deepEqual(await sample(), held);
        await click('Back to model');
        await panel('Return to my spot');
        const model = await sample();
        assert.deepEqual(model.map(m => m.center), held.map(m => m.center));
        assert.ok(model[0].stretch > 1);
        await panel('Normal speed');
        await click('Return to my spot');
        await panel('Resume');
        assert.deepEqual(await sample(), held);
        await click('Resume');
        await page.waitForTimeout(350);
        assert.notDeepEqual(await sample(), held);
      } else assert.equal(await page.evaluate(label => !!panels()[label], visit), false);
      console.log(mode, title, 'cycle site passed');
      await click('Leave');
      await entry.waitFor();
      continue;
    }
    if (process.env.GRAB_ONLY) {
      await click('Circular orbits');
      await page.waitForTimeout(600);
      await click('Align moons');
      await panel('Resume');
      await page.evaluate(() => {
        const frames = ['io','europa','ganymede'].map(id => scene.getObjectByName('resonance-plane-'+id));
        const bodies = frames.map(frame => frame.children.find(child => child.isGroup));
        window.readGrab = () => bodies.map(m => Math.atan2(-m.position.z, m.position.x));
        const start = bodies[1].position.clone();
        window.pointAtPhase = (angle, hand) => {
          const input = (hand ? device.hands : device.controllers).right;
          const point = start.clone().applyAxisAngle(start.clone().set(0,1,0),angle);
          const room = eye.parent.worldToLocal(frames[1].localToWorld(point));
          input.position.set(.22,1.35,-.23);
          const dir = room.sub(input.position).normalize();
          input.quaternion.set(dir.y,-dir.x,0,1-dir.z).normalize();
        };
      });
      const before = await page.evaluate(() => readGrab());
      for (const hand of [false,true]) {
        if (hand) {
          await page.evaluate(() => {device.primaryInputMode='hand'; device.hands.right.poseId='point';});
          await page.waitForFunction(() => Array.from(xr.getSession().inputSources).some(s=>s.hand));
        }
        await page.evaluate(hand => pointAtPhase(hand ? .48 : 0,hand),hand);
        await panel('Europa');
        await page.evaluate(hand=>hand ? device.hands.right.updatePinchValue(1) : trigger(1),hand);
        await page.waitForTimeout(200);
        await page.evaluate(async hand => {
          for(let i=1;i<=28;i++) {
            pointAtPhase(.48*(hand?1-i/28:i/28),hand);
            const last=draws;
            while(last===draws) await new Promise(requestAnimationFrame);
          }
        }, hand);
        await page.waitForTimeout(300);
        await page.evaluate(hand=>hand ? device.hands.right.updatePinchValue(0) : trigger(0),hand);
        await page.waitForTimeout(350);
        const after=await page.evaluate(()=>readGrab());
        const angles=after.map((a,i)=>Math.atan2(Math.sin(a-before[i]),Math.cos(a-before[i])));
        console.log(mode, hand?'pinch':'trigger', angles);
        assert.ok(Math.abs(angles[1]-(hand?0:.48))<.04);
        assert.ok(Math.abs(angles[0]-angles[1]*2)<1e-5 && Math.abs(angles[2]*2-angles[1])<1e-5);
        await page.waitForTimeout(320);
        assert.deepEqual(await page.evaluate(()=>readGrab()),after);
        assert.ok(await page.evaluate(()=>Math.abs(eye.parent.scale.x-.9/.35)<.001));
      }
      await page.evaluate(()=>{device.primaryInputMode='controller';});
      await page.waitForTimeout(500);
      await click('Resume');
      await page.waitForTimeout(500);
      assert.notDeepEqual(await page.evaluate(()=>readGrab()),before);
      // Grab while in motion. A fixed ray should hold the moons precisely
      // until release, then the scene should continue without a Play press.
      await page.waitForFunction(() => {
        aimAt('europa');
        if(!panels().Europa) return false;
        trigger(1);
        return true;
      });
      await page.waitForTimeout(180);
      await page.evaluate(()=>pointAtPhase(.84,false));
      await page.waitForTimeout(450);
      const held=await page.evaluate(()=>readGrab());
      await page.waitForTimeout(350);
      const still=await page.evaluate(()=>readGrab());
      assert.ok(Math.abs(held[1]-still[1])<.001, 'moons slipped while dragging');
      await page.evaluate(()=>trigger(0));
      await page.waitForTimeout(450);
      const resumed=await page.evaluate(()=>readGrab());
      assert.ok(Math.abs(held[1]-resumed[1])>.03, 'release did not resume live playback');
      console.log(mode,'live grab, hold and release passed');
      await click('Leave');
      await entry.waitFor();
      continue;
    }

    await page.waitForFunction(
      () => panels().Leave && !panels()['Circular orbits'] && !panels()['All moons'] && !panels()['Fly home'],
    );
    // Hidden controls must also be absent from the raycaster.
    const hidden = await page.evaluate(() => {
      const states = [];
      scene.traverse((m) => {
        const label = m.material?.map?.image?._label || m.material?.map?.name;
        if (['All moons', 'Circular orbits', 'Eccentric orbits', 'Fly home'].includes(label))
          states.push([m.visible, m.pointerEvents, m.name]);
      });
      return states;
    });
    assert.equal(hidden.filter(([, , name]) => name === 'Control icon').length, 4);
    assert.equal(hidden.filter(([, , name]) => name === 'Control hint').length, 4);
    assert.ok(hidden.every(([visible, input]) => !visible && input === 'none'));
    await shot(mode + '-idle');
    if (process.env.ARCS_ONLY) {
      await click('Leave');
      await entry.waitFor();
      continue;
    }
    // A stationary select above the system asks for the tools without
    // touching a body. The previous location and orbit mode must remain.
    await page.evaluate(() => {
      const c = device.controllers.right;
      c.position.set(0.22, 1.35, -0.23);
      c.quaternion.set(Math.sin(0.68), 0, 0, Math.cos(0.68));
    });
    await page.waitForTimeout(180);
    await page.evaluate(() => trigger(1));
    await page.waitForTimeout(120);
    await page.evaluate(() => trigger(0));
    await panel('All moons');
    await page.waitForTimeout(350);
    await shot(mode + '-recalled');
    // Keep looking at a floating model just below head level.
    await page.evaluate(() => device.quaternion.set(-Math.sin(0.156), 0, 0, Math.cos(0.156)));
    await page.waitForFunction(() => !panels()['Circular orbits'] && panels().Leave);
    await glance();
    await panel('Circular orbits');
    assert.ok(
      await page.evaluate(() => panels().Jupiter && Math.abs(eye.parent.scale.x - 0.9 / 0.35) < 0.001),
    );
    console.log(mode, 'idle, empty trigger and look down passed');
    if (!process.env.IO_ONLY) {
      await click('Circular orbits');
      await page.waitForTimeout(700);
    }
    // Observe the real changing moon mesh in successive stereo renders.
    const measure = () =>
      page.evaluate(async () => {
        let io;
        scene.traverseVisible((m) => {
          if (m.userData.destination?.id === 'io' && m.isMesh) io = m;
        });
        const samples = [];
        const start = performance.now();
        let last = draws;
        while (samples.length < 52) {
          await new Promise((r) => requestAnimationFrame(r));
          if (performance.now() - start > 10000) throw Error('Stereo rendering stalled');
          if (draws === last) continue;
          last = draws;
          const v = io.parent.position;
          samples.push([v.length(), io.scale.x, Math.atan2(v.z, v.x), io.scale.x * io.scale.y * io.scale.z]);
        }
        const span = (i) => Math.max(...samples.map((s) => s[i])) - Math.min(...samples.map((s) => s[i]));
        return { distance: span(0), stretch: span(1), motion: span(2), volume: span(3) };
      });
    if (!process.env.IO_ONLY) {
      const steady = await measure();
      console.log(mode, 'circular', steady);
      assert.ok(steady.distance < 1e-5 && steady.stretch < 1e-5 && steady.motion > 0.1);
      await click('Align moons');
      // A long approach can outlast the toolbar. Wait for the actual
      // alignment, then look down to recall its playback action.
      await page.waitForFunction(() => scene.getObjectsByProperty('name','Control icon')
        .some(icon => icon.material.map.name === 'Resume'));
      await glance();
      await panel('Resume');
      const held = await measure();
      assert.ok(held.motion < 1e-5);
      await click('Resume');
      await panel('Align moons');
    }
    // Track the moving moon, then select when the actual hover label
    // confirms Io is the frontmost target under the controller ray.
    await page.waitForFunction(() => {
      aimAt('io');
      // Wait for a stable aim rather than pressing at the exact instant
      // Io appears at Jupiter's limb.
      window.onIo = panels().Io ? (window.onIo ?? 0) + 1 : 0;
      if (window.onIo < 6) return false;
      window.onIo = 0;
      trigger(1);
      return true;
    });
    await page.waitForTimeout(110);
    await page.evaluate(() => trigger(0));
    await page.waitForFunction(
      () =>
        Math.abs(eye.parent.scale.x - 3643 / 25000 / 0.35) < 0.003 &&
        panels()['↩ Jupiter'] &&
        !panels()['All moons'],
    );
    await page.waitForFunction(
      () => scene.getObjectByName('JIRAM 4.8 μm')?.geometry.attributes.position.count === 266,
    );
    await shot(mode + '-io');
    await click('Eccentric orbits');
    await page.waitForTimeout(700);
    const flex = await measure();
    console.log(mode, 'eccentric', flex);
    assert.ok(flex.distance > 0.005 && flex.stretch > 0.001 && flex.motion > 0.1 && flex.volume < 1e-5);
    // Aim the controller or pinch ray at an observed source on the moving
    // near hemisphere. Read back the actual shader and WebXR label.
    async function selectGlow(pinch) {
      await page.waitForFunction((pinch) => {
        const map = scene.getObjectByName('JIRAM 4.8 μm');
        const camera = map.worldToLocal(eye.getWorldPosition(scene.position.clone())).normalize();
        const positions = map.geometry.attributes.position;
        const point = scene.position.clone();
        let best = -1,
          index = -1;
        for (let i = 0; i < positions.count; i++) {
          const direction = point.fromBufferAttribute(positions, i).dot(camera);
          const power = map.geometry.attributes.power.getX(i);
          if (direction > 0.75 && power > best) {
            best = power;
            index = i;
          }
        }
        if (index < 0) return false;
        const room = eye.parent.worldToLocal(map.localToWorld(point.fromBufferAttribute(positions, index)));
        const hand = pinch ? device.hands.right : device.controllers.right;
        hand.position.set(0.22, 1.35, -0.23);
        const dir = room.sub(hand.position).normalize();
        hand.quaternion.set(dir.y, -dir.x, 0, 1 - dir.z).normalize();
        if (window.aimed !== index) window.steadyAim = 0;
        window.aimed = index;
        if ((window.steadyAim = (window.steadyAim ?? 0) + 1) < 8) return false;
        if (pinch) hand.updatePinchValue(1);
        else trigger(1);
        window.steadyAim = 0;
        return true;
      }, pinch);
      await page.waitForTimeout(110);
      await page.evaluate((pinch) => (pinch ? device.hands.right.updatePinchValue(0) : trigger(0)), pinch);
      await page.waitForFunction(() => Object.keys(panels()).some((t) => t.includes('GW/μm')), undefined, {
        timeout: 3200,
      });
      const selected = await page.evaluate(() => ({
        index: scene.getObjectByName('JIRAM 4.8 μm').material.uniforms.chosen.value,
        label: Object.keys(panels()).find((t) => t.includes('GW/μm')),
        aimed,
      }));
      console.log(mode, pinch ? 'Io pinch' : 'Io controller', selected);
      assert.equal(selected.index, selected.aimed, 'the moving globe selected a neighboring hot spot');
      const [id, , , reading, name] = ioCatalog[selected.index];
      assert.equal(
        selected.label,
        (name || 'JRM' + String(id).padStart(3, '0')) + ' · ' + reading.toPrecision(3) + ' GW/μm',
      );
      await shot(mode + (pinch ? '-pinch' : '-hotspot'));
      await page.waitForFunction(() => !Object.keys(panels()).some((t) => t.includes('GW/μm')));
      assert.equal(
        await page.evaluate(() => scene.getObjectByName('JIRAM 4.8 μm').material.uniforms.chosen.value),
        -1,
      );
    }
    await selectGlow(false);
    // Pin a tracked fingertip to a source's position in room metres.
    // Keep the XR pose and orbit live throughout the poke.
    await page.evaluate(() => {
      device.primaryInputMode = 'hand';
      device.hands.right.poseId = 'point';
    });
    await page.waitForFunction(() => Array.from(xr.getSession().inputSources).some((s) => s.hand));
    await page.waitForTimeout(250);
    await page.waitForFunction(() => !panels()['Circular orbits']);
    await page.evaluate(() => {
      const hand = device.hands.right;
      hand.position.set(0.22, 1.35, -0.23);
      hand.quaternion.set(Math.sin(0.68), 0, 0, Math.cos(0.68));
    });
    await page.waitForTimeout(180);
    await page.evaluate(() => device.hands.right.updatePinchValue(1));
    await page.waitForTimeout(160);
    await page.evaluate(() => device.hands.right.updatePinchValue(0));
    await panel('Circular orbits');
    console.log(mode, 'empty pinch recalled controls');
    await selectGlow(true);
    const fingerIndex = await page.evaluate(() => {
      const map = scene.getObjectByName('JIRAM 4.8 μm');
      const camera = map.worldToLocal(eye.getWorldPosition(scene.position.clone())).normalize();
      const positions = map.geometry.attributes.position;
      const point = scene.position.clone();
      // A fixed room-space fingertip meets the rotating surface on the
      // next XR frame. Aim at a distinct source on the near hemisphere.
      const other = point.clone();
      const previous = map.material.uniforms.chosen.value;
      let best = -1,
        index = -1;
      for (let i = 0; i < positions.count; i++) {
        const direction = point.fromBufferAttribute(positions, i).dot(camera);
        if (direction < .85 || direction <= best || i === previous) continue;
        let isolated = true;
        for (let j = 0; j < positions.count; j++) {
          if (i !== j && point.distanceToSquared(other.fromBufferAttribute(positions, j)) < .01) {
            isolated = false;
            break;
          }
        }
        if (isolated) {
          best = direction;
          index = i;
        }
      }
      if (index < 0) throw Error('No isolated hot spot facing the observer');
      const room = eye.parent.worldToLocal(map.localToWorld(point.fromBufferAttribute(positions, index)));
      device.hands.right.setPin({ anchor: 'index-tip', target: room.toArray() });
      return { index, previous };
    });
    await page.waitForFunction(previous => scene.getObjectByName('JIRAM 4.8 μm').material.uniforms.chosen.value !== previous && Object.keys(panels()).some((t) => t.includes('GW/μm')), fingerIndex.previous, {
      timeout: 3000,
    });
    const poke = await page.evaluate(
      () => scene.getObjectByName('JIRAM 4.8 μm').material.uniforms.chosen.value,
    );
    console.log(mode, 'fingertip', fingerIndex.index, poke);
    assert.equal(poke, fingerIndex.index);
    await page.evaluate(() => {
      device.hands.right.setPin(null);
      device.primaryInputMode = 'controller';
    });
    await page.waitForTimeout(500);
    await click('↩ Jupiter');
    await panel('All moons');
    await page.waitForFunction(() => Math.abs(eye.parent.scale.x - 0.9 / 0.35) < 0.001);
    if (process.env.IO_ONLY) {
      await click('Leave');
      await entry.waitFor();
      continue;
    }
    await click('All moons');
    await page.waitForFunction(
      () => !!scene.getObjectByName('target-callisto') && !panels()['Circular orbits'],
    );
    await panel('Io transit');
    await page.evaluate(() => aimAt('Io transit'));
    await page.waitForFunction(() => {
      let labels = 0;
      scene.traverseVisible(m => {
        if (m.material?.map?.image?._label === 'Io transit') labels++;
      });
      return labels === 1 && !panels()['Io transit'].material.map.image._label;
    });
    await shot(mode+'-transit-hint');
    await click('Io transit');
    await panel('Pause');
    assert.equal(await page.evaluate(()=>!!scene.getObjectByName('target-callisto')),false);
    const readTransit = () => {
      const cone=scene.getObjectByName('Europa sightline');
      if(!cone?.visible)return;
      const tip=cone.localToWorld(scene.position.clone().set(0,.5,0));
      const bodies={};
      scene.traverseVisible(m=>{
        const id=m.userData.destination?.id;
        if(m.geometry?.type==='SphereGeometry' && ['io','europa','jupiter'].includes(id)){
          const r=m.geometry.parameters.radius;
          const pos=m.getWorldPosition(scene.position.clone());
          bodies[id]={r,pos,dir:pos.clone().sub(tip)};
        }
      });
      const {io,jupiter,europa}=bodies;
      if(!io||!jupiter||!europa)return;
      const path=scene.getObjectByName('Io shadow path');
      let shadow;
      if (path?.visible) {
        const start=path.localToWorld(tip.clone().set(0,.5,0));
        const hit=path.localToWorld(tip.clone().set(0,-.5,0));
        const sun=scene.getObjectByName('Transit sunlight').position;
        shadow={
          centers:eye.cameras.map((e,i)=>{
            const p=hit.clone().project(e);
            return [(i+(p.x+1)/2)/2,(1-p.y)/2];
          }),
          origin:start.distanceTo(io.pos),
          surface:Math.abs(hit.distanceTo(jupiter.pos)-jupiter.r),
          direction:start.sub(hit).normalize().distanceTo(sun),
          facing:eye.cameras.map(e=>hit.clone().sub(jupiter.pos).normalize()
            .dot(tip.clone().setFromMatrixPosition(e.matrixWorld).sub(hit).normalize())),
        };
      }
      const angle=io.dir.angleTo(jupiter.dir);
      const gap=angle-Math.asin(jupiter.r/jupiter.dir.length())+Math.asin(io.r/io.dir.length());
      return {gap,shadow,near:io.dir.length()<jupiter.dir.length(),site:europa.dir.length()/europa.r,io:io.r,
        limb:cone.localToWorld(tip.clone().set(1,-.5,0)).distanceTo(jupiter.pos)/jupiter.r};
    };
    await page.evaluate('window.readTransit='+readTransit.toString());
    await page.waitForFunction(()=>window.readTransit()?.gap>0);
    // Pause at the actual closest approach. The angular clearance depends
    // on the initial heading and the inclined orbits of both moons.
    await page.waitForFunction(()=>{
      const d=window.readTransit();
      if (!d?.near || d.gap >= 0) { window.lastGap = 0; return false; }
      const receding = d.gap > window.lastGap;
      window.lastGap = d.gap;
      return receding && d.shadow?.facing.every(c=>c>0);
    }, undefined, {timeout:24000});
    await click('Pause');
    await panel('Resume');
    const sample=await page.evaluate(()=>window.readTransit());
    console.log(mode,'Europa sightline',sample);
    assert.ok(sample.gap<0 && sample.near && Math.abs(sample.site-1.0068)<1e-5 && Math.abs(sample.limb-1)<1e-5);
    assert.ok(sample.shadow && sample.shadow.origin<1e-5 && sample.shadow.surface<1e-5 && sample.shadow.direction<1e-5);
    assert.ok(sample.shadow.facing.every(c=>c>0));
    await shot(mode+'-transit');
    const before = await page.screenshot();
    await page.evaluate(()=>window.omitIo=true);
    await page.waitForTimeout(200);
    const after = await page.screenshot();
    await page.evaluate(()=>window.omitIo=false);
    const changed = await page.evaluate(async ({ images, centers }) => {
      const [a,b] = await Promise.all(images.map(async data => {
        const img = new Image();
        img.src='data:image/png;base64,' + data;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width=img.width;
        canvas.height=img.height;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(img,0,0);
        return ctx.getImageData(0,0,img.width,img.height);
      }));
      // Restrict the comparison to the predicted footprint in each eye.
      return centers.map(([u,v])=>{
        const cx=Math.round(u*a.width),cy=Math.round(v*a.height);
        let count=0;
        for(let y=cy-10;y<=cy+10;y++)for(let x=cx-10;x<=cx+10;x++){
          const i=(y*a.width+x)*4+1;
          if(b.data[i]-a.data[i]>12)count++;
        }
        return count;
      });
    }, {images:[before,after].map(image=>image.toString('base64')),centers:sample.shadow.centers});
    console.log(mode, 'shadow pixels per eye',changed);
    assert.ok(changed.every(n=>n>8));
    await page.waitForTimeout(350);
    assert.ok(Math.abs(await page.evaluate(()=>window.readTransit().gap)-sample.gap)<1e-5);
    await click('Resume');
    await panel('Pause');
    await click('Replay');
    await page.waitForFunction(()=>window.readTransit().gap>.2);
    await click('All moons');
    await panel('Io transit');
    await page.waitForFunction(()=>!!scene.getObjectByName('target-callisto'));
    assert.equal(await page.evaluate(()=>!!scene.getObjectByName('Europa sightline')),false);
    // A moon may transit Jupiter's center. Point above the orbital
    // plane, still well inside the focused planet's 35 cm radius.
    await click('jupiter', 0.22);
    await page.waitForFunction(() => Math.abs(eye.parent.scale.x - 40) < 0.001 && !panels()['Fly home']);
    const mic = await page.evaluate(() => !!panels()['Talk to Stella']);
    if (mode === 'VR' && mic) {
      await click('Talk to Stella');
      await page.waitForFunction(() => !!window.finishMic);
    }
    // Let the home row settle after the flight before pressing its exit.
    await glance();
    await page.waitForFunction(() => {
      if (!panels().Leave) return false;
      aimAt('Leave');
      return scene.getObjectsByProperty('name', 'Control hint')
        .some(m => m.visible && m.material.map.image._label === 'Leave');
    });
    await click('Leave');
    await entry.waitFor();
    if (mode === 'VR' && mic) {
      await page.evaluate(() => finishMic());
      assert.equal(await page.evaluate(() => window.stopped), true);
      console.log('Pending microphone released on exit');
    }
    console.log(mode, 'returned', await page.evaluate(() => draws));
  }
  const profiles = requests.filter((url) => url.startsWith(base.origin + '/xr-input/'));
  console.log('Local XR assets', [...new Set(profiles.map((url) => new URL(url).pathname))]);
  assert.ok(profiles.some((url) => url.endsWith('/profilesList.json')));
  assert.ok(profiles.some((url) => url.endsWith('/profile.json')));
  assert.ok(
    profiles.some((url) => url.endsWith('/left.glb')) && profiles.some((url) => url.endsWith('/right.glb')),
  );
  assert.deepEqual(
    requests.filter((url) => /^https?:/.test(url) && new URL(url).origin !== base.origin),
    [],
  );
  assert.deepEqual(
    requests.filter((u) => /posthog|_vercel|analytics|googletag|doubleclick|\/assets\/main-/.test(u)),
    [],
  );
  assert.deepEqual(errors, []);
  const vr = await browser.newPage({ baseURL: base.href });
  await vr.addInitScript({ content: runtime + '\n;(' + install.toString() + ')(true)' });
  await vr.goto('/');
  await vr.getByRole('link', { name: 'Open headset view' }).click({ timeout: 10000 });
  await vr.getByRole('button', { name: 'In space · VR' }).waitFor();
  assert.equal(await vr.getByRole('button', { name: 'In my room' }).count(), 0);
  console.log('VR-only entry passed');
} finally {
  await browser.close();
}

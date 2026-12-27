// Verify the rendered Epsilon arc, then turn just the camera while flying.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL ?? 'http://localhost:4318';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      baseURL, hasTouch: touch, isMobile: touch,
      viewport: touch ? { width:390, height:844 } : { width:1080, height:675 },
      reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.route('**/*', r => new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort());
    await p.addInitScript(() => {
      window.ms = 0;
      performance.now = () => ms;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({detail:s}) => {
        if (!s.isScene) return;
        s.onAfterRender = (renderer, _, cam) => {
          const layer = s.getObjectByName('weather-uranus');
          if (!layer || !cam.isPerspectiveCamera) return;
          window.deck = layer;
          window.camera = cam;
          window.canvas = renderer.domElement;
        };
      });
      window.advance = async frames => {
        for (let i=0; i<frames; i++){
          ms+=50;
          await new Promise(requestAnimationFrame);
        }
        const {eye:{value:eye},sun:{value:sun}} = deck.material.uniforms;
        const peak = eye.clone().setY(0).setLength(51149/25559);
        const arc = deck.localToWorld(peak.multiplyScalar(deck.geometry.parameters.radius / 1.25)).project(camera);
        const x = Math.floor((1 + arc.x)*canvas.width/2);
        const y = Math.floor((1 - arc.y)*canvas.height/2);
        const sample=document.createElement('canvas');
        sample.width=9; sample.height=17;
        const ctx=sample.getContext('2d');
        ctx.drawImage(canvas,x-4,y-8,9,17,0,0,9,17);
        const pixels=ctx.getImageData(0,0,9,17).data;
        const rows=Array.from({length:17},(_,i)=>{
          let sum=0;
          for(let j=0;j<9;j++)sum+=pixels[4*(i*9+j)+1];
          return sum/9;
        });
        return {eye:eye.toArray(),sun:sun.toArray(), x:arc.x,y:arc.y,
          contrast:Math.max(...rows.slice(6,11))-Math.max(rows[0],rows[16])};
      };
    });
    const advance = n=>p.evaluate(n=>advance(n),n);
    const command = async text=>{
      await p.keyboard.press('v');
      const field=p.getByRole('textbox',{name:'Command'});
      await field.fill(text);
      await field.press('Enter');
    };
    await p.goto('/planets/uranus?scene=orbit&clouds=1',{waitUntil:'networkidle'});
    await p.waitForFunction(()=>!!window.deck);
    const start=await advance(72);
    console.log('Arrival',touch,start);
    assert.ok(Math.abs(start.x)<.02 && start.y>.05 && start.y<.9 && start.contrast>15);
    if(touch) {
      assert.deepEqual((await advance(16)).eye,start.eye);
      const finger=await p.context().newCDPSession(p);
      const drag=(type,x)=>finger.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:350}]:[]});
      await drag('touchStart',340);
      for(let i=1;i<=14;i++) await drag('touchMove',340-20*i);
      await drag('touchEnd');
      const side=await advance(6);
      assert.ok(Math.abs(side.x)>.1);
      const button=name=>p.getByRole('button',{name,exact:true});
      if(!await button('More').isVisible())await p.touchscreen.tap(20,320);
      await button('More').tap();
      await button('Look at the rings').tap();
      const facing=await advance(2);
      console.log('Touch return',facing);
      assert.deepEqual(facing.eye,start.eye);
      assert.ok(Math.abs(facing.x)<.02 && facing.contrast>15);
    } else {
      await command('Look right');
      const side=await advance(27);
      assert.ok(Math.abs(side.x)>1);
      await command('Look at the rings');
      const facing=await advance(27);
      console.log('Return',facing);
      assert.ok(Math.abs(facing.x)<.02 && facing.y>0 && facing.y<.9 && facing.contrast>15);
      assert.ok(facing.eye[1]>side.eye[1] && side.eye[1]>start.eye[1]);
      const longitude=({eye})=>Math.atan2(eye[0],eye[2]);
      assert.ok(Math.abs(longitude(facing)-longitude(start))<.00001);
    }
    assert.deepEqual(errors,[]);
    await p.close();
  }
} finally { await browser.close(); }

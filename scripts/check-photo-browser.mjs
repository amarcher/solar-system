import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal']:[]});
const origin = process.argv[2] ?? 'http://localhost:4318';
try {
  for (const touch of [false,true]) {
    const p = await browser.newPage({baseURL:origin,hasTouch:touch,isMobile:touch,
      viewport:touch?{width:390,height:844}:{width:1024,height:720},
      reducedMotion:touch?'reduce':'no-preference'});
    p.setDefaultTimeout(7500);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error' && /THREE|WebGL|React/.test(m.text()))errors.push(m.text());});
    let release;
    const gate = new Promise(resolve=>{ release=resolve; });
    await p.route('**/*',async r=>{
      const url=new URL(r.request().url());
      if(url.origin!==origin)return r.abort();
      if(url.pathname.endsWith('galactic_center_2k.jpg')) await gate;
      await r.continue();
    });
    // Isolate rendered pixels from loading status, controls and attribution.
    await p.addInitScript(()=>{
      // Wait for the actual tile uploads. The footer only confirms that
      // the base field loaded, and the two crops can arrive on later frames.
      window.fornaxTiles = new Set();
      const gl = WebGL2RenderingContext.prototype;
      for (const name of ['texImage2D', 'texSubImage2D']) {
        const upload = gl[name];
        gl[name] = function (...args) {
          const result = upload.apply(this, args);
          const src = args.at(-1)?.src;
          if (src && /\/fornax-(core|spiral)\.webp$/.test(src)) window.fornaxTiles.add(src);
          return result;
        };
      }
      const context=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,options){
        return context.call(this,type,type==='webgl2'?{...options,preserveDrawingBuffer:true}:options);
      };
    });
    await p.goto('/');
    const press = async name => {
      const b=p.getByRole('button',{name,exact:true});
      if(touch) await b.tap(); else await b.click();
    };
    await press('Explore scenes');
    const link = p.getByRole('link',{name:/Orion Nebula/});
    if(touch) await link.tap(); else await link.click();
    const loaded=async id=>{
      await p.waitForURL(url=>url.searchParams.get('atlas')===id);
      await p.locator('.atlas footer').waitFor();
      await p.waitForTimeout(220);
    };
    await loaded('orion');
    await p.waitForTimeout(1750);
    const canvas=p.locator('[data-solar-canvas] canvas').first();
    const frame=async()=>Buffer.from(await canvas.evaluate(el=>el.toDataURL().split(',')[1]),'base64');
    const client=await p.context().newCDPSession(p);
    const swipe=async()=>{
      for (const x of [310,250,180,90]) await client.send('Input.dispatchTouchEvent',{
        type:x===310?'touchStart':'touchMove',touchPoints:[{x,y:330,id:0}],
      });
      await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await p.waitForTimeout(120);
    };
    if(touch){
      await swipe();
      await swipe();
      assert.equal(new URL(p.url()).searchParams.get('atlas'),'orion');
    }
    const initial=await frame();
    if(touch) await swipe(); else await press('Next photo');
    await p.locator('.atlas [role=status]').waitFor();
    assert.ok(initial.equals(await frame()),'lost outgoing photo while loading');
    release();
    await loaded('galactic-center');
    assert.ok(!initial.equals(await frame()));
    await press('Locate Sagittarius A*');
    await p.waitForTimeout(220);
    if(touch) await swipe();
    assert.equal(new URL(p.url()).searchParams.get('atlas'),'galactic-center');
    const zoomed=await frame();
    await press('Next photo');
    await loaded('northern-coalsack');
    await press('Previous photo');
    await loaded('galactic-center');
    assert.ok(zoomed.equals(await frame()),'lost zoom or pan');
    await p.keyboard.press('PageDown');
    await loaded('northern-coalsack');
    await press('Next photo');
    await loaded('sn2023ono');
    await press('Next photo');
    await loaded('ngc1365');
    const galaxy = await frame();
    await press('Explore next spiral detail');
    await p.waitForTimeout(touch ? 200 : 2300);
    const center = await frame();
    assert.ok(!center.equals(galaxy));
    await press('Explore next spiral detail');
    await p.waitForTimeout(touch ? 200 : 2300);
    assert.ok(!center.equals(await frame()));
    await press('Next photo');
    await loaded('abell-3128');
    const wide = await frame();
    let last = wide;
    for (const [x,y] of [[-.12979842,.01444132],[-.04850172,-.07853143],[0,0]]) {
      await press('Explore next galaxy detail');
      await p.waitForTimeout(touch ? 200 : 2250);
      const rendered = await frame();
      assert.ok(!rendered.equals(last),'galaxy flight did not change the image');
      last = rendered;
      await press('Map sources');
      const href = await p.locator('.atlas aside a').last().evaluate(a=>a.href);
      const crop = new URL(href).searchParams.get('crop').split(',').map(Number);
      assert.deepEqual(crop.slice(0,2),[x,y]);
      assert.equal(crop[2] > 6, x !== 0);
      await press('Map sources');
    }
    assert.ok(wide.equals(last),'wide view did not survive both flights');
    await press('Next photo');
    await loaded('fornax-a');
    await p.waitForFunction(() => window.fornaxTiles.size === 2);
    const pair=await frame();
    for (const detail of ['core','spiral','wide']) {
      await press('Explore next galaxy detail');
      await p.waitForTimeout(touch ? 240 : 2300);
      const rendered=await frame();
      assert.equal(rendered.equals(pair),detail==='wide');
      if(process.env.SHOTS) await p.screenshot({path:'/tmp/fornax-'+detail+touch+'.jpg',quality:96});
    }
    await press('Next photo');
    await loaded('lmc');
    await press('Next photo');
    await loaded('s106');
    const snow = await frame();
    let previous = snow;
    for (const detail of ['waist', 'wing', 'wide']) {
      await press('Explore next S106 detail');
      await p.waitForTimeout(touch ? 240 : 2300);
      const rendered = await frame();
      assert.equal(rendered.equals(snow), detail === 'wide');
      assert.ok(!rendered.equals(previous));
      previous = rendered;
      if (process.env.SHOTS) await p.screenshot({path:'/tmp/s106-'+detail+touch+'.png'});
    }
    await press('Next photo');
    await loaded('roman-orion');
    assert.match(await p.locator('.atlas header span').innerText(), /Orion · Roman/);
    assert.ok(!(await frame()).equals(initial));
    if(process.env.SHOTS) await p.screenshot({path:'/tmp/orion72'+touch+'.jpg',quality:96});
    await press('Next photo');
    await loaded('orion');
    assert.match(await p.locator('.atlas header span').innerText(), /Orion · Hubble/);
    await p.goBack();
    await p.locator('dialog.atlas').waitFor({state:'detached'});
    assert.equal(p.url(),origin+'/');
    assert.deepEqual(errors,[]);
    console.log(touch?'touch':'mouse','loading, panning, frame restoration, keyboard, wrap and history passed');
    await p.close();
  }
} finally { await browser.close(); }

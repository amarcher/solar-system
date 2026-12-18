import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  for(const touch of [true,false]) {
    const p=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1060,height:660},
      hasTouch:touch,isMobile:touch});
    p.setDefaultTimeout(6000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    const name=touch?'Titan':'Saturn';
    const url=new URL('/planets/saturn'+(touch?'/moons/titan':''),base).href;
    await p.goto(url,{waitUntil:'networkidle'});
    const press=async name=>{
      const el=p.getByRole('button',{name,exact:true});
      if(touch)await el.tap();else await el.click();
    };
    const shot=async key=>{
      if(process.env.SHOTS)await p.screenshot({path:'/tmp/'+name+key+'91.jpg',quality:96});
    };
    await p.waitForTimeout(1800);
    if(touch)await p.touchscreen.tap(25,130);else await p.mouse.move(103,134);
    await press('Explore scenes at '+name);
    const tile=p.locator('[data-scene-id="survey"]');
    await tile.locator('img').evaluate(i=>i.decode());
    if(!touch) {
      await tile.hover();
      await tile.locator('video[data-ready=true]').waitFor();
    }
    await p.waitForTimeout(350);
    await shot('menu');
    await press('Coastal flight');
    const canvas=p.locator('.dragonfly-map__coast canvas');
    await canvas.waitFor();
    const fade=async opacity=>p.waitForFunction(value=>['header','footer'].every(tag=>
      Number(getComputedStyle(document.querySelector('.dragonfly-map '+tag)).opacity)===value),opacity);
    await fade(0);
    const box=await canvas.boundingBox();
    assert.deepEqual(box,{x:0,y:0,...p.viewportSize()});
    await shot('clear');
    if(!touch) {
      await p.mouse.move(130,240);
      await fade(1);
      await press('Pause coastal flight');
    } else await p.touchscreen.tap(188,341);
    await p.locator('[data-view=aerial]').waitFor();
    await fade(1);
    assert.deepEqual(await canvas.boundingBox(),box);
    await shot('controls');
    await fade(0);
    await p.keyboard.press('Tab');
    await fade(1);
    await p.keyboard.press('Escape');
    await canvas.waitFor({state:'detached'});
    await press('Show labels');
    await press('Show northern seas');
    await press('Close map');
    assert.equal(p.url(),url);
    assert.deepEqual(errors,[]);
    console.log(name,'preview, full frame, fade, pause, tab and return passed');
    await p.close();
  }
} finally { await browser.close(); }

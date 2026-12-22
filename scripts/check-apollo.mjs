import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const baseURL = process.env.BASE_URL ?? 'http://localhost:4331';
const browser = await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal']:[]});
const path = '/planets/earth/moons/moon';
try {
  for (const touch of [false,true]) {
    const viewport = touch ? {width:390,height:844} : {width:1280,height:760};
    const page = await browser.newPage({baseURL,viewport,hasTouch:touch,serviceWorkers:'block'});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route("**/*",r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort());
    page.setDefaultTimeout(8000);
    const shot = async name => {
      if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+name+(touch?'-phone':'')+'.png'});
    };
    const press = async name => {
      const button = page.getByRole('button',{name,exact:true});
      if(touch) await button.tap();
      else await button.click();
    };
    await page.goto(path+'?observation=apollo11');
    const photo = page.locator('.jupiter-photo__stage img');
    await page.waitForFunction(()=>document.querySelector('.jupiter-photo__stage img')?.naturalWidth>3000);
    await page.getByRole('button',{name:'Find Neil Armstrong'}).waitFor();
    await shot('full');
    await press('Find Neil Armstrong');
    await page.waitForTimeout(650);
    await shot('visor');
    const rect = await photo.boundingBox();
    const x = rect.x + rect.width*2664/5189;
    const y = rect.y + rect.height*445/5067;
    assert.ok(Math.abs(x-viewport.width/2)<3 && Math.abs(y-viewport.height/2)<viewport.height*.25);
    await press('Full image');
    await press('Return to scene');
    await photo.waitFor({state:'detached'});
    assert.equal(new URL(page.url()).pathname,path);
    assert.ok(!new URL(page.url()).searchParams.has('observation'));
    await page.mouse.move(100,85);
    await press('Explore scenes at The Moon');
    await page.waitForTimeout(700);
    await shot('gallery');
    const earthset = page.locator('[data-scene-id="orion-flyby"]');
    assert.equal(await earthset.locator('video').count(),0);
    if (!touch) {
      await earthset.hover();
      await page.waitForFunction(()=>document.querySelector('[data-scene-id="orion-flyby"] video')?.currentTime>0);
    }
    await press('Earthset');
    await page.locator('.flyby input').waitFor();
    await press('Earthrise');
    await page.waitForTimeout(600);
    await shot('earthrise');
    await press('Back to photo');
    await press('Crescent Earth');
    await press('Replay Earthset');
    await press('Back to photo');
    await press('Back to the Moon');
    await page.mouse.move(105,84);
    await press('Explore scenes at The Moon');
    assert.equal(new URL(page.url()).pathname,path);
    await press('Apollo 11');
    await page.getByRole('button',{name:'Find Neil Armstrong'}).waitFor();
    const frame = await photo.boundingBox();
    const target = [frame.x+frame.width*2664/5189,frame.y+frame.height*445/5067];
    if (touch) await page.touchscreen.tap(...target);
    else await page.mouse.click(...target);
    await page.getByRole('button',{name:'Full image'}).waitFor();
    await page.keyboard.press('Escape');
    await photo.waitFor({state:'detached'});
    await page.goto(path+'?observation='+(touch?'earthset':'orion-flyby'));
    if(!touch) await press('Back to photo');
    await press('Back to the Moon');
    await page.getByRole('button',{name:'Explore scenes at The Moon'}).waitFor();
    await page.waitForFunction(()=>!new URL(location.href).searchParams.has('observation'));
    assert.equal(new URL(page.url()).pathname,path);
    assert.deepEqual(errors,[]);
    console.log({touch,x,y});
    await page.close();
  }
} finally {
  await browser.close();
}

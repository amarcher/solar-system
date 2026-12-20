// Exercise cold map arrival. Checking material uniforms alone can miss a flat
// fallback globe when the renderer retains its first set of program bindings.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL(process.argv[2] ?? 'http://localhost:4326');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal']:['--enable-unsafe-swiftshader']});
try {
  for (const [ids,width,height,touch] of [['earth,jupiter',1250,750,false],['earth,moon',402,864,true]]) {
    const page = await browser.newPage({viewport:{width,height},hasTouch:touch});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*',async route=>{
      const url = new URL(route.request().url());
      if (url.origin!==base.origin) return route.abort();
      if (url.pathname.startsWith('/textures/')) await new Promise(resolve=>setTimeout(resolve,450));
      return route.continue();
    });
    await page.goto(new URL('/?diameters='+ids,base).href);
    const exit = page.getByRole('button',{name:'Return to orbits'});
    await exit.waitFor();
    // Sample a central strip of the larger world. Its map rotates, while
    // the fallback color, limb shading and star field remain stationary.
    const clip = touch ? {x:92,y:388,width:105,height:84} : {x:578,y:290,width:160,height:150};
    const sample = async () => {
      const png = await page.screenshot({clip});
      return page.evaluate(async data=>{
        const image = new Image();
        image.src='data:image/png;base64,'+data;
        await image.decode();
        const canvas=document.createElement('canvas');
        canvas.width=image.width;
        canvas.height=image.height;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(image,0,0);
        return [...ctx.getImageData(0,0,image.width,image.height).data].filter((_,i)=>i%4===1);
      },png.toString('base64'));
    };
    await page.waitForTimeout(2100);
    const first = await sample();
    await page.waitForTimeout(1100);
    const second = await sample();
    const change=first.reduce((sum,v,i)=>sum+Math.abs(v-second[i]),0)/first.length;
    console.log(ids,'mean green channel change',change);
    assert.ok(change>1,'Expected a rotating textured world');
    if(touch) await page.touchscreen.tap(width/2,height/2);
    else await page.keyboard.press('Escape');
    await exit.waitFor({state:'detached'});
    assert.equal(new URL(page.url()).search,'');
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {
  await browser.close();
}

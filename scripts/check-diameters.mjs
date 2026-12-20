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
    const sample = async (area=clip) => {
      const png = await page.screenshot({clip:area});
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
    const expand = page.getByRole('button',{name:'Show orbital distance'});
    if(touch) {
      await expand.tap();
      await page.waitForURL('**/*spacing=orbit');
      await page.waitForTimeout(3300);
      // The Moon is below Earth on portrait screens. The illuminated
      // reference line remains visible between them when motion is reduced.
      const beam = {x:width/2-4,y:height/2-60,width:8,height:120};
      const countGold = async () => page.evaluate(async data=>{
        const image = new Image();
        image.src='data:image/png;base64,'+data;
        await image.decode();
        const canvas=document.createElement('canvas');
        canvas.width=image.width;
        canvas.height=image.height;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(image,0,0);
        const pixels=ctx.getImageData(0,0,image.width,image.height).data;
        return pixels.filter((v,i)=>i%4===0 && v>55 && v>pixels[i+2]*1.25).length;
      },(await page.screenshot({clip:beam})).toString('base64'));
      assert.ok(await countGold()>90);
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.reload();
      const collapse=page.getByRole('button',{name:'Bring worlds together'});
      await collapse.waitFor();
      await page.waitForTimeout(600);
      assert.ok(await countGold()>90);
      await collapse.tap();
      await expand.waitFor();
      assert.ok(!new URL(page.url()).searchParams.has('spacing'));
      await page.touchscreen.tap(32,40);
    } else {
      assert.equal(await expand.count(),0);
      await page.keyboard.press('Escape');
    }
    await exit.waitFor({state:'detached'});
    assert.equal(new URL(page.url()).search,'');
    await page.goto(new URL('/?diameters='+ids+(touch?'&spacing=orbit':''),base).href);
    await exit.waitFor();
    const target=page.getByRole('button',{name:touch?'Focus The Moon in orbit':'Focus Jupiter in orbit'});
    await target.waitFor();
    await page.waitForTimeout(1700);
    if(touch){
      const box=await target.boundingBox();
      assert.ok(box.width>=44 && box.y>height*.72, JSON.stringify(box));
      await target.tap();
      await page.waitForURL('**/planets/earth/moons/moon');
    }else{
      const box=await target.boundingBox();
      const x=box.x+box.width/2, y=box.y+box.height/2;
      const before=await sample();
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+140,y,{steps:9});
      await page.mouse.up();
      await page.waitForTimeout(160);
      assert.ok(await target.isVisible(),'a drag must not travel');
      const after=await sample();
      const diff=after.reduce((total,v,i)=>total+Math.abs(v-before[i]),0)/after.length;
      console.log('Turning Jupiter',diff);
      assert.ok(diff>8);
      await target.click();
      await page.waitForURL('**/planets/jupiter');
      await page.goto(new URL('/?diameters=europa,ganymede',base).href);
      await page.getByRole('button',{name:'Focus Europa in orbit'}).press('Enter');
      await page.waitForURL('**/planets/jupiter/moons/europa');
    }
    await exit.waitFor({state:'detached'});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto(new URL('/?diameters=saturn,uranus',base).href);
    const saturn=page.getByRole('button',{name:'Focus Saturn in orbit'});
    await saturn.waitFor();
    await page.waitForTimeout(1300);
    const box=await saturn.boundingBox();
    const d=box.width, cx=box.x+d/2, cy=box.y+d/2;
    // This patch sits in empty sky above the tilted rings, then in the
    // B ring once a vertical drag opens the plane.
    const patch={x:Math.round(cx-.1*d),y:Math.round(cy-.92*d),width:Math.round(.2*d),height:Math.round(.09*d)};
    const mean=async()=>{const values=await sample(patch);return values.reduce((a,b)=>a+b,0)/values.length};
    const baseline=await mean();
    const x=cx-.86*d;
    if(touch){
      const client=await page.context().newCDPSession(page);
      const drag=(type,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x,y}]:[]});
      await drag('touchStart',cy);
      for(let i=1;i<=8;i++)await drag('touchMove',cy+i*.078*d);
      await drag('touchEnd');
    }else{
      await page.mouse.move(x,cy);
      await page.mouse.down();
      await page.mouse.move(x,cy+.62*d,{steps:10});
      await page.mouse.up();
    }
    await page.waitForTimeout(350);
    assert.deepEqual(await saturn.boundingBox(),box);
    const delta=await mean()-baseline;
    console.log(touch?'touch':'mouse','opening Saturn rings',delta);
    assert.ok(delta>40);
    await page.mouse.click(x,cy);
    await page.waitForURL('**/planets/saturn');
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {
  await browser.close();
}

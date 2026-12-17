// Compare rendered radiance on opposite banks against the original radar
// plate, without inspecting the shader's uniforms or mask.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const b=await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  for(const touch of [false,true]) {
    const p=await b.newPage({viewport:touch?{width:390,height:844}:{width:1000,height:680},isMobile:touch,hasTouch:touch,
      reducedMotion:touch?'reduce':'no-preference'});
    const errors=[];
    p.setDefaultTimeout(6000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    await p.goto(new URL('/?observation=coast',base).href);
    const img=p.locator('.dragonfly-map__coast img');
    await img.evaluate(i=>i.decode());
    await p.waitForTimeout(400);
    const initial=await img.boundingBox();
    const click=async name=>{
      const button=p.getByRole('button',{name,exact:true});
      if(touch)await button.tap();else await button.click();
    };
    await click('Tilt into illustrated aerial view');
    const canvas=p.locator('.dragonfly-map__coast canvas');
    await canvas.waitFor();
    await p.waitForTimeout(touch?650:1750);
    const measure=async () => {
      const data=await canvas.screenshot();
      return p.evaluate(async data=>{
        const screen=new Image();
        screen.src='data:image/png;base64,'+data;
        await screen.decode();
        function read(image) {
          const c=document.createElement('canvas');
          const ctx=c.getContext('2d');
          c.width=image.naturalWidth;c.height=image.naturalHeight;
          ctx.drawImage(image,0,0);
          return ctx.getImageData(0,0,c.width,c.height).data;
        }
        const plate=document.querySelector('.dragonfly-map__coast img');
        const radar=read(plate), frame=read(screen);
        const crop=plate.getBoundingClientRect();
        const view=plate.parentNode.getBoundingClientRect();
        const {width:w,height:h}=screen;
        const values=[[],[]];
        const angle=1.24;
        for(let j=Math.round(h*.47);j<h*.93;j+=3)for(let i=12;i<w-12;i+=3){
          if(Math.abs((i-w/2)/h-.075)<.07)continue;
          const depth=1+1.28*Math.tan(angle)*(j/h-.5);
          const x=(view.left+view.width/2-crop.left+(i-w/2)/depth)/crop.width;
          const y=(view.top+view.height/2-crop.top+(j-h/2)/(depth*Math.cos(angle)))/crop.height;
          const src=4*(Math.floor(y*plate.naturalHeight)*plate.naturalWidth+Math.floor(x*plate.naturalWidth));
          const r=radar[src],blue=radar[src+2];
          const red=frame[4*(w*j+i)];
          if(r<48 && blue<120)values[0].push(red);
          if(r>145 && r-blue>100)values[1].push(red);
        }
        return values.map(a=>[a.length,a.sort((a,b)=>a-b)[Math.floor(a.length/2)]]);
      },data.toString('base64'));
    };
    // Measure the unobstructed render after the automatic fade.
    await p.waitForFunction(()=>getComputedStyle(document.querySelector('.dragonfly-map header')).opacity==='0');
    const samples=await measure();
    console.log(touch?'phone':'desktop','water, land [samples,median red]',samples);
    assert.ok(samples.every(([n])=>n>120));
    assert.ok(samples[1][1]>samples[0][1]+20);
    const first=await canvas.screenshot();
    await p.waitForTimeout(500);
    const next=await canvas.screenshot();
    assert.equal(first.equals(next),touch,'respect reduced motion');
    if(process.env.SHOTS)await p.screenshot({path:'/tmp/aerial89'+touch+'.jpg',quality:97});
    if(touch) await p.touchscreen.tap(210,355);
    else await p.mouse.move(180,220);
    await click('Return to radar');
    await canvas.waitFor({state:'detached'});
    assert.deepEqual(await img.boundingBox(),initial);
    await p.mouse.move(200,400);
    await p.mouse.down();await p.mouse.move(140,380,{steps:6});await p.mouse.up();
    const moved=await img.boundingBox();
    assert.notDeepEqual(moved,initial);
    await click('Tilt into illustrated aerial view');
    await p.waitForTimeout(1500);
    await p.waitForFunction(()=>getComputedStyle(document.querySelector('.dragonfly-map header')).opacity==='0');
    const shifted=await measure();
    console.log('panned',shifted);
    assert.ok(shifted[1][1]>shifted[0][1]+15);
    await p.keyboard.press('Escape');
    await canvas.waitFor({state:'detached'});
    assert.deepEqual(await img.boundingBox(),moved);
    assert.deepEqual(errors,[]);
    await p.close();
  }
} finally {await b.close();}

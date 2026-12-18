// Compare actual WebGL frames after changing scale off center, backing out
// to the chart and opening the shared crop in a separate browser context.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = 'http://localhost:4318';
const browser = await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal']:[]});
const errors = [];
async function open(path, touch) {
  const p = await browser.newPage({
    viewport: touch ? {width:390,height:844} : {width:960,height:620},
    hasTouch:touch, isMobile:touch, reducedMotion:'reduce', baseURL:base,
  });
  p.setDefaultTimeout(8000);
  p.on('pageerror', e=>errors.push(e.message));
  await p.route('**/*', r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await p.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,options){
      return get.call(this,type,type==='webgl2'?{...options,preserveDrawingBuffer:true}:options);
    };
    window.frame=()=>document.querySelector('[data-solar-canvas] canvas').toDataURL();
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async url=>{window.link=url;}}});
  });
  await p.goto(path);
  await p.locator('.atlas footer').waitFor();
  await p.waitForLoadState('networkidle');
  return p;
}
async function difference(p, original) {
  return p.evaluate(async original=>{
    async function pixels(data) {
      const image=new Image();
      image.src=data;
      await image.decode();
      const ctx=document.createElement('canvas').getContext('2d');
      ctx.canvas.width=innerWidth;
      ctx.canvas.height=innerHeight;
      ctx.drawImage(image,0,0,innerWidth,innerHeight);
      return ctx.getImageData(0,0,innerWidth,innerHeight).data;
    }
    const [a,b]=await Promise.all([pixels(original),pixels(window.frame())]);
    let delta=0;
    for(let i=0;i<a.length;i++) delta+=Math.abs(a[i]-b[i]);
    return delta*4/(3*a.length);
  },original);
}
try{
  for(const [id,scope,touch] of [['orion','hubble',false],['galactic-center','roman',true],
    ['northern-coalsack','hubble',false],['sn2023ono','hubble',true],['roman-orion','roman',true]]){
    const p=await open('/?atlas='+id+'&image='+scope,touch);
    const press=async name=>{
      const b=p.getByRole('button',{name,exact:true});
      if(touch) await b.tap(); else await b.click();
    };
    const original=await p.evaluate(()=>window.frame());
    if(touch){
      const client=await p.context().newCDPSession(p);
      const gesture=(type,...xs)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y:340,id}))});
      await gesture('touchStart',214,286);
      await gesture('touchMove',174,326);
      await gesture('touchEnd');
    }else{
      await p.mouse.move(651,224);
      await p.mouse.wheel(0,-295);
    }
    await p.waitForTimeout(250);
    const detail=await p.evaluate(()=>window.frame());
    const zoomDelta=await difference(p,original);
    assert.ok(zoomDelta>1);
    await press('Back');
    const ring=p.locator('.atlas__ring button');
    await ring.waitFor();
    if(touch) await ring.tap();else await ring.click();
    await p.locator('.atlas footer').waitFor();
    await p.waitForTimeout(250);
    const reopened=await difference(p,detail);
    console.log(id,{touch,zoomDelta,reopened});
    assert.ok(reopened<.1,'lost crop on return from sky');
    await press('Map sources');
    await press('Copy view link');
    const link=await p.evaluate(()=>window.link);
    assert.equal(new URL(link).href,await p.locator('.atlas aside a').last().evaluate(a=>a.href));
    const other=await open(link,touch);
    const shared=await difference(other,detail);
    console.log(id,{shared,link});
    assert.ok(shared<.1,'lost crop in shared link');
    if(process.env.SHOTS) await other.screenshot({path:'/tmp/crop-'+id+'.jpg',quality:95});
    await Promise.all([p.close(),other.close()]);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}

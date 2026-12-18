import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const base=new URL(process.env.BASE_URL || 'http://localhost:4318');
const b=await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal']:[]});
try{
  for(const touch of [false,true]) {
    const p=await b.newPage({viewport:touch?{width:390,height:844}:{width:1000,height:740},
      isMobile:touch,hasTouch:touch,reducedMotion:touch?'reduce':'no-preference'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    let fail=false;
    p.setDefaultTimeout(6000);
    await p.route('**/*',r=> {
      const url=new URL(r.request().url());
      if(fail && url.pathname.endsWith('beta-carinae.mp4'))return r.abort();
      return url.origin===base.origin?r.continue():r.abort();
    });
    const press=async name=>{
      const button=p.getByRole('button',{name,exact:true});
      if(touch)await button.tap();else await button.click();
    };
    const shot=async key=>{if(process.env.SHOTS)await p.screenshot({path:'/tmp/beta'+key+touch+'.jpg',quality:96});};
    const open='Play Roman coronagraph sequence';
    await p.goto(new URL('/?story=beta-carinae',base).href,{waitUntil:'networkidle'});
    const headline=p.locator('.news-reader h2 a');
    const link=await headline.getAttribute('href');
    await shot('report');
    await press(open);
    const video=p.locator('.roman-clip video');
    await p.waitForFunction(()=>document.querySelector('.roman-clip video')?.readyState>=2);
    if(touch) {
      assert.ok(await video.evaluate(v=>v.paused));
      await press('Play sequence');
    }
    await p.waitForFunction(()=>document.querySelector('.roman-clip video').currentTime>.45);
    await press('Pause sequence');
    const slider=p.getByRole('slider',{name:'Sequence frame'});
    const sample=async key=>{
      await slider.press(key);
      await p.waitForFunction(key=>{
        const v=document.querySelector('.roman-clip video');
        return v.paused && !v.seeking && (key==='Home'?v.currentTime<.04:v.currentTime>7.95);
      },key);
      await p.waitForTimeout(200);
      await shot(key);
      return video.evaluate(v=>{
        const c=document.createElement('canvas');c.width=c.height=100;
        const ctx=c.getContext('2d');ctx.drawImage(v,0,0,100,100);
        return ctx.getImageData(40,40,20,20).data.filter((_,i)=>i%4===1).reduce((a,b)=>a+b,0)/400;
      });
    };
    const start=await sample('Home'), end=await sample('End');
    assert.ok(start>end*1.5);
    await press('Replay sequence');
    await p.waitForFunction(()=>document.querySelector('.roman-clip video').currentTime<1);
    await press('Back to story');
    assert.equal(await headline.getAttribute('href'),link);
    fail=true;
    await p.reload();
    await press(open);
    await p.getByText('Sequence unavailable').waitFor();
    await press('Back to story');
    assert.deepEqual(errors,[]);
    console.log(touch?'touch':'mouse','center green',start,end,'replay, return, failure passed');
    await p.close();
  }
}finally{await b.close();}

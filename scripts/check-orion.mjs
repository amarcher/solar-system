import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const origin = process.env.BASE_URL || 'http://localhost:4326';
const browser = await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  for(const touch of [false,true]){
    const viewport = touch ? {width:390,height:844} : {width:1100,height:760};
    const p = await browser.newPage({baseURL:origin,viewport,isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
    p.setDefaultTimeout(8500);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error' && /THREE|WebGL|React/.test(m.text())) errors.push(m.text());});
    await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    const press = name => {
      const b = p.getByRole('button',{name,exact:true});
      return touch ? b.tap() : b.click();
    };
    const slider=p.getByRole('slider',{name:'Hubble and Roman divider'});
    await p.goto(touch?'/?atlas=roman-orion&image=roman':'/?atlas=orion&image=hubble');
    await press('Compare Hubble and Roman');
    await slider.waitFor();
    await p.waitForTimeout(550);
    const shot = tag=>p.screenshot({path:'/tmp/orion-'+touch+'-'+tag+'.jpg',quality:96});
    await shot('both');
    const x=viewport.width/2, y=viewport.height/2;
    if(touch){
      const client=await p.context().newCDPSession(p);
      const send=(type,x)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
      await send('touchStart',x);
      await send('touchMove',x*.5);
      await send('touchEnd',0);
    }else{
      await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x*.5,y,{steps:15});await p.mouse.up();
    }
    await p.waitForTimeout(150);
    assert.equal(await slider.getAttribute('aria-valuenow'),'25');
    await shot('moved');
    await press('Map sources');
    const href=await p.locator('.atlas aside a').last().evaluate(el=>el.href);
    assert.equal(new URL(href).searchParams.get('split'),'0.2500');
    await p.goto(href);
    await slider.waitFor();
    assert.equal(await slider.getAttribute('aria-valuenow'),'25');
    await slider.press('End');
    assert.equal(await slider.getAttribute('aria-valuenow'),'100');
    await slider.press('Home');
    assert.equal(await slider.getAttribute('aria-valuenow'),'0');
    await press('Next photo');
    await p.waitForURL(u=>u.searchParams.get('atlas')==='roman-orion');
    await p.locator('.atlas footer').waitFor();
    await press('Compare Hubble and Roman');
    await slider.waitFor();
    await press('Previous photo');
    await p.waitForURL(u=>u.searchParams.get('atlas')==='orion');
    await p.locator('.atlas footer').waitFor();
    await p.route('**/roman-orion.jpg',r=>r.abort());
    // A new document avoids Chromium reusing the already decoded image.
    await p.goto('/?atlas=orion-pair&image=both');
    await p.locator('.atlas [role=alert]').waitFor();
    assert.equal(await slider.count(),0);
    console.log(touch?'touch':'mouse',href);
    assert.deepEqual(errors,[]);
    await p.close();
  }
}finally{await browser.close()}

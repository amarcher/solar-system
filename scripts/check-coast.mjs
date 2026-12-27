import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const browser = await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  for (const touch of [true,false]) {
    const p = await browser.newPage({hasTouch:touch,isMobile:touch,viewport:touch?{width:390,height:844}:{width:1000,height:680}});
    p.setDefaultTimeout(6000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const base=new URL(process.env.BASE_URL || 'http://localhost:4318');
    await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    await p.goto(new URL('/?observation=cassini',base).href);
    const press=async name=>{
      const button=p.getByRole('button',{name,exact:true});
      if(touch) await button.tap(); else await button.click();
    };
    await press('Zoom to Kraken Mare');
    await p.waitForTimeout(800);
    if(process.env.SHOTS) await p.screenshot({path:'/tmp/labeled88'+touch+'.jpg'});
    await press('Explore coastline without labels');
    const img=p.locator('.dragonfly-map__coast img');
    await img.evaluate(i=>i.decode());
    await p.waitForTimeout(300);
    if(process.env.SHOTS) await p.screenshot({path:'/tmp/clear88'+touch+'.jpg',quality:97});
    const start=await img.boundingBox();
    const x=touch?160:450,y=380;
    if(touch){
      const cdp=await p.context().newCDPSession(p);
      const pinch=(type,r)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:r?[{x:x-r,y,id:1},{x:x+r,y,id:2}]:[]});
      await pinch('touchStart',40);
      for(let r=45;r<=80;r+=5) await pinch('touchMove',r);
      await pinch('touchEnd',0);
    } else {
      await p.mouse.move(x,y);
      await p.mouse.wheel(0,-340);
    }
    await p.waitForTimeout(300);
    const zoom=await img.boundingBox();
    assert.ok(zoom.width>1.9*start.width);
    for(const [key,anchor] of [['x',x],['y',y]])
      assert.ok(Math.abs(anchor-zoom[key]-(anchor-start[key])*zoom.width/start.width)<2);
    await p.mouse.move(x,y);await p.mouse.down();
    await p.mouse.move(x+100,y+55,{steps:8});await p.mouse.up();
    const moved=await img.boundingBox();
    assert.ok(Math.abs(moved.x-zoom.x-100)<2);
    await p.keyboard.press('Home');
    assert.deepEqual(await img.boundingBox(),start);
    await press('Show labels');
    await p.locator('[data-view=kraken]').waitFor();
    await press('Show northern seas');
    await press('Close map');
    await p.goto(new URL('/?scene=titan',base).href);
    await p.waitForLoadState('networkidle');
    const command=async text=>{
      await p.keyboard.press('v');
      const input=p.getByRole('textbox',{name:'Command'});
      await input.fill(text);
      await input.press('Enter');
    };
    await command('Show me the coastline of Kraken Mare');
    await img.evaluate(i=>i.decode());
    await p.waitForTimeout(300);
    await p.keyboard.press('+');
    await p.keyboard.press('ArrowRight');
    const crop=await img.boundingBox();
    assert.ok(crop.width > start.width*1.4, "Keyboard did not zoom the coast");
    await press('Fly over Kraken Mare');
    await img.waitFor({state:'detached'});
    await p.waitForTimeout(1600);
    await command('Back to the map');
    await img.evaluate(i=>i.decode());
    await p.waitForTimeout(300);
    assert.deepEqual(await img.boundingBox(),crop);
    await press('Tilt into illustrated aerial view');
    await press('Follow Kraken Mare coastline');
    await p.waitForTimeout(4200);
    if(touch) await p.touchscreen.tap(210,355);
    else await p.mouse.move(180,220);
    await press('Fly over Kraken Mare');
    await img.waitFor({state:'detached'});
    await p.waitForTimeout(1500);
    await command('Back to the map');
    await p.locator('[data-view=aerial] canvas').waitFor();
    await p.waitForTimeout(1500);
    const paused=await img.boundingBox();
    await press('Return to radar');
    await p.locator('.dragonfly-map__coast canvas').waitFor({state:'detached'});
    const marker=await p.locator('.dragonfly-map__coast circle').boundingBox();
    const stage=await p.locator('.dragonfly-map__coast').boundingBox();
    assert.ok(Math.abs(marker.y+marker.height/2-stage.y-stage.height/2)<1);
    assert.deepEqual(await img.boundingBox(),paused);
    // Drag the route without translating the chart, then tap the
    // marker to resume at the newly centered point.
    const cx = stage.x + stage.width / 2, cy = stage.y + stage.height / 2;
    const cdp = await p.context().newCDPSession(p);
    const finger = (type, y) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: y === undefined ? [] : [{x:cx, y, id:1}],
    });
    if (touch) {
      await finger('touchStart', cy);
      for (let i = 1; i <= 10; i++) await finger('touchMove', cy - i*15);
    } else {
      await p.mouse.move(cx,cy);
      await p.mouse.down();
      await p.mouse.move(cx,cy-150,{steps:10});
    }
    assert.deepEqual(await img.boundingBox(),paused);
    const pin = p.locator('.dragonfly-map__coast circle');
    assert.ok((await pin.boundingBox()).y < cy - 70);
    if (touch) await finger('touchEnd');
    else await p.mouse.up();
    await p.waitForTimeout(600);
    const selected = await img.boundingBox();
    const selectedPin = await pin.boundingBox();
    assert.ok(Math.abs(selectedPin.y + selectedPin.height/2 - cy) < 1);
    if (process.env.SHOTS) await p.screenshot({path:'/tmp/route-'+touch+'.png'});
    if (touch) await p.touchscreen.tap(cx,cy);
    else await p.mouse.click(cx,cy);
    await p.locator('[data-view=survey] canvas').waitFor();
    await p.waitForTimeout(600);
    const resumed=await img.boundingBox();
    const center=box=>(stage.y+stage.height/2-box.y)/box.height*2687;
    assert.ok(center(paused)-center(selected) > 24);
    const delta=center(selected)-center(resumed);
    console.log('Returned from low flight, resumed survey by',delta,'radar pixels');
    assert.ok(delta>1 && delta<22);
    assert.deepEqual(errors,[]);
    console.log(touch?'pinch':'wheel',start.width,zoom.width,'anchor, pan, reset and Back passed');
    await p.close();
  }
} finally {await browser.close();}

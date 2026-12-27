import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.BASE_URL ?? 'http://localhost:4318';
const browser = await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  for (const touch of [false, true]) {
    const viewport = touch ? {width:390,height:844} : {width:1100,height:720};
    const p = await browser.newPage({baseURL, viewport, hasTouch:touch, isMobile:touch});
    p.setDefaultTimeout(8500);
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort());
    // Keep copies local to this tab. Exercise manual copy on a phone.
    await p.addInitScript(deny => Object.defineProperty(navigator,'clipboard',{value:{
      writeText: async text => {
        if (deny) throw new Error('Clipboard unavailable');
        window.copied = text;
      },
    }}),touch);
    const press = async name => {
      const button = p.getByRole('button',{name,exact:true});
      if (touch) await button.tap();
      else await button.click();
    };
    const shot = async name => {
      if (process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+'/'+(touch?'phone':'web')+'-'+name+'.png'});
    };
    const chart = p.locator('.dragonfly-map__coast');
    const center = () => chart.evaluate(el => {
      const image = el.querySelector('img').getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return [2746*(box.x+box.width/2-image.x)/image.width,2687*(box.y+box.height/2-image.y)/image.height];
    });
    const copy = async () => {
      await press('Copy coastal route link');
      const input = p.getByLabel('View link',{exact:true});
      if (touch) return input.inputValue();
      await p.getByLabel('Link copied',{exact:true}).waitFor();
      return p.evaluate(()=>window.copied);
    };
    await p.goto('/?observation=coast&routeMs=16000&utm_source=test&observer=private#local');
    await chart.locator('circle').waitFor();
    await p.waitForTimeout(600);
    const point = await center();
    assert.ok(Math.hypot(point[0]-1847,point[1]-1765)<.1);
    await shot('radar');
    assert.equal(await copy(),baseURL+'/?observation=coast&routeMs=16000');
    if (touch) {
      await p.waitForTimeout(300);
      await shot('manual');
      await chart.focus();
    }
    const marker = await chart.locator('circle').boundingBox();
    const xy = [marker.x+marker.width/2,marker.y+marker.height/2];
    if (touch) await p.touchscreen.tap(...xy);
    else await p.mouse.click(...xy);
    await p.locator('[data-view=survey] canvas').waitFor();
    await p.waitForTimeout(1700);
    await p.mouse.move(75,192);
    const link = await copy();
    assert.match(link.slice(baseURL.length),/^\/\?observation=aerial&routeMs=\d+$/);
    assert.ok(Number(new URL(link).searchParams.get('routeMs'))>16000);
    await p.goto(link);
    await p.locator('[data-view=aerial] canvas').waitFor();
    await p.waitForTimeout(1550);
    const restored = await center();
    assert.ok(restored[1]<point[1]);
    await shot('aerial');
    await p.waitForTimeout(1000);
    assert.deepEqual(await center(),restored);
    await shot('clean');
    await p.keyboard.press('Escape');
    await chart.locator('canvas').waitFor({state:'detached'});
    assert.deepEqual(await center(),restored);
    assert.equal(await copy(),link.replace('=aerial','=coast'));
    await p.goto('/?observation=coast&routeMs=99999');
    await chart.locator('img').evaluate(i=>i.decode());
    assert.equal(await chart.locator('circle').count(),0);
    assert.equal(await p.getByLabel('Copy coastal route link').count(),0);
    assert.deepEqual(errors,[]);
    console.log(touch?'phone':'mouse',link,point,restored);
    await p.close();
  }
} finally { await browser.close(); }

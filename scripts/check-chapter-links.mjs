// Run against the local Vite development server. Exercise every chapter
// through the actual web UI without writing to the user's clipboard.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const baseURL = process.env.BASE_URL || 'http://localhost:4324';
const browser = await chromium.launch({channel:'chrome', args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader']});
try {
  const mobile = !!process.env.TOUCH;
  const p = await browser.newPage({baseURL, isMobile:mobile, hasTouch:mobile,
    viewport: mobile ? {width:390,height:844} : {width:1180,height:780}});
  const errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(baseURL).origin?r.continue():r.abort());
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
    writeText:async value=>{ window.copiedChapter=value; },
  }}));
  await p.goto('/');
  const links = await p.evaluate(async()=>{
    const {chapterPath}=await import('/src/journey/chapterLink.ts');
    const {routes}=await import('/src/journey/routes.ts');
    return Object.entries(routes).flatMap(([id,route])=>route.chapters.map((chapter,index)=>({
      path:chapterPath({id,index}),title:chapter.title,route:route.title,index,
    })));
  });
  const click = el=>mobile ? el.tap() : el.click();
  for(const {path,title,route,index} of links) {
    console.log(path);
    await p.goto(path);
    const nav = p.getByRole('navigation',{name:route+' journey'});
    await click(nav.getByRole('button',{name:'About this stop · '+title,exact:true}));
    assert.equal(await nav.locator('[data-here]').evaluate(el=>Array.from(el.parentNode.children).indexOf(el)),index);
    const strip = nav.locator('.journey__chapters');
    const buttons = strip.getByRole('button');
    const itinerary = links.filter(s => s.route === route);
    assert.equal(await buttons.count(), itinerary.length);
    assert.equal(await buttons.nth(index).getAttribute('aria-current'), 'step');
    await strip.locator('img').evaluateAll(images => Promise.all(images.map(image=>image.decode())));
    assert.ok(await strip.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await click(nav.getByRole('button',{name:'Copy chapter link'}));
    assert.equal(await p.evaluate(()=>window.copiedChapter),new URL(path,baseURL).href);
    if (mobile && path.includes('scene=io-flex')) {
      for (const width of [320, 375, 380, 390, 400, 430, 560, 600]) {
        await p.setViewportSize({width, height:780});
        const bar = await nav.boundingBox();
        const orbit = await p.locator('.io-orbit-guide').boundingBox();
        const notes = await nav.locator('.journey__caption').boundingBox();
        assert.ok(bar.x+bar.width<=orbit.x || bar.y>=orbit.y+orbit.height,
          JSON.stringify({width,bar,orbit}));
        assert.ok(notes.y>=orbit.y+orbit.height && notes.x>=0 && notes.x+notes.width<=width);
      }
      await p.setViewportSize({width:390,height:844});
    }
    if (index === 0) {
      await click(buttons.last());
      await nav.getByRole('button',{name:'About this stop · '+itinerary.at(-1).title,exact:true}).waitFor();
      assert.equal(await strip.count(), 0);
    }
    assert.deepEqual(errors,[]);
  }
  console.log(links.length,'chapter links restored and copied',mobile?'touch':'mouse');
} finally {
  await browser.close();
}

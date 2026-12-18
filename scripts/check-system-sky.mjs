// Inspect the rendered orbital guide and move real catalogue stars through
// subpixel positions. Exercise both bloom and direct-to-canvas output.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? {width:390,height:844} : {width:1120,height:730},
      reducedMotion: touch ? 'reduce' : 'no-preference',
      hasTouch:touch, isMobile:touch, deviceScaleFactor:1,
    });
    page.setDefaultTimeout(8500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
      if (m.type() === 'error' && /shader|THREE/i.test(m.text())) errors.push(m.text());
    });
    await page.route('**/*', r => new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort());
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({detail:scene}) => {
        if (!scene.isScene) return;
        scene.onBeforeRender = (_, model, eye) => {
          if (!eye.isPerspectiveCamera) return;
          const track = model.getObjectByName('orbit-jupiter');
          const stars = model.getObjectsByProperty('isPoints',true)
            .find(o => o.material.uniforms?.uSystem?.value);
          if (!track || !stars) return;
          const pos = eye.position.clone();
          const screen = v => {
            v.project(eye);
            return [(v.x + 1)*innerWidth/2, (1-v.y)*innerHeight/2];
          };
          window.chart = {model, eye, stars, track, screen,
            jupiter:screen(model.getObjectByName('planet-axis-jupiter').getWorldPosition(pos))};
          if (window.shift) eye.setViewOffset(innerWidth, innerHeight, ...window.shift, innerWidth, innerHeight);
        };
      });
    });
    await page.goto(base.href);
    await page.waitForFunction(()=>window.chart);
    const measure = async mode => {
      await page.waitForTimeout(1100);
      const [x,y] = await page.evaluate(()=>chart.jupiter);
      const input = await page.context().newCDPSession(page);
      if (touch) await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
      else await page.mouse.move(x,y);
      await page.waitForFunction(()=>chart.track.material.uniforms.emphasis.value > .9);
      const gold = await page.evaluate(async () => {
        const canvas = document.createElement('canvas');
        canvas.width = innerWidth;
        canvas.height = innerHeight;
        const ctx = canvas.getContext('2d');
        await new Promise(requestAnimationFrame);
        ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'),0,0);
        const data = ctx.getImageData(0,0,innerWidth,innerHeight).data;
        const {track,eye,screen} = chart;
        const attr = track.geometry.attributes.position;
        let found = 0;
        for(let i=0; i<attr.count; i+=2) {
          const [a,b] = screen(track.localToWorld(eye.position.clone().fromBufferAttribute(attr,i)));
          const k = 4 * (Math.floor(a) + Math.floor(b)*innerWidth);
          if (data[k]>110 && data[k]-data[k+2]>35) found++;
        }
        return 2*found/attr.count;
      });
      if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+mode+touch+'.jpg',quality:96});
      if (touch) await input.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
      await page.waitForFunction(()=>chart.track.material.uniforms.emphasis.value === 0);
      console.log(mode,touch,'highlighted fraction',gold);
      assert.ok(gold>.65);
      const result = await page.evaluate(async () => {
        const {model,eye,stars,screen} = chart;
        const hidden=[];
        model.traverseVisible(o=>{
          if (o !== stars && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) hidden.push(o);
        });
        hidden.forEach(o=>o.visible=false);
        const canvas=document.createElement('canvas');
        canvas.width=innerWidth;
        canvas.height=innerHeight;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        const {position,brightness}=stars.geometry.attributes;
        // Star shader uses only the rotation of both transforms.
        const translation = eye.position.clone().sub(stars.getWorldPosition(eye.position.clone()));
        const samples=[];
        for(let i=0;i<position.count;i++){
          const p=stars.localToWorld(eye.position.clone().fromBufferAttribute(position,i)).add(translation);
          if(p.clone().applyMatrix4(eye.matrixWorldInverse).z>=0)continue;
          const [x,y]=screen(p);
          if(x>6 && x<innerWidth-6 && y>6 && y<innerHeight-6)
            samples.push({x,y,b:brightness.getX(i),values:[]});
        }
        const dim=samples.filter(a=>a.b<.24 && samples.every(b=>a===b||Math.hypot(a.x-b.x,a.y-b.y)>9));
        for (let i=0;i<17;i++){
          const offset=i/16;
          window.shift=[offset,offset];
          await new Promise(requestAnimationFrame);
          ctx.drawImage(document.querySelector('[data-solar-canvas] canvas'),0,0);
          const data=ctx.getImageData(0,0,innerWidth,innerHeight).data;
          for(const a of dim){
            let sum=0;
            for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++){
              const k=4*(Math.floor(a.x-offset)+u+(Math.floor(a.y-offset)+v)*innerWidth);
              sum+=data[k+1];
            }
            a.values.push(sum);
          }
        }
        hidden.forEach(o=>o.visible=true);
        window.shift=null;
        eye.clearViewOffset();
        const ratios=dim.map(a=>Math.min(...a.values)/Math.max(1,...a.values)).sort((a,b)=>a-b);
        return {n:position.count,dim:dim.length, p10:ratios[Math.floor(dim.length*.1)],worst:ratios[0],
          pole:stars.localToWorld(eye.position.clone().set(0,1,0)).sub(stars.getWorldPosition(eye.position.clone())).normalize().toArray()};
      });
      console.log(mode,touch,result);
      assert.ok(result.n>8000 && result.dim>20 && result.worst>0 && result.p10>.8);
      return result.pole;
    };
    const first = await measure('Orrery');
    await page.mouse.move(30,30);
    await page.getByRole('button',{name:'Change view'}).click();
    await page.getByRole('radio',{name:'Explore',exact:true}).click();
    const next = await measure('Explore');
    assert.ok(first.every((v,i)=>Math.abs(v-next[i])<1e-6));
    // Follow the actual globe, not a label or a deep link, into a scene.
    const world = touch ? 'saturn' : 'jupiter';
    const [x,y] = await page.evaluate(id => {
      const {screen,model,eye} = chart;
      return screen(model.getObjectByName('planet-axis-'+id).getWorldPosition(eye.position.clone()));
    }, world);
    if (touch) await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
    await page.waitForURL(url => url.pathname === '/planets/'+world);
    const press = name => {
      const button = page.getByRole('button',{name,exact:true});
      return touch ? button.tap() : button.click();
    };
    await press(touch ? 'Explore scenes at Saturn' : 'Explore scenes at Jupiter');
    await press(touch ? 'Kraken Mare' : 'Compare tides');
    await page.waitForURL(url => url.searchParams.get('scene') === (touch ? 'kraken' : 'tide-lineup'));
    await page.locator('.pilot').waitFor({state:'attached'});
    await page.waitForTimeout(1250);
    if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+world+'.jpg',quality:96});
    await page.goBack();
    await page.waitForURL(url => url.pathname === '/planets/'+world && !url.searchParams.has('scene'));
    console.log(world,'globe, local scene and Back passed');
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {
  await browser.close();
}

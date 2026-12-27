// Measure a real catalogue field through the surface lens at fractional
// pixel camera offsets. A saved pose keeps the sky fixed between draws.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const base = new URL(process.env.BASE_URL || 'http://localhost:4396');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const phone of [true,false]) {
    const page = await browser.newPage({
      baseURL:base.origin, viewport:phone ? {width:390,height:844} : {width:1080,height:700},
      hasTouch:phone, isMobile:phone, deviceScaleFactor:1,
    });
    await page.route('**/*', r=>new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort());
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    page.on('console', m=>{if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text().slice(0,300));});
    await page.addInitScript(()=>{
      window.__THREE_DEVTOOLS__=new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({detail:scene})=>{
        if (!scene.isScene) return;
        scene.onBeforeRender = (_,model,eye)=>{
          if (!eye.isPerspectiveCamera || eye.layers.mask!==1) return;
          const sky = model.getObjectByName('Flight sky');
          const stars = sky?.children.find(s=>s.isPoints);
          if (!stars || !eye.userData.moonLens) return;
          window.chart = {sky,stars,eye};
          if (window.shift) eye.setViewOffset(innerWidth,innerHeight,shift,shift,innerWidth,innerHeight);
        };
      });
    });
    await page.goto('/planets/jupiter/moons/europa?scene=orbit&viewpoint=1,0.3,0.2,1,1,1,0.6,0,0,0.8,0.016,0.002,1');
    await page.waitForFunction(()=>window.chart);
    await page.waitForTimeout(1200);
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+(phone?'phone':'wide')+'.png'});
    const result = await page.evaluate(async()=>{
      const {sky,stars,eye}=chart;
      const w=innerWidth,h=innerHeight;
      const {x:strength,y:scale}=eye.userData.moonLens;
      const cap=Math.min(.52,Math.max(.36,.66-.3*w/h));
      // Invert the current lens to find the final pixels for each star.
      const project=(a,b)=>{
        let lo=0, hi=1/scale;
        for(let i=0;i<16;i++){
          const t=(lo+hi)/2;
          const r2=strength*t*t*((a*w/h)**2+b*b);
          const k=r2/(1+(r2/cap)**6)**(1/6);
          if(t*scale<1-k) lo=t;
          else hi=t;
        }
        return [(1+lo*a)*w/2,(1-lo*b)*h/2];
      };
      const canvas=document.createElement('canvas');
      canvas.width=w;
      canvas.height=h;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const source=document.querySelector('[data-solar-canvas] canvas');
      const {position,brightness}=stars.geometry.attributes;
      const samples=[];
      const origin=stars.getWorldPosition(eye.position.clone());
      for(let i=0;i<position.count;i++){
        const p=stars.localToWorld(eye.position.clone().fromBufferAttribute(position,i)).sub(origin).add(eye.position);
        if(p.applyMatrix4(eye.matrixWorldInverse).z>=0) continue;
        p.applyMatrix4(eye.projectionMatrix);
        const [x,y]=project(p.x,p.y);
        if(x>0 && x<w && y>0 && y<h) samples.push({a:p.x,b:p.y,x,y,brightness:brightness.getX(i),values:[]});
      }
      // Clear patch above Jupiter. Suppress the diffuse layer to avoid
      // counting its background as a surviving star.
      sky.children.find(s=>s.isMesh).visible=false;
      const faint=samples.filter(s=>s.brightness<.24 && s.x>12 && s.x<w-12 && s.y>h*.1 && s.y<h*.37 &&
        samples.every(q=>q===s||Math.hypot(q.x-s.x,q.y-s.y)>11));
      for(let i=0;i<=16;i++){
        const offset=window.shift=i/16;
        await new Promise(requestAnimationFrame);
        ctx.drawImage(source,0,0);
        const data=ctx.getImageData(0,0,w,h).data;
        for (const s of faint){
          const [x,y]=project(s.a-2*offset/w,s.b+2*offset/h);
          let sum=0;
          for(let u=-5;u<=5;u++)for(let v=-5;v<=5;v++){
            sum+=data[4*(Math.floor(x)+u+(Math.floor(y)+v)*w)+1];
          }
          s.values.push(sum);
        }
      }
      const ratios=faint.map(s=>Math.min(...s.values)/Math.max(1,...s.values)).sort((a,b)=>a-b);
      return {count:ratios.length, worst:ratios[0], p10:ratios[Math.floor(ratios.length*.1)], median:ratios[Math.floor(ratios.length*.5)]};
    });
    console.log(phone?'phone':'wide',result);
    assert.ok(result.count>30 && result.worst>.75 && result.p10>.85, 'Unstable faint stars');
    await page.evaluate(()=>{
      window.shift=0;
      chart.eye.clearViewOffset();
      chart.sky.children.find(s=>s.isMesh).visible=true;
    });
    const first=await page.evaluate(()=>chart.eye.fov);
    await page.keyboard.press('3');
    await page.waitForFunction(fov=>chart.eye.fov<fov*.8,first,{timeout:4500});
    await page.waitForTimeout(700);
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+(phone?'phone':'wide')+'-tele.png'});
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {
  await browser.close();
}

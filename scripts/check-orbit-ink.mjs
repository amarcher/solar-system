import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL(process.argv[2] ?? 'http://localhost:4318');
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile ? {width:390,height:844} : {width:1060,height:702},
      deviceScaleFactor: mobile ? 3 : 1, isMobile:mobile, hasTouch:mobile,
    });
    const errors = [];
    p.on('pageerror', e=>errors.push(e.message));
    p.on('console', m=>{ if(m.type()==='error' && /shader|THREE/i.test(m.text())) errors.push(m.text().slice(0,200)); });
    await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin ? r.continue() : r.abort());
    await p.addInitScript(()=>{
      window.time = 0;
      performance.now = ()=>time;
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener('observe',({detail:s})=>{
        if (s.isScene) s.onBeforeRender = (_,scene,eye)=>{
          if (eye.isPerspectiveCamera && scene.getObjectByName('io equal-time arc'))
            window.model = {scene,eye};
        };
      });
    });
    await p.goto(new URL('/?scene=resonance',base).href);
    await p.waitForFunction(()=>window.model);
    await p.waitForLoadState('networkidle');
    const stats = await p.evaluate(async record=>{
      window.frames = [];
      const src = document.querySelector('[data-solar-canvas] canvas');
      const canvas = document.createElement('canvas');
      const w=canvas.width=innerWidth, h=canvas.height=innerHeight;
      const ctx = canvas.getContext('2d',{willReadFrequently:true});
      const next = async ()=>{
        time += 1000/30;
        await new Promise(requestAnimationFrame);
      };
      for (let i=0;i<120;i++) await next();
      const rows = {};
      for (let i=0;i<120;i++) {
        await next();
        ctx.drawImage(src,0,0,w,h);
        if (record) window.frames.push(canvas.toDataURL('image/jpeg',.96).split(',')[1]);
        const pixels = ctx.getImageData(0,0,w,h).data;
        const {scene,eye} = model;
        const screen = v=>{
          v.project(eye);
          return [(1+v.x)*w/2,(1-v.y)*h/2];
        };
        for(const id of ['io','europa','ganymede']) {
          const sweep = scene.getObjectByName(id+' equal-time arc');
          const path = scene.getObjectByName(id+' guide path');
          const { disks:moons, jupiter } = sweep.material.uniforms;
          const disks = [...moons.value,jupiter.value].map(d=>{
            const v = eye.position.clone().set(d.x,d.y,d.z);
            const radius = h*.5*eye.projectionMatrix.elements[5]*d.w / -v.clone().applyMatrix4(eye.matrixWorldInverse).z;
            return [...screen(v),(d===jupiter.value ? 1.07 : 1.3)*radius+1];
          });
          if (id==='io') {
            for (const type of ['radius','bar']) {
              const link=scene.getObjectByName('io-europa '+type);
              if (!link?.visible || link.material.uniforms.strength.value < .5) continue;
              const row = rows[type] ??= {n:0,dim:0,sum:0};
              // Interior of the link, clear of Jupiter and the moon masks.
              for(let j=0;j<100;j++){
                const v=link.position.clone().set(0,j/100-.5,0);
                const [x,y]=screen(v.applyMatrix4(link.matrixWorld));
                if (disks.some(([a,b,r])=>Math.hypot(a-x,b-y)<r)) continue;
                const k=4*(Math.floor(x)+w*Math.floor(y));
                row.n++;
                row.sum+=pixels[k];
                if (pixels[k]<85 || pixels[k]-pixels[k+2]<12) row.dim++;
              }
            }
          }
          for (const obj of [path,sweep]) {
            const attr = obj.geometry.attributes.position;
            const key = id + (obj===path ? ' path' : ' sweep');
            const row = rows[key] ??= {n:0,dim:0,sum:0};
            const stride = obj.geometry.attributes.side ? 2 : 1;
            const count = obj===sweep ? attr.count/2 : attr.count/stride;
            for(let j=obj===sweep ? 6 : 0;j<count;j++) {
              const v=eye.position.clone().fromBufferAttribute(attr,j*stride);
              const [x,y]=screen(v.applyMatrix4(obj.matrixWorld));
              if(x<1 || x>w-1 || y<1 || y>h-1 || disks.some(([a,b,r])=>Math.hypot(a-x,b-y)<r))continue;
              const k=4*(Math.floor(x)+w*Math.floor(y));
              const value=Math.max(pixels[k],pixels[k+1],pixels[k+2]);
              row.n++;
              row.sum+=value;
              if(value < (obj===path ? 90 : 125))row.dim++;
            }
          }
        }
      }
      return Object.entries(rows).map(([key,{n,dim,sum}])=>({key,n,dim:dim/n,mean:sum/n}));
    }, !!process.env.FRAMES && !mobile);
    if (process.env.FRAMES && !mobile) {
      await mkdir(process.env.FRAMES,{recursive:true});
      const frames=await p.evaluate(()=>window.frames);
      await Promise.all(frames.map((frame,i)=>writeFile(process.env.FRAMES+'/'+i+'.jpg',Buffer.from(frame,'base64'))));
    }
    console.log(mobile?'phone':'desktop');
    console.table(stats);
    if (process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+mobile+'.jpg',quality:96});
    assert.deepEqual(errors,[]);
    assert.equal(stats.length,8);
    for (const row of stats) {
      assert.ok(row.n>10 && row.dim < .015, row.key+' is breaking up');
      if (row.key.endsWith(' sweep')) {
        const path=stats.find(r=>r.key===row.key.replace('sweep','path'));
        assert.ok(row.mean>path.mean+25, 'lost contrast on '+row.key);
      }
    }
    await p.close();
  }
} finally {
  await browser.close();
}

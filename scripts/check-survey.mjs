import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import {mkdir} from 'node:fs/promises';

const base=new URL(process.env.BASE_URL || 'http://localhost:4318');
const frames=process.env.FRAMES;
if(frames) await mkdir(frames,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  const p=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(5000);
  await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
  await p.addInitScript(()=>{
    const real=requestAnimationFrame.bind(window);
    window.sim=0;
    performance.now=()=>window.sim;
    window.requestAnimationFrame=fn=>real(()=>fn(window.sim));
    window.step=async ()=>{
      window.sim+=1000/24;
      await new Promise(done=>real(()=>real(done)));
    };
  });
  await p.goto(new URL('/?observation=survey',base).href);
  await p.locator('.dragonfly-map__coast canvas').waitFor();
  const samples=[];
  for(let i=0;i<780;i++) {
    samples.push(await p.evaluate(async()=>{
      await step();
      const el=document.querySelector('.dragonfly-map__coast img');
      const box=el.getBoundingClientRect(), parent=el.parentElement.getBoundingClientRect();
      const x=(parent.x+parent.width/2-box.x)/box.width*el.naturalWidth;
      const y=(parent.y+parent.height/2-box.y)/box.height*el.naturalHeight;
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=5;
      const g=canvas.getContext('2d');
      g.drawImage(el,Math.floor(x)-2,Math.floor(y)-2,5,5,0,0,5,5);
      const d=g.getImageData(0,0,5,5).data;
      let score=0;
      for(let k=0;k<d.length;k+=4)score+=1.12*d[k]-d[k+2];
      return {x,y,score:score/25};
    }));
    if(frames) await p.screenshot({path:frames+'/'+i+'.jpg',quality:95});
  }
  const maxStep=Math.max(...samples.slice(1).map(({x,y},i)=>Math.hypot(x-samples[i].x,y-samples[i].y)));
  const peak=Math.max(...samples.map(s=>s.score));
  console.log('path',samples[0],samples.at(-1),'max step',maxStep,'max radar score',peak);
  assert.ok(maxStep<1.8 && peak<35);
  assert.ok(Math.abs(samples[0].y-2015)<.1 && Math.abs(samples.at(-1).y-1455)<.1);
  await p.getByRole('button',{name:'Follow Kraken Mare coastline'}).waitFor();
  assert.deepEqual(errors,[]);
  await p.close();
} finally {await browser.close();}

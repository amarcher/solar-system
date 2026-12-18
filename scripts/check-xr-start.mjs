// Simulate the tracking gap on a cold headset launch. Exercise the actual
// XR render loop and compare the Sun in room coordinates with the final head.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base=new URL(process.env.BASE_URL || 'http://localhost:4318');
const runtime=await readFile(new URL('../node_modules/iwer/build/iwer.min.js',import.meta.url),'utf8');
const browser=await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal']:[]});
function install(){
  const device=window.device=new IWER.XRDevice(IWER.metaQuest3,{stereoEnabled:true});
  device.installRuntime({forceInstall:true,polyfillLayers:false});
  const getPose=XRFrame.prototype.getViewerPose;
  window.estimated=true;
  XRFrame.prototype.getViewerPose=function(space){
    const pose=getPose.call(this,space);
    if (pose && window.estimated) Object.defineProperty(pose,'emulatedPosition',{value:true});
    return pose;
  };
  window.samples=[];
  window.__THREE_DEVTOOLS__=new EventTarget();
  window.__THREE_DEVTOOLS__.addEventListener('observe',({detail:scene})=>{
    if(!scene.isScene)return;
    scene.onBeforeRender=(renderer,s,eye)=>{
      if (!renderer.xr.isPresenting || eye.cameras?.length!==2) return;
      window.roomPoint=id=>eye.parent.worldToLocal(scene.getObjectByName('target-'+id).getWorldPosition(scene.position.clone()));
      const sun=scene.getObjectByName('target-sun');
      let visible=!!sun;
      for(let node=sun;node;node=node.parent)visible &&= node.visible;
      const center=sun && eye.parent.worldToLocal(sun.getWorldPosition(scene.position.clone()));
      samples.push({visible,estimated,center:center?.toArray(),head:eye.cameras[0].position.clone().lerp(eye.cameras[1].position,.5).toArray()});
    };
  });
}
try{
  for(const mode of ['In my room','In space · VR']){
    const p=await browser.newPage({viewport:{width:960,height:540}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(12000);
    await p.addInitScript({content:runtime+'\n;('+install.toString()+')()'});
    await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    await p.goto(new URL('/ar',base).href);
    await p.getByRole('button',{name:mode}).click();
    await p.waitForFunction(()=>samples.length>40);
    await p.evaluate(()=>{
      device.position.set(1.2,1.5,-.65);
      device.quaternion.set(0,Math.sin(Math.PI/4),0,Math.cos(Math.PI/4));
      window.estimated=false;
    });
    await p.waitForFunction(()=>samples.some(s=>s.visible && !s.estimated));
    const {first,count,tracked}=await p.evaluate(()=>({
      first:samples.find(s=>s.visible),count:samples.findIndex(s=>s.visible),
      tracked:samples.findIndex(s=>!s.estimated),
    }));
    console.log(mode,{first,count,tracked});
    assert.ok(count-tracked>=19,'placed from initial guessed head pose');
    const [x,y,z]=first.head;
    const error=Math.hypot(first.center[0]-(x-1.4),first.center[1]-(y-.45),first.center[2]-z);
    assert.ok(error<.015,'initial placement error '+error+' m');
    await p.evaluate(()=>{
      const c=device.controllers.right;
      c.position.set(1.0,1.35,-.86);
      const d=roomPoint('jupiter').sub(c.position).normalize();
      c.quaternion.set(d.y,-d.x,0,1-d.z).normalize();
    });
    await p.waitForTimeout(350);
    await p.evaluate(()=>device.controllers.right.updateButtonValue('trigger',1));
    await p.waitForTimeout(150);
    await p.evaluate(()=>device.controllers.right.updateButtonValue('trigger',0));
    await p.waitForTimeout(3400);
    const point=await p.evaluate(()=>roomPoint('jupiter').toArray());
    console.log(mode,'focused Jupiter',point);
    assert.ok(Math.hypot(point[0]-(x-1.6),point[1]-(y-.15),point[2]-z)<.015);
    assert.deepEqual(errors,[]);
    await p.close();
  }
}finally{await browser.close();}

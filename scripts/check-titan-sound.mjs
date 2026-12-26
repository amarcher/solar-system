import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

// Meter the actual stereo mix in a muted test browser. No capture devices.
const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:4324');
assert.ok(['localhost','127.0.0.1','spaceexplorer.tech'].includes(origin.hostname));
const browser = await chromium.launch({channel:'chrome',args:['--mute-audio']});
try {
  const touch=!!process.env.TOUCH;
  const p = await browser.newPage({baseURL:origin.href,reducedMotion:process.env.STILL?"reduce":"no-preference",hasTouch:touch,isMobile:touch,
    viewport:touch?{width:390,height:844}:{width:960,height:600}});
  const errors=[];
  p.on('console',m=>{if(/Shader Error|GL_INVALID|Maximum update/.test(m.text()))errors.push(m.text().slice(-600));});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
  await p.addInitScript(() => {
    window.panners=[];
    const panner = AudioContext.prototype.createPanner;
    AudioContext.prototype.createPanner=function(){
      const pan=panner.call(this);panners.push(pan);return pan;
    };
    window.__THREE_DEVTOOLS__=new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe',({detail})=>{
      if(!detail.isScene)return;
      detail.onAfterRender=(_r,_s,eye)=>{
        const mesh=detail.getObjectByName('Dragonfly LV');
        if(mesh?.visible){
          window.vehicle=mesh;
          if(window.trace){
            const guide=mesh.parent.getObjectByName('Dragonfly flight path');
            if(guide){
              const u=guide.material.uniforms;
              window.pathEye=eye;
              // Check the near leg even when Dragonfly is at the far end.
              if (u.elapsed.value >= 8 && u.elapsed.value <= 20) {
                const {position,station}=guide.geometry.attributes;
                const point=mesh.position.clone();
                let edge=0;
                for(let i=0;i<station.count;i+=2){
                  if(station.getY(i)<0)continue;
                  point.fromBufferAttribute(position,i).applyMatrix4(guide.matrixWorld).project(eye);
                  edge=Math.max(edge,Math.abs(point.x),Math.abs(point.y),Math.abs(point.z));
                }
                window.pathEdge=Math.max(window.pathEdge||0,edge);
              }
              window.pathSamples=(window.pathSamples||0)+1;
              if(u.elapsed.value!==mesh.material.uniforms.scoutTime.value || !u.skid.value.equals(mesh.position))
                window.pathMismatch=true;
            }
            const mid=mesh.position.clone().set(0,.8,0).applyMatrix4(mesh.matrixWorld).project(eye);
            trace.push([mesh.material.uniforms.scoutTime.value,...mesh.position.toArray(),...eye.position.toArray(),mid.x,mid.y,mid.z]);
          }
        }
      };
    });
    const connect = GainNode.prototype.connect;
    GainNode.prototype.connect = function(target,...rest) {
      if (target === this.context.destination) {
        const splitter = this.context.createChannelSplitter(2);
        connect.call(this,splitter);
        const channels = [0,1].map(i=>{
          const analyser = this.context.createAnalyser();
          analyser.fftSize = 8192;
          splitter.connect(analyser,i);
          return analyser;
        });
        window.meter = {ctx:this.context,channels, gain:this.gain};
      }
      return connect.call(this,target,...rest);
    };
  });
  const press = name=>p.getByRole('button',{name,exact:true})[touch?'tap':'click']({timeout:5000});
  const sample = async () => {
    await p.waitForTimeout(850);
    return p.evaluate(()=>({
      volume:meter.gain.value,
      rms:meter.channels.map(c=>{
        const f = new Float32Array(c.fftSize);
        c.getFloatTimeDomainData(f);
        return Math.sqrt(f.reduce((sum,x)=>sum+x*x,0)/f.length);
      }),
    }));
  };
  if(process.env.ROTORS||process.env.SCOUT){

    p.setDefaultTimeout(8000);
    await p.goto('/?scene=titan&part=rotors&viewpoint=1,0.28,0,1,3,6,12,9,18,0,0,0.62,0.34,1');
    await p.waitForFunction(()=>window.vehicle?.visible);
    await p.waitForTimeout(1800);
    const menu=async()=>{if(touch)await p.touchscreen.tap(56,118);else await p.mouse.click(90,125)};
    await menu();await p.waitForTimeout(350);
    const shot=async name=>{if(process.env.SHOTS)await p.screenshot({path:'/tmp/blades-'+touch+'-'+name+'.jpg',quality:96})};
    const frame=()=>p.evaluate(()=>vehicle.geometry.attributes.position.version);
    await shot('park');

    if(process.env.SCOUT){
      await press('Spin the rotors');
      const compare = async (label, strong) => {
        await p.waitForFunction(strong => {
          const wash=vehicle.parent.getObjectByName('Rotor wash');
          const level=wash.material.uniforms.strength.value;
          return wash.visible && (strong ? level>.97 : level<.28);
        },strong);
        await shot(label);
        // Alternate the wash draw on and off over the same ground. Compare
        // the green channel below the craft in the actual rendered frame.
        const pixels=await p.evaluate(()=>new Promise(resolve=>{
          const mesh=vehicle.parent.getObjectByName('Rotor wash');
          let scene=mesh;
          while(!scene.isScene)scene=scene.parent;
          const after=scene.onAfterRender;
          let prior, sum=0, pairs=0;
          scene.onAfterRender=function(renderer,...rest){
            after.call(this,renderer,...rest);
            const gl=renderer.getContext();
            const w=Math.floor(gl.drawingBufferWidth*.7),h=Math.floor(gl.drawingBufferHeight*.21);
            const data=new Uint8Array(w*h*4);
            gl.readPixels(Math.floor(gl.drawingBufferWidth*.15),Math.floor(gl.drawingBufferHeight*.16),w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
            if(prior){
              for(let i=1;i<data.length;i+=4)sum+=Math.abs(data[i]-prior[i]);
              pairs++;
            }
            prior=data;
            mesh.material.colorWrite=!mesh.material.colorWrite;
            if(pairs===11){
              mesh.material.colorWrite=true;
              scene.onAfterRender=after;
              resolve(sum/(pairs*w*h));
            }
          };
        }));
        console.log(label,'ground change',pixels);
        return pixels;
      };
      const high=await compare('strong',true);
      if(!await p.getByRole('button',{name:'Less rotor wash'}).isVisible())await menu();
      await press('Less rotor wash');
      const gentle=await compare('gentle',false);
      assert.ok(high>.25 && high>gentle*2,JSON.stringify({high,gentle}));
      if(!await p.getByRole('button',{name:'More rotor wash'}).isVisible())await menu();
      await press('More rotor wash');
      await press('Stop the rotors');
      await p.waitForFunction(()=>vehicle.parent.getObjectByName('Rotor wash').material.uniforms.strength.value===0);
      // Compare the rendered bed after airborne dust has settled. Keep UI
      // and the animated sky outside the WebGL readback.
      const bed=async original=>{
        await p.waitForFunction(before=>vehicle.material.uniforms.originalBed.value===before,original);
        return p.evaluate(()=>new Promise(resolve=>{
          let scene=vehicle;
          while(!scene.isScene)scene=scene.parent;
          const after=scene.onAfterRender;
          scene.onAfterRender=function(renderer,...args){
            after.call(this,renderer,...args);
            scene.onAfterRender=after;
            const gl=renderer.getContext(), w=gl.drawingBufferWidth,h=Math.floor(gl.drawingBufferHeight*.48);
            const data=new Uint8Array(w*h*4);
            gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
            const u=vehicle.material.uniforms;
            if(!window.markedSand)window.markedSand=data;
            let brighter=0,darker=0;
            for(let i=0;i<data.length;i+=4){
              const delta=window.markedSand[i]-data[i];
              if(delta>5)brighter++;
              if(delta< -5)darker++;
            }
            resolve({brighter,darker,rise:u.rise.value,level:u.washLevel.value});
          };
        }));
      };
      const settled=await bed(false);
      assert.equal(settled.rise,0);
      assert.ok(settled.level>.3);
      const compareBed=async name=>{
        if(!await p.getByRole('button',{name,exact:true}).isVisible())await menu();
        await press(name);
      };
      await compareBed('Show original sand');
      const original=await bed(true);
      await compareBed('Show sand marks');
      const restored=await bed(false);
      console.log('Sediment',settled,original,restored);
      assert.ok(original.brighter>100 && original.darker>100);
      assert.deepEqual(restored,settled);
      if(!await p.getByRole('button',{name:'Fly Dragonfly'}).isVisible())await menu();
      await p.evaluate(()=>window.trace=[]);
      await press('Fly Dragonfly');
      const at=sec=>p.waitForFunction(t=>vehicle.material.uniforms.scoutTime.value>=t,sec,{timeout:15000});
      await at(1.4);
      const path=()=>p.evaluate(()=>!!vehicle.parent.getObjectByName('Dragonfly flight path'));
      assert.equal(await path(),false);
      if(process.env.SCOUT_PATH){
        if(!await p.getByRole('button',{name:'Show flight path'}).isVisible())await menu();
        await press('Show flight path');
        await p.waitForFunction(()=>vehicle.parent.getObjectByName('Dragonfly flight path'));
      }
      await shot('lift');
      // In the stationary view Dragonfly crosses in front of the distant
      // arc during ascent. Pick before that occlusion.
      await at(process.env.STILL && process.env.SCOUT_PATH ? 2.8 : 4.3);
      await shot('above');
      const motion=async name=>{
        if(!process.env.SCOUT_PATH)return p.keyboard.press('Space');
        if(!await p.getByRole('button',{name,exact:true}).isVisible())await menu();
        await press(name);
      };
      await motion('Pause');
      await p.waitForTimeout(250);
      const still=()=>p.evaluate(()=>[...trace.at(-1).slice(0,4),
        vehicle.parent.getObjectByName('Rotor wash').material.uniforms.seconds.value,
        vehicle.getObjectByName('Rotor exposure').material.uniforms.angle.value]);
      const held=await still();
      await p.waitForTimeout(640);
      assert.deepEqual(await still(),held);
      if(process.env.SCOUT_PATH){
        const project=async t=>p.evaluate(t=>{
          const path=vehicle.parent.getObjectByName('Dragonfly flight path');
          const {position,station}=path.geometry.attributes;
          const i=station.array.findIndex((v,i)=>i%3===1 && v===t);
          const a=vehicle.position.clone().fromBufferAttribute(position,(i-1)/3).applyMatrix4(path.matrixWorld).project(pathEye);
          return [(1+a.x)*innerWidth/2,(1-a.y)*innerHeight/2];
        },t);
        if (!process.env.STILL) {
          // Return through the overlapping vertical legs, then tap a visible point beyond the rotors.
          const times = [10,11,12,13,14,13,12,11,10,9,8,7,6,5,4];
          const points = await Promise.all(times.map(project));
          const eye = await p.evaluate(()=>pathEye.position.toArray());
          const client = await p.context().newCDPSession(p);
          const finger = (type,point) => client.send('Input.dispatchTouchEvent', {
            type, touchPoints: point ? [{x:point[0], y:point[1]}] : [],
          });
          if (touch) await finger('touchStart', points[0]);
          else {
            await p.mouse.move(...points[0]);
            await p.mouse.down();
          }
          for (let i=1; i<points.length; i++) {
            if (touch) await finger('touchMove', points[i]);
            else await p.mouse.move(...points[i]);
            await p.waitForTimeout(140);
            const actual = await still();
            console.log('Drag', times[i], actual[0]);
            assert.ok(Math.abs(actual[0]-times[i])<.18);
            const position = await p.evaluate(()=>pathEye.position.toArray());
            assert.ok(position.every((v,j)=>Math.abs(v-eye[j])<.001));
          }
          if (touch) await finger('touchEnd');
          else await p.mouse.up();
          await client.detach();
          const released=await still();
          await p.waitForTimeout(700);
          assert.deepEqual(await still(),released);
        }
        const point=await project(10);
        if(touch)await p.touchscreen.tap(...point);
        else await p.mouse.click(...point);
        await p.waitForTimeout(350);
        const picked=await still();
        console.log('Selected flight time',point,picked);
        assert.ok(Math.abs(picked[0]-10)<.15);
        await shot('picked');
        await p.waitForTimeout(300);
        assert.deepEqual(await still(),picked);
      }
      const angle=()=>p.evaluate(()=>vehicle.getObjectByName('Rotor exposure').material.uniforms.angle.value);
      const stopped=await angle();
      await motion('Resume');
      await p.waitForFunction(a=>vehicle.getObjectByName('Rotor exposure').material.uniforms.angle.value!==a,stopped);
      for(const t of [7,10,14,17,21,24,26,27]){
        await at(t);
        await shot('t'+t);
        if(touch && !process.env.STILL && (t===10||t===17)){
          await menu();
          await press(t===10?'Watch from the dunes':'Follow Dragonfly');
        }
      }
      await p.waitForFunction(()=>!vehicle.getObjectByName('Rotor exposure'));
      await p.waitForFunction(()=>vehicle?.parent && vehicle.material.uniforms.scoutTime.value===0);
      assert.equal(await path(),false);
      if(process.env.SCOUT_PATH){
        // Touch also switches to a deliberately stationary, ground-level observer.
        if(!touch && !process.env.STILL){
          const edge=await p.evaluate(()=>window.pathEdge);
          assert.ok(edge>0 && edge<1, 'flight path left the viewport: '+edge);
        }
        const samples=await p.evaluate(()=>[window.pathSamples,!!window.pathMismatch]);
        console.log('Flight path frames, mismatch',samples);
        assert.ok(samples[0]>100 && !samples[1]);
      }
      await shot('land');
      const data=await p.evaluate(()=>trace);
      console.log('Launch, far end, landing',data[0],data.find(row=>row[0]>=14),data.at(-1),'frames',data.length);
      assert.deepEqual(data[0].slice(1,4),data.at(-1).slice(1,4));
      if(touch && !process.env.STILL){
        const far=data.find(r=>r[0]>14);
        assert.ok(Math.hypot(far[1]-far[4],far[3]-far[6])>20);
      }
      if(process.env.STILL){
        const fixed=data.find(r=>r[0]>1);
        assert.ok(data.filter(r=>r[0]>1).every(r=>r.slice(4,7).every((value,i)=>Math.abs(value-fixed[i+4])<.001)));
      }
      assert.ok(data.every(row=>Math.abs(row[7])<1 && Math.abs(row[8])<1 && row[9]<1));
      assert.ok(Math.max(...data.map(r=>Math.hypot(r[1]-data[0][1],r[3]-data[0][3])))>17.95);
      assert.deepEqual(errors,[]);
    }else{
    await press('Spin the rotors');
    await p.waitForTimeout(1300);
    await shot('spin');
    assert.equal(await p.evaluate(()=>!!window.meter),false);
    assert.ok(await frame()>3);
    await press('More');
    await press('Enable illustrated Titan sounds');
    const moving=await sample();
    assert.equal(await p.evaluate(()=>panners.length),4);
    assert.ok(moving.rms.every(v=>v>.0002 && v<.15));
    await press('Close');
    await p.keyboard.press('Space');
    const paused=await sample();
    assert.ok(paused.rms.every(v=>v<.00001));
    const frozen=await frame();
    await p.waitForTimeout(400);
    assert.equal(await frame(),frozen);
    await p.keyboard.press('Space');
    await p.waitForTimeout(500);
    assert.ok(await frame()>frozen);
    await menu();
    await press('Stop the rotors');
    await p.waitForTimeout(1400);
    const stopped=await frame();
    const wind=await sample();
    assert.equal(await frame(),stopped);
    console.log({moving,wind,paused});
    assert.ok(Math.hypot(...moving.rms)>Math.hypot(...wind.rms)*1.3);

    await press('Back');
    await p.waitForTimeout(800);
    assert.equal(await p.getByRole('button',{name:'Spin the rotors'}).count(),0);
    assert.deepEqual(errors,[]);
    }
  }else{
  const world=process.env.SOUND_WORLD ?? 'Titan';
  const titan=world==='Titan';
  const shore=titan && process.env.SHORE;
  await p.goto(shore?'/?scene=kraken&coast=2&viewpoint=1,0,-0.14,1,-26,246,3.4,3,0,0,0':titan?'/?scene=kraken':'/planets/'+world.toLowerCase()+'?scene=orbit&clouds=1');
  await p.waitForSelector('.pilot',{state:'attached'});
  await p.waitForTimeout(3000);
  if(touch)await p.touchscreen.tap(60,95);else await p.mouse.click(400,280);
  await press('More');
  assert.equal(await p.evaluate(()=>!!window.meter),false);
  await press('Enable illustrated '+world+' sounds');
  const soft = await sample();
  assert.ok(soft.rms.every(v=>v>.0001 && v<.15),JSON.stringify(soft));
  await press('Raise '+world+' sounds');
  const high = await sample();
  assert.ok(high.volume>1.8*soft.volume && high.rms.every(v=>v>.0002 && v<.25));
  await press('Close');
  if(shore){
    const readBank=()=>p.evaluate(()=>panners.map(p=>[p.positionX.value,p.positionY.value,p.positionZ.value]));
    const start=await readBank();
    assert.equal(start.length,3);
    assert.ok(Math.abs(start[0][1]+3.4)<1);
    if(touch){
      const cd=await p.context().newCDPSession(p);
      const finger=(type,t)=>cd.send('Input.dispatchTouchEvent',{
        type,touchPoints:type==='touchEnd'?[]:[{x:300-175*t,y:300-60*t}],
      });
      await finger('touchStart',0);
      for(let i=1;i<=16;i++)await finger('touchMove',i/16);
      await finger('touchEnd');
    } else {
      await p.mouse.move(300,260);
      await p.mouse.down();
      await p.mouse.move(90,170,{steps:16});
      await p.mouse.up();
    }
    await p.waitForTimeout(700);
    const turned=await readBank();
    console.log('Shore before and after pan',start[0],turned[0]);
    for(const [i,point] of start.entries()){
      assert.ok(Math.abs(Math.hypot(...point)-Math.hypot(...turned[i]))<.1);
      assert.ok(Math.hypot(...point.map((v,j)=>v-turned[i][j]))>.5);
    }
  }
  await p.keyboard.press('Space');
  const paused = await sample();
  assert.ok(paused.rms.every(v=>v<.00001),JSON.stringify(paused));
  await p.keyboard.press('Space');
  const resumed = await sample();
  assert.ok(resumed.rms.every(v=>v>.0002));
  if(touch)await p.touchscreen.tap(60,95);else await p.mouse.click(400,280);
  await press('More');
  await press('Mute '+world+' sounds');
  await p.waitForFunction(()=>meter.ctx.state==='closed');
  await press('Enable illustrated '+world+' sounds');
  await press('Pull back');
  await p.waitForFunction(()=>meter.ctx.state==='closed');
  console.log({world,soft, high, paused, resumed});
  }
} finally {
  await browser.close();
}

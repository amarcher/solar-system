import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

// Meter the actual stereo mix in a muted test browser. No capture devices.
const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:4324');
assert.ok(['localhost','127.0.0.1','spaceexplorer.tech'].includes(origin.hostname));
const browser = await chromium.launch({channel:'chrome',args:['--mute-audio']});
try {
  const touch=!!process.env.TOUCH;
  const p = await browser.newPage({baseURL:origin.href,hasTouch:touch,isMobile:touch,
    viewport:touch?{width:390,height:844}:{width:960,height:600}});
  const errors=[];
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
      detail.onAfterRender=()=>{
        const mesh=detail.getObjectByName('Dragonfly LV');
        if(mesh?.visible)window.vehicle=mesh;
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
  if(process.env.ROTORS){

    p.setDefaultTimeout(8000);
    await p.goto('/?scene=titan&part=rotors&viewpoint=1,0.28,0,1,3,6,12,9,18,0,0,0.62,0.34,1');
    await p.waitForFunction(()=>window.vehicle?.visible);
    await p.waitForTimeout(1800);
    const menu=async()=>{if(touch)await p.touchscreen.tap(56,118);else await p.mouse.click(90,125)};
    await menu();await p.waitForTimeout(350);
    const shot=async name=>{if(process.env.SHOTS)await p.screenshot({path:'/tmp/blades-'+touch+'-'+name+'.jpg',quality:96})};
    const frame=()=>p.evaluate(()=>vehicle.geometry.attributes.position.version);
    await shot('park');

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
  }else{
  const world=process.env.SOUND_WORLD ?? 'Titan';
  const titan=world==='Titan';
  await p.goto(titan?'/?scene=kraken':'/planets/'+world.toLowerCase()+'?scene=orbit&clouds=1');
  await p.waitForSelector('.pilot',{state:'attached'});
  await p.waitForTimeout(3000);
  await p.mouse.click(400,280);
  await press('More');
  assert.equal(await p.evaluate(()=>!!window.meter),false);
  await press('Enable illustrated '+world+' sounds');
  const soft = await sample();
  assert.ok(soft.rms.every(v=>v>.0001 && v<.15),JSON.stringify(soft));
  await press('Raise '+world+' sounds');
  const high = await sample();
  assert.ok(high.volume>1.8*soft.volume && high.rms.every(v=>v>.0002 && v<.25));
  await press('Close');
  await p.keyboard.press('Space');
  const paused = await sample();
  assert.ok(paused.rms.every(v=>v<.00001),JSON.stringify(paused));
  await p.keyboard.press('Space');
  const resumed = await sample();
  assert.ok(resumed.rms.every(v=>v>.0002));
  await p.mouse.click(400,280);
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

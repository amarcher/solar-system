import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

// Meter the actual stereo mix in a muted test browser. No capture devices.
const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:4324');
assert.ok(['localhost','127.0.0.1','spaceexplorer.tech'].includes(origin.hostname));
const browser = await chromium.launch({channel:'chrome',args:['--mute-audio']});
try {
  const p = await browser.newPage({baseURL:origin.href, viewport:{width:960,height:600}});
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
  await p.addInitScript(() => {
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
  const press = name=>p.getByRole('button',{name,exact:true}).click({timeout:5000});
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
} finally {
  await browser.close();
}

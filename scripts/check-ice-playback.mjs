import assert from 'node:assert/strict';

// Read both eye buffers before the compositor takes them. These are image
// checks only. readPixels stalls the pipeline and cannot measure headset FPS.
export async function checkIcePlayback(page, say, context, press) {
  const sample = frames => page.evaluate(frames => new Promise(resolve=>{
    const after=scene.onAfterRender;
    const stats=[0,1].map(()=>({contrast:0,changing:0,jumps:0,pixels:0,previous:null}));
    const tiles=scene.getObjectByName('surface-tiles-europa');
    let n=0;
    scene.onAfterRender=function(renderer,...args){
      after.call(this,renderer,...args);
      const gl=renderer.getContext();
      eye.cameras.forEach(({viewport:{x,y,z:w,w:h}},i)=>{
        const s=stats[i];
        const pixels=new Uint8Array(144*140*4);
        gl.readPixels(x+Math.floor(.74*w),y+Math.floor(.08*h),144,140,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        for(let row=0;row<140;row++)for(let col=0;col<136;col+=2){
          const k=4*(144*row+col)+1;
          s.contrast+=Math.abs(pixels[k]-pixels[k+16]);
          if(s.previous){
            const delta=Math.abs(pixels[k]-s.previous[k]);
            s.changing+=delta;
            if(delta>28)s.jumps++;
          }
          s.pixels++;
        }
        s.previous=pixels;
      });
      if(++n<frames)return;
      scene.onAfterRender=after;
      const materials=new Set(tiles.children.map(m=>m.material));
      const fields=new Set([...materials].map(m=>renderer.properties.get(m).uniforms?.iceField?.value));
      const session=xr.getSession();
      resolve({
        volume:fields.size===1 && [...fields][0]?.isData3DTexture,
        rate:session.frameRate,rates:Array.from(session.supportedFrameRates??[]),
        eyes:stats.map(s=>[s.contrast/s.pixels,s.changing/s.pixels,s.jumps/s.pixels]),
      });
    };
  }),frames);
  const still=await sample(15);
  console.log('Europa hover',still);
  assert.ok(still.volume);
  if(still.rates.includes(72))assert.equal(still.rate,72);
  await say('Start flying');
  await context('[VR · Europa] Flying');
  await page.waitForTimeout(700);
  const moving=await sample(58);
  console.log('Europa flight',moving);
  for(const [contrast,change,jumps] of moving.eyes){
    assert.ok(contrast>1 && change>.2 && jumps<.12);
  }
  await say('Hover');
  await context('[VR · Europa] Hovering');
  await page.waitForTimeout(1400);
  const held=await sample(15);
  console.log('Europa held',held);
  for(const [contrast,change] of held.eyes)assert.ok(contrast>1 && change<1);
  await press('Back to my room');
  await page.waitForFunction(()=>!scene.getObjectByName('surface-tiles-europa'));
  if(still.rates.includes(72) && Math.max(...still.rates)>72)
    await page.waitForFunction(()=>xr.getSession().frameRate===Math.max(...xr.getSession().supportedFrameRates));
}

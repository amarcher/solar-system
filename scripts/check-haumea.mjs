// Only the news response and speech transport are scripted. Keep this
// fixture inside the reader's rolling window as the real story ages out.
export async function checkHaumea(page, say, xr) {
  await page.route('**/api/astronomy-news*',route=>route.fulfill({json:[{
    title:'Hubble explores Haumea’s interior',
    published:new Date().toISOString().slice(0,10),
    link:'https://science.nasa.gov/missions/hubble/nasas-hubble-data-helps-crack-egg-shaped-dwarf-planets-interior/',
    excerpt:'Hubble tracked the two moons of Haumea.',
  }]}));
  const wait = text => page.waitForFunction(text => (window.updates ?? window.messages).some(t=>t.includes(text)),text,{timeout:8000});
  const shot=async name=>{
    if(!process.env.SHOTS)return;
    await page.waitForTimeout(750);
    await page.screenshot({path:'/tmp/haumea-'+(xr?'xr':'web')+'-'+name+'.png'});
  };
  try {
    await say('Any news about Haumea?');
    await wait('artist’s cutaway');
    await say('Show me inside Haumea');
    await wait('Full cutaway');
    await shot('full');
    await say('Show me the icy mantle');
    await wait('Enlarged Possible icy mantle');
    await shot('ice');
    await say('Find the core');
    await wait('Enlarged Possible rocky core');
    await shot('core');
    await say('Zoom out');
    if (xr) await page.waitForFunction(()=>!!panels()['Core']);
    else await page.getByRole('button',{name:'Possible rocky core',exact:true}).waitFor();
    await say('Back to the story');
    if (xr) await page.waitForFunction(()=>!scene.getObjectByName('Telescope photograph'));
    else await page.getByRole('button',{name:'Explore Haumea’s interior'}).waitFor();
    console.log('Haumea story, illustration, ice, core, full view and story restored');
  } catch (error) {
    console.error(await page.evaluate(()=>(window.updates ?? window.messages).slice(-4).map(t=>t.slice(0,240))));
    throw error;
  }
}

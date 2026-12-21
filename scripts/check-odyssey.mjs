// Drive the actual news reader and XR photo controls with scripted transcripts.
export async function checkOdyssey(page, say, xr) {
  await page.route('**/api/astronomy-news*',route=>route.fulfill({json:[{
    title:'NASA Odyssey’s Final Images of Mars Show Cratered Landscape',
    published:'2026-12-21',
    link:'https://www.nasa.gov/missions/odyssey/nasa-odysseys-final-images-of-mars-show-cratered-landscape/',
    excerpt:'Three views from Mars Odyssey.',
  }]}));
  const wait = text => page.waitForFunction(text => (window.updates ?? window.messages).some(t=>t.includes(text)),text);
  try {
    await say('Any news about Odyssey?');
    await wait('final images');
    await say('Show me the final images');
    await wait('outside the frame');
    await say('Find Mount Sharp');
    if (xr) await page.waitForFunction(()=>!!panels()['Full image']);
    else await page.getByRole('button',{name:'Full image',exact:true}).waitFor();
    await say('Show me the view from the ground');
    await wait('outside the Odyssey strip');
    await say('Back to Odyssey');
    if (xr) await page.waitForFunction(()=>!!panels()['Full image']);
    else await page.getByRole('button',{name:'Full image',exact:true}).waitFor();
    await say('Back to the story');
    if (xr) await page.waitForFunction(()=>!scene.getObjectByName('Telescope photograph'));
    else await page.getByRole('button',{name:'Open Odyssey images'}).waitFor();
    console.log('Odyssey story, orbital detail, panorama, detail and story restored');
  } catch (error) {
    console.error(await page.evaluate(()=>(window.updates ?? window.messages).slice(-4).map(t=>t.slice(0,260))));
    throw error;
  }
}

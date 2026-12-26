// Drive a dated NASA release through the real news reader and XR photo path.
export async function checkSelfie(page, say, xr) {
  await page.route('**/api/astronomy-news*', route => route.fulfill({ json: [{
    title: 'NASA’s Curiosity Mars Rover Becomes Longest-Operating Surface Mission',
    published: '2026-12-23',
    link: 'https://www.nasa.gov/missions/mars-science-laboratory/curiosity-rover/nasas-curiosity-mars-rover-becomes-longest-operating-surface-mission/',
    excerpt: 'Curiosity celebrates its milestone with a selfie.',
  }] }));
  const wait = text => page.waitForFunction(text =>
    (window.updates ?? window.messages).some(t => t.includes(text)), text);
  const shot = async id => {
    if (!process.env.SHOTS) return;
    await page.waitForTimeout(600);
    await page.screenshot({ path: '/tmp/selfie-' + (xr ? 'xr-' : 'web-') + id + '.png' });
  };
  try {
    await say('Any Curiosity news?');
    await wait('actual photograph in Valle Grande');
    await say('Show me the selfie');
    await wait('Full selfie.');
    await shot('full');
    await say('Find the mast');
    await wait('Enlarged Camera mast');
    await shot('mast');
    await say('Show me the panorama');
    await wait('different spot');
    await wait('right side toward Cordillera');
    await shot('panorama');
    await say('Back to the selfie');
    if (xr) await page.waitForFunction(() => !!panels()['Full image']);
    else await page.getByRole('button',{name:'Full image',exact:true}).waitFor();
    await shot('return');
    await say('Back to the story');
    if (xr) await page.waitForFunction(() => !scene.getObjectByName('Telescope photograph'));
    else await page.getByRole('button',{name:'Open Curiosity’s selfie'}).waitFor();
    await say('Show me Curiosity’s selfie');
    if (xr) await page.waitForFunction(() => !!scene.getObjectByName('Telescope photograph'));
    else await page.locator('.odyssey__plate img').waitFor();
    await say('Show the wheel');
    await wait('Enlarged Front wheel');
    console.log('Curiosity report, selfie, mast, panorama, same crop and story passed');
  } catch (error) {
    console.error(await page.evaluate(() => (window.updates ?? window.messages).slice(-5).map(t => t.slice(0,330))));
    throw error;
  }
}

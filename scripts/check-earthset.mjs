// Script only the feed and voice transport. Keep the fixture in the rolling window.
export async function checkEarthset(page, say, xr) {
  await page.route('**/api/astronomy-news*', (route) =>
    route.fulfill({
      json: [
        {
          title: 'NASA ‘Moon Joy’ Exhibit Shares Artemis II with Orlando Travelers',
          published: new Date().toISOString().slice(0, 10),
          link: 'https://www.nasa.gov/news-release/nasa-moon-joy-exhibit-shares-artemis-ii-with-orlando-travelers/',
          excerpt: 'An exhibit of photographs selected by the Artemis II crew.',
        },
      ],
    }),
  );
  const wait = (text) =>
    page.waitForFunction((text) => (window.updates ?? window.messages).some((t) => t.includes(text)), text, {
      timeout: 8000,
    });
  try {
    await say('Any news about Moon Joy?');
    await wait('related Artemis II photograph');
    await say('Show me Earthset');
    await wait('Full Earthset photograph');
    for (const [message, detail] of [
      ['Zoom in on Earth', 'Crescent Earth'],
      ['Find the horizon', 'Lunar horizon'],
      ['Show me the craters', 'Impact craters'],
    ]) {
      await say(message);
      await wait('Enlarged ' + detail);
      if (process.env.SHOTS) {
        await page.waitForTimeout(750);
        await page.screenshot({ path: '/tmp/earthset-' + (xr ? 'xr' : 'web') + '-' + detail + '.png' });
      }
    }
    await say('Full photo');
    if (xr) await page.waitForFunction(() => !!panels()['Crescent Earth']);
    else await page.getByRole('button', { name: 'Crescent Earth', exact: true }).waitFor();
    await say('Back to the story');
    if (xr) await page.waitForFunction(() => !scene.getObjectByName('Telescope photograph'));
    else await page.getByRole('button', { name: 'Explore Earthset' }).waitFor();
    console.log('Moon Joy, Earthset, three details, full frame and story restored');
  } catch (error) {
    console.error(
      await page.evaluate(() => (window.updates ?? window.messages).slice(-4).map((t) => t.slice(0, 240))),
    );
    throw error;
  }
}

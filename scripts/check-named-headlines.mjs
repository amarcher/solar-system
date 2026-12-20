import assert from 'node:assert/strict';

// Use the current feed for live checks. Keep a small dated fixture so
// the photo handoff stays testable after these stories leave the feed.
export async function checkNamedHeadlines(p, say, xr) {
  const release = 'https://science.nasa.gov/missions/hubble/nasas-hubble-catches-an-exploding-star/';
  const published = new Date().toISOString().slice(0, 10);
  if (process.env.HEADLINES !== 'live-names') {
    const items = [
      'A year of sunsets',
      'Hubble catches an exploding star',
      'Hubble views star formation',
      'Mars rover',
    ].map((title, i) => ({
      title,
      published,
      excerpt: 'Test report.',
      link: i === 1 ? release : 'https://science.nasa.gov/test-' + i + '/',
    }));
    await p.route('**/api/astronomy-news', (r) => r.fulfill({ json: items }));
  }
  const wait = (fragment) =>
    p.waitForFunction(
      ([xr, t]) => (xr ? window.messages : window.updates)?.some((v) => v.includes(t)),
      [xr, fragment],
      { timeout: 15000 },
    );
  let requests = 0;
  p.on('request', (r) => {
    if (r.url().includes('/api/astronomy-news')) requests++;
  });
  await say('Read me the NASA headlines');
  await wait('NASA headlines.');
  await p.route('**/api/astronomy-news', (r) => r.abort());
  await say('Read the Hubble story');
  await wait('among 2, 3');
  if (!xr) assert.equal(await p.locator('.news-reader__headlines button').count(), 3);
  await say('The one about the exploding star');
  await wait(release);
  if (!xr) await p.locator('.news-reader h2 a').waitFor();
  await say('What about Mars?');
  if (xr)
    await p.waitForFunction(
      () => messages.at(-1)?.includes('Spoken report') && messages.at(-1)?.includes('Mars'),
    );
  if (!xr) await p.getByRole('link', { name: /Mars/ }).waitFor();
  await say('What about Hubble?');
  await p.waitForFunction(
    ([xr, link]) =>
      xr ? messages.at(-1)?.includes(link) : document.querySelector('.news-reader h2 a')?.href === link,
    [xr, release],
  );
  await say('Show me the image');
  await wait(xr ? '[Headset photo]' : 'SN 2023ono was discovered');
  await say('Where is the supernova?');
  await wait('gold ring marks');
  if (xr) {
    await p.waitForFunction(() => !!scene.getObjectByName('Telescope landmark'));
    assert.ok(await p.evaluate(() => {
      const title = scene.getObjectByName('Photo title');
      const plate = scene.getObjectByName('Telescope photograph');
      return title.position.y - title.geometry.parameters.height / 2 >= plate.geometry.parameters.height / 2;
    }));
    assert.equal(await p.locator('dialog[open]').count(), 0);
  } else await p.locator('.atlas__core').waitFor();
  if (process.env.SHOTS)
    await p.screenshot({
      path: '/tmp/named-' + (xr ? (process.env.ROOM_GUIDE ? 'room' : 'vr') : 'web') + '.jpg',
      quality: 94,
    });
  await say('Back to the story');
  if (xr) await p.waitForFunction((link) => messages.at(-1)?.includes(link), release);
  else await p.locator('.news-reader h2 a').waitFor();
  assert.equal(requests, 1);
  console.log(
    'Named story, clarification, topic changes and Hubble landmark passed',
    xr ? 'XR' : 'web',
    requests,
  );
}

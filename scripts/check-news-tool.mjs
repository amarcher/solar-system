import assert from 'node:assert/strict';

// Fixtures separate topic, date and headline selection. Invoke the tool
// without a transcript so local intent matching cannot supply the result.
export async function checkNewsTool(page, headset) {
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  const items = ['Mars today', 'Saturn yesterday', 'Martian ice', 'Mars dust'].map((title, i) => ({
    title, published: i ? yesterday : today, excerpt: 'Fixture', link: 'https://science.nasa.gov/test-' + i,
  }));
  let requests = 0;
  await page.route('**/api/astronomy-news**', route => {
    requests++;
    assert.equal(new URL(route.request().url()).search, '');
    return route.fulfill({ json: items });
  });
  const run = params => page.evaluate(([xr, args]) =>
    (xr ? window.guide : window.session).clientTools.get_astronomy_news(args), [headset, params]);
  assert.match(await run({ topic: 'Unknown subject' }), /Unknown news filter/);
  assert.equal(requests, 0);
  const result = await run({ topic: 'Mars', period: 'yesterday', headlines: true });
  assert.ok(result.includes(yesterday));
  assert.match(result, /NASA headlines.*Martian ice.*Mars dust/);
  assert.doesNotMatch(result, /Mars today|Saturn yesterday/);
  assert.equal(requests, 1);
  if (headset) assert.equal(await page.locator('dialog[open]').count(), 0);
  else {
    const reader = page.getByRole('dialog', { name: 'NASA news' });
    const choices = reader.getByRole('listitem');
    await reader.getByRole('button', { name: /Martian ice/ }).waitFor();
    assert.equal(await choices.count(), 2);
    await reader.getByRole('button', { name: /Mars dust/ }).click();
    await reader.getByRole('link', { name: /Mars dust/ }).waitFor();
    assert.equal(await reader.locator('h2 a').getAttribute('href'), items[3].link);
  }
  console.log('Direct Mars headlines and UTC publication filter passed');
}

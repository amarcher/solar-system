// Vite preview cannot exercise the downstream cache. Run against the public
// hostname after deployment. Do not intercept requests (this disables cache).
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const origin = new URL(process.env.BASE_URL || 'https://spaceexplorer.tech').origin;
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage({ baseURL: origin, serviceWorkers: 'block' });
  const c = await p.context().newCDPSession(p);
  await c.send('Network.enable');
  const requests = [];
  const probe = '/assets/space-explorer-cache-check.js';
  c.on('Network.responseReceived', ({ response }) => {
    if (response.url === origin + probe)
      requests.push({
        status: response.status,
        disk: !!response.fromDiskCache,
        policy: response.headers['cache-control'],
      });
  });
  await p.goto('/robots.txt');
  assert.equal(new URL(p.url()).origin, origin);
  await p.evaluate(async (url) => {
    for (let n = 0; n < 3; n++) {
      const result = await fetch(url);
      await result.text();
    }
  }, probe);
  console.table(requests);
  assert.equal(requests.length, 3);
  for (const request of requests) {
    assert.equal(request.status, 404);
    assert.equal(request.disk, false, 'Chrome reused a missing bundle from disk');
    assert.match(request.policy, /no-cache|no-store/);
  }
} finally {
  await browser.close();
}

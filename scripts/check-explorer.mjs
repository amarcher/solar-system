// Serve a fresh build on its own loopback port. A developer's running
// preview and dist directory are intentionally left alone.
import { build, preview } from 'vite';
import { chromium } from 'playwright-core';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert/strict';

const outDir = await mkdtemp(join(tmpdir(), 'explorer-build-'));
const config = { envFile: false, build: { outDir, emptyOutDir: true }, logLevel: 'warn' };
let server;
try {
  await build({ ...config, define: {
    'import.meta.env.VITE_ELEVENLABS_AGENT_ID': JSON.stringify('local-scripted-session'),
  } });
  // Vite preview does not apply the host's response headers. Exercise
  // the deployed room policy throughout the ordinary headset suite.
  const { headers } = JSON.parse(await readFile('vercel.json', 'utf8'));
  // The host applies path headers even when a requested chunk is missing.
  // A cached 404 can strand both entry points after a rolling deployment.
  for (const rule of headers) {
    if (!new RegExp('^' + rule.source + '$').test('/assets/missing.js')) continue;
    for (const {key, value} of rule.headers) {
      if (key.toLowerCase() === 'cache-control') {
        // A public zero TTL alone was raised to four hours by the outer CDN.
        assert.match(value, /\bprivate\b/i);
        assert.match(value, /\bno-(cache|store)\b/i);
        assert.doesNotMatch(value, /immutable|(?:s-)?max-age\s*=\s*[1-9]/i, 'missing bundles must revalidate');
      }
    }
  }
  const room = headers.find(rule => rule.source.startsWith('/ar('));
  const roomPath = new RegExp('^' + room.source + '$');
  server = await preview({
    ...config,
    preview: { host: '127.0.0.1', port: 0, open: false },
    plugins: [
      {
        name: 'offline-api',
        enforce: 'pre',
        configurePreviewServer({ middlewares }) {
          middlewares.use((req, res, next) => {
            if (roomPath.test(req.url.split('?')[0])) {
              for (const {key, value} of room.headers) res.setHeader(key, value);
            }
            next();
          });
          // Challenge an installed worker with a mismatched startup script.
          // This candidate only exists on this private test server.
          middlewares.use('/room-broken.js', async (_req, res) => {
            const worker = await readFile(join(outDir, 'room-worker.js'), 'utf8');
            const bad = worker.replace('const revision = "', 'const revision = "broken-')
              .replace(/"\/room-recovery.js":"[^"]+"/, '"/room-recovery.js":"bad"');
            res.writeHead(200, {'Content-Type':'text/javascript'}).end(bad);
          });
          middlewares.use('/api', (_req, res) => {
            res.writeHead(503).end();
          });
        },
      },
    ],
  });
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  for (const [route, file] of [
    ['/', 'index.html'],
    ['/ar?launch=app', 'ar.html'],
  ]) {
    const response = await fetch(origin + route);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), await readFile(join(outDir, file), 'utf8'), route);
  }

  // A CDN can append a beacon after the HTML leaves the build. Verify
  // that the browser blocks the script before making a network request.
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    const attempts = [];
    await page.route('https://beacon.invalid/**', route => {
      attempts.push(route.request().url());
      return route.abort();
    });
    await page.goto(origin + '/ar?log');
    await page.locator('pre').waitFor();
    const directive = await page.evaluate(() => new Promise(resolve => {
      document.addEventListener('securitypolicyviolation', event => resolve(event.effectiveDirective), { once:true });
      const script = document.createElement('script');
      script.src = 'https://beacon.invalid/test.js';
      document.body.append(script);
      setTimeout(() => resolve('no violation'), 2000);
    }));
    assert.equal(directive, 'script-src-elem');
    assert.deepEqual(attempts, []);
    // Delay the independent fallback past the original module error.
    // A sustained outage must leave a usable retry, never a reload loop.
    const hits=[];
    const entry=/\/assets\/ar-[\w-]+\.js(?:\?.*)?$/;
    await page.route(entry,route=>{
      hits.push(new URL(route.request().url()).search);
      return route.fulfill({status:404,body:'NOT_FOUND'});
    });
    await page.route('**/room-recovery.js',async route=>{
      await new Promise(resolve=>setTimeout(resolve,500));
      await route.continue();
    });
    await page.goto(origin+'/ar?log');
    const retry=page.getByRole('link',{name:'Reload Space Explorer'});
    await retry.waitFor({timeout:15000});
    assert.deepEqual(hits,['','?retry=1']);
    await page.unroute(entry);
    await retry.click();
    await page.locator('pre').waitFor();
    assert.equal(page.url(),origin+'/ar?log');
    assert.equal(await page.locator('#room-reload').count(),0);
  } finally {
    await browser.close();
  }

  // These tests share the graphics device. Run sequentially so a shader
  // compile in one browser cannot starve a controller event in another.
  const failures = [];
  for (const name of ['overview', 'earth-site', 'cloud-flight', 'flight-recovery', 'orbit-count', 'room-entry', 'resize-frames', 'headset', 'offline-room', 'stella-audio']) {
    console.log('Checking', name, 'on', origin);
    const env = { ...process.env, BASE_URL: origin };
    if (name === 'resize-frames') {
      env.CHROME = '1';
      env.XR_PREVIEW = '1';
    }
    if (name === 'headset' || name === 'offline-room') {
      if (name === 'offline-room') {
        env.XR_OFFLINE = '1';
        env.XR_BROKEN_UPDATE = '1';
      }
      delete env.XR_GUIDE;
      env.XR_BOOT = '1';
    }
    if (name === 'stella-audio') {
      env.XR_GUIDE = origin;
      env.XR_AUDIO = '1';
    }
    const arg = name === 'cloud-flight' || name === 'flight-recovery' || name === 'orbit-count' ? '--smoke' : origin;
    const child = spawn(process.execPath, ['scripts/check-' + (name === 'stella-audio' || name === 'offline-room' ? 'headset' : name) + '.mjs', arg], {
      env,
      stdio: 'inherit',
    });
    const [code, signal] = await once(child, 'exit');
    if (code !== 0) failures.push(name + ' failed (' + (signal || code) + ')');
  }
  assert.equal(failures.length, 0, failures.join(', '));
} finally {
  await server?.close();
  await rm(outDir, { recursive: true, force: true });
}

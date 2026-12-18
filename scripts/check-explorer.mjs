// Serve a fresh build on its own loopback port. A developer's running
// preview and dist directory are intentionally left alone.
import { build, preview } from 'vite';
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
  await build(config);
  server = await preview({
    ...config,
    preview: { host: '127.0.0.1', port: 0, open: false },
    plugins: [
      {
        name: 'offline-api',
        enforce: 'pre',
        configurePreviewServer({ middlewares }) {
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

  // These tests share the graphics device. Run sequentially so a shader
  // compile in one browser cannot starve a controller event in another.
  const failures = [];
  for (const name of ['overview', 'earth-site', 'cloud-flight', 'room-entry', 'headset']) {
    console.log('Checking', name, 'on', origin);
    const env = { ...process.env, BASE_URL: origin };
    if (name === 'headset') {
      delete env.XR_GUIDE;
      env.XR_BOOT = '1';
    }
    const arg = name === 'cloud-flight' ? '--smoke' : origin;
    const child = spawn(process.execPath, ['scripts/check-' + name + '.mjs', arg], {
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

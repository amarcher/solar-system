// Compare the two channels of the actual mix against the rendered moons.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL || 'http://localhost:4389';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ baseURL, viewport: { width: 1200, height: 750 } });
  await page.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
  await page.addInitScript((capture) => {
    window.__THREE_DEVTOOLS__ = new EventTarget();
    __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (s.isScene)
        s.onAfterRender = (_gl, _scene, camera) => {
          if (!window.orbits && s.getObjectByName('resonance-plane-io')) window.orbits = { s, camera };
        };
    });
    const connect = GainNode.prototype.connect;
    GainNode.prototype.connect = function (dest, ...rest) {
      if (dest === this.context.destination) {
        if (capture) {
          const stream = document.querySelector('[data-solar-canvas] canvas').captureStream(24);
          const audio = this.context.createMediaStreamDestination();
          connect.call(this, audio);
          stream.addTrack(audio.stream.getAudioTracks()[0]);
          const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8,opus' });
          window.finish = () =>
            new Promise((resolve) => {
              recorder.ondataavailable = (e) => {
                const file = new FileReader();
                file.onload = () => resolve(file.result.split(',').at(-1));
                file.readAsDataURL(e.data);
              };
              recorder.stop();
            });
          recorder.start();
        }
        const split = this.context.createChannelSplitter(2);
        connect.call(this, split);
        window.ears = [0, 1].map((channel) => {
          const ear = this.context.createAnalyser();
          ear.fftSize = 4096;
          ear.smoothingTimeConstant = 0;
          split.connect(ear, channel);
          return ear;
        });
      }
      return connect.call(this, dest, ...rest);
    };
  }, !!process.env.SHOTS);
  await page.goto('/?scene=resonance');
  await page.waitForFunction(() => window.orbits);
  await page.waitForTimeout(1600);
  const press = async (name) => {
    const b = page.getByRole('button', { name, exact: true });
    if (!(await b.isVisible())) await page.mouse.click(22, 30);
    await b.click({ timeout: 5000 });
  };
  await press('More');
  await press('Enable illustrated tide sounds');
  await press('Close');
  await page.waitForFunction(() => window.ears?.[0].context.state === 'running');
  await page.waitForTimeout(750);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/resonance.png' });
  const rows = await page.evaluate(async () => {
    const { s, camera } = orbits;
    const moons = ['io', 'europa', 'ganymede'].map((id) =>
      s
        .getObjectByName('resonance-plane-' + id)
        .children.find((c) => c.children.some((child) => child.userData.destination?.id === id)),
    );
    const data = new Float32Array(ears[0].frequencyBinCount);
    const result = [];
    const start = performance.now();
    while (performance.now() - start < 32500) {
      const channels = ears.map((ear) => {
        ear.getFloatFrequencyData(data);
        return [490, 294, 196].map((hz) => data[Math.round((hz * ear.fftSize) / ear.context.sampleRate)]);
      });
      result.push(
        moons.map((moon, i) => {
          const x = moon.getWorldPosition(moon.position.clone()).project(camera).x;
          const left = channels[0][i],
            right = channels[1][i];
          return [x, left, right];
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 125));
    }
    return result;
  });
  if (process.env.SHOTS)
    await writeFile(
      process.env.SHOTS + '/playback.webm',
      Buffer.from(await page.evaluate(() => finish()), 'base64'),
    );
  if (process.env.SHOTS) await writeFile(process.env.SHOTS + '/trace.json', JSON.stringify(rows));
  for (let i = 0; i < 3; i++) {
    const points = rows.map((row) => row[i]).filter(([x]) => Math.abs(x) > 0.13);
    const hits = points.filter(([x, l, r]) => Math.abs(r - l) > 0.5 && (r - l) * x > 0).length;
    console.log(
      i,
      points.length,
      hits,
      Math.min(...points.map((p) => p[0])),
      Math.max(...points.map((p) => p[0])),
    );
    if (!process.env.BASELINE) assert(points.length > 50 && hits / points.length > 0.92);
  }
} finally {
  await browser.close();
}

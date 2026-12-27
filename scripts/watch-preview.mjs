// A local-only Chrome compositor trace. Keep readbacks off the app's WebGL
// thread and retain a bounded rolling history, even on very long flights.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const test = process.argv.includes('--check');
const url = new URL(process.env.BASE_URL || 'http://localhost:4331/?scene=kraken');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && /^https?:$/.test(url.protocol));
const browser = await chromium.launch({ channel: 'chrome', headless: test });
// Sparse scenes such as the eclipse can average less than 10 even with
// visible terrain. Require a brief dropout and the return of the same
// bright regions. A move into empty space should not consume a report.
let dropout;
function sparseFlash(prev, frame) {
  if (dropout) {
    const { before, first } = dropout;
    if (frame.ms - first.ms > 500) dropout = undefined;
    else if (frame.lit <= 2) return;
    else {
      dropout = undefined;
      let overlap = 0;
      for (let i = 0; i < before.cells.length; i++)
        overlap += Math.min(before.cells[i], frame.cells[i]);
      if (overlap >= before.lit * 0.6) return first;
    }
  }
  if (prev?.mean <= 10 && prev.lit >= 16 && frame.lit <= 2 && frame.mean < prev.mean * 0.15)
    dropout = { before: prev, first: frame };
}

let analysis;
try {
  // Closing the preview window must not destroy the last frames waiting to decode.
  analysis = await chromium.launch({ channel: 'chrome' });
  let decoder = await analysis.newPage();
  let recoveries = 0;
  const page = await browser.newPage(
    test ? { viewport: { width: 1100, height: 680 }, deviceScaleFactor: 1.5 } : { viewport: null },
  );
  const cdp = await page.context().newCDPSession(page);
  const history = [];
  const events = [];
  let count = 0,
    reports = 0,
    dark = 0,
    skipped = 0;
  let pending,
    directory,
    busy = false;
  const queue = [];
  const mark = (type) => {
    events.push({ type, frame: count });
    if (events.length > 50) events.shift();
  };
  const types = [
    'pointerdown',
    'wheel',
    'resize',
    'visibilitychange',
    'webglcontextlost',
    'webglcontextrestored',
  ];
  await page.exposeFunction('previewEvent', (type) => {
    if (types.includes(type) || type === 'navigation') mark(type);
    if (type === 'marker') trigger('manual', count);
  });
  await page.addInitScript((types) => {
    for (const type of types) window.addEventListener(type, () => window.previewEvent(type), true);
    window.addEventListener(
      'keydown',
      (e) => {
        if (['ArrowUp', 'ArrowDown', 'Escape'].includes(e.key) && !e.repeat)
          window.previewEvent('navigation');
        if (e.key === 'F8' && !e.repeat) {
          e.preventDefault();
          window.previewEvent('marker');
        }
      },
      true,
    );
  }, types);
  // Keep the monitored tab on this preview. Never serialize URLs or typed text.
  await page.route('**/*', (r) =>
    r.request().isNavigationRequest() && new URL(r.request().url()).origin !== url.origin
      ? r.abort()
      : r.continue(),
  );
  page.on('pageerror', () => mark('pageerror'));
  await page.bringToFront();
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  await page.locator('canvas:visible').first().waitFor();
  function trigger(reason, frame) {
    if (!frame || reports >= 10) return;
    if (pending) {
      mark(reason === 'manual' ? 'marker' : 'dark');
      return;
    }
    pending = { reason, frame, until: frame + 24 };
    console.log('Saving', reason, 'at sample', frame);
  }
  async function save() {
    const clip = pending;
    pending = undefined;
    const frames = history.filter((f) => f.frame >= clip.frame - 180 && f.frame <= clip.until);
    if (!frames.length) return;
    const metadata = {
      ...clip,
      skipped,
      events: events.filter((e) => e.frame >= frames[0].frame && e.frame <= frames.at(-1).frame),
      samples: frames.map(({ frame, ms, mean, lit }) => ({ frame, ms, mean, lit })),
    };
    directory ??= await mkdtemp(join(tmpdir(), 'explorer-preview-'));
    const folder = join(directory, String(++reports));
    await mkdir(folder);
    await writeFile(join(folder, 'trace.json'), JSON.stringify(metadata, null, 2));
    for (const f of frames)
      await writeFile(join(folder, String(f.frame).padStart(7, '0') + '.jpg'), Buffer.from(f.data, 'base64'));
    // Only pass numeric sample data into the standalone viewer.
    await writeFile(join(folder, 'index.html'), review(clip.frame, metadata.samples));
    console.log('Local trace:', join(folder, 'index.html'));
    if (reports === 10) console.log('Trace limit reached. Restart the monitor to save more.');
    if (test) {
      assert.equal(clip.reason, ['manual', 'dark', 'sparse'][reports - 1]);
      assert.ok(frames.some((f) => f.frame === clip.frame));
      assert.ok(frames[0].frame < clip.frame && frames.at(-1).frame > clip.frame);
      if (clip.reason === 'sparse') {
        const index = frames.findIndex((f) => f.frame === clip.frame);
        const before = frames[index - 1], blank = frames[index], after = frames.at(-1);
        assert.ok(blank.lit <= 2 && after.lit >= 16);
        // Replay the measured frames. Avoid alerting on a pan through
        // empty space to a different part of the sky, or a long absence.
        assert.equal(sparseFlash(before, blank), undefined);
        assert.equal(sparseFlash(blank, { ...after, ms: blank.ms + 50, cells: after.cells.slice().reverse() }), undefined);
        assert.equal(sparseFlash(before, blank), undefined);
        assert.equal(sparseFlash(blank, { ...after, ms: blank.ms + 501 }), undefined);
        assert.equal(sparseFlash(before, blank), undefined);
        assert.equal(sparseFlash(blank, { ...after, ms: blank.ms + 50 }), blank);
      }
      if (clip.reason === 'dark') {
        assert.ok(frames.find((f) => f.frame === clip.frame).mean < 5);
        assert.ok(frames.at(-1).mean > 10);
      }
    }
  }
  function decode(batch) {
    return decoder.evaluate(
      async (images) => {
        const ctx = new OffscreenCanvas(96, 54).getContext('2d', { willReadFrequently: true });
        const out = [];
        for (const data of images) {
          const bytes = Uint8Array.fromBase64(data);
          const image = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
          try {
            ctx.drawImage(image, 0, 0, 96, 54);
          } finally {
            image.close();
          }
          const pixels = ctx.getImageData(10, 6, 76, 42).data;
          const cells = new Uint8Array(8 * 6);
          let sum = 0,
            lit = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            const level = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
            sum += level;
            if (level > 24) {
              lit++;
              const index = i / 4;
              cells[Math.floor(index / (76 * 7)) * 8 + Math.floor((index % 76) / 10)]++;
            }
          }
          out.push({ mean: sum / (76 * 42), lit, cells: Array.from(cells) });
        }
        return out;
      },
      batch.map((f) => f.data),
    );
  }
  async function drain() {
    if (busy) return;
    busy = true;
    while (queue.length) {
      const batch = queue.splice(0, 12);
      let readings;
      try {
        readings = await decode(batch);
      } catch (error) {
        // A decoder process can disappear mid-flight. Retry this same batch
        // once, preserving ordering, history and pending markers in Node.
        if (decoder.isClosed() || !analysis.isConnected() || /Target crashed/i.test(error.message)) {
          await decoder.close().catch(() => {});
          if (!analysis.isConnected()) analysis = await chromium.launch({ channel: 'chrome' });
          decoder = await analysis.newPage();
          readings = await decode(batch);
          recoveries++;
          mark('decoder-recovered');
          console.log('Decoder recovered at frame', batch[0].frame);
        } else throw error;
      }
      for (const [i, f] of batch.entries()) {
        const prev = history.at(-1);
        Object.assign(f, readings[i]);
        history.push(f);
        if (history.length > 240) history.shift();
        // Empty space can be dark for a long time. Flag abrupt disappearance
        // of a lit scene, and leave judgement to the adjacent frames.
        const flash = sparseFlash(prev, f);
        if (flash) {
          dark++;
          trigger('sparse', flash.frame);
        } else if (prev?.mean > 10 && f.mean < 5 && f.mean < prev.mean * 0.15 && f.lit < 20) {
          dark++;
          trigger('dark', f.frame);
        }
        if (pending && f.frame >= pending.until) await save();
      }
    }
    busy = false;
  }
  let start, processing, failure;
  cdp.on('Page.screencastFrame', ({ sessionId, data, metadata }) => {
    void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    if (queue.length >= 120) {
      skipped++;
      return;
    }
    const time = metadata.timestamp * 1000;
    start ??= time;
    queue.push({ frame: ++count, ms: Math.round(time - start), data });
    if (!busy)
      processing = drain().catch((e) => {
        failure = e;
        if (test) void page.close();
        else {
          console.error('Capture stopped. The preview will stay open.', e);
          void cdp.send('Page.stopScreencast').catch(() => {});
        }
      });
  });
  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 85,
    maxWidth: 320,
    maxHeight: 200,
    everyNthFrame: 1,
  });
  if (test) {
    // Exercise real navigation first. Inject a known blackout only in the
    // isolated check after confirming that normal playback was clean.
    await page.waitForTimeout(3000);
    for (const key of ['ArrowUp', 'ArrowDown']) {
      await page.keyboard.press(key);
      await page.waitForTimeout(3600);
    }
    await processing;
    assert.ok(count > 100 && history.at(-1).mean > 10);
    console.log('Playback', { count, dark, skipped });
    assert.equal(dark, 0);
    // Lose the analysis target while saving a marker. The monitored page
    // and its compositor session must stay alive across the retry.
    const crashSession = await decoder.context().newCDPSession(decoder);
    const crashed = decoder.waitForEvent('crash');
    const lastFrame = count;
    await page.keyboard.press('F8');
    void crashSession.send('Page.crash').catch(() => {});
    await crashed;
    await page.waitForTimeout(1500);
    assert.equal(recoveries, 1);
    assert.ok(history.some((f) => f.frame === lastFrame + 1));
    assert.ok(history.every((f, i) => !i || f.frame === history[i - 1].frame + 1));
    assert.ok(!page.isClosed() && reports === 1);
    async function interrupt() {
      const style = await page.addStyleTag({ content: 'html {filter:brightness(0) !important}' });
      await page.waitForTimeout(180);
      await style.evaluate((s) => s.remove());
      await page.waitForTimeout(1500);
      await processing;
    }
    await interrupt();
    await page.goto(new URL('/?scene=eclipse', url).href);
    await page.waitForTimeout(3000);
    await page.mouse.move(550, 340);
    await page.mouse.wheel(0, -1600);
    await page.waitForTimeout(2500);
    await processing;
    const { mean, lit } = history.at(-1);
    console.log('Eclipse before controlled interruption', { mean, lit, dark });
    assert.ok(mean <= 10 && lit >= 16);
    assert.equal(dark, 1);
    await interrupt();
    await cdp.send('Page.stopScreencast');
  } else {
    console.log('Watching this tab only. F8 saves nearby frames locally. Close the tab to stop.');
    await page.waitForEvent('close', { timeout: 0 });
  }
  await processing;
  if (failure) throw failure;
  if (pending) await save();
  console.log({ count, dark, skipped, reports, recoveries });
  if (test) {
    assert.equal(skipped, 0);
    assert.equal(dark, 2);
    assert.equal(reports, 3);
  }
} finally {
  await Promise.all([analysis?.close(), browser.close()]);
}

// Local, offline frame stepper. The original JPEGs stay beside the report.
function review(marker, samples) {
  return `<!doctype html><meta charset="utf-8"><title>Preview trace</title>
  <style>
    body{margin:0;background:#080b12;color:#f6f7fb;font:16px system-ui;display:grid;place-items:center;min-height:100vh}
    main{width:min(90vw,840px)} img{width:100%;height:56vh;object-fit:contain;background:black}
    input{width:100%;margin:20px 0;accent-color:#ffc476}
    output{font-variant-numeric:tabular-nums}
    button{cursor:pointer;float:right;color:inherit;background:#242d41;border:0;padding:8px 16px;border-radius:18px}
  </style>
  <main><img alt="Captured preview"><input autofocus type="range" aria-label="Sample" min="0" max="${samples.length - 1}">
  <output></output><button>Return to marker</button></main>
  <script>
    const samples=${JSON.stringify(samples)},marker=samples.findIndex(s=>s.frame===${marker});
    const slider=document.querySelector('input');
    function show(){
      const sample=samples[slider.value];
      document.querySelector('img').src=String(sample.frame).padStart(7,'0')+'.jpg';
      const t=sample.ms-samples[marker].ms;
      document.querySelector('output').textContent='Frame '+sample.frame+'  ·  '+(t>0?'+':'')+t+' ms  ·  Mean '+sample.mean.toFixed(1)+'  ·  Lit '+sample.lit+'/3192';
    }
    function reset(){ slider.value=marker;show();slider.focus() }
    slider.oninput=show;
    document.querySelector('button').onclick=reset;
    reset();
  </script>`;
}

// Drive the actual landing and takeoff at a fixed simulation rate. Compare
// uncompressed WebGL readbacks before writing any optional preview frames.
import { runnerImport } from 'vite';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = new URL(process.env.BASE_URL || 'http://localhost:4318');
const folder = process.env.FRAMES;
if (folder) await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /shader|three|react/i.test(m.text())) errors.push(m.text().slice(-400));
  });
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort(),
  );
  await p.addInitScript(() => {
    window.ms = 0;
    performance.now = () => window.ms;
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: s }) => {
      if (!s.isScene) return;
      s.onBeforeRender = (_, scene, eye) => {
        if (!scene.children.some((m) => m.material?.uniforms?.gridCenter)) return;
        window.position = eye.position.toArray();
        window.duneShader ??= scene.children.find((m) =>
          m.material?.vertexShader?.includes('float duneLight('),
        )?.material.vertexShader;
      };
    });
  });
  await p.goto(new URL('/?scene=titan', base).href);
  await p.waitForLoadState('networkidle');
  await p.waitForFunction(() => window.position, {}, { timeout: 8000 });
  await p.evaluate(() => {
    const src = document.querySelector('[data-solar-canvas] canvas');
    const copy = document.createElement('canvas');
    copy.width = 960;
    copy.height = 600;
    const ctx = copy.getContext('2d', { willReadFrequently: true });
    let prev;
    window.sample = async (n, save) => {
      const frames = [];
      for (let i = 0; i < n; i++) {
        window.ms += 1000 / 30;
        await new Promise(requestAnimationFrame);
        ctx.drawImage(src, 0, 0, 960, 600);
        const pix = ctx.getImageData(80, 394, 800, 186).data;
        // Titan's sunlit ground must remain visible even during the two descents.
        let lit = 0;
        let jumps = 0,
          diff = 0,
          texture = 0;
        for (let j = 1; j < pix.length - 16; j += 8) {
          const d = prev ? Math.abs(pix[j] - prev[j]) : 0;
          diff += d;
          if (pix[j] > 8) lit++;
          if (d > 28) jumps++;
          texture += Math.abs(pix[j] - pix[j + 16]);
        }
        const scale = 8 / pix.length;
        if (lit * scale < 0.025) throw Error('Dark Titan frame at ' + window.ms + ' ms');
        frames.push({
          pos: window.position,
          texture: texture * scale,
          jumps: jumps * scale * 100,
          diff: diff * scale,
          jpg: save ? copy.toDataURL('image/jpeg', 0.96).split(',')[1] : undefined,
        });
        prev = pix;
      }
      return frames;
    };
  });
  let index = 0;
  async function measure(name, count) {
    const rows = [];
    for (let i = 0; i < count; i += 30) {
      const batch = await p.evaluate(
        ([n, save]) => window.sample(n, save),
        [Math.min(30, count - i), !!folder],
      );
      if (folder)
        await Promise.all(
          batch.map(({ jpg }) => writeFile(folder + '/' + index++ + '.jpg', Buffer.from(jpg, 'base64'))),
        );
      rows.push(...batch.map(({ pos, diff, jumps, texture }) => ({ pos, diff, jumps, texture })));
    }
    const mean = (key) => rows.reduce((sum, row) => sum + row[key], 0) / count;
    console.log(name, {
      end: rows.at(-1).pos,
      texture: mean('texture'),
      jumpPercent: mean('jumps'),
      maxDelta: Math.max(...rows.map((r) => r.diff)),
    });
    return rows;
  }
  const arrival = await measure('approach', 228);
  const still = await measure('landed', 32);
  const [x, y, z] = still.at(-1).pos;
  assert.ok(Math.abs(x) + Math.abs(z) < 1e-5 && y > 1 && y < 10);
  assert.ok(arrival[0].pos[2] - z > 40);
  assert.ok(
    still.every((r) => r.diff === 0 && r.texture > 2.4),
    'ground changed or disappeared after touchdown',
  );
  await p.keyboard.press('f');
  const flight = await measure('takeoff', 150);
  assert.ok(flight.at(-1).pos[2] < -50);
  assert.ok(
    flight.every((r) => r.diff < 20),
    'abrupt change during flight',
  );
  await p.keyboard.press('l');
  const descent = await measure('second landing', 300);
  assert.ok(descent.at(-1).pos[1] < flight.at(-1).pos[1] - 2);
  assert.ok(descent.every((row) => row.pos[2] === flight.at(-1).pos[2]));
  // Large per-pixel changes include genuine travel as well as aliasing.
  // Guard the same route and speed, rather than assuming all motion is noise.
  assert.ok(flight.reduce((sum, row) => sum + row.jumps, 0) / flight.length < 3.2);
  const again = await measure('landed again', 15);
  assert.ok(again.every((r) => r.diff === 0 && r.texture > 2.4));
  // Compare the flight planner to the deployed shader, including
  // off-route spurs. Transform feedback keeps the measurements in metres
  // and isolates the height field from the separate centimetre ripples.
  const {
    module: { duneHeight },
  } = await runnerImport('./src/features/pilot/titan.ts');
  const route = [...arrival, ...still, ...flight, ...descent, ...again];
  const points = route.map(({ pos: [x, , z] }) => [x, z]);
  for (let z = -400; z <= 400; z += 10) for (let x = -400; x <= 400; x += 10) points.push([x, z]);
  const readings = await p.evaluate((points) => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const program = gl.createProgram();
    const add = (type, code) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n' + code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    };
    const source = window.duneShader.split('float duneLight(')[0];
    add(
      gl.VERTEX_SHADER,
      `#define varying out
      uniform vec3 cameraPosition;
      ${source}
      layout(location=0) in vec2 site;
      out vec4 sampleData;
      void main(){
        float y=height(site);
        vec3 p=vec3(site.x,y,site.y);
        // The same sunbeam must reach the surface and the haze above.
        float drift=distance(duneColumn(p),duneColumn(p+sun*75.));
        // Exercise level, nearly horizontal and steep rays in both directions.
        float eye=y+float(gl_VertexID%3)*(gl_VertexID%2==0?.0001:16.);
        sampleData=vec4(y,drift,duneExtinction(eye,y),duneExtinction(y,eye));
        gl_Position=vec4(0.,0.,0.,1.);
      }`,
    );
    add(gl.FRAGMENT_SHADER, 'out vec4 pixel; void main(){pixel=vec4(1.);}');
    gl.transformFeedbackVaryings(program, ['sampleData'], gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points.flat()), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const output = gl.createBuffer(),
      result = new Float32Array(points.length * 4);
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, output);
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, result.byteLength, gl.STREAM_READ);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, output);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, points.length);
    gl.endTransformFeedback();
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, result);
    if (gl.getError() !== gl.NO_ERROR) throw Error('Failed to sample terrain shader');
    return Array.from(result);
  }, points);
  const heights = points.map((_, i) => readings[4 * i]);
  const drift = Math.max(...points.map((_, i) => readings[4 * i + 1]));
  assert.ok(drift < 0.00001, 'Cloud lighting moved along a sunbeam');
  for (let i = 0; i < points.length; i++) {
    const density = readings[4 * i + 2];
    assert.ok(density > 0 && density < 0.022);
    assert.equal(density, readings[4 * i + 3], 'Haze depends on direction of travel');
  }
  console.log('Maximum sunbeam coordinate drift', drift);
  const error = Math.max(...points.map(([x, z], i) => Math.abs(heights[i] - duneHeight(x, z))));
  const clearance = Math.min(...route.map(({ pos }, i) => pos[1] - heights[i]));
  console.log('Dune surface', { samples: points.length, error, clearance });
  assert.ok(error < 0.005, 'GPU height disagrees with the flight planner');
  assert.ok(clearance > 1.4, 'Camera crossed into the dunes');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

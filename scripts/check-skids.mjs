import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const baseURL = process.env.BASE_URL || 'http://localhost:4318';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
});
try {
  const page = await browser.newPage({ baseURL, reducedMotion: 'reduce' });
  await page.route('**/*', (r) => (new URL(r.request().url()).origin === baseURL ? r.continue() : r.abort()));
  await page.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (detail.isScene) (window.scenes ??= []).push(detail);
    });
  });
  await page.goto('/?scene=titan');
  await page.waitForFunction(() =>
    window.scenes?.some(
      (scene) => scene.getObjectByName('Dragonfly LV')?.material.uniforms.parked.value === 1,
    ),
  );
  const result = await page.evaluate(() => {
    const scene = scenes.find((scene) => scene.getObjectByName('Dragonfly LV')?.visible);
    const craft = scene.getObjectByName('Dragonfly LV');
    const floor = scene.children.find((m) => m.geometry?.parameters.widthSegments === 384);
    const rows = 18,
      cols = 100;
    const gl = new OffscreenCanvas(cols, rows).getContext('webgl2');
    const program = gl.createProgram();
    function attach(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n' + source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    attach(
      gl.VERTEX_SHADER,
      'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}',
    );
    // Run the production height and triangle interpolation functions at the
    // model's measured underside, nine longitudinal traces on each rail.
    const source = floor.material.vertexShader
      .split('float stoneRadius')[0]
      .replace('varying vec3 point;', '');
    attach(
      gl.FRAGMENT_SHADER,
      '#define texture2D texture\nuniform vec3 cameraPosition;\n' +
        source +
        `
uniform mat4 landerMatrix;
out vec4 result;
void main(){
 float i=floor(gl_FragCoord.y);
 float x=mix(.647,.819,mod(i,9.)/8.)*(i<9.?-1.:1.);
 vec3 p=(landerMatrix*vec4(x,0.,mix(-1.072,.587,floor(gl_FragCoord.x)/99.),1.)).xyz;
 float gap=p.y-embeddedHeight(p.xz);
 result=vec4(clamp(.5+gap*4.,0.,1.),0.,0.,1.);
}`,
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'landerMatrix'), false, craft.matrixWorld.elements);
    gl.uniform1f(gl.getUniformLocation(program, 'parked'), 1);
    gl.disable(gl.DITHER);
    const values = new Uint8Array(rows * cols * 4);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, values);
    if (gl.getError()) throw Error('Terrain probe failed');
    return [0, 1].map((i) => {
      const mm = values.filter((_, j) => j % 4 === 0).slice(i * 900, (i + 1) * 900);
      const gap = Array.from(mm, (n) => (n / 255 - 0.5) * 250);
      return { low: Math.min(...gap), high: Math.max(...gap), floating: gap.filter((h) => h > 0).length };
    });
  });
  console.log('Skid clearance in millimetres', result);
  for (const rail of result) {
    assert.equal(rail.floating, 0);
    assert.ok(rail.low > -21 && rail.high < -5);
  }
} finally {
  await browser.close();
}

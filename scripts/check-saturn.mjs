import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.argv[2] ?? 'http://localhost:4318/';
const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ baseURL });
  // Keep browser checks local to the preview, including all satellite data.
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort(),
  );
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.stack ?? error.message));
  await page.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.scenes = [];
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (detail.isScene) window.scenes.push(detail);
    });
  });

  async function measure(planet, expected) {
    await page.waitForFunction(
      (id) =>
        window.scenes.some((scene) =>
          scene.getObjectsByProperty('name', 'rings').some((o) => o.userData.destination?.id === id),
        ),
      planet,
    );
    // Recover physical distances from the rendered mesh and alpha texels,
    // independent of the production profile and its normalization.
    const bands = await page.evaluate(id=>{
      const mesh=scenes.flatMap(s=>s.getObjectsByProperty('name','rings')).findLast(m=>m.userData.destination.id===id);
      const {innerRadius,outerRadius}=mesh.geometry.parameters;
      const globe=mesh.parent.children.find(o=>o!==mesh && o.userData.destination?.id===id);
      const kmPerUnit=(id==='saturn'?60268:25559)/globe.geometry.parameters.radius;
      const image=mesh.material.uniforms.ringBands.value.image;
      const {data}=image.getContext('2d').getImageData(0,0,image.width,image.height);
      const alpha=Array.from({length:image.width},(_,x)=>{
        let sum=0;
        for(let y=0;y<image.height;y++)sum+=data[4*(y*image.width+x)+3];
        return sum/image.height;
      });
      const radius=x=>kmPerUnit*(innerRadius+(outerRadius-innerRadius)*x/image.width);
      if(id==='saturn'){
        const edges=[];
        for(let x=1;x<image.width;x++)
          if(radius(x)>110000 && radius(x)<137000 && (alpha[x-1]>20)!==(alpha[x]>20))edges.push(radius(x));
        return edges;
      }
      const centers=[];
      let start;
      for(let x=0;x<image.width;x++){
        if(alpha[x]>1 && start===undefined) start=x;
        if(alpha[x]<=1 && start!==undefined){ centers.push(radius((start+x)/2));start=undefined; }
      }
      return centers;
    },planet);
    const km=planet==='saturn' ? [117500,122050,133423,133745,136487,136522,136770]
      : [41837,42234,42571,44718,45661,47176,47627,48300,50024,51149];
    console.log(planet,'profile km',bands.map(Math.round));
    assert.equal(bands.length,km.length);
    assert.ok(bands.every((v,i)=>Math.abs(v-km[i])<11));
    // Allow the camera transition and the asynchronous ephemeris load to settle.
    await page.waitForTimeout(2300);
    const rows = await page.evaluate((id) => {
      const rings = window.scenes
        .flatMap((scene) => scene.getObjectsByProperty('name', 'rings'))
        .findLast((o) => o.userData.destination?.id === id);
      const vector = () => rings.position.clone().set(0, 0, 0);
      const position = (o) => vector().setFromMatrixPosition(o.matrixWorld);
      const center = position(rings);
      const pole = vector().set(0, 0, -1).transformDirection(rings.matrixWorld);
      const rows = [];
      let root = rings;
      while (root.parent) root = root.parent;
      root.traverseVisible((group) => {
        const moon = group.userData.satelliteId;
        if (!moon || position(group).distanceTo(center) > 0.01) return;
        const path = group.children.find((o) => o.isLineLoop && o.visible);
        const body = position(group.children.find((o) => o.isGroup)).sub(center);
        const attr = path.geometry.attributes.position;
        const points = Array.from({ length: attr.count }, (_, i) =>
          vector().fromBufferAttribute(attr, i).applyMatrix4(path.matrixWorld).sub(center),
        );
        const normal = points[0]
          .clone()
          .cross(points[Math.floor(attr.count / 4)])
          .normalize();
        let distance = Infinity;
        points.forEach((point, i) => {
          const segment = points[(i + 1) % attr.count].clone().sub(point);
          const delta = body.clone().sub(point);
          const t = Math.max(0, Math.min(1, delta.dot(segment) / segment.lengthSq()));
          distance = Math.min(distance, delta.addScaledVector(segment, -t).length());
        });
        rows.push({
          moon,
          degrees: (normal.angleTo(pole) * 180) / Math.PI,
          clearance: Math.min(...points.map((p) => p.length())) - rings.geometry.parameters.outerRadius,
          planeError: Math.abs(body.dot(normal)),
          distance,
        });
      });
      return rows;
    }, planet);
    console.table(rows);
    assert.equal(rows.length, planet === 'saturn' ? 8 : 5);
    for (const row of rows) {
      assert.ok(row.clearance > 0 && row.planeError < 1e-6 && row.distance < 0.002, row.moon);
    }
    for (const [moon, degrees] of Object.entries(expected)) {
      assert.ok(Math.abs(rows.find((r) => r.moon === moon).degrees - degrees) < 0.006, moon);
    }
  }
  const reference = { mimas: 1.56963, tethys: 1.09288, iapetus: 15.7017 };
  await page.goto('/planets/saturn?pilot=1&shot=ring-plane');
  await measure('saturn', reference);
  await page.goto('/planets/uranus?pilot=1');
  await measure('uranus', { miranda: 4.425 });
  await page.goto('/planets/saturn');
  const select = (name) => page.getByRole('radio', { name, exact: true }).evaluate((b) => b.click());
  const show = name => page.getByRole('button', { name, exact: true }).click();
  await show('Change view');
  await select('Orrery');
  await show('Time controls');
  await select('Paused');
  for (const date of ['2014-08-14', '2026-12-16']) {
    await page.locator('#time-controls-date').evaluate((e, d) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, d);
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }, date);
    await measure('saturn', date.startsWith('2014') ? reference : { iapetus: 15.812 });
  }
  await show('Change view');
  await select('Explore');
  await measure('saturn', reference);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

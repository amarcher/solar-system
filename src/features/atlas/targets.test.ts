import { abell, abellSpots } from './abell';
import { mosaicGeometry, orion, orionDivider, orionFit, orionPair } from './mosaics';
import { adjacentPhoto, archiveRequest, reportImage } from './targets';
import { romanPixelToEquatorial } from '../../data/romanGalacticCenter';
import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { equatorialToCartesian } from '../../astronomy/celestialCoordinates';
import { Atlas, atlasRequest, mosaicRequest, fields, reportField } from './targets';

it.each(fields)('centers $name in a north-up, east-left chart', (field) => {
  const atlas = new Atlas(field);
  const project = (ra: number, dec: number) =>
    new Vector3(...equatorialToCartesian(ra, dec)).project(atlas.camera(0.52));
  expect(project(field.ra, field.dec).x).toBeCloseTo(0, 8);
  expect(project(field.ra, field.dec).y).toBeCloseTo(0, 8);
  expect(project(field.ra + 1, field.dec).x).toBeLessThan(0);
  expect(project(field.ra, field.dec + 1).y).toBeGreaterThan(0);
  atlas.drag(50, 0, 700);
  const moved = project(field.ra, field.dec).x;
  expect(moved).toBeGreaterThan(0);
  atlas.zoom(0.5);
  expect(project(field.ra, field.dec).x).toBeGreaterThan(moved);
  atlas.reset();
  expect(project(field.ra, field.dec).x).toBeCloseTo(0, 8);
});
it('matches only cataloged fields and explicit requests', () => {
  expect(reportField('A new telescope', 'A view into the Coalsack Nebula.')?.id).toBe('coalsack');
  expect(reportField('Roman reveals Milky Way heart', '')?.id).toBe('galactic-center');
  expect(reportField('Orion launches', 'The crew heads to the Moon')).toBeUndefined();
  expect(atlasRequest('Show me M42 in the sky')?.id).toBe('orion');
  expect(atlasRequest('Find Sagittarius A*')?.id).toBe('galactic-center');
  expect(atlasRequest('Show me that', fields[2])).toBe(fields[2]);
  expect(atlasRequest("Don't show me that", fields[2])).toBeUndefined();
  expect(atlasRequest('Find the Orion Nebula and go to Mars')).toBeUndefined();
});

it('opens only matching instrument and target pairs', () => {
  expect(mosaicRequest('Can we see Roman’s image of the Galactic center?')?.id).toBe('galactic-center');
  expect(mosaicRequest('Show us the Hubble mosaic of M42')?.id).toBe('orion');
  expect(mosaicRequest('The Roman telescope')).toBeUndefined();
  expect(mosaicRequest('Open the Roman image of the Orion Nebula', fields[2])?.id).toBe('roman-orion');
  expect(mosaicRequest('Show me the Roman image', fields[1])?.id).toBe('roman-orion');
  expect(mosaicRequest('Show me the Roman image', fields[2])).toBe(fields[2]);
  expect(mosaicRequest("Don't open the Roman image", fields[2])).toBeUndefined();
});

it('flies to the published Hubble frame and restores the previous chart exactly', () => {
  const atlas = new Atlas(fields[1]);
  atlas.pan(2, 1);
  atlas.zoom(0.7);
  const before = atlas.camera(1.5);
  const matrix = before.matrixWorld.clone();
  const fov = before.fov;
  atlas.setExposure('photo');
  const now = performance.now();
  const middle = atlas.camera(1.5, now + 775).fov;
  expect(middle).toBeGreaterThan(1);
  expect(middle).toBeLessThan(10);
  const close = atlas.camera(1.5, now + 1700);
  expect(close.fov * 1.5).toBeCloseTo(30.03 / 60, 7);
  const center = new Vector3(...equatorialToCartesian(83.79054167, -5.41397778)).project(close);
  expect(center.x).toBeCloseTo(0, 6);
  expect(center.y).toBeCloseTo(0, 6);
  atlas.zoom(0.5);
  atlas.drag(10000, 10000, 500);
  atlas.camera(1.5);
  expect(atlas.plate.x).toBeCloseTo(-0.25);
  expect(atlas.plate.y).toBeCloseTo(-1 / 3);
  atlas.setExposure('map');
  const restored = atlas.camera(1.5, performance.now(), true);
  expect(restored.fov).toBe(fov);
  expect(restored.matrixWorld.equals(matrix)).toBe(true);
});

it.each([0.46, 1.5, 2.4])(
  'keeps the Roman frame registered in published orientation at aspect %s',
  (aspect) => {
    const atlas = new Atlas(fields[2]);
    const center = new Vector3(...equatorialToCartesian(atlas.field.ra, atlas.field.dec));
    atlas.setExposure('photo');
    atlas.locateTarget();
    const eye = atlas.camera(aspect, performance.now(), true);
    const projected = center.clone().project(eye);
    expect(Math.abs(projected.x)).toBeLessThan(0.001);
    expect(Math.abs(projected.y)).toBeLessThan(0.001);
    const pixel = (x: number, y: number) =>
      new Vector3(...equatorialToCartesian(...romanPixelToEquatorial(x, y))).project(eye);
    expect(pixel(800, 1247).x).toBeGreaterThan(0);
    expect(pixel(714, 1300).y).toBeLessThan(0);
    for (const sign of [-1, 1]) {
      atlas.drag(1e5 * sign, -1e5 * sign, 750);
      atlas.camera(aspect, performance.now(), true);
      const height = atlas.plate.height(aspect);
      expect(Math.abs(atlas.plate.x) + (height * aspect) / 2).toBeLessThan(0.431);
      expect(Math.abs(atlas.plate.y) + height / 2).toBeLessThan((0.431 * 2000) / 1809);
    }
  },
);

it('ties the exploding-star release to its own Hubble image and keeps other reports separate', () => {
  const title = 'Hubble captures an exploding star';
  const sn = fields.find((f) => f.id === 'sn2023ono')!;
  const link = new Atlas(sn).plate.image!.source;
  expect(reportField(title, '', link)).toBe(sn);
  expect(reportField(title, '', link + 'another')).toBeUndefined();
  expect(atlasRequest('Show me the exploding star', sn)).toBe(sn);
  expect(atlasRequest('Find SN 2023ono')).toBe(sn);
  expect(atlasRequest('Find the supernova')).toBeUndefined();
  expect(mosaicRequest('Open the Hubble image of the supernova', sn)).toBe(sn);
  expect(mosaicRequest('Open the Roman image of the supernova', sn)).toBeUndefined();
});

it.each([0.46, 1.6, 2.4])('projects SN 2023ono within a pixel of the blue source at aspect %s', (aspect) => {
  const atlas = new Atlas(fields.find((f) => f.id === 'sn2023ono')!);
  atlas.setExposure('photo');
  const point = new Vector3(...equatorialToCartesian(atlas.field.ra, atlas.field.dec));
  const screen = point.clone().project(atlas.camera(aspect, performance.now(), true));
  const half = 256 * atlas.plate.height(aspect);
  expect(Math.hypot(256 + screen.x * aspect * half - 264.04, 226 - screen.y * half - 236.2)).toBeLessThan(1);
  atlas.zoom(0.25);
  atlas.drag(10000, -10000, 500);
  atlas.camera(aspect);
  const height = atlas.plate.height(aspect);
  expect(Math.abs(atlas.plate.x) + (height * aspect) / 2).toBeLessThanOrEqual(0.5);
  expect(Math.abs(atlas.plate.y) + height / 2).toBeLessThanOrEqual(226 / 512);
  atlas.locateTarget();
  const located = point.project(atlas.camera(aspect));
  expect(Math.hypot(located.x, located.y)).toBeLessThan(0.002);
});

it('separates the Hubble release in Cygnus from the southern Coalsack', () => {
  const link = 'https://science.nasa.gov/missions/hubble/hubble-reveals-the-darker-side-of-star-formation/';
  const north = reportField('Star formation', 'Coalsack Nebula', link)!;
  expect(north.id).toBe('northern-coalsack');
  expect(reportField('', '', 'https://www.nasa.gov/image-article/northern-coalsack-nebula/')).toBe(north);
  expect(reportField('Coalsack', 'Northern Coalsack in Cygnus')).toBe(north);
  expect(atlasRequest('Find the Northern Coalsack Nebula')).toBe(north);
  expect(atlasRequest('Find the Southern Coalsack Nebula')?.id).toBe('coalsack');
  expect(mosaicRequest('Show me the Hubble image of the Northern Coalsack')).toBe(north);
  expect(mosaicRequest('Show me the Hubble image of the southern Coalsack')).toBeUndefined();
  const atlas = new Atlas(north);
  atlas.setExposure('photo');
  const eye = atlas.camera(1.5, performance.now(), true);
  const pole = new Vector3(...equatorialToCartesian(north.ra, north.dec + 0.01)).project(eye);
  expect(Math.atan2(-pole.x * eye.aspect, pole.y) * 180 / Math.PI).toBeCloseTo(11.08, 2);
  expect(eye.fov * eye.aspect * 60).toBeCloseTo(3.28, 2);
  expect(atlas.locateGlobule()).toBe(0);
  expect(atlas.plate.x).toBeLessThan(0);
  expect(atlas.locateGlobule()).toBe(1);
  expect(atlas.plate.x).toBeGreaterThan(0);
  atlas.setExposure('map');
  expect(atlas.locateGlobule()).toBeUndefined();
});

it.each([.48, 1.6])('pins a zoom to the moving midpoint of a pinch at aspect %s', aspect => {
  const atlas = new Atlas(fields[1]);
  atlas.setExposure('photo');
  atlas.camera(aspect, performance.now(), true);
  const before = atlas.plate.height(aspect);
  atlas.zoom(.4, .16, -.12, .13, -.08);
  atlas.camera(aspect, performance.now(), true);
  const after = atlas.plate.height(aspect);
  expect(atlas.plate.x + .13 * after).toBeCloseTo(.16 * before);
  expect(atlas.plate.y - .08 * after).toBeCloseTo(-.12 * before);
  const { x, y, scale } = atlas.plate;
  atlas.setExposure('map');
  atlas.pan(12, 9);
  atlas.setExposure('loading');
  atlas.setExposure('photo');
  expect(atlas.plate).toMatchObject({ x, y, scale });
  atlas.reset();
  expect(atlas.plate.scale).toBe(1);
});

it('accepts only bounded plate coordinates and positive magnification', () => {
  const atlas = new Atlas(fields[1]);
  for (const invalid of ['0,0,7', '0,0,0', '0,0,1.5,1', '0,1,2', '-1,0,2', '0,,3', 'NaN,0,1', '0,0,1e9']) {
    atlas.restoreCrop(invalid);
    expect(atlas.plate).toMatchObject({ x: 0, y: 0, scale: 1 });
  }
  atlas.restoreCrop('0.00000001,-0.12,2.5');
  expect(atlas.plate).toMatchObject({ x: 1e-8, y: -.12, scale: 2.5 });
});

it('keeps a shared portrait detail centered when a wider display needs more zoom', () => {
  const atlas = new Atlas(fields[1]);
  atlas.restoreCrop('0.3,0,1.5');
  atlas.setExposure('photo');
  atlas.camera(1.6, performance.now(), true);
  expect(atlas.plate.x).toBeCloseTo(.3);
  expect(atlas.plate.scale).toBeCloseTo(2.5);
  atlas.zoom(2);
  atlas.camera(1.6, performance.now(), true);
  expect(atlas.plate.scale).toBeCloseTo(1.25);
});

it('retains one outgoing view while loading and releases it on success, cancellation or failure', () => {
  const orion = new Atlas(fields[1]);
  orion.setExposure('photo');
  orion.zoom(.5);
  orion.pan(2,3);
  for (const state of ['map','error','photo'] as const) {
    const next = orion.browse('sn2023ono')!;
    expect(next.previous).toBe(orion);
    expect(next.browse('galactic-center')).toBeUndefined();
    next.setExposure(state);
    expect(next.previous).toBeUndefined();
    if (state === 'photo') {
      const returned = next.browse('orion')!;
      expect(returned.plate).toMatchObject({ x: orion.plate.x, y: orion.plate.y, scale: 2 });
    }
  }
});

it.each([0.46, 1.55])('keeps the registered galaxy at the optical center at aspect %s', (aspect) => {
  const field = mosaicRequest('Show me the Roman image of Abell 3128')!;
  expect(reportField('Roman', '', abell.source)).toBe(field);
  expect(reportImage(abell.source + 'unrelated')).toBeUndefined();
  const atlas = new Atlas(field);
  atlas.setExposure('photo');
  const position = mosaicGeometry(abell).attributes.position;
  for (const spot of abellSpots) {
    atlas.locateTarget();
    const camera = atlas.camera(aspect, performance.now(), true);
    const topLeft = new Vector3().fromBufferAttribute(position, 0);
    const point = topLeft
      .clone()
      .lerp(new Vector3().fromBufferAttribute(position, 1), 0.5 + spot.x)
      .addScaledVector(
        new Vector3().fromBufferAttribute(position, 2).sub(topLeft),
        0.5 + spot.y / abell.ratio,
      );
    point.project(camera);
    expect(Math.hypot(point.x, point.y)).toBeLessThan(0.002);
    expect(atlas.detailBrief()).toContain(spot.name);
    const reopened = new Atlas(field);
    reopened.restoreCrop([spot.x, spot.y, atlas.plate.scale].map((n) => n.toFixed(8)).join(','));
    reopened.setExposure('photo');
    reopened.camera(aspect, performance.now(), true);
    expect(reopened.plate.x).toBeCloseTo(spot.x, 6);
  }
  atlas.locateTarget();
  atlas.camera(aspect, performance.now(), true);
  expect(atlas.plate.scale).toBe(1);
  atlas.locateTarget();
  atlas.camera(aspect, performance.now() + 700);
  atlas.drag(12, 8, 800);
  const zoom = atlas.plate.scale;
  atlas.camera(aspect, performance.now() + 3000);
  expect(atlas.plate.scale).toBe(zoom);
  expect(atlas.detailBrief()).toBe('');
});

it('opens story images at full exposure and keeps the sky zoom when returning from a map', () => {
  const atlas = Atlas.fromPhoto(fields.find(f => f.id === 'sn2023ono')!);
  expect(atlas.snapshot()).toBe('loading');
  atlas.setExposure('photo');
  atlas.camera(.46);
  expect(atlas.mix).toBe(1);
  atlas.setExposure('map');
  atlas.camera(.46, performance.now() + 2000);
  expect(atlas.mix).toBe(0);
  atlas.setExposure('loading');
  atlas.setExposure('photo');
  atlas.camera(.46, performance.now() + 500);
  expect(atlas.mix).toBeGreaterThan(0);
  expect(atlas.mix).toBeLessThan(1);
});

it.each([.46,1.65])('registers M42 in the Roman release and hides the mosaic edges at %s', aspect => {
  const field = mosaicRequest('Show me the Roman image of M42')!;
  expect(field.id).toBe('roman-orion');
  const view = new Atlas(field);
  view.setExposure('photo');
  const cam = view.camera(aspect, performance.now(), true);
  const height = view.plate.height(aspect);
  const mark = new Vector3(...equatorialToCartesian(83.82,-5.3875)).project(cam);
  // Independently projected through the published AVM reference pixel and CD matrix.
  expect((.5+mark.x*height*aspect/2)*1913).toBeCloseTo(1006.84,0);
  expect(1000-mark.y*height*1913/2).toBeCloseTo(991.04,0);
  view.zoom(.25);
  view.drag(9999,-9999,700);
  view.camera(aspect, performance.now(), true);
  expect(Math.abs(view.plate.x)+view.plate.height(aspect)*aspect/2).toBeLessThanOrEqual(.40001);
  expect(Math.abs(view.plate.y)+view.plate.height(aspect)/2).toBeLessThanOrEqual(.40001*2000/1913);
});

import { fornax, fornaxSpots, fornaxTiles } from './fornax';

it.each([.46,1.65])('aligns the Roman Fornax A plate and both nuclei at aspect %s', aspect=>{
  const field=mosaicRequest('Show me the Roman image of Fornax A')!;
  expect(reportField('Galaxy in flux','',fornax.source)).toBe(field);
  const atlas=new Atlas(field);
  atlas.setExposure('photo');
  const pos=mosaicGeometry(fornax).attributes.position;
  const topLeft=new Vector3().fromBufferAttribute(pos,0);
  for(const spot of fornaxSpots){
    atlas.locateTarget();
    const camera=atlas.camera(aspect,performance.now(),true);
    const core=topLeft.clone().lerp(new Vector3().fromBufferAttribute(pos,1),.5+spot.x)
      .addScaledVector(new Vector3().fromBufferAttribute(pos,2).sub(topLeft),.5+spot.y/fornax.ratio);
    if(spot===fornaxSpots[0]) expect(core.angleTo(new Vector3(...equatorialToCartesian(field.ra,field.dec)))).toBeLessThan(.00001);
    core.project(camera);
    expect(Math.hypot(core.x,core.y)).toBeLessThan(.002);
    expect(atlas.detailBrief()).toContain(spot.name);
  }
});

it('places each Roman landmark near the center of its native tile', () => {
  const { field, regions, tile } = fornaxTiles;
  fornaxSpots.forEach(({ x, y }, i) => {
    const [, , left, top] = regions[i].transform;
    expect(Math.abs((x + .5) * field[0] - left - tile[0] / 2)).toBeLessThan(16);
    expect(Math.abs((y / fornax.ratio + .5) * field[1] - top - tile[1] / 2)).toBeLessThan(16);
  });
});

it('keeps the comparison scoped to Orion and lets either telescope fill the same field', () => {
  expect(archiveRequest('Compare Hubble and Roman')).toBeUndefined();
  expect(archiveRequest('Compare the images', { image: abell })).toBeUndefined();
  expect(archiveRequest('Compare Hubble and Roman in Orion')).toBe('orion-pair');
  expect(archiveRequest('Compare both photos', { image: orion })).toBe('orion-pair');
  expect(adjacentPhoto({ image: orionPair }, -1)).toBe('orion');
  expect(adjacentPhoto({ image: orionPair }, 1)).toBe('roman-orion');
  expect(orionDivider('Stella, could you show me just Roman?')).toBe(0);
  expect(orionDivider('Hubble only')).toBe(1);
  expect(orionDivider('center the divider')).toBe(.5);
  expect(orionDivider('Does Roman only see infrared?')).toBeUndefined();
});

it('preserves a magnified Hubble crop and bounds the divider', () => {
  const view = new Atlas(fields.find(f => f.id === 'orion')!);
  view.setExposure('photo');
  view.zoom(.5);
  view.pan(2, 3);
  const pair = view.browse('orion-pair')!;
  expect(pair.plate).toMatchObject({ x: view.plate.x, y: view.plate.y, scale: 2 });
  pair.setSplit(1.5);
  expect(pair.split()).toBe(1);
  pair.setSplit(-1);
  expect(pair.split()).toBe(0);
  pair.setSplit(.25);
  pair.setSplit(NaN);
  expect(pair.split()).toBe(.25);
});

it('maps held-out stars to their Roman centroids and keeps all four corners on the raster', () => {
  const { a, b, x, y } = orionFit;
  const project = (u: number, v: number) => [x + a*u - b*v, y + b*u + a*v];
  for (const [u,v,i,j] of [
    [.1103148,.4413237,950.36779,1281.34455],
    [.3265473,.0874267,1156.31347,1168.76189],
    [.2033588,.00737767,1118.4509,1094.75015],
  ]) {
    const [px,py] = project(u,v);
    expect(Math.hypot(px-i,py-j)).toBeLessThan(.3);
  }
  for (const u of [-.5,.5]) for (const v of [-.5,.5]) {
    const [px,py] = project(u,v);
    expect(px > 0 && px < 1913 && py > 0 && py < 2000).toBe(true);
  }
});

it('keeps the APOD distinct from the related Webb observation and frames each feature', () => {
  const field = reportField('The Great Barred Spiral Galaxy', '')!;
  expect(field.id).toBe('ngc1365');
  expect(archiveRequest('Show me Webb’s image of NGC 1365')).toBe(field.id);
  expect(archiveRequest('Show me Webb’s image of Orion')).toBeUndefined();
  expect(mosaicRequest('Show me the Hubble image', field)).toBeUndefined();
  const atlas = Atlas.fromPhoto(field);
  atlas.setExposure('photo');
  for (const x of [1351 / 2026 - 0.5, 609 / 2026 - 0.5, 0]) {
    atlas.locateTarget();
    atlas.camera(1.6, performance.now() + 2500, true);
    expect(atlas.plate.x).toBeCloseTo(x);
  }
});

import { lmc, lmcSpots, lmcRequest } from './lmc';
import { lmcReport } from '../../data/lmc';

it.each([390/844, 16/9])('centers both Roman LMC landmarks at aspect %f', aspect => {
  const field = atlasRequest('Find the Large Magellanic Cloud')!;
  expect(field.id).toBe('lmc');
  expect(reportField('Roman', '', lmcReport.link)).toBe(field);
  expect(reportImage(lmcReport.link + 'unrelated')).toBeUndefined();
  expect(archiveRequest('Show me the Roman image of the LMC')).toBe('lmc');
  expect(lmcRequest('Why is the nebula purple?')).toBeUndefined();
  const atlas = new Atlas(field);
  atlas.setExposure('photo');
  const pos = mosaicGeometry(lmc).attributes.position;
  const topLeft = new Vector3().fromBufferAttribute(pos, 0);
  for (const spot of lmcSpots) {
    atlas.locateTarget();
    const eye = atlas.camera(aspect, performance.now(), true);
    const point = topLeft.clone().lerp(new Vector3().fromBufferAttribute(pos,1), .5+spot.x)
      .addScaledVector(new Vector3().fromBufferAttribute(pos,2).sub(topLeft), .5+spot.y/lmc.ratio);
    point.project(eye);
    expect(Math.hypot(point.x,point.y)).toBeLessThan(.002);
    expect(atlas.detailBrief()).toContain(spot.name);
  }
});

it('keeps the Snow Angel report separate from its Hubble field and cycles both stops', async () => {
  const { angel, angelReport, angelRequest } = await import('./snowAngel');
  const { storyPhoto } = await import('./targets');
  expect(reportImage(angelReport.link)).toBeUndefined();
  expect(storyPhoto(angelReport.link)).toMatchObject({ id: 's106', related: true });
  expect(storyPhoto(angelReport.link + 'other/')).toBeUndefined();
  const field = reportField('Sh 2-106', '')!;
  expect(field.id).toBe('s106');
  expect(archiveRequest('Show me the Hubble image of the Celestial Snow Angel')).toBe(field.id);
  expect(mosaicRequest('Show me the Roman image of S106')).toBeUndefined();
  expect(angel.width * 60).toBeCloseTo(2.873, 2);
  expect(angelRequest('Do not show me the right wing')).toBeUndefined();
  expect(angelRequest('Why does it have wings?')).toBeUndefined();
  expect(angelRequest('Stella, could you find the young star?')).toBe(0);
  expect(angelRequest('Right wing')).toBe(1);
  const atlas = Atlas.fromPhoto(field);
  atlas.setExposure('photo');
  for (const x of [-0.061, 0.17, 0]) {
    atlas.locateTarget();
    atlas.camera(1.6, performance.now() + 2500, true);
    expect(atlas.plate.x).toBeCloseTo(x);
  }
  expect(atlas.plate.scale).toBe(1);
});

import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Vector2, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { canyonGeometry, metre, readings, reliefCaption, sectionGeometry } from './melasModel';
import { archiveRequest, landmark, photoBrief, photoView, pointOut, titanPhotoSite } from './photoView';

const bytes = gunzipSync(readFileSync('public/terrain/melas.bin'));
const grid = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const view = () => photoView('melas', new Vector3(), new Vector3(0, 0, -1))!;

it('uses native sample centres, leaves every vertex above the base and closes the perimeter', () => {
  const mesh = canyonGeometry(grid);
  const pos = mesh.attributes.position;
  expect(pos.count).toBe(256 * 192);
  expect(pos.getZ(104 * 256 + 56) / metre).toBeCloseTo(4024);
  expect(pos.getZ(104 * 256 + 120) / metre).toBeCloseTo(-1606);
  mesh.computeBoundingBox();
  expect(mesh.boundingBox!.min.z).toBeGreaterThan(-0.048);
  const sides = sectionGeometry(mesh);
  expect(sides.index!.count).toBe(6 * 2 * (255 + 191));
  sides.dispose();
  mesh.dispose();
});

it('compares original MOLA elevations at both vertical scales and clears the pair', () => {
  const raised = view();
  raised.status = 'ready';
  raised.relief = { grid, raised: true, marks: [56, 120].map((i) => new Vector2(i / 255, 1 - 104 / 191)) };
  const flat = pointOut(raised, 'True scale')!;
  expect(flat.relief!.raised).toBe(false);
  expect(raised.relief!.raised).toBe(true);
  for (const plate of [flat, raised]) {
    expect(readings(plate.relief!).map((p) => p.elevation)).toEqual([4024, -1606]);
    expect(reliefCaption(plate.relief!)).toContain('5.63 km');
    expect(photoBrief(plate)).toContain('5.63 km');
    expect(titanPhotoSite(plate)).toBeUndefined();
    expect(landmark(plate)).toBeUndefined();
  }
  expect(pointOut(flat, 'clear points')!.relief!.marks).toEqual([]);
});

it('only opens on request and reports unavailable data without measurements', () => {
  expect(archiveRequest('Show me Valles Marineris')).toBe('melas');
  expect(archiveRequest('How deep is Valles Marineris?')).toBeUndefined();
  const failed = view();
  failed.status = 'failed';
  expect(photoBrief(failed)).toContain('unavailable');
  expect(pointOut(failed, 'raise the terrain')).toBeUndefined();
});

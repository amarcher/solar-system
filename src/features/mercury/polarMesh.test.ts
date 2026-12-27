import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PlaneGeometry } from 'three';
import { expect, it } from 'vitest';
import { readPolar, size } from './polar';
import { polarMesh } from './polarMesh';

it.each(['shackleton', 'prokofiev'])('preserves the complete %s polar surface', async site => {
  const bytes = gunzipSync(readFileSync('public/terrain/' + site + '.bin'));
  const { height } = readPolar(Uint8Array.from(bytes).buffer);
  const lunar = site === 'shackleton';
  const original = new PlaneGeometry(2, 2, size - 1, size - 1);
  original.rotateX(-Math.PI / 2);
  for (let i = 0; i < height.length; i++)
    original.attributes.position.setY(i, lunar ? height[i] / 32000 : (4 * (height[i] + 4200)) / 80000);
  original.computeVertexNormals();
  for (const xr of [false, true]) {
    const mesh = await polarMesh(height, lunar, size, xr);
    for (const key of ['position', 'normal', 'index'] as const) {
      const expected = key === 'index' ? original.index! : original.attributes[key];
      expect(mesh[key].length).toEqual(expected.array.length);
      expect(mesh[key].findIndex((v, i) => v !== expected.array[i]), key).toEqual(-1);
    }
  }
  original.dispose();
});

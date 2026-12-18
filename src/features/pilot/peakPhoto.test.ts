import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { MeshStandardMaterial, Texture, TextureLoader, Vector2 } from 'three';
import { peakPhotos, photoPixel } from './peakPhoto';
import { columns, rows } from './peak';

it('registers the NAC summit and crop corners in the common equirectangular frame', () => {
  for (const [x, y] of [
    [0, 0],
    [1539, 1607],
    [columns - 1, rows - 1],
  ]) {
    const pixel = photoPixel(x, y, new Vector2());
    expect(-11841.6 + (12160 + pixel.x) * 0.8).toBeCloseTo(-11842 + (4864 + x + 0.5) * 2, 7);
    expect(-1284704.8 - (32940 + pixel.y) * 0.8).toBeCloseTo(-1284704 - (13176 + y + 0.5) * 2, 7);
  }
});

it('packages a complete set of padded source tiles and the downsampled mosaic', () => {
  function dimensions(file: string) {
    const data = readFileSync('public/terrain/tycho-photo/' + file + '.webp');
    expect(data.toString('ascii', 8, 16)).toBe('WEBPVP8 ');
    return [data.readUInt16LE(26) & 16383, data.readUInt16LE(28) & 16383];
  }
  expect(dimensions('overview')).toEqual([1536, 3328]);
  for (let y = 0; y < 13; y++)
    for (let x = 0; x < 6; x++) expect(dimensions(x + '-' + y)).toEqual([1312, 1312]);
});

it('reuses a photo within a tile and evicts it when the camera moves away', () => {
  const textures: Texture[] = [];
  const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => {
    const t = new Texture<HTMLImageElement>();
    textures.push(t);
    return t;
  });
  const base = new MeshStandardMaterial();
  try {
    const atlas = peakPhotos(base);
    const far = atlas.material(0, 0, 16, 0);
    expect(load).toHaveBeenCalledTimes(1);
    const near = atlas.material(1536, 1600, 1, 0);
    expect(near).not.toBe(far);
    expect(atlas.material(1536, 1664, 1, 0)).toBe(near);
    expect(load).toHaveBeenCalledTimes(2);
    expect(load.mock.calls[1][0]).toBe('/terrain/tycho-photo/3-3.webp');
    const release = vi.spyOn(textures[1], 'dispose');
    atlas.trim();
    expect(release).not.toHaveBeenCalled();
    expect(atlas.material(1536, 1600, 1, 900 ** 2)).toBe(far);
    atlas.trim();
    expect(release).toHaveBeenCalledOnce();
    atlas.dispose();
  } finally {
    load.mockRestore();
    base.dispose();
  }
});

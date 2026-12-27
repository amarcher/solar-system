import { afterEach, expect, it, vi } from 'vitest';
import { Texture } from 'three';
import { queueRoomMap, stageRoomMap, loadWebMap, loadRoomMap, prepareRoomMap, disposeMap } from './roomTexture';
const url = 'https://cdn.example.org/textures/2k/earth_diffuse.jpg';
function startingMap(width = 2048) {
  const t = new Texture();
  t.image = { width, height: 1024 };
  return t;
}
function canvas() {
  const operations: string[] = [];
  const bitmap = { close: vi.fn() };
  const drawImage = vi.fn(() => {
    operations.push('draw');
  });
  const context = {
    translate: vi.fn(() => {
      operations.push('translate');
    }),
    scale: vi.fn(() => {
      operations.push('flip');
    }),
    drawImage,
    isContextLost: vi.fn(() => false),
  };
  const transfer = vi.fn(() => bitmap);
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext() {
        return context;
      }
      transferToImageBitmap() {
        return transfer();
      }
    },
  );
  return { context, operations, bitmap, transfer };
}
afterEach(() => vi.unstubAllGlobals());
it('stages the original size and applies the vertical flip exactly once', () => {
  const { context, operations, bitmap, transfer } = canvas();
  const t = startingMap();
  const image = t.image;
  prepareRoomMap(t, url);
  prepareRoomMap(t, url);
  expect(operations).toEqual(['translate', 'flip', 'draw']);
  expect(context.translate).toHaveBeenCalledWith(0, 1024);
  expect(context.scale).toHaveBeenCalledWith(1, -1);
  expect(context.drawImage).toHaveBeenCalledWith(image, 0, 0);
  expect(t.image).toBe(bitmap);
  expect(t.flipY).toBe(false);
  expect(transfer).toHaveBeenCalledOnce();
  expect(bitmap.close).not.toHaveBeenCalled();
  disposeMap(t);
  disposeMap(t);
  expect(bitmap.close).toHaveBeenCalledOnce();
});
it('retains ordinary loaders for unrelated images, moon layers and unavailable contexts', () => {
  const { context, transfer } = canvas();
  const t = startingMap();
  const original = t.image;
  prepareRoomMap(t, '/textures/2k/lro_moon_diffuse.jpg');
  prepareRoomMap(startingMap(1024), url);
  prepareRoomMap(t, '/news/earth_diffuse.jpg');
  expect(context.drawImage).not.toHaveBeenCalled();
  context.isContextLost.mockReturnValueOnce(true);
  prepareRoomMap(t, url);
  expect(transfer).not.toHaveBeenCalled();
  transfer.mockImplementationOnce(() => {
    throw Error('GPU unavailable');
  });
  prepareRoomMap(t, url);
  vi.stubGlobal('OffscreenCanvas', undefined);
  prepareRoomMap(t, url);
  expect(t.image).toBe(original);
  expect(t.flipY).toBe(true);
  expect(t.version).toBe(0);
});
it('leaves unflipped images alone and releases only its own bitmap', () => {
  const { operations, bitmap } = canvas();
  const t = startingMap();
  t.flipY = false;
  prepareRoomMap(t, '/textures/2k/earth_clouds.jpg');
  expect(operations).toEqual(['draw']);
  disposeMap(startingMap());
  expect(bitmap.close).not.toHaveBeenCalled();
  disposeMap(t);
  expect(bitmap.close).toHaveBeenCalledOnce();
});

it.each([url, '/textures/2k/earth_clouds.jpg',
  '/textures/1k/titan_diffuse.jpg', '/textures/1k/europa_diffuse.jpg', '/textures/1k/hydra_diffuse.jpg',
  ...['titan', 'mimas', 'enceladus', 'dione', 'rhea', 'tethys', 'iapetus', 'hyperion', 'europa', 'lro_moon']
    .map(name => '/textures/2k/' + name + '_diffuse.jpg'), '/textures/skybox/galaxy_milky_way_2k.jpg', '/textures/skybox/galaxy_milky_way_4k.jpg',
  '/textures/hubble/jupiter-2019.png'])('decodes %s once and keeps ownership until eviction', async path => {
  const data = new Blob(['map']);
  const bitmap = { close: vi.fn() };
  const decode = vi.fn().mockResolvedValue(bitmap);
  vi.stubGlobal('createImageBitmap', decode);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, blob: async () => data }));
  const fallback = vi.fn();
  const t = await loadRoomMap(path, fallback);
  expect(fetch).toHaveBeenCalledWith(path);
  expect(decode).toHaveBeenCalledWith(data, { imageOrientation: 'flipY' });
  expect(fallback).not.toHaveBeenCalled();
  expect(t.image).toBe(bitmap);
  expect(t.flipY).toBe(false);
  expect(t.version).toBe(1);
  expect(bitmap.close).not.toHaveBeenCalled();
  disposeMap(t);
  disposeMap(t);
  expect(bitmap.close).toHaveBeenCalledOnce();
});

it('keeps the original loader on decode failure and skips unrelated maps', async () => {
  const t = startingMap();
  const fallback = vi.fn().mockResolvedValue(t);
  const path = '/textures/hubble/jupiter-2019.png';
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('image')));
  vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(Error('decode failed')));
  expect(await loadRoomMap(path, fallback)).toBe(t);
  expect(await loadRoomMap('/textures/2k/other.jpg', fallback)).toBe(t);
  vi.stubGlobal('createImageBitmap', undefined);
  expect(await loadRoomMap(path, fallback)).toBe(t);
  expect(fetch).toHaveBeenCalledOnce();
  expect(fallback).toHaveBeenCalledTimes(3);
  expect(t.flipY).toBe(true);
});

it('decodes the web cloud map with a single flip and releases the bitmap on eviction', async () => {
  const bitmap = { close: vi.fn() };
  const decode = vi.fn().mockResolvedValue(bitmap);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('clouds')));
  vi.stubGlobal('createImageBitmap', decode);
  const map = await loadWebMap('clouds.png',vi.fn());
  expect(decode).toHaveBeenCalledWith(expect.any(Blob), {imageOrientation:'flipY',premultiplyAlpha:'none'});
  expect(map.image).toBe(bitmap);
  expect(map.flipY).toBe(false);
  disposeMap(map);
  expect(bitmap.close).toHaveBeenCalledOnce();
});

it('keeps the HTML image fallback for unsupported bitmaps without retrying a failed network request', async () => {
  const fallback = vi.fn().mockResolvedValue(startingMap());
  vi.stubGlobal('createImageBitmap',vi.fn().mockRejectedValue(Error('unsupported')));
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(new Response('clouds')).mockResolvedValueOnce(new Response(null,{status:404})));
  expect((await loadWebMap('clouds.png',fallback)).flipY).toBe(true);
  await expect(loadWebMap('missing.png',fallback)).rejects.toThrow('unavailable');
  expect(fallback).toHaveBeenCalledOnce();
});

it('stages one map per call, skipping duplicates, evictions and other textures', () => {
  const gl = { initTexture: vi.fn() };
  const first = startingMap(), second = startingMap(), gone = startingMap();
  queueRoomMap(gone, url);
  disposeMap(gone);
  queueRoomMap(startingMap(), '/news/earth_diffuse.jpg');
  queueRoomMap(first, url);
  queueRoomMap(first, url);
  queueRoomMap(second, '/textures/2k/earth_clouds.jpg');
  stageRoomMap(gl);
  expect(gl.initTexture.mock.calls).toEqual([[first]]);
  stageRoomMap(gl);
  stageRoomMap(gl);
  expect(gl.initTexture.mock.calls).toEqual([[first], [second]]);
});

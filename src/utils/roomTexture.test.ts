import { afterEach, expect, it, vi } from 'vitest';
import { Texture } from 'three';
import { prepareRoomMap, disposeMap } from './roomTexture';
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
  prepareRoomMap(t, '/textures/2k/moon_diffuse.jpg');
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

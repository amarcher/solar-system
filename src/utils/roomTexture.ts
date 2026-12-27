import { Texture, type WebGLRenderer } from 'three';

// Opaque equirectangular maps in the opening tabletop.
const roomMap =
  /\/textures\/2k\/(?:(?:mercury|venus|earth|mars|jupiter|saturn|uranus|neptune|pluto|ceres)_diffuse|earth_clouds)\.jpg$/;
const owned = new WeakMap<Texture, ImageBitmap>();

// Moon families become visible together. Decode their JPEGs before the first
// stereo draw so WebGL doesn't synchronously decode a whole family at once.
const bodyMap = /\/textures\/[12]k\/[a-z_]+_diffuse\.jpg$/;

// The full-size sky and cloud maps arrive during flight. Drawing the
// 3600px PNG through a canvas can itself block several headset frames.
// Decode the encoded bytes asynchronously with the WebGL orientation.
const flightMap = /\/textures\/(?:skybox\/galaxy_milky_way_[24]k\.jpg|hubble\/jupiter-2019\.png)$/;

function adopt(texture: Texture, bitmap: ImageBitmap) {
  owned.set(texture, bitmap);
  texture.image = bitmap;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

// The web globe uses full-size night lights and Hubble clouds. Decode the source bytes
// off the render path and avoid repeating failed network requests.
export async function loadWebMap(url: string, fallback: () => Promise<Texture>) {
  if (typeof createImageBitmap !== 'function') return fallback();
  const response = await fetch(url);
  if (!response.ok) throw Error('Map unavailable');
  const blob = await response.blob();
  try {
    const bitmap = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none' });
    return adopt(new Texture(), bitmap);
  } catch {
    return fallback();
  }
}

export async function loadRoomMap(url: string, fallback: () => Promise<Texture>) {
  if ((bodyMap.test(url) || roomMap.test(url) || flightMap.test(url)) && typeof createImageBitmap === 'function') {
    try {
      const response = await fetch(url);
      if (response.ok) {
        const bitmap = await createImageBitmap(await response.blob(), { imageOrientation: 'flipY' });
        return adopt(new Texture(), bitmap);
      }
    } catch {
      // Fetch or bitmap decode unavailable. Keep the original image loader.
    }
  }
  const texture = await fallback();
  prepareRoomMap(texture, url);
  return texture;
}

/** Stage the first upload while each JPEG arrives, before the first stereo
 * draw needs all of them at once. ImageBitmap ignores UNPACK_FLIP_Y_WEBGL,
 * so apply the texture's vertical flip exactly once, without resampling. */
export function prepareRoomMap(texture: Texture, url: string) {
  if (!roomMap.test(url) || typeof OffscreenCanvas === 'undefined' || owned.has(texture)) return;
  const image = texture.image as HTMLImageElement;
  if (image.width !== 2048 || image.height !== 1024) return;
  try {
    const canvas = new OffscreenCanvas(image.width, image.height);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx || typeof canvas.transferToImageBitmap !== 'function') return;
    if (texture.flipY) {
      ctx.translate(0, image.height);
      ctx.scale(1, -1);
    }
    ctx.drawImage(image, 0, 0);
    if (ctx.isContextLost?.()) return;
    adopt(texture, canvas.transferToImageBitmap());
  } catch {
    // Keep the loaded JPEG if this browser cannot transfer the surface.
  }
}

// Use the tracking wait to stage one decoded tabletop map per stereo frame.
// Three reuses these uploads. Late arrivals still draw via the normal path.
const pending = new Set<Texture>();

export function queueRoomMap(texture: Texture, url: string) {
  if (roomMap.test(url)) pending.add(texture);
}

export function stageRoomMap(gl: Pick<WebGLRenderer, 'initTexture'>) {
  const texture = pending.values().next().value;
  if (!texture) return;
  pending.delete(texture);
  gl.initTexture(texture);
}

export function disposeMap(texture: Texture) {
  pending.delete(texture);
  texture.dispose();
  owned.get(texture)?.close();
  owned.delete(texture);
}

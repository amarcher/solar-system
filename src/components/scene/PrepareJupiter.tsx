import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import type { Texture } from 'three';
import { getBodyTexture, jupiterCloudMap } from '../../data/textureManifest';
import { useGraphicsQuality } from '../../performance/useGraphicsQuality';
import { useTexturePath } from '../../utils/textures';

// Hold the exact same store entry the destination will use. Let the
// store own disposal even if the visitor leaves during image.decode().
function Stage({ path, queue }: { path: string; queue: Set<Texture> }) {
  const texture = useTexturePath(path);
  useEffect(() => {
    if (!texture) return;
    let live = true;
    const image = texture.image;
    const enqueue = () => {
      if (live) queue.add(texture);
    };
    if (image instanceof HTMLImageElement && image.decode) void image.decode().then(enqueue, () => {});
    else enqueue();
    return () => {
      live = false;
      queue.delete(texture);
    };
  }, [texture, queue]);
  return null;
}
export function PrepareJupiter() {
  const { settings, preference } = useGraphicsQuality();
  const [queue] = useState(() => new Set<Texture>());
  // Never upload the entire batch in one draw. Leave three ordinary
  // frames between uploads, and yield entirely during slow frames.
  const wait = useRef(4);
  useFrame(({ gl }, dt) => {
    if (wait.current > 0) {
      wait.current--;
      return;
    }
    if (dt > 0.035 || document.hidden || gl.getContext().isContextLost()) return;
    const texture = queue.values().next().value;
    if (texture) {
      queue.delete(texture);
      gl.initTexture(texture);
      wait.current = 3;
    }
  });
  const paths = ['jupiter', 'io', 'europa', 'ganymede'].map(
    (id) => getBodyTexture(id, { maxWidth: settings.bodyWidth })!.path,
  );
  paths.push(
    preference === 'detailed' && settings.skyWidth >= 4096
      ? '/textures/skybox/galaxy_milky_way_4k.jpg'
      : '/textures/skybox/galaxy_milky_way_2k.jpg',
  );
  if (settings.bodyWidth >= 2048) paths.push(jupiterCloudMap.variants[0].path);
  return paths.map((path) => <Stage key={path} path={path} queue={queue} />);
}

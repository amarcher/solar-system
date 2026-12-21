import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import type { Texture } from 'three';
import type { Moon } from '../../types/celestialBody';
import { earthNightMap, getBodyTexture, jupiterCloudMap } from '../../data/textureManifest';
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
function StageMaps({ paths, gap = 3 }: { paths: string[]; gap?: number }) {
  const [queue] = useState(() => new Set<Texture>());
  // Yield during slow frames. A flight has a short window before
  // the destination first enters the frustum, so use a smaller gap.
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
      wait.current = gap;
    }
  });
  return paths.map((path) => <Stage key={path} path={path} queue={queue} />);
}

export function PrepareJupiter({ background = [] }: { background?: readonly { id: string }[] }) {
  const { settings, preference } = useGraphicsQuality();
  const paths = ['jupiter', 'io', 'europa', 'ganymede'].map(
    (id) => getBodyTexture(id, { maxWidth: settings.bodyWidth })!.path,
  );
  paths.push(
    preference === 'detailed' && settings.skyWidth >= 4096
      ? '/textures/skybox/galaxy_milky_way_4k.jpg'
      : '/textures/skybox/galaxy_milky_way_2k.jpg',
  );
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (settings.bodyWidth >= 2048 && navigator.onLine && !saveData) paths.push(jupiterCloudMap.variants[0].path);
  // The ocean pass replaces the entire sky. Returning to the tidal model
  // also draws the distant planets on the first frame. Stage those same
  // maps through the one-upload queue instead of starting a second queue.
  if (background.length) {
    for (const { id } of background) {
      const path = getBodyTexture(id, { maxWidth: settings.bodyWidth })?.path;
      if (path && !paths.includes(path)) paths.push(path);
    }
    paths.push('/textures/2k/earth_clouds.jpg');
  }
  return <StageMaps paths={paths} gap={background.length ? 1 : 3} />;
}

// The destination meshes already request these maps, but Three normally
// waits until they all become visible together to upload them.
export function PrepareArrival({ planet, moons }: { planet: string; moons: Moon[] }) {
  const { settings } = useGraphicsQuality();
  const maxWidth = settings.bodyWidth;
  const paths: string[] = [];
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (maxWidth >= 2048 && !saveData) {
    if (planet === 'earth') paths.push(earthNightMap.variants[0].path);
    if (planet === 'jupiter' && navigator.onLine) paths.push(jupiterCloudMap.variants[0].path);
  }
  for (const moon of moons) {
    const map = getBodyTexture(moon.id, { maxWidth });
    if (map) paths.push(map.path);
  }
  return <StageMaps paths={paths} gap={1} />;
}

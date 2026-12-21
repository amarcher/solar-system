import { useEffect, useLayoutEffect, useState } from 'react';
import { SRGBColorSpace, TextureLoader, type Texture } from 'three';
import { daphnisCassini, panCassini, waveShadowsCassini } from '../../data/textureManifest';
import type { RingVisit } from './edge';
import { ringPhotos, type PanPlate, type RingPhoto } from './pan';

const sources = { pan: panCassini, daphnis: daphnisCassini, shadows: waveShadowsCassini };

export function PanPhoto({ view, plate, tap }: { view: RingVisit; plate: PanPlate; tap?: () => void }) {
  // Keep the last exposure on screen while the next JPEG is in flight.
  const [image, setImage] = useState<{ map: Texture; photo: RingPhoto }>();
  useEffect(() => {
    let live = true;
    const { photo } = plate;
    new TextureLoader().load(
      sources[photo].variants[0].path,
      (map) => {
        if (!live || view.plate !== plate) {
          map.dispose();
          return;
        }
        map.colorSpace = SRGBColorSpace;
        setImage({ map, photo });
      },
      undefined,
      () => {
        if (!live || view.plate !== plate) return;
        view.finishPhoto(plate, 'failed');
      },
    );
    return () => {
      live = false;
    };
  }, [view, plate]);
  useEffect(() => () => image?.map.dispose(), [image]);
  useLayoutEffect(() => {
    if (!image || image.photo !== plate.photo || view.plate !== plate) return;
    const { map, photo } = image;
    const { width, height } = sources[photo].variants[0];
    const target = ringPhotos[photo];
    const size = plate.close ? target.size : 1;
    map.repeat.set(size, size);
    map.offset.set(
      plate.close ? target.x / width - size / 2 : 0,
      plate.close ? 1 - target.y / height - size / 2 : 0,
    );
    view.finishPhoto(plate, 'ready');
  }, [image, view, plate, plate.close]);
  if (!image) return null;
  const width = view.tabletop ? 1.18 : 2;
  const asset = sources[image.photo].variants[0];
  return (
    <mesh
      name={'Cassini ' + ringPhotos[image.photo].id}
      position={[0, 0, -width]}
      onPointerDown={(e) => {
        e.stopPropagation();
        tap?.();
      }}
    >
      <planeGeometry args={[width, (width * asset.height) / asset.width]} />
      <meshBasicMaterial map={image.map} toneMapped={false} />
    </mesh>
  );
}

import { useEffect, useState } from 'react';
import { SRGBColorSpace, TextureLoader, type Texture } from 'three';
import { panCassini } from '../../data/textureManifest';
import type { RingVisit } from './edge';
import type { PanPlate } from './pan';

// One unmodified Cassini plate. Magnification samples the lower rendering
// around Pan (600, 563 in the 1003 × 739 source), retaining its aspect.
export function PanPhoto({ view, plate, tap }: { view: RingVisit; plate: PanPlate; tap?: () => void }) {
  const [image, setImage] = useState<Texture>();
  useEffect(() => {
    let live = true;
    const texture = new TextureLoader().load(
      panCassini.variants[0].path,
      (map) => {
        if (!live || view.plate !== plate) return;
        map.colorSpace = SRGBColorSpace;
        setImage(map);
        plate.status = 'ready';
        view.change?.();
      },
      undefined,
      () => {
        if (!live || view.plate !== plate) return;
        plate.status = 'failed';
        view.change?.();
      },
    );
    return () => {
      live = false;
      texture.dispose();
    };
  }, [view, plate]);
  useEffect(() => {
    if (!image) return;
    const size = plate.close ? 0.32 : 1;
    image.repeat.set(size, size);
    image.offset.set(plate.close ? 600 / 1003 - size / 2 : 0, plate.close ? 1 - 563 / 739 - size / 2 : 0);
  }, [image, plate.close]);
  if (!image || plate.status !== 'ready') return null;
  const width = view.tabletop ? 1.18 : 2;
  return (
    <mesh
      name="Cassini PIA07528"
      position={[0, 0, -width]}
      onPointerDown={(e) => {
        e.stopPropagation();
        tap?.();
      }}
    >
      <planeGeometry args={[width, (width * 739) / 1003]} />
      <meshBasicMaterial map={image} toneMapped={false} />
    </mesh>
  );
}

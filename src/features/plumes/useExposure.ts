import { useEffect, useLayoutEffect, useState } from 'react';
import { SRGBColorSpace, TextureLoader, type Texture } from 'three';
import type { Plumes } from './model';
import type { PlumePhoto } from './photos';

// Keep the previous image or the frozen simulation visible until decoding succeeds.
export function useExposure(model: Plumes) {
  const [image, setImage] = useState<{ map: Texture; photo: PlumePhoto }>();
  const photo = model.photo;
  useEffect(() => {
    if (!photo) return;
    let live = true;
    new TextureLoader().load(
      '/textures/cassini/' + photo.source.id + '.jpg',
      (map) => {
        if (!live || photo !== model.photo) return map.dispose();
        map.colorSpace = SRGBColorSpace;
        setImage({ map, photo });
      },
      undefined,
      () => {
        if (live) model.finishPhoto(photo, false);
      },
    );
    return () => {
      live = false;
    };
  }, [model, photo]);
  useLayoutEffect(() => {
    if (image && image.photo === model.photo && !image.photo.ready) model.finishPhoto(image.photo, true);
  }, [model, image]);
  useEffect(() => () => image?.map.dispose(), [image]);
  if (!photo && image) setImage(undefined);
  return photo ? image : undefined;
}

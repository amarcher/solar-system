import { ioPhotoRequest, ioPhotoBrief, type IoPhoto } from './ioPhotos';
import { useState } from 'react';
import { jupiterPhotoRequest, photoBrief, type JupiterPhotoView } from './opal';

export function useJupiterPhoto(
  enabled: boolean,
  clockContinues: boolean,
  dismissControls: () => void,
  selected?: IoPhoto,
) {
  const [plate, setPlate] = useState<IoPhoto>();
  const [view, choose] = useState<JupiterPhotoView>();
  const [status, report] = useState<'loading' | 'ready' | 'failed'>('loading');
  if (!enabled && view) choose(undefined);
  function close() {
    setPlate(undefined);
    choose(undefined);
  }
  function show(next: JupiterPhotoView, image?: IoPhoto) {
    if (!enabled) return;
    if (!view || image !== plate) report('loading');
    setPlate(image);
    if (!image) dismissControls();
    choose(next);
  }
  const brief =
    enabled && view
      ? plate
        ? ioPhotoBrief(plate, status, view !== 'full')
        : photoBrief(view, status, clockContinues)
      : undefined;
  function answer(message: string) {
    if (!enabled) return;
    if (!view && selected && ioPhotoRequest(message, selected)) {
      show('full', selected);
      return ioPhotoBrief(selected, 'loading', false);
    }
    const next = jupiterPhotoRequest(message, !!view);
    if (view && plate) {
      if (next === 'close' || /^(?:(?:go |take me )?back|return) to io[.!?]*$/i.test(message.trim())) {
        close();
        return 'Returned to the selected hot spot on Io.';
      }
      const zoom = /^(?:zoom in|get closer)[.!?]*$/i.test(message.trim());
      if (next === 'full' || zoom) {
        choose(zoom ? 'spot' : 'full');
        return ioPhotoBrief(plate, status, zoom);
      }
      return brief;
    }
    const returnToGlobe =
      view && clockContinues && /^(?:(?:go |take me )?back|return) to jupiter[.!?]*$/i.test(message.trim());
    if (next === 'close' || returnToGlobe) {
      close();
      return clockContinues
        ? 'Closed the Hubble mosaic. Returning to Jupiter.'
        : 'Closed the Hubble mosaic. Returning to your viewpoint.';
    }
    if (!next) return brief;
    show(next);
    return photoBrief(next, view ? status : 'loading', clockContinues);
  }
  return {
    brief,
    answer,
    show,
    close,
    dialog: enabled && view ? { plate, view, choose, report, close } : undefined,
  };
}

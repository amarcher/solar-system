import { ioPhotoRequest, ioPhotoBrief, type IoPhoto } from './ioPhotos';
import { useState } from 'react';
import { jupiterPhotoRequest, photoBrief, type JupiterPhotoView } from './opal';

export function useJupiterPhoto(
  enabled: boolean,
  clockContinues: boolean,
  dismissControls: () => void,
  selected?: IoPhoto,
  startWithEarth = false,
) {
  const [plate, setPlate] = useState<IoPhoto>();
  const [view, choose] = useState<JupiterPhotoView | undefined>(startWithEarth ? 'earth' : undefined);
  const [position, setPosition] = useState(1);
  const [status, report] = useState<'loading' | 'ready' | 'failed'>('loading');
  if (!enabled && view) choose(undefined);
  function close() {
    setPlate(undefined);
    choose(undefined);
  }
  function show(next: JupiterPhotoView, image?: IoPhoto) {
    if (!enabled) return;
    if (!view || image !== plate || (next === 'earth') !== (view === 'earth')) report('loading');
    setPlate(image);
    if (next === 'earth') setPosition(1);
    if (!image) dismissControls();
    choose(next);
  }
  function select(next: JupiterPhotoView) {
    if (next === 'earth') setPosition(1);
    if ((view === 'earth') !== (next === 'earth')) report('loading');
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
    if (next === 'overlap') {
      show('earth');
      setPosition(0);
      return photoBrief('earth', view === 'earth' ? status : 'loading', clockContinues);
    }
    show(next);
    return photoBrief(next, view && (next === 'earth') === (view === 'earth') ? status : 'loading', clockContinues);
  }
  return {
    brief,
    answer,
    show,
    close,
    dialog: enabled && view ? { plate, view, choose: select, report, close, position, setPosition } : undefined,
  };
}

import { ringPhoto, ringPhotoBrief, ringPhotoRequest } from './ringPhoto';
import { apollo, apolloBrief, apolloCommand } from './apollo';
import { auroraPhoto, auroraPhotoBrief, asksAuroraPhoto, backToAurora } from './auroraPhoto';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useWindGrid, windBrief, windRequest, type Winds } from './jovianWind';
import { jiram, lokiInset, plumeInset, plumePhoto, ioPhotoRequest, ioPhotoBrief, type IoPhoto } from './ioPhotos';
import { useState } from 'react';
import { jupiterPhotoRequest, photoBrief, type JupiterPhotoView } from './opal';

export type PhotoPlate = typeof ringPhoto | IoPhoto | typeof auroraPhoto | typeof apollo;

export function useJupiterPhoto(
  enabled: boolean,
  clockContinues: boolean,
  dismissControls: () => void,
  selected?: PhotoPlate,
  startWithEarth = false,
  startWind = false,
) {
  const [plate, setPlate] = useState<PhotoPlate>();
  const [view, choose] = useState<JupiterPhotoView | undefined>(startWithEarth ? 'earth' : undefined);
  const reduced = useReducedMotion();
  const [wind, setWind] = useState<Winds>(startWind ? 'flow' : 'off');
  const winds = reduced && wind === 'flow' ? 'still' : wind;
  const grid = useWindGrid(view === 'earth' && winds !== 'off');
  const [position, setPosition] = useState(1);
  const [status, report] = useState<'loading' | 'ready' | 'failed'>('loading');
  if (view && (!enabled || (plate === ringPhoto) !== (selected === ringPhoto) || (plate === apollo) !== (selected === apollo))) choose(undefined);
  function close() {
    setPlate(undefined);
    choose(undefined);
  }
  function show(next: JupiterPhotoView, image?: PhotoPlate) {
    if (!enabled) return;
    if (!view || image !== plate || (next === 'earth') !== (view === 'earth')) report('loading');
    setPlate(image);
    if (next !== 'earth' || view !== 'earth') setWind('off');
    if (next === 'earth') setPosition(1);
    if (!image || image === ringPhoto || image === apollo || image === plumePhoto || image === auroraPhoto) dismissControls();
    choose(next);
  }
  function select(next: JupiterPhotoView) {
    if (next !== 'earth' || view !== 'earth') setWind('off');
    if (next === 'earth') setPosition(1);
    if ((view === 'earth') !== (next === 'earth')) report('loading');
    choose(next);
  }
  const brief =
    enabled && view
      ? plate
        ? plate.instrument === 'iss' ? ringPhotoBrief(status, view === 'spot')
        : plate.instrument === 'hasselblad' ? apolloBrief(status, view === 'full' || view === 'spot' ? view : 'detail')
        : plate.instrument === 'stis' ? auroraPhotoBrief(status, view !== 'full') : ioPhotoBrief(plate, status, view !== 'full', plate.focus === jiram
            ? view === 'voyager' ? 'voyager' : view === 'spot' ? 'juno' : undefined
            : plate === plumePhoto
            ? view === 'pillan' ? 'pillan' : view === 'spot' ? 'prometheus' : undefined
            : undefined)
        : photoBrief(view, status, clockContinues) +
          (view === 'earth' && status === 'ready' ? windBrief(winds, grid, reduced) : '')
      : undefined;
  function answer(message: string, crossing = false) {
    if (!enabled) return;
    if (selected === ringPhoto) {
      const next = ringPhotoRequest(message, !!view, crossing);
      if (next === 'close') {
        close();
        return 'Returned to the illustrated Saturn flight.';
      }
      if (!next) return brief;
      show(next, ringPhoto);
      return ringPhotoBrief(view ? status : 'loading', next === 'spot');
    }
    if (selected === apollo) {
      const next = apolloCommand(message, !!view);
      if (next === 'close') {
        close();
        return 'Closed the Apollo 11 photograph. Back at the Moon.';
      }
      if (!next) return brief;
      show(next, apollo);
      return apolloBrief(view ? status : 'loading', next);
    }
    if (!view && selected?.instrument === 'stis' && asksAuroraPhoto(message)) {
      show('full', selected);
      return auroraPhotoBrief('loading', false);
    }
    if (!view && selected?.instrument === 'io' && ioPhotoRequest(message, selected)) {
      show('full', selected);
      return ioPhotoBrief(selected, 'loading', false);
    }
    const flow = !plate && windRequest(message, view === 'earth');
    if (flow) {
      if (view !== 'earth') show('earth');
      setWind(flow);
      return view === 'earth' && status === 'ready' ? windBrief(flow, grid, reduced)
        : photoBrief('earth', 'loading');
    }
    const next = jupiterPhotoRequest(message, !!view);
    if (view && plate) {
      if (plate.instrument === 'hasselblad' || plate.instrument === 'iss') return;
      const ganymede = plate.instrument === 'stis';
      if (next === 'close' || (ganymede ? backToAurora(message) : /^(?:(?:go |take me )?back|return) to io[.!?]*$/i.test(message.trim()))) {
        close();
        if (ganymede) return 'Returned to Ganymede’s illustrated auroras.';
        return plate === plumePhoto ? 'Returned to the illustrated surface of Io.' : 'Returned to the selected hot spot on Io.';
      }
      const inset = plate === plumePhoto ? plumeInset(message) : plate.focus === jiram && lokiInset(message);
      if (!ganymede && inset && status === 'ready') {
        choose(inset === 'pillan' || inset === 'voyager' ? inset : 'spot');
        return ioPhotoBrief(plate, status, true, inset);
      }
      const zoom = /^(?:zoom in|get closer)[.!?]*$/i.test(message.trim());
      if (next === 'full' || zoom) {
        choose(zoom ? 'spot' : 'full');
        return ganymede ? auroraPhotoBrief(status, zoom) : ioPhotoBrief(plate, status, zoom, zoom && plate.focus === jiram ? 'juno' : undefined);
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
    dialog: enabled && view ? { plate, loading: status === 'loading', view, choose: select, report, close, position, setPosition, winds, setWind, grid, reduced } : undefined,
  };
}

import { useRef, useState } from 'react';
import type { MeteorNight } from '../astronomy/meteors';
import type { ObserverLocation } from '../astronomy/types';
import { useAstronomy } from '../astronomy/useAstronomy';

export type SkyFrame = {
  meteor?: MeteorNight;
  azimuth: number;
  polar: number;
  zoom: number;
  tracking?: string;
  selected: string | null;
  time: number;
  site: ObserverLocation;
  constellations: boolean;
  labels: boolean;
};
export type SkyCamera = {
  frame?: SkyFrame;
  capture?: (save: (frame: SkyFrame, preview: string) => void) => void;
};
export type Observation = { id: number; frame: SkyFrame; preview: string };
export const capacity = 12;
export function observationRequest(message: string) {
  const q = message
    .toLowerCase()
    .trim()
    .replace(/[.?!]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:could|can|would) (?:you|i|we) )?(?:please )?/, '');
  if (
    /^(?:save|remember|bookmark) (?:this|my|the current) (?:sky|sky view|view of the sky|observation)$/.test(
      q,
    )
  )
    return 'save';
  if (
    /^(?:show(?: me)?|restore|open|return to|go back to) (?:my |the )?(?:last |latest )?saved (?:sky|sky view|observation)$/.test(
      q,
    )
  )
    return 'latest';
  if (
    /^(?:take me back to|return to|go back to|show(?: me)?|restore|rewind to) (?:my |our |the )?(?:launch (?:time|moment|view)|moment (?:i|we) (?:left|took off|launched)|sky (?:when|as) (?:i|we) (?:left|launched)|original sky view)$/.test(
      q,
    )
  )
    return 'departure';
}

export function useSkyMoments(show: (frame: SkyFrame) => void, meteor?: MeteorNight) {
  const { observer, visitingSite, setSite, setDate, setRate } = useAstronomy();
  const camera = useRef<SkyCamera>({});
  const [entries, change] = useState<Observation[]>([]);
  const next = useRef(0);
  function recall(frame: SkyFrame) {
    // Let the replay capture the outgoing clock before replacing it.
    show(frame);
    if (visitingSite || observer !== frame.site) setSite(frame.site);
    setDate(new Date(frame.time));
    setRate(0);
  }
  function save() {
    const capture = camera.current.capture;
    if (!capture) return false;
    capture((frame, preview) => {
      const observation = { id: ++next.current, frame: meteor ? { ...frame, meteor } : frame, preview };
      change((list) => [observation, ...list].slice(0, capacity));
    });
    return true;
  }
  function command(text: string) {
    const request = observationRequest(text);
    if (request === 'save')
      return save()
        ? 'Saving the current sky privately in this tab until reload. No other action.'
        : 'Wait for the sky to load.';
    if (request === 'latest') {
      if (!entries.length) return 'No saved skies here yet. Offer “save this sky”.';
      recall(entries[0].frame);
      return 'Restoring the last saved sky, paused at the saved time and direction. No other action.';
    }
  }
  return {
    camera,
    recall,
    command,
    album: {
      entries,
      save,
      recall,
      remove: (id: number) => change((list) => list.filter((e) => e.id !== id)),
    },
  };
}
export type Album = ReturnType<typeof useSkyMoments>['album'];

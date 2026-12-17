import { useEffect, useState } from 'react';
import { useAstronomy } from '../astronomy/useAstronomy';
import { halfPass, nextIoShadow, shadowRate } from '../astronomy/skyShadow';
import type { ObserverLocation } from '../astronomy/types';
import { useReducedMotion } from './useReducedMotion';

type Pass = {
  center: Date;
  site: ObserverLocation;
  restore: () => void;
  revision: number;
  playing: boolean;
};
export type ShadowCommand = 'shadow' | 'restore';
export type ShadowResult = { ok: boolean; message: string };

export function useSkyShadow(aim: (date: Date | null) => void) {
  const { mode, timeRef, observer, rate, dateRevision, engineReady, saveClock, setDate, setRate } =
    useAstronomy();
  const reduced = useReducedMotion();
  const [pass, setPass] = useState<Pass | null>(null);

  useEffect(() => {
    if (!pass) return;
    const end = +pass.center + halfPass;
    let frame: number;
    const tick = () => {
      // Changes to the site or clock take precedence over the replay.
      if (mode !== 'sky' || dateRevision !== pass.revision || observer !== pass.site) {
        if (pass.playing && rate === shadowRate) setRate(0);
        setPass(null);
        return;
      }
      if (!pass.playing) return;
      if (rate !== shadowRate) {
        setPass({ ...pass, playing: false });
        return;
      }
      if (timeRef.current < end) {
        frame = requestAnimationFrame(tick);
        return;
      }
      setDate(new Date(end));
      setRate(0);
      setPass({ ...pass, revision: pass.revision + 1, playing: false });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [pass, mode, rate, dateRevision, timeRef, setDate, setRate, observer]);

  function command(action: ShadowCommand): ShadowResult {
    if (action === 'restore') {
      if (!pass) return { ok: false, message: 'No Io shadow replay to leave.' };
      pass.restore();
      setPass(null);
      aim(null);
      return { ok: true, message: 'Restored the previous Sky time and speed.' };
    }
    if (!engineReady) return { ok: false, message: 'Sky positions are loading.' };
    const center = pass?.center ?? nextIoShadow(new Date(timeRef.current), observer);
    if (!center) return { ok: false, message: 'No clear Io shadow pass found here in the next 30 days.' };
    const start = reduced ? center : new Date(+center - halfPass);
    setPass({
      center,
      site: observer,
      restore: pass?.restore ?? saveClock(),
      revision: dateRevision + 1,
      playing: !reduced,
    });
    setDate(start);
    setRate(reduced ? 0 : shadowRate);
    aim(start);
    return {
      ok: true,
      message:
        (reduced ? 'Paused near the middle of' : 'Playing 100 simulated minutes at 600× around') +
        ' an Io shadow transit near ' +
        center.toISOString() +
        '. Earth telescope view. The small dark spot on Jupiter is the modeled shadow. Io itself can be elsewhere in the field. Timings and shading are approximate. Offer “restore my sky”.',
    };
  }
  return { active: !!pass, command };
}

import { nextPair, noPair, type MoonPair } from '../astronomy/moonPair';
import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { useAstronomy } from '../astronomy/useAstronomy';
import type { RiseBody } from '../astronomy/AstronomyService';
import { riseRate, riseWindow } from '../astronomy/skyRise';
import { halfPass, nextIoShadow, nextLunarPass, shadowRate } from '../astronomy/skyShadow';
import type { ObserverLocation } from '../astronomy/types';
import { useReducedMotion } from './useReducedMotion';

type Pass = {
  center: Date;
  half: number;
  kind: 'shadow' | 'lunar' | 'rise' | 'pair';
  pair?: MoonPair;
  returnView?: () => void;
  description?: string;
  riseBody?: RiseBody;
  site: ObserverLocation;
  restore: () => void;
  revision: number;
  playing: boolean;
};
export type ShadowCommand = Pass['kind'] | 'restore';
export type ShadowResult = { ok: boolean; message: string };

export function useSkyShadow(
  aim: (date: Date | null, target: RiseBody, rise?: boolean, pair?: MoonPair) => void,
  away: boolean,
  rememberView: () => (() => void) | undefined,
) {
  const { mode, timeRef, observer, rate, dateRevision, engineReady, saveClock, setDate, setRate } =
    useAstronomy();
  const reduced = useReducedMotion();
  const [pass, setPass] = useState<Pass | null>(null);
  const [surface, setSurface] = useState(false);
  const centerMs = pass?.kind === 'lunar' ? +pass.center : undefined;
  const halfMs = pass?.half;
  const lunar = useMemo(
    () => (centerMs && halfMs ? { start: centerMs - halfMs, end: centerMs + halfMs } : undefined),
    [centerMs, halfMs],
  );
  // Same-document entry only. The original site, running clock and restore
  // callback stay in this tab while the surface loads.
  const onHistory = useEffectEvent(() => {
    const visiting = !!lunar && history.state?.tychoPass === centerMs;
    if (surface && !visiting && lunar) aim(new Date(timeRef.current), 'moon');
    setSurface(visiting);
  });
  useEffect(() => {
    const pop = () => onHistory();
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);
  function visitTycho() {
    if (!lunar || surface) return;
    history.pushState({ ...history.state, tychoPass: centerMs }, '');
    setSurface(true);
  }

  useEffect(() => {
    if (!pass) return;
    const speed = pass.kind === 'rise' ? riseRate : shadowRate;
    const end = +pass.center + pass.half;
    let frame: number;
    const tick = () => {
      // A seek within the crater replay updates the same pass.
      if (
        surface &&
        lunar &&
        dateRevision !== pass.revision &&
        mode === 'sky' &&
        timeRef.current >= lunar.start &&
        timeRef.current <= lunar.end
      ) {
        setPass({ ...pass, revision: dateRevision, playing: rate === speed });
        return;
      }
      // Changes to the site or clock take precedence over the replay.
      if ((mode !== 'sky' && !away) || dateRevision !== pass.revision || observer !== pass.site) {
        if (pass.playing && rate === speed) setRate(0);
        setSurface(false);
        setPass(null);
        return;
      }
      if (!pass.playing) {
        if (rate === speed) setPass({ ...pass, playing: true });
        return;
      }
      if (rate !== speed) {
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
  }, [pass, surface, lunar, mode, away, rate, dateRevision, timeRef, setDate, setRate, observer]);

  function command(action: ShadowCommand, target: RiseBody = 'moon'): ShadowResult {
    if (action === 'restore') {
      if (!pass) return { ok: false, message: 'No Sky replay to leave.' };
      pass.restore();
      setPass(null);
      if (pass.returnView) pass.returnView();
      else aim(null, pass.riseBody ?? (pass.kind === 'shadow' ? 'jupiter' : 'moon'));
      return { ok: true, message: 'Restored the previous Sky time and speed.' };
    }
    if (!engineReady) return { ok: false, message: 'Sky positions are loading.' };
    const now = new Date(timeRef.current);
    const replay = action === pass?.kind ? pass : null;
    if (action === 'pair') {
      const pair = replay?.pair ?? nextPair(now, observer);
      if (!pair) return { ok: false, message: noPair };
      const { center, half } = pair;
      const start = reduced ? center : new Date(+center - half);
      setPass({
        center, half, pair, kind: action, site: observer,
        restore: pass?.restore ?? saveClock(),
        returnView: pass ? pass.returnView : rememberView(),
        revision: dateRevision + 1, playing: !reduced,
      });
      setDate(start);
      setRate(reduced ? 0 : shadowRate);
      aim(start, pair.id, false, pair);
      return {
        ok: true,
        message: (reduced ? 'Paused at the midpoint. ' : 'Playing one hour at 600×. ') +
          pair.description + ' Offer “restore my sky”.',
      };
    }
    if (action === 'rise') {
      const event = replay?.riseBody === target ? replay : riseWindow(now, observer, target);
      const label = target === 'moon' ? 'moonrise' : target[0].toUpperCase() + target.slice(1) + ' rising';
      if (!event) return { ok: false, message: 'No rise found here for ' + target + ' in the next 32 days.' };
      const { center, half, description } = event;
      setPass({
        center,
        half,
        description,
        riseBody: target,
        kind: action,
        site: observer,
        restore: pass?.restore ?? saveClock(),
        revision: dateRevision + 1,
        playing: !reduced,
      });
      setDate(reduced ? center : new Date(+center - half));
      setRate(reduced ? 0 : riseRate);
      aim(center, target, true);
      return {
        ok: true,
        message:
          (reduced
            ? 'Paused 15 minutes after predicted rise. '
            : 'Playing ' + label + ' at 120× from ten minutes before it rises. ') +
          description +
          ' Offer “restore my sky” to return.',
      };
    }
    const lunar = action === 'lunar';
    const event = replay ?? (lunar ? nextLunarPass(now, observer) : null);
    if (lunar && !event)
      return { ok: false, message: 'No full lunar eclipse passage high enough here in the next 12 years.' };
    const center = event?.center ?? nextIoShadow(now, observer);
    const half = event?.half ?? halfPass;
    if (!center) return { ok: false, message: 'No clear Io shadow pass found here in the next 30 days.' };
    const start = reduced ? center : new Date(+center - half);
    setPass({
      center,
      half,
      kind: action,
      site: observer,
      restore: pass?.restore ?? saveClock(),
      revision: dateRevision + 1,
      playing: !reduced,
    });
    setDate(start);
    setRate(reduced ? 0 : shadowRate);
    aim(start, lunar ? 'moon' : 'jupiter');
    if (lunar)
      return {
        ok: true,
        message:
          (reduced ? 'Paused at' : 'Playing at 600× through') +
          ' a total lunar eclipse as seen from the selected Earth site. Peak near ' +
          center.toISOString() +
          '. Earth blocks direct sunlight. The copper color illustrates sunlight bent through the atmosphere. Actual brightness varies. Offer “show me this eclipse from Tycho” for the other side or “restore my sky” to leave.',
      };
    return {
      ok: true,
      message:
        (reduced ? 'Paused near the middle of' : 'Playing 100 simulated minutes at 600× around') +
        ' an Io shadow transit near ' +
        center.toISOString() +
        '. Earth telescope view. The small dark spot on Jupiter is the modeled shadow. Io itself can be elsewhere in the field. Timings and shading are approximate. Offer “restore my sky”.',
    };
  }
  return {
    pair: pass?.pair,
    riseBody: pass?.riseBody,
    riseCenter:
      pass?.kind === 'rise' && pass.site === observer && pass.revision === dateRevision
        ? pass.center
        : undefined,
    active: !!pass,
    kind: pass?.kind,
    command,
    visitTycho,
    surface: surface ? lunar : undefined,
  };
}

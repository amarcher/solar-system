import { readVisit } from '../features/visit/model';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ViewMode, ObserverLocation } from './types';
import { DEFAULT_OBSERVER } from './types';
import * as AstronomyService from './AstronomyService';
import { AstronomyCtx } from './useAstronomy';
import { benchmarkEnabled, BENCHMARK_DATE } from '../performance/benchmark';

const INITIAL_SIM_TIME_MS = benchmarkEnabled ? Date.parse(BENCHMARK_DATE) : Date.now();

export function AstronomyProvider({ children, initialExplore=false, suspended = false }: { children: ReactNode; initialExplore?: boolean; suspended?: boolean }) {
  const [mode, setModeRaw] = useState<ViewMode>(() => initialExplore || readVisit(globalThis.location?.search ?? '') ? 'artistic' : 'orrery');
  const [engineReady, setEngineReady] = useState(AstronomyService.isReady);
  const [home, setHome] = useState<ObserverLocation>(DEFAULT_OBSERVER);
  const [site, setSite] = useState<ObserverLocation | null>(null);
  // A globe visit must never overwrite the user's chosen location.
  const setObserver = useCallback((location: ObserverLocation) => {
    setSite(null);
    setHome(location);
  }, []);

  // Time state: ref for per-frame reads, useState for 1Hz UI updates.
  const locatingOnGlobe = useRef(false);
  const timeRef = useRef<number>(INITIAL_SIM_TIME_MS);
  const [displayTime, setDisplayTime] = useState(() => new Date(INITIAL_SIM_TIME_MS));
  const [rate, setRateState] = useState(() => (
    benchmarkEnabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 86400
  ));
  const rateRef = useRef<number>(rate);
  const [dateRevision, setDateRevision] = useState(0);

  // Throttled display-time sync (~1Hz)
  useEffect(() => {
    const id = setInterval(() => {
      setDisplayTime(new Date(timeRef.current));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Advance simulation time via requestAnimationFrame when in a realistic mode.
  useEffect(() => {
    if (mode === 'artistic' || suspended) return;
    let prev = performance.now();
    let raf: number;
    function tick(now: number) {
      const delta = (now - prev) / 1000; // seconds
      prev = now;
      if (mode === 'orrery' && locatingOnGlobe.current && Math.abs(rateRef.current) > 600) {
        raf = requestAnimationFrame(tick);
        return;
      }
      timeRef.current += delta * rateRef.current * 1000;
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode, suspended]);

  // An untouched Orrery starts in fast-forward. Offer live Sky on that first
  // visit, but never overwrite a chosen date or speed. Editing Sky commits
  // its clock to the shared simulation instead of restoring the prior one.
  const customized = useRef(false);
  const beforeSky = useRef<{ time: number; rate: number } | null>(null);
  const applyDate = useCallback((d: Date) => {
    timeRef.current = d.getTime();
    setDisplayTime(d);
    setDateRevision(v => v + 1);
  }, []);

  const applyRate = useCallback((r: number) => {
    if (r === 0) setDisplayTime(new Date(timeRef.current));
    rateRef.current = r;
    setRateState(r);
  }, []);

  const setDate = useCallback((d: Date) => {
    customized.current = true;
    beforeSky.current = null;
    applyDate(d);
  }, [applyDate]);

  const setRate = useCallback((r: number) => {
    customized.current = true;
    beforeSky.current = null;
    applyRate(r);
  }, [applyRate]);

  const saveClock = useCallback(() => {
    const time = timeRef.current, speed = rateRef.current, edited = customized.current, sky = beforeSky.current;
    return () => {
      customized.current = edited;
      beforeSky.current = sky;
      applyDate(new Date(time));
      applyRate(speed);
      setModeRaw(mode);
    };
  }, [mode, applyDate, applyRate]);

  const ensureEngineReady = useCallback(() => {
    AstronomyService.preload().then(() => setEngineReady(true));
  }, []);

  useEffect(() => {
    if (suspended || mode !== 'artistic') {
      ensureEngineReady();
    }
  }, [ensureEngineReady, mode, suspended]);

  // Lazy-load the astronomy engine when switching away from artistic mode.
  const setMode = useCallback((m: ViewMode, clock?: 'carry' | { tonight: Date; dark: boolean }) => {
    if (clock === 'carry') {
      // Launch is a camera change. It must not look like a manual seek
      // to an event that is playing on the shared clock.
      customized.current = true;
      beforeSky.current = null;
    } else if (m === 'sky' && clock) {
      beforeSky.current ??= { time: timeRef.current, rate: rateRef.current };
      applyDate(clock.tonight);
      applyRate(clock.dark ? 1 : 0);
    } else if (m === 'sky' && !benchmarkEnabled && !customized.current && !beforeSky.current) {
      beforeSky.current = { time: timeRef.current, rate: rateRef.current };
      applyDate(new Date());
      applyRate(1);
    } else if (m !== 'sky' && beforeSky.current) {
      applyDate(new Date(beforeSky.current.time));
      applyRate(beforeSky.current.rate);
      beforeSky.current = null;
    }
    setModeRaw(m);
    if (m !== 'artistic') {
      ensureEngineReady();
    }
  }, [applyDate, applyRate, ensureEngineReady]);

  return (
    <AstronomyCtx.Provider
      value={{
        mode,
        setMode,
        displayTime,
        timeRef, locatingOnGlobe,
        rate,
        dateRevision,
        saveClock,
        setDate,
        setRate,
        observer: site ?? home,
        visitingSite: site !== null,
        setSite,
        setObserver,
        engineReady,
      }}
    >
      {children}
    </AstronomyCtx.Provider>
  );
}

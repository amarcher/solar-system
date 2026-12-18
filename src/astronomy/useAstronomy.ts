import { createContext, useContext } from 'react';
import type { ObserverLocation, ViewMode } from './types';

export interface AstronomyContextValue {
  moonFrame?: React.RefObject<import('../features/moonLab/scene').MoonFrame | null>;
  // ── View mode ──
  mode: ViewMode;
  setMode: (mode: ViewMode, clock?: 'carry' | { tonight: Date; dark: boolean }) => void;

  // ── Simulation time ──
  /** Display-ready time (updated ~1Hz for UI). Use timeRef for per-frame reads. */
  displayTime: Date;
  /** Ref to current epoch ms — read this in useFrame for zero-rerender position updates. */
  timeRef: React.RefObject<number>;
  /** Changes only for an explicit date/Now request, not playback ticks. */
  dateRevision: number;
  rate: number;
  /** Temporary location preview. Never change the chosen rate or the Sky clock bookmark. */
  locatingOnGlobe: React.RefObject<boolean>;
  /** Capture the user's clock, including the first-visit Sky behavior, for a temporary replay. */
  saveClock: () => () => void;
  setDate: (d: Date) => void;
  setRate: (r: number) => void;

  // ── Observer ──
  observer: ObserverLocation;
  visitingSite: boolean;
  setSite: (loc: ObserverLocation | null) => void;
  setObserver: (loc: ObserverLocation) => void;

  // ── Engine state ──
  engineReady: boolean;
}

export const AstronomyCtx = createContext<AstronomyContextValue | null>(null);

export function useAstronomy(): AstronomyContextValue {
  const ctx = useContext(AstronomyCtx);
  if (!ctx) throw new Error('useAstronomy must be used within <AstronomyProvider>');
  return ctx;
}

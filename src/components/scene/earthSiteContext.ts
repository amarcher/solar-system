import { createContext } from 'react';
import type { ObserverLocation } from '../../astronomy/types';

export interface EarthPicker {
  locate?: boolean;
  site: ObserverLocation | null;
  select: (point: ObserverLocation, x: number, y: number) => void;
}
export const EarthSiteContext = createContext<EarthPicker | undefined>(undefined);

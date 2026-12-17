import type { ViewMode } from '../astronomy/types';
import { getMoonById } from '../data/moons';
import { orreryMoonBodyRadius } from '../astronomy/moonSpacing';

/** Shared by moon geometry and camera framing; these are illustrative scene units. */
export function moonVisualRadius(diameterKm: number, moonId?: string, mode: ViewMode = 'artistic'): number {
  const moon = moonId && mode === 'orrery' ? getMoonById(moonId) : undefined;
  if (moon) return orreryMoonBodyRadius({ ...moon, diameter: diameterKm });
  return Math.max(diameterKm / 25000, 0.04);
}

export function detailPanelWidth(width: number) {
  return width >= 900 ? Math.min(340, width * 0.3) : 0;
}

/** Fit a readable disk in the space between desktop panels or within a phone screen. */
export function moonFocusDistance(radius: number, verticalFovDegrees: number, width: number, height: number): number {
  const panelWidth = detailPanelWidth(width);
  const availableWidth = Math.max(1, width - panelWidth * 2);
  const diskPixels = Math.min(240, availableWidth * 0.55, height * 0.38);
  const angularRadius = Math.atan((diskPixels / Math.max(1, height)) * Math.tan(verticalFovDegrees * Math.PI / 360));
  return radius / Math.sin(angularRadius);
}

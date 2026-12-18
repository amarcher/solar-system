// Keep the image credit and Stella in sync without emitting per-frame updates.
let inView = false;
export function titanViewBrief() {
  if (!inView) return '';
  if (label === 'Cassini · infrared')
    return '[Titan view] Cassini’s 938 nm near-infrared mosaic is in view. The grayscale surface map has an illustrative warm tint. The app changed wavelengths to see through the haze.';
  if (label === 'Titan · haze')
    return '[Titan view] Illustrated visible light. Orange haze hides the ground. Offer “Show me Titan in infrared” to see the surface without landing.';
  return '[Titan view] A blend of illustrated haze and the Cassini infrared map. This is a visual comparison of wavelengths.';
}

const listeners = new Set<() => void>();
let label = 'Titan · haze';
export function subscribeSpectrum(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function spectrumLabel() {
  return label;
}

export function titanInfrared(zoom: number) {
  const t = Math.min(1, Math.max(0, (zoom - 1.08) / 0.64));
  return t * t * (3 - 2 * t);
}

export function reportSpectrum(infrared: number, visible = false) {
  const next = infrared < 0.04 ? 'Titan · haze' : infrared > 0.96 ? 'Cassini · infrared' : 'Haze + infrared';
  if (label === next && inView === visible) return;
  inView = visible;
  label = next;
  listeners.forEach((listener) => listener());
}
